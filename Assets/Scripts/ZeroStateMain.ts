/**
 * ZeroStateMain — orchestrates the lockout/tagout trainer on the authored hydraulic press.
 * Owns: wiring between ZeroStateState (logic), the authored machine parts, ZeroStateControlUI,
 * ZeroStateLabelsUI and ZeroStateAudioController; energy-line colours, short part animations,
 * placement of the press 2.0 m in front of the user at start.
 * Inputs: machineRoot (the authored ZeroStateMachine), optional typed UI/audio handles
 * (discovered under machineRoot when not wired).
 * Must not: author UI text itself (UI modules do) or rebuild the authored machine.
 */
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractableManipulation} from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation"
import {ZeroStateAudioController} from "./ZeroStateAudioController"
import {ZeroStateControlUI} from "./ZeroStateControlUI"
import {ZeroStateLabelsUI} from "./ZeroStateLabelsUI"
import {firstMaterial, makeInteractable, PART, requireChild} from "./ZeroStateSceneContracts"
import {ENERGY_SOURCES, EnergySource, LineColor, ZeroStateState} from "./ZeroStateState"

type Tween = {t: Transform; from: quat; to: quat; elapsed: number; duration: number}

const LABEL_TEXT: Record<EnergySource, string> = {
  power: "480 V live",
  pressure: "2400 psi live",
  gravity: "450 kg suspended",
}

