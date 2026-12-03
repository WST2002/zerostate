/**
 * ZeroStateProbe — test-only view of ZeroStateMain for the LEAF scenarios.
 * Reads the trainer's internal state (phase, source states, timers, materials) and offers one automation hook,
 * dropBlockAt, because LEAF's mocked hand ray cannot steer the safety block to an exact point.
 * Production code never uses this file; ZeroStateMain itself has no test getters.
 */
import {ZeroStateAudioController} from "../Scripts/ZeroStateAudioController"
import {ZeroStateControlUI} from "../Scripts/ZeroStateControlUI"
import {ZeroStateLabelsUI} from "../Scripts/ZeroStateLabelsUI"
import {LINE_SIDE_LABEL, ZeroStateMain} from "../Scripts/ZeroStateMain"
import {firstMaterial} from "../Scripts/ZeroStateSceneContracts"
import {EnergySource, LineColor, ZeroStateState} from "../Scripts/ZeroStateState"

/** The ZeroStateMain members the probe reads (TypeScript-private, so they are listed here explicitly). */
type MainInternals = {
  state: ZeroStateState
  controlUI: ZeroStateControlUI
  labelsUI: ZeroStateLabelsUI | undefined
  audio: ZeroStateAudioController | undefined
  lineGroups: Record<EnergySource, SceneObject>
  lineMats: Record<EnergySource, Material | null>
  lineSideMat: Material | null
  bodyMats: {material: Material; base: vec4}[]
  gravityArrows: SceneObject[]
  disconnectLock: SceneObject
  ballValveLock: SceneObject
  block: SceneObject
  blockHome: vec3
  blockSlot: SceneObject
  blockSnapped: boolean
  slotMat: Material | null
  slotGlowing: boolean
  lastReleasePos: vec3 | null
  flywheelAngle: number
  time: number
  flashUntil: number
  lastFlashed: EnergySource[]
  isFlashing(): boolean
  isWrongOrderWarning(): boolean
  isLineFlashing(source: EnergySource): boolean
  isTopButtonLocked(): boolean
  getRamGapCm(): number
  cancelTweens(tag: string): void
  onBlockReleased(): void
}

export type LabelKey = EnergySource | typeof LINE_SIDE_LABEL

export class ZeroStateProbe {
  private readonly m: MainInternals

  constructor(readonly main: ZeroStateMain) {
    this.m = main as unknown as MainInternals
  }

  resetSimulation(): void {
    this.main.resetSimulation()
  }

