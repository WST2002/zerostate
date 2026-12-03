/**
 * ZeroStateMain — orchestrates the lockout/tagout trainer on the authored hydraulic press.
 * Owns: wiring between ZeroStateState (logic), the authored machine parts, ZeroStateControlUI,
 * ZeroStateLabelsUI and ZeroStateAudioController; energy-line colours, wrong-order feedback,
 * short part animations (lever, handle, knob, block return, ram settle), the all-green success look,
 * RESET, and placement of the press 2.0 m in front of the user at start.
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

type Tween = {elapsed: number; duration: number; apply: (e: number) => void; onDone?: () => void; tag?: string}
type TintedMaterial = {material: Material; base: vec4}
type SlotMarker = {t: Transform; base: vec3}

const LABEL_TEXT: Record<EnergySource, string> = {
  power: "480 V live",
  pressure: "2400 psi live",
  gravity: "450 kg suspended",
}
const PRESSURE_TRAPPED_TEXT = "2400 psi trapped"
const BLEED_TOO_EARLY_TEXT = "Close valve first"

/** Body materials that turn green once zero energy is verified (lines, locks, tags and the safety block keep their own). */
const BODY_MATERIALS = ["ZS_Body", "ZS_Steel", "ZS_DarkMetal", "ZS_Yellow"]
/** Solid body meshes a far label must not show through (the open frame beams are not listed on purpose). */
const LABEL_OCCLUDERS = [
  "DisconnectBody",
  "ControlHousing",
  "BallValveBody",
  "HydraulicUnit",
  "HydraulicCylinder",
  "Motor",
  "RamMesh",
  "BlockMesh",
  "WallFeedBox",
]
/** Subtrees that are not machine body: energy lines, locks, slot marker, control discs and UI. */
const NOT_BODY = [
  PART.powerLine,
  PART.pressureLine,
  PART.gravityLine,
  PART.blockSlot,
  PART.disconnectLock,
  PART.ballValveLock,
  "StopRing",
  "TryStartRing",
  "ControlUI",
  "LabelsUI",
]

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
  @hint("Safety block snaps into the slot when released within this HORIZONTAL distance of it, in cm")
  @widget(new SliderWidget(2, 30, 1))
  snapDistanceCm: number = 15

  @input
  @hint("Safety block still snaps when released this far above or below the slot, in cm")
  @widget(new SliderWidget(2, 50, 1))
  snapHeightToleranceCm: number = 25

  @input
  @hint("Seconds the block takes to slide back to its bracket when released away from the slot")
  @widget(new SliderWidget(0.1, 2, 0.05))
  blockReturnSeconds: number = 0.4

  @input
  @hint("Seconds the ram takes to settle onto the snapped block")
  @widget(new SliderWidget(0.1, 2, 0.05))
  ramSettleSeconds: number = 0.4

  @input
  @hint("Seconds the live lines flash after an early Try start (a successful action ends it sooner)")
  @widget(new SliderWidget(0.5, 10, 0.1))
  flashSeconds: number = 5

  @input
  @hint("Seconds the top button ignores pinches (and shows dim) after RESET, so a double pinch cannot press STOP")
  @widget(new SliderWidget(0, 3, 0.1))
  resetLockSeconds: number = 0.8

  @input
  @hint("Seconds of wrong-order feedback (bleed before the ball valve)")
  @widget(new SliderWidget(0.5, 5, 0.1))
  wrongOrderSeconds: number = 2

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

  @input("vec4", "{1.0, 1.0, 0.55, 1.0}")
  @hint("Slot outline colour while the safety block is held")
  @widget(new ColorWidget())
  slotGlowColor: vec4 = new vec4(1.0, 1.0, 0.55, 1.0)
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
  private bodyMats: TintedMaterial[] = []
  private gravityArrows: SceneObject[] = []

  private disconnect: SceneObject
  private disconnectLever: SceneObject
  private disconnectLock: SceneObject
  private ballValve: SceneObject
  private ballValveHandle: SceneObject
  private ballValveLock: SceneObject
  private bleedValve: SceneObject
  private bleedKnob: SceneObject
  private ram: SceneObject
  private ramRest: vec3
  private ramHalfHeight = 5
  private block: SceneObject
  private blockHalfHeight = 15
  private blockSlot: SceneObject
  private slotMat: Material | null = null
  private slotBaseColor: vec4 = new vec4(1, 1, 1, 1)
  private slotMarkers: SlotMarker[] = []
  private slotGlowing = false
  private blockHome: vec3
  private blockHomeRot: quat
  private blockSnapped = false
  private lastReleasePos: vec3 | null = null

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
  private bleedWarnUntil = -1
  private topLockedUntil = -1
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
    const gl = this.lineGroups.gravity
    for (let i = 0; i < gl.getChildrenCount(); i++) {
      const c = gl.getChild(i)
      if (c.name.indexOf("GravityArrow") === 0 || c.name.indexOf("GravityShaft") === 0) this.gravityArrows.push(c)
    }
    this.collectBodyMaterials(root, {})

    this.disconnect = requireChild(root, PART.disconnect)
    this.disconnectLever = requireChild(root, PART.disconnectLever)
    this.disconnectLock = requireChild(root, PART.disconnectLock)
    this.ballValve = requireChild(root, PART.ballValve)
    this.ballValveHandle = requireChild(root, PART.ballValveHandle)
    this.ballValveLock = requireChild(root, PART.ballValveLock)
    this.bleedValve = requireChild(root, PART.bleedValve)
    this.bleedKnob = requireChild(root, PART.bleedKnob)
    this.ram = requireChild(root, PART.ram)
    this.ramRest = this.ram.getTransform().getLocalPosition()
    this.ramHalfHeight = requireChild(root, PART.ramMesh).getTransform().getLocalScale().y / 2
    this.block = requireChild(root, PART.safetyBlock)
    this.blockHalfHeight = requireChild(root, PART.blockMesh).getTransform().getLocalScale().y / 2
    this.blockSlot = requireChild(root, PART.blockSlot)
    this.slotMat = firstMaterial(this.blockSlot)
    if (this.slotMat) this.slotBaseColor = this.slotMat.mainPass.baseColor
    for (let i = 0; i < this.blockSlot.getChildrenCount(); i++) {
      const t = this.blockSlot.getChild(i).getTransform()
      this.slotMarkers.push({t, base: t.getLocalScale()})
    }
    this.blockHome = this.block.getTransform().getLocalPosition()
    this.blockHomeRot = this.block.getTransform().getLocalRotation()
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
    this.blockManip.onManipulationStart.add(() => this.onBlockGrabbed())
    this.blockManip.onManipulationEnd.add(() => this.onBlockReleased())
    this.controlUI.onStop.add(() => this.onStopPressed())
    this.controlUI.onTryStart.add(() => this.onTryStartPressed())

    this.cameraObject = this.findCamera()
    if (this.labelsUI) {
      if (this.cameraObject) this.labelsUI.setCamera(this.cameraObject)
      this.labelsUI.registerLabel("power", requireChild(root, PART.labelPower), LABEL_TEXT.power)
      this.labelsUI.registerLabel("pressure", requireChild(root, PART.labelPressure), LABEL_TEXT.pressure)
      this.labelsUI.registerLabel("gravity", requireChild(root, PART.labelGravity), LABEL_TEXT.gravity)
      for (const name of LABEL_OCCLUDERS) this.labelsUI.addOccluder(requireChild(root, name))
    }
    if (this.autoPlace) this.placeInFrontOfUser()
    this.ready = true
    this.resetSimulation()
    print("[ZeroState] ready: press running, pinch STOP to begin.")
  }

  // ---------- public API (used by LEAF scenarios and future controllers) ----------

  /** Restore the running machine: all energy live, locks hidden, block on its bracket, ram up, colours restored. */
  resetSimulation(): void {
    if (!this.ready) return
    this.state.reset()
    this.tweens = []
    this.flashUntil = -1
    this.lastFlashed = []
    this.bleedWarnUntil = -1
    this.topLockedUntil = -1
    this.lastReleasePos = null
    this.disconnectLever.getTransform().setLocalRotation(this.leverRest)
    this.ballValveHandle.getTransform().setLocalRotation(this.handleRest)
    this.bleedKnob.getTransform().setLocalRotation(this.knobRest)
    this.disconnectLock.enabled = false
    this.ballValveLock.enabled = false
    this.ram.getTransform().setLocalPosition(this.ramRest)
    this.block.getTransform().setLocalPosition(this.blockHome)
    this.block.getTransform().setLocalRotation(this.blockHomeRot)
    this.blockSnapped = false
    this.setSlotGlow(false)
    this.setBodyGreen(false)
    this.controlUI.hideFinalMessage()
    this.controlUI.hideStatus()
    this.controlUI.setResetMode(false)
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
  /** Times the short wrong-order buzz has started since the Lens began. */
  getBuzzCount(): number {
    return this.audio ? this.audio.getStartCount("buzz") : 0
  }
  isFlashing(): boolean {
    return this.time < this.flashUntil
  }
  /** True while a line flashes for any reason (early Try start, or bleed before the ball valve). */
  isLineFlashing(source: EnergySource): boolean {
    return (this.isFlashing() && this.lastFlashed.indexOf(source) >= 0) || (source === "pressure" && this.isWrongOrderWarning())
  }
  isWrongOrderWarning(): boolean {
    return this.time < this.bleedWarnUntil
  }
  getLastFlashedSources(): string[] {
    return this.lastFlashed.slice()
  }
  getStatusLine(): string {
    return this.controlUI.getStatus()
  }
  getLabelText(source: EnergySource): string {
    return this.labelsUI ? this.labelsUI.getLabelText(source) : ""
  }
  getTopButtonCaption(): string {
    return this.controlUI.getTopCaption()
  }
  isTopButtonActive(): boolean {
    return this.controlUI.isTopButtonActive()
  }
  isTryStartActive(): boolean {
    return this.controlUI.isTryStartActive()
  }
  /** True while the top button ignores pinches right after RESET. */
  isTopButtonLocked(): boolean {
    return this.time < this.topLockedUntil
  }
  isBlockSnapped(): boolean {
    return this.blockSnapped
  }
  isBlockOnBracket(): boolean {
    return this.block.getTransform().getLocalPosition().distance(this.blockHome) < 0.5
  }
  isSlotGlowing(): boolean {
    return this.slotGlowing
  }
  areRamArrowsVisible(): boolean {
    return this.gravityArrows.some((a) => a.enabled) && this.lineGroups.gravity.enabled
  }
  /** Vertical gap between the ram's underside and the top of the safety block, in cm (0 = resting on it). */
  getRamGapCm(): number {
    const ramBottom = this.ram.getTransform().getWorldPosition().y - this.ramHalfHeight
    const blockTop = this.block.getTransform().getWorldPosition().y + this.blockHalfHeight
    return ramBottom - blockTop
  }
  isMachineGreen(): boolean {
    if (this.bodyMats.length === 0) return false
    return this.bodyMats.every((m) => isGreen(m.material.mainPass.baseColor))
  }
  isSlotOutlineGreen(): boolean {
    return !!this.slotMat && isGreen(this.slotMat.mainPass.baseColor)
  }
  isSafetyBlockGreen(): boolean {
    const m = firstMaterial(this.block)
    return !!m && isGreen(m.mainPass.baseColor)
  }
  getBodyMaterialCount(): number {
    return this.bodyMats.length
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
  /** Where the block was when it was last released (before any slide back), or null. */
  getLastReleasePosition(): vec3 | null {
    return this.lastReleasePos
  }

  /**
   * Automation hook (LEAF): put the safety block at a world position and apply the normal release rule
   * (snaps within snapDistanceCm horizontally / snapHeightToleranceCm vertically of the slot, otherwise
   * slides back to its bracket).
   */
  dropBlockAt(worldPos: vec3): void {
    if (this.blockSnapped || this.state.getPhase() !== "stopped") return
    this.cancelTweens("block")
    this.block.getTransform().setWorldPosition(worldPos)
    this.onBlockReleased()
  }

  // ---------- interactions ----------

  private onStopPressed(): void {
    if (this.isTopButtonLocked()) return
    if (this.state.getPhase() === "complete") {
      // The top button reads RESET after zero energy is verified: train again.
      this.resetSimulation()
      // A double pinch on RESET must not press STOP straight away: the top button rests (dim) for a moment.
      this.topLockedUntil = this.time + this.resetLockSeconds
      this.controlUI.setStopActive(false)
      return
    }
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
    this.clearFlash()
    this.rotate(this.disconnectLever, this.leverRest, quat.angleAxis(Math.PI, vec3.right()), 0.35)
    this.disconnectLock.enabled = true
    if (this.audio) this.audio.playClunk()
    this.refresh()
  }

  private onBallValve(): void {
    if (!this.state.closeBallValve()) return
    this.clearFlash()
    this.bleedWarnUntil = -1
    this.rotate(this.ballValveHandle, this.handleRest, quat.angleAxis(Math.PI / 2, vec3.forward()), 0.3)
    this.ballValveLock.enabled = true
    if (this.audio) this.audio.playClunk()
    this.refresh()
  }

  private onBleed(): void {
    if (this.state.getPhase() === "stopped" && this.state.getSource("pressure") === "live") {
      // Wrong order: feedback only, the state does not change.
      this.bleedWarnUntil = this.time + this.wrongOrderSeconds
      if (this.audio) this.audio.playBuzz()
      this.refresh()
      return
    }
    if (!this.state.bleed()) return
    this.clearFlash()
    this.rotate(this.bleedKnob, this.knobRest, quat.angleAxis(-Math.PI / 2, vec3.forward()), 0.5)
    if (this.audio) this.audio.playHiss()
    this.refresh()
  }

  private onBlockGrabbed(): void {
    if (this.blockSnapped) return
    this.cancelTweens("block")
    this.setSlotGlow(true)
  }

  private onBlockReleased(): void {
    this.setSlotGlow(false)
    if (this.blockSnapped) return
    const slot = this.blockSlot.getTransform().getWorldPosition()
    const pos = this.block.getTransform().getWorldPosition()
    this.lastReleasePos = pos
    const dx = pos.x - slot.x
    const dz = pos.z - slot.z
    const horizontal = Math.sqrt(dx * dx + dz * dz)
    const near = horizontal <= this.snapDistanceCm && Math.abs(pos.y - slot.y) <= this.snapHeightToleranceCm
    if (!near || !this.state.blockRam()) {
      this.slideBlockHome()
      return
    }
    this.block.getTransform().setWorldPosition(slot)
    this.block.getTransform().setWorldRotation(this.blockSlot.getTransform().getWorldRotation())
    this.blockSnapped = true
    this.blockManip.enabled = false
    this.clearFlash()
    this.settleRam()
    this.refresh()
  }

  private onTryStartPressed(): void {
    const result = this.state.tryStart()
    if (result.accepted) {
      this.clearFlash()
      this.bleedWarnUntil = -1
      if (this.audio) this.audio.stopPulse()
      this.controlUI.setTryStartActive(false)
      this.controlUI.setResetMode(true)
      this.controlUI.setStopActive(true)
      this.controlUI.showFinalMessage()
      this.setBodyGreen(true)
      // The safety block keeps its own colour; the slot outline under it turns green with the machine.
      if (this.slotMat) this.slotMat.mainPass.baseColor = this.verifiedColor
      this.refresh()
      return
    }
    if (result.liveSources.length === 0) return // not stopped yet
    this.lastFlashed = result.liveSources
    this.flashUntil = this.time + this.flashSeconds
    this.controlUI.showStatus("Still live:\n" + result.liveSources.join(", "))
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
    const arrows = phase === "stopped" && this.state.getSource("gravity") !== "safe"
    for (const a of this.gravityArrows) a.enabled = arrows
    const stopped = phase === "stopped"
    this.iDisconnect.enabled = stopped && this.state.getSource("power") === "live"
    this.iBallValve.enabled = stopped && this.state.getSource("pressure") === "live"
    this.iBleed.enabled = stopped && this.state.getSource("pressure") !== "safe"
    this.iBlock.enabled = stopped && !this.blockSnapped
    this.blockManip.enabled = stopped && !this.blockSnapped
    if (this.labelsUI) {
      // Labels belong to the lockout task: shown after STOP while that energy remains.
      for (const s of ENERGY_SOURCES) this.labelsUI.setEnergyPresent(s, stopped && this.state.getSource(s) !== "safe")
      this.labelsUI.setLabelText("pressure", this.pressureLabelText())
    }
  }

  private pressureLabelText(): string {
    if (this.isWrongOrderWarning()) return BLEED_TOO_EARLY_TEXT
    return this.state.getSource("pressure") === "trapped" ? PRESSURE_TRAPPED_TEXT : LABEL_TEXT.pressure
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

  private clearFlash(): void {
    this.flashUntil = -1
    this.lastFlashed = []
    this.controlUI.hideStatus()
  }

  private setSlotGlow(on: boolean): void {
    this.slotGlowing = on
    if (this.slotMat) this.slotMat.mainPass.baseColor = on ? this.slotGlowColor : this.slotBaseColor
    for (const m of this.slotMarkers) {
      const b = m.base
      // Thin outline bars get thicker while the block is held; their length stays.
      m.t.setLocalScale(on ? new vec3(b.x < 3 ? b.x * 2.5 : b.x, b.y * 2, b.z < 3 ? b.z * 2.5 : b.z) : b)
    }
  }

  private collectBodyMaterials(obj: SceneObject, seen: Record<string, boolean>): void {
    if (NOT_BODY.indexOf(obj.name as any) >= 0) return
    const rmv = obj.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    const m = rmv ? rmv.mainMaterial : null
    if (m && BODY_MATERIALS.indexOf(m.name) >= 0 && !seen[m.name]) {
      seen[m.name] = true
      this.bodyMats.push({material: m, base: m.mainPass.baseColor})
    }
    for (let i = 0; i < obj.getChildrenCount(); i++) this.collectBodyMaterials(obj.getChild(i), seen)
  }

  /** All machine body parts green (darker materials keep a darker green so the shape still reads). */
  private setBodyGreen(on: boolean): void {
    for (const m of this.bodyMats) {
      if (!on) {
        m.material.mainPass.baseColor = m.base
        continue
      }
      const b = m.base
      const lum = 0.3 * b.x + 0.59 * b.y + 0.11 * b.z
      const k = Math.min(1, Math.max(0.6, 0.55 + 0.45 * lum))
      const g = this.verifiedColor
      m.material.mainPass.baseColor = new vec4(g.x * k, g.y * k, g.z * k, b.w)
    }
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
    if (this.topLockedUntil > 0 && this.time >= this.topLockedUntil) {
      this.topLockedUntil = -1
      if (this.state.getPhase() === "running") this.controlUI.setStopActive(true)
    }
    if (this.flashUntil > 0 && this.time >= this.flashUntil) this.clearFlash()
    if (this.bleedWarnUntil > 0 && this.time >= this.bleedWarnUntil) {
      this.bleedWarnUntil = -1
      if (this.labelsUI) this.labelsUI.setLabelText("pressure", this.pressureLabelText())
    }
    if (this.state.getPhase() !== "stopped") return
    for (const s of ENERGY_SOURCES) {
      const color = this.state.lineColor(s)
      if (color !== "red" && color !== "amber") continue
      if (this.isLineFlashing(s)) {
        // Early Try start or wrong order: the line flashes red, fast.
        this.applyLineColor(s, "red", Math.floor(this.time * 8) % 2 === 0 ? 1.0 : 0.15)
        continue
      }
      this.applyLineColor(s, color, 0.65 + 0.35 * Math.sin(this.time * 4.0)) // slow pulse while energy remains
    }
  }

  // ---------- animations ----------

  private ease(k: number): number {
    return k * k * (3 - 2 * k)
  }

  private rotate(obj: SceneObject, from: quat, delta: quat, duration: number): void {
    const t = obj.getTransform()
    const to = from.multiply(delta)
    this.tweens.push({elapsed: 0, duration, apply: (e) => t.setLocalRotation(quat.slerp(from, to, e))})
  }

  private move(obj: SceneObject, to: vec3, duration: number, tag: string, onDone?: () => void): void {
    const t = obj.getTransform()
    const from = t.getLocalPosition()
    this.tweens.push({elapsed: 0, duration, tag, onDone, apply: (e) => t.setLocalPosition(vec3.lerp(from, to, e))})
  }

  private cancelTweens(tag: string): void {
    this.tweens = this.tweens.filter((tw) => tw.tag !== tag)
  }

  private slideBlockHome(): void {
    this.block.getTransform().setLocalRotation(this.blockHomeRot)
    this.move(this.block, this.blockHome, this.blockReturnSeconds, "block")
  }

  /** Lower the ram so it rests on the snapped block, then the thud. */
  private settleRam(): void {
    const gap = this.getRamGapCm()
    const target = this.ramRest.add(new vec3(0, -gap, 0))
    this.move(this.ram, target, this.ramSettleSeconds, "ram", () => {
      if (this.audio) this.audio.playThud()
    })
  }

  private updateTweens(dt: number): void {
    const done: Tween[] = []
    this.tweens = this.tweens.filter((tw) => {
      tw.elapsed += dt
      const k = Math.min(1, tw.elapsed / tw.duration)
      tw.apply(this.ease(k))
      if (k < 1) return true
      done.push(tw)
      return false
    })
    for (const tw of done) if (tw.onDone) tw.onDone()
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

function isGreen(c: vec4): boolean {
  return c.y > 0.5 && c.y > c.x * 1.5 && c.y > c.z * 1.3
}
