/**
 * ZeroStateState — pure lockout/tagout training logic. No scene access.
 * Owns: machine phase and the state of each energy source (power, pressure, gravity).
 * Must not: touch SceneObjects, audio, or UI. ZeroStateMain reads it and pushes visuals.
 */

export type EnergySource = "power" | "pressure" | "gravity"
export const ENERGY_SOURCES: EnergySource[] = ["power", "pressure", "gravity"]

export type MachinePhase = "running" | "stopped" | "complete"
/** live = energised, trapped = isolated but still stored (pressure only), safe = zero energy. */
export type SourceState = "live" | "trapped" | "safe"
export type LineColor = "hidden" | "red" | "yellow" | "grey" | "green"

export type TryStartResult = {accepted: boolean; liveSources: EnergySource[]}

export class ZeroStateState {
  private phase: MachinePhase = "running"
  private sources: Record<EnergySource, SourceState> = {power: "live", pressure: "live", gravity: "live"}

  reset(): void {
    this.phase = "running"
    this.sources = {power: "live", pressure: "live", gravity: "live"}
  }

  getPhase(): MachinePhase {
    return this.phase
  }

  getSource(source: EnergySource): SourceState {
    return this.sources[source]
  }

  /** STOP: only valid while running. Returns true when the phase changed. */
  stop(): boolean {
    if (this.phase !== "running") return false
    this.phase = "stopped"
    return true
  }

  /** Disconnect switch: isolates and locks the electrical source. */
  lockDisconnect(): boolean {
    if (this.phase !== "stopped" || this.sources.power !== "live") return false
    this.sources.power = "safe"
    return true
  }

  /** Ball valve: isolates the hydraulic source; pressure stays trapped until bled. */
  closeBallValve(): boolean {
    if (this.phase !== "stopped" || this.sources.pressure !== "live") return false
    this.sources.pressure = "trapped"
    return true
  }

  /** Bleed valve: releases trapped pressure. Only works once the ball valve is closed. */
  bleed(): boolean {
    if (this.phase !== "stopped" || this.sources.pressure !== "trapped") return false
    this.sources.pressure = "safe"
    return true
  }

  /** Safety block under the ram: blocks the stored gravity energy. */
  blockRam(): boolean {
    if (this.phase !== "stopped" || this.sources.gravity !== "live") return false
    this.sources.gravity = "safe"
    return true
  }

  /** Sources that still hold energy (live or trapped). */
  liveSources(): EnergySource[] {
    return ENERGY_SOURCES.filter((s) => this.sources[s] !== "safe")
  }

  /** Try start: accepted (zero energy verified) only when every source is safe. */
  tryStart(): TryStartResult {
    if (this.phase !== "stopped") return {accepted: false, liveSources: []}
    const live = this.liveSources()
    if (live.length === 0) {
      this.phase = "complete"
      return {accepted: true, liveSources: []}
    }
    return {accepted: false, liveSources: live}
  }

  lineColor(source: EnergySource): LineColor {
    if (this.phase === "running") return "hidden"
    if (this.phase === "complete") return "green"
    const s = this.sources[source]
    if (s === "safe") return "grey"
    if (s === "trapped") return "yellow"
    return "red"
  }
}