  getPhase(): string {
    return this.m.state.getPhase()
  }
  getSourceState(source: EnergySource): string {
    return this.m.state.getSource(source)
  }
  getLineColor(source: EnergySource): LineColor {
    return this.m.state.lineColor(source)
  }
  /** Rendered line colour (material baseColor). For power this is the load side (disconnect -> motor). */
  getLineMaterialColor(source: EnergySource): vec4 | null {
    const mat = this.m.lineMats[source]
    return mat ? mat.mainPass.baseColor : null
  }
  /** Rendered colour of the power line side (wall feed -> disconnect). */
  getLineSideMaterialColor(): vec4 | null {
    return this.m.lineSideMat ? this.m.lineSideMat.mainPass.baseColor : null
  }
  isLineVisible(source: EnergySource): boolean {
    return this.m.lineGroups[source].enabled
  }
  isLockVisible(source: "power" | "pressure"): boolean {
    return source === "power" ? this.m.disconnectLock.enabled : this.m.ballValveLock.enabled
  }
  isMotorHumPlaying(): boolean {
    return !!this.m.audio && this.m.audio.isPlaying("hum")
  }
  isAlarmPlaying(): boolean {
    return !!this.m.audio && this.m.audio.isPlaying("alarm")
  }
  /** Times the alarm has started since the Lens began (robust against a slow preview, unlike isAlarmPlaying). */
  getAlarmCount(): number {
    return this.m.audio ? this.m.audio.getStartCount("alarm") : 0
  }
  /** Times the short wrong-order buzz has started since the Lens began. */
  getBuzzCount(): number {
    return this.m.audio ? this.m.audio.getStartCount("buzz") : 0
  }
  isFlashing(): boolean {
    return this.m.isFlashing()
  }
  /** Seconds of flash left after an early Try start (0 when not flashing), in Lens time. */
  getFlashSecondsLeft(): number {
    return Math.max(0, this.m.flashUntil - this.m.time)
  }
  isLineFlashing(source: EnergySource): boolean {
    return this.m.isLineFlashing(source)
  }
  isWrongOrderWarning(): boolean {
    return this.m.isWrongOrderWarning()
  }
  getLastFlashedSources(): string[] {
    return this.m.lastFlashed.slice()
  }
  getStatusLine(): string {
    return this.m.controlUI.getStatus()
  }
  getLabelText(key: LabelKey): string {
    return this.m.labelsUI ? this.m.labelsUI.getLabelText(key) : ""
  }
  isLabelVisible(key: LabelKey): boolean {
    return !!this.m.labelsUI && this.m.labelsUI.isLabelVisible(key)
  }
  getTopButtonCaption(): string {
    return this.m.controlUI.getTopCaption()
  }
  isTopButtonActive(): boolean {
    return this.m.controlUI.isTopButtonActive()
  }
  isTryStartActive(): boolean {
    return this.m.controlUI.isTryStartActive()
  }
  isTopButtonLocked(): boolean {
    return this.m.isTopButtonLocked()
  }
  isBlockSnapped(): boolean {
    return this.m.blockSnapped
  }
  isBlockOnBracket(): boolean {
    return this.m.block.getTransform().getLocalPosition().distance(this.m.blockHome) < 0.5
  }
  isSlotGlowing(): boolean {
    return this.m.slotGlowing
  }
  areRamArrowsVisible(): boolean {
    return this.m.gravityArrows.some((a) => a.enabled) && this.m.lineGroups.gravity.enabled
  }
  getRamGapCm(): number {
    return this.m.getRamGapCm()
  }
  isMachineGreen(): boolean {
    if (this.m.bodyMats.length === 0) return false
    return this.m.bodyMats.every((b) => isGreen(b.material.mainPass.baseColor))
  }
  isSlotOutlineGreen(): boolean {
    return !!this.m.slotMat && isGreen(this.m.slotMat.mainPass.baseColor)
  }
  isSafetyBlockGreen(): boolean {
    const mat = firstMaterial(this.m.block)
    return !!mat && isGreen(mat.mainPass.baseColor)
  }
  getBodyMaterialCount(): number {
    return this.m.bodyMats.length
  }
  isFinalMessageVisible(): boolean {
    return this.m.controlUI.isFinalMessageVisible()
  }
  /** Flywheel angle on the hydraulic unit, in degrees (changes only while the press runs). */
  getFlywheelAngle(): number {
    return this.m.flywheelAngle
  }
  getBlockWorldPosition(): vec3 {
    return this.m.block.getTransform().getWorldPosition()
  }
  getSlotWorldPosition(): vec3 {
    return this.m.blockSlot.getTransform().getWorldPosition()
  }
  /** Where the block was when it was last released (before any slide back), or null. */
  getLastReleasePosition(): vec3 | null {
    return this.m.lastReleasePos
  }

  /** Put the safety block at a world position and apply the normal release rule (snap or slide back). */
  dropBlockAt(worldPos: vec3): void {
    if (this.m.blockSnapped || this.m.state.getPhase() !== "stopped") return
    this.m.cancelTweens("block")
    this.m.block.getTransform().setWorldPosition(worldPos)
    this.m.onBlockReleased()
  }
}

/** Material colour check shared by the scenarios: clearly green, not grey, yellow or orange. */
export function isGreen(c: vec4): boolean {
  return c.y > 0.5 && c.y > c.x * 1.5 && c.y > c.z * 1.3
}

/** Neutral grey: the three channels close together (safe line colour). */
export function isGrey(c: vec4 | null): boolean {
  return !!c && Math.abs(c.x - c.y) < 0.1 && Math.abs(c.y - c.z) < 0.1 && c.x > 0.3
}

/** Live red: red clearly above green and blue (any point of the 0.6-1.0 pulse). */
export function isRed(c: vec4 | null): boolean {
  return !!c && c.x > c.y * 2 && c.x > c.z * 2 && c.x > 0.2
}