@component
export class ZeroStateMain extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateMain – lockout/tagout trainer</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Root of the authored hydraulic press (ZeroStateMachine)")
  machineRoot: SceneObject

  @input
  @hint("Control box UI (STOP / Try start). Found under the machine when left empty")
  @allowUndefined
  controlUI: ZeroStateControlUI

  @input
  @hint("Proximity labels UI. Found under the machine when left empty")
  @allowUndefined
  labelsUI: ZeroStateLabelsUI

  @input
  @hint("Audio cue controller. Found under the machine when left empty")
  @allowUndefined
  audio: ZeroStateAudioController
  @ui.group_end

  @ui.separator
  @ui.group_start("Placement")
  @input
  @hint("Place the press in front of the user automatically at start")
  autoPlace: boolean = true

  @input
  @hint("Distance from the user to the press centre, in cm")
  @widget(new SliderWidget(80, 300, 5))
  placeDistanceCm: number = 200

  @input
  @hint("Assumed eye height above the floor, in cm (the press stands on the floor)")
  @widget(new SliderWidget(100, 200, 1))
  eyeHeightCm: number = 160
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Safety block snaps into the slot when released within this distance, in cm")
  @widget(new SliderWidget(2, 30, 1))
  snapDistanceCm: number = 10

  @input
  @hint("Seconds the live lines flash after an early Try start")
  @widget(new SliderWidget(0.5, 5, 0.1))
  flashSeconds: number = 2

  @input("vec4", "{1.0, 0.12, 0.08, 1.0}")
  @hint("Line colour: energy live")
  @widget(new ColorWidget())
  liveColor: vec4 = new vec4(1.0, 0.12, 0.08, 1.0)

  @input("vec4", "{1.0, 0.62, 0.05, 1.0}")
  @hint("Line colour: pressure isolated but still trapped")
  @widget(new ColorWidget())
  trappedColor: vec4 = new vec4(1.0, 0.62, 0.05, 1.0)

  @input("vec4", "{0.55, 0.57, 0.6, 1.0}")
  @hint("Line colour: source at zero energy")
  @widget(new ColorWidget())
  safeColor: vec4 = new vec4(0.55, 0.57, 0.6, 1.0)

  @input("vec4", "{0.25, 1.0, 0.4, 1.0}")
  @hint("Machine colour after zero energy is verified")
  @widget(new ColorWidget())
  verifiedColor: vec4 = new vec4(0.25, 1.0, 0.4, 1.0)
  @ui.group_end

  @ui.separator
  @ui.group_start("Debug")
  @input
  @hint("Draw every part collider as a wireframe")
  debugColliders: boolean = false
  @ui.group_end

  private state = new ZeroStateState()
  private lineGroups: Record<EnergySource, SceneObject> = {} as any
  private lineMats: Record<EnergySource, Material | null> = {} as any
  private bodyMat: Material | null = null
  private bodyBaseColor: vec4 = new vec4(0.42, 0.52, 0.46, 1)

  private disconnect: SceneObject
  private disconnectLever: SceneObject
  private disconnectLock: SceneObject
  private ballValve: SceneObject
  private ballValveHandle: SceneObject
  private ballValveLock: SceneObject
  private bleedValve: SceneObject
  private bleedKnob: SceneObject
  private block: SceneObject
  private blockSlot: SceneObject
  private blockHome: vec3
  private blockSnapped = false

  private iDisconnect: Interactable
  private iBallValve: Interactable
  private iBleed: Interactable
  private iBlock: Interactable
  private blockManip: InteractableManipulation

  private tweens: Tween[] = []
  private leverRest: quat
  private handleRest: quat
  private knobRest: quat
  private time = 0
  private flashUntil = -1
  private lastFlashed: EnergySource[] = []
  private cameraObject: SceneObject | null = null
  private ready = false
  private placedAfterTracking = false

  onAwake(): void {
    if (!this.machineRoot) {
      print("[ZeroState] machineRoot is not wired; nothing to drive.")
      return
    }
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  private onStart(): void {
    const root = this.machineRoot
    this.controlUI = this.controlUI ?? this.findScript(root, ZeroStateControlUI.getTypeName())
    this.labelsUI = this.labelsUI ?? this.findScript(root, ZeroStateLabelsUI.getTypeName())
    this.audio = this.audio ?? this.findScript(this.getSceneObject(), ZeroStateAudioController.getTypeName())
    this.audio = this.audio ?? this.findScript(root, ZeroStateAudioController.getTypeName())
    if (!this.controlUI) throw new Error("[ZeroState] ZeroStateControlUI not found")

    for (const s of ENERGY_SOURCES) {
      const name = s === "power" ? PART.powerLine : s === "pressure" ? PART.pressureLine : PART.gravityLine
      this.lineGroups[s] = requireChild(root, name)
      this.lineMats[s] = firstMaterial(this.lineGroups[s])
    }
    this.bodyMat = firstMaterial(requireChild(root, PART.bodyMaterialSource))
    if (this.bodyMat) this.bodyBaseColor = this.bodyMat.mainPass.baseColor

    this.disconnect = requireChild(root, PART.disconnect)
    this.disconnectLever = requireChild(root, PART.disconnectLever)
    this.disconnectLock = requireChild(root, PART.disconnectLock)
    this.ballValve = requireChild(root, PART.ballValve)
    this.ballValveHandle = requireChild(root, PART.ballValveHandle)
    this.ballValveLock = requireChild(root, PART.ballValveLock)
    this.bleedValve = requireChild(root, PART.bleedValve)
    this.bleedKnob = requireChild(root, PART.bleedKnob)
    this.block = requireChild(root, PART.safetyBlock)
    this.blockSlot = requireChild(root, PART.blockSlot)
    this.blockHome = this.block.getTransform().getLocalPosition()
    this.leverRest = this.disconnectLever.getTransform().getLocalRotation()
    this.handleRest = this.ballValveHandle.getTransform().getLocalRotation()
    this.knobRest = this.bleedKnob.getTransform().getLocalRotation()

    this.iDisconnect = makeInteractable(this.disconnect, new vec3(16, 30, 24), this.debugColliders)
    this.iBallValve = makeInteractable(this.ballValve, new vec3(18, 22, 16), this.debugColliders)
    this.iBleed = makeInteractable(this.bleedValve, new vec3(14, 12, 16), this.debugColliders)
    this.iBlock = makeInteractable(this.block, new vec3(17, 32, 17), this.debugColliders)
    this.blockManip = this.block.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation
    this.blockManip.setCanRotate(false)
    this.blockManip.setCanScale(false)
    this.blockManip.setCanTranslate(true)

    this.iDisconnect.onTriggerEnd.add(() => this.onDisconnect())
    this.iBallValve.onTriggerEnd.add(() => this.onBallValve())
    this.iBleed.onTriggerEnd.add(() => this.onBleed())
    this.blockManip.onManipulationEnd.add(() => this.onBlockReleased())
    this.controlUI.onStop.add(() => this.onStopPressed())
    this.controlUI.onTryStart.add(() => this.onTryStartPressed())

    this.cameraObject = this.findCamera()
    if (this.labelsUI) {
      if (this.cameraObject) this.labelsUI.setCamera(this.cameraObject)
      this.labelsUI.registerLabel("power", requireChild(root, PART.labelPower), LABEL_TEXT.power)
      this.labelsUI.registerLabel("pressure", requireChild(root, PART.labelPressure), LABEL_TEXT.pressure)
      this.labelsUI.registerLabel("gravity", requireChild(root, PART.labelGravity), LABEL_TEXT.gravity)
    }
    if (this.autoPlace) this.placeInFrontOfUser()
    this.ready = true
    this.resetSimulation()
    print("[ZeroState] ready: press running, pinch STOP to begin.")
  }

  // ---------- public API (used by LEAF scenarios and future controllers) ----------

  /** Restore the running machine: all energy live, locks hidden, block on its bracket. */
  resetSimulation(): void {
    if (!this.ready) return
    this.state.reset()
    this.tweens = []
    this.flashUntil = -1
    this.lastFlashed = []
    this.disconnectLever.getTransform().setLocalRotation(this.leverRest)
    this.ballValveHandle.getTransform().setLocalRotation(this.handleRest)
    this.bleedKnob.getTransform().setLocalRotation(this.knobRest)
    this.disconnectLock.enabled = false
    this.ballValveLock.enabled = false
    this.block.getTransform().setLocalPosition(this.blockHome)
    this.blockSnapped = false
    if (this.bodyMat) this.bodyMat.mainPass.baseColor = this.bodyBaseColor
    this.controlUI.hideFinalMessage()
    this.controlUI.setStopActive(true)
    this.controlUI.setTryStartActive(false)
    if (this.audio) {
      this.audio.stopAll()
      this.audio.startHum()
    }
    this.refresh()
  }

  getPhase(): string {
    return this.state.getPhase()
  }
  getSourceState(source: EnergySource): string {
    return this.state.getSource(source)
  }
  getLineColor(source: EnergySource): LineColor {
    return this.state.lineColor(source)
  }
  /** Rendered line colour (material baseColor), for checks against the logical colour. */
  getLineMaterialColor(source: EnergySource): vec4 | null {
    const m = this.lineMats[source]
    return m ? m.mainPass.baseColor : null
  }
  isLineVisible(source: EnergySource): boolean {
    return this.lineGroups[source].enabled
  }
  isLockVisible(source: "power" | "pressure"): boolean {
    return source === "power" ? this.disconnectLock.enabled : this.ballValveLock.enabled
  }
  isMotorHumPlaying(): boolean {
    return !!this.audio && this.audio.isPlaying("hum")
  }
  isAlarmPlaying(): boolean {
    return !!this.audio && this.audio.isPlaying("alarm")
  }
  isFlashing(): boolean {
    return this.time < this.flashUntil
  }
  getLastFlashedSources(): string[] {
    return this.lastFlashed.slice()
  }
  isBlockSnapped(): boolean {
    return this.blockSnapped
  }
  isMachineGreen(): boolean {
    if (!this.bodyMat) return false
    const c = this.bodyMat.mainPass.baseColor
    return c.y > 0.8 && c.x < 0.5
  }
  isFinalMessageVisible(): boolean {
    return this.controlUI.isFinalMessageVisible()
  }
  getBlockWorldPosition(): vec3 {
    return this.block.getTransform().getWorldPosition()
  }
  getSlotWorldPosition(): vec3 {
    return this.blockSlot.getTransform().getWorldPosition()
  }

  /**
   * Automation hook (LEAF): put the safety block at a world position and apply the normal release rule
   * (snaps within snapDistanceCm of the slot, otherwise stays where it was dropped).
   */
  dropBlockAt(worldPos: vec3): void {
    if (this.blockSnapped || this.state.getPhase() !== "stopped") return
    this.block.getTransform().setWorldPosition(worldPos)
    this.onBlockReleased()
  }

  // ---------- interactions ----------

  private onStopPressed(): void {
    if (!this.state.stop()) return
    if (this.audio) {
      this.audio.stopHum()
      this.audio.startPulse()
    }
    this.controlUI.setStopActive(false)
    this.controlUI.setTryStartActive(true)
    this.refresh()
  }

  private onDisconnect(): void {
    if (!this.state.lockDisconnect()) return
    this.rotate(this.disconnectLever, this.leverRest, quat.angleAxis(Math.PI, vec3.right()), 0.35)
    this.disconnectLock.enabled = true
    if (this.audio) this.audio.playClunk()
    this.refresh()
  }

  private onBallValve(): void {
    if (!this.state.closeBallValve()) return
    this.rotate(this.ballValveHandle, this.handleRest, quat.angleAxis(Math.PI / 2, vec3.forward()), 0.3)
    this.ballValveLock.enabled = true
    if (this.audio) this.audio.playClunk()
    this.refresh()
  }

  private onBleed(): void {
    if (!this.state.bleed()) return
    this.rotate(this.bleedKnob, this.knobRest, quat.angleAxis(-Math.PI, vec3.forward()), 0.6)
    if (this.audio) this.audio.playHiss()
    this.refresh()
  }

  private onBlockReleased(): void {
    if (this.blockSnapped) return
    const slot = this.blockSlot.getTransform().getWorldPosition()
    const pos = this.block.getTransform().getWorldPosition()
    if (pos.distance(slot) > this.snapDistanceCm) return // stays where it was dropped
    if (!this.state.blockRam()) return
    this.block.getTransform().setWorldPosition(slot)
    this.block.getTransform().setWorldRotation(this.blockSlot.getTransform().getWorldRotation())
    this.blockSnapped = true
    this.blockManip.enabled = false
    if (this.audio) this.audio.playThud()
    this.refresh()
  }

  private onTryStartPressed(): void {
    const result = this.state.tryStart()
    if (result.accepted) {
      if (this.audio) this.audio.stopPulse()
      this.controlUI.setTryStartActive(false)
      this.controlUI.showFinalMessage()
      if (this.bodyMat) this.bodyMat.mainPass.baseColor = this.verifiedColor
      this.refresh()
      return
    }
    if (result.liveSources.length === 0) return // not stopped yet
    this.lastFlashed = result.liveSources
    this.flashUntil = this.time + this.flashSeconds
    if (this.audio) this.audio.playAlarm()
  }

  // ---------- visuals ----------

  private refresh(): void {
    const phase = this.state.getPhase()
    for (const s of ENERGY_SOURCES) {
      const color = this.state.lineColor(s)
      this.lineGroups[s].enabled = color !== "hidden"
      this.applyLineColor(s, color, 1)
    }
    const stopped = phase === "stopped"
    this.iDisconnect.enabled = stopped && this.state.getSource("power") === "live"
    this.iBallValve.enabled = stopped && this.state.getSource("pressure") === "live"
    this.iBleed.enabled = stopped && this.state.getSource("pressure") !== "safe"
    this.iBlock.enabled = stopped && !this.blockSnapped
    this.blockManip.enabled = stopped && !this.blockSnapped
    if (this.labelsUI) {
      this.labelsUI.setEnergyPresent("power", phase !== "complete" && this.state.getSource("power") !== "safe")
      this.labelsUI.setEnergyPresent("pressure", phase !== "complete" && this.state.getSource("pressure") !== "safe")
      this.labelsUI.setEnergyPresent("gravity", phase !== "complete" && this.state.getSource("gravity") !== "safe")
      this.labelsUI.setLabelText(
        "pressure",
        this.state.getSource("pressure") === "trapped" ? "2400 psi trapped" : LABEL_TEXT.pressure
      )
    }
  }

  private applyLineColor(s: EnergySource, color: LineColor, intensity: number): void {
    const m = this.lineMats[s]
    if (!m) return
    let c = this.safeColor
    if (color === "red") c = this.liveColor
    else if (color === "amber") c = this.trappedColor
    else if (color === "green") c = this.verifiedColor
    m.mainPass.baseColor = new vec4(c.x * intensity, c.y * intensity, c.z * intensity, 1)
  }

  private onUpdate(): void {
    if (!this.ready) return
    const dt = getDeltaTime()
    this.time += dt
    if (!this.placedAfterTracking && this.time > 0.5) {
      // The device pose can settle a few frames after start; place once more on the settled pose.
      this.placedAfterTracking = true
      if (this.autoPlace && this.state.getPhase() === "running") this.placeInFrontOfUser()
    }
    this.updateTweens(dt)
    if (this.state.getPhase() !== "stopped") return
    const flashing = this.isFlashing()
    for (const s of ENERGY_SOURCES) {
      const color = this.state.lineColor(s)
      if (color !== "red" && color !== "amber") continue
      let k = 0.65 + 0.35 * Math.sin(this.time * 4.0) // slow pulse while energy remains
      if (flashing && this.lastFlashed.indexOf(s) >= 0) {
        // Early Try start: the live line flashes red, fast.
        this.applyLineColor(s, "red", Math.floor(this.time * 8) % 2 === 0 ? 1.0 : 0.15)
        continue
      }
      this.applyLineColor(s, color, k)
    }
  }

  private rotate(obj: SceneObject, from: quat, delta: quat, duration: number): void {
    const t = obj.getTransform()
    this.tweens.push({t, from, to: from.multiply(delta), elapsed: 0, duration})
  }

  private updateTweens(dt: number): void {
    this.tweens = this.tweens.filter((tw) => {
      tw.elapsed += dt
      const k = Math.min(1, tw.elapsed / tw.duration)
      const e = k * k * (3 - 2 * k)
      tw.t.setLocalRotation(quat.slerp(tw.from, tw.to, e))
      return k < 1
    })
  }

  // ---------- setup helpers ----------

  private placeInFrontOfUser(): void {
    if (!this.cameraObject) return
    const cam = this.cameraObject.getTransform()
    const pos = cam.getWorldPosition()
    const look = cam.getWorldRotation().multiplyVec3(new vec3(0, 0, -1)) // cameras look along local -Z
    let fwd = new vec3(look.x, 0, look.z)
    if (fwd.length < 0.001) fwd = new vec3(0, 0, -1)
    fwd = fwd.normalize()
    const target = pos.add(fwd.uniformScale(this.placeDistanceCm))
    const t = this.machineRoot.getTransform()
    t.setWorldPosition(new vec3(target.x, pos.y - this.eyeHeightCm, target.z))
    // Machine front (+Z) faces the user.
    t.setWorldRotation(quat.angleAxis(Math.atan2(-fwd.x, -fwd.z), vec3.up()))
    print(`[ZeroState] placed press at ${t.getWorldPosition()} (camera ${pos}, look ${look})`)
  }

  private findCamera(): SceneObject | null {
    const count = global.scene.getRootObjectsCount()
    for (let i = 0; i < count; i++) {
      const found = this.findWithComponent(global.scene.getRootObject(i), "Component.Camera")
      if (found) return found
    }
    return null
  }

  private findWithComponent(obj: SceneObject, type: string): SceneObject | null {
    if (obj.getComponent(type as any)) return obj
    for (let i = 0; i < obj.getChildrenCount(); i++) {
      const f = this.findWithComponent(obj.getChild(i), type)
      if (f) return f
    }
    return null
  }

  private findScript<T extends BaseScriptComponent>(obj: SceneObject, typeName: TypeName<T>): T | undefined {
    const direct = obj.getComponent(typeName) as T
    if (direct) return direct
    for (let i = 0; i < obj.getChildrenCount(); i++) {
      const f = this.findScript(obj.getChild(i), typeName)
      if (f) return f
    }
    return undefined
  }
}
