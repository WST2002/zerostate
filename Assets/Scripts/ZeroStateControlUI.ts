/**
 * ZeroStateControlUI — the press control box face: big STOP (later RESET) and Try start buttons (UIKit Button),
 * the "Still live" status line (left of the box, over the ram, between the ram and the crown beam) and the final
 * "Zero energy verified" message (above and left of the box, above the crown). Passive view.
 * Emits: onStop (also fired by the RESET face), onTryStart.
 * Exposes: setStopActive, setTryStartActive, setResetMode, showStatus/hideStatus, showFinalMessage/hideFinalMessage.
 * Must not: hold training state or decide outcomes; ZeroStateMain owns that.
 * Attach to an authored SceneObject on the control box front face (local +Z points at the user).
 * Buttons use the Ghost style (no dark fill): the bright face colour comes from the authored discs
 * behind them (StopRing red, TryStartRing light), because dark fills vanish on the additive display.
 * Each button is centred on its disc; an inactive button gets a dim (not black) disc face, while its caption only
 * dims slightly (captionDim) so it stays readable.
 */
import Event from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {createChildSceneObjectWithParentLayer} from "UIKit.lspkg/Scripts/Utility/SceneUtilities"
import {findChild} from "./ZeroStateSceneContracts"

type Face = {material: Material | null; base: vec4}

const CAPTION_COLOR = new vec4(1, 0.95, 0.92, 1)

@component
export class ZeroStateControlUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateControlUI – control box buttons</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Disc behind the STOP button (its colour is the button face). Found as StopRing next to this object when empty")
  @allowUndefined
  stopFace: SceneObject

  @input
  @hint("Disc behind the Try start button. Found as TryStartRing next to this object when empty")
  @allowUndefined
  tryStartFace: SceneObject
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Diameter of the STOP and Try start buttons, in cm")
  @widget(new SliderWidget(4, 14, 0.5))
  buttonDiameterCm: number = 8

  @input
  @hint("Distance between the two button centres, in cm (used only when the face discs are missing)")
  @widget(new SliderWidget(8, 30, 0.5))
  buttonSpacingCm: number = 18

  @input
  @hint("Stack STOP above Try start (narrow control box) instead of side by side")
  stackVertically: boolean = true

  @input
  @hint("Text size of the button captions (font size)")
  @widget(new SliderWidget(40, 160, 2))
  captionSize: number = 90

  @input
  @hint("Caption above the STOP button")
  stopLabel: string = "STOP"

  @input
  @hint("Caption of the top button after zero energy is verified")
  resetLabel: string = "RESET"

  @input
  @hint("Caption above the Try start button")
  tryStartLabel: string = "TRY START"

  @input
  @hint("Brightness of an inactive button face (0-1 of the normal colour; keep it visible on the additive display)")
  @widget(new SliderWidget(0.05, 1, 0.05))
  inactiveFaceDim: number = 0.45

  @input
  @hint("Brightness of an inactive button caption (0-1 of the normal colour; higher than the face so it stays readable)")
  @widget(new SliderWidget(0.05, 1, 0.05))
  captionDim: number = 0.75

  @input("vec4", "{0.9, 0.96, 0.92, 1.0}")
  @hint("Face colour of the RESET button (light: the display is additive)")
  @widget(new ColorWidget())
  resetFaceColor: vec4 = new vec4(0.9, 0.96, 0.92, 1.0)

  @input
  @hint("Status line position relative to this object, in cm (over the ram, left of the control box, between the ram and the crown)")
  statusOffset: vec3 = new vec3(-29, 29.5, -37.2)

  @input
  @hint("Text size of the status line (font size)")
  @widget(new SliderWidget(30, 160, 2))
  statusSize: number = 110

  @input("vec4", "{1.0, 0.85, 0.8, 1.0}")
  @hint("Colour of the status line (keep it light)")
  @widget(new ColorWidget())
  statusColor: vec4 = new vec4(1.0, 0.85, 0.8, 1.0)

  @input
  @hint("Final message shown after a successful Try start (a line break starts a new line)")
  finalMessage: string = "Zero energy verified\nTraining simulation"

  @input("vec4", "{0.9, 1.0, 0.9, 1.0}")
  @hint("Colour of the final message (keep it light: the display is additive)")
  @widget(new ColorWidget())
  finalMessageColor: vec4 = new vec4(0.9, 1.0, 0.9, 1.0)

  @input
  @hint("Final message position relative to this object, in cm (centred over the press, in clear air above the crown and cylinder)")
  finalMessageOffset: vec3 = new vec3(-35, 64, 0)

  @input
  @hint("Text size of the final message (font size)")
  @widget(new SliderWidget(30, 240, 2))
  finalMessageSize: number = 120
  @ui.group_end

  readonly onStop = new Event<void>()
  readonly onTryStart = new Event<void>()

  private stopButton: Button
  private tryStartButton: Button
  private stopCaption: Text
  private tryCaption: Text
  private stopFaceLook: Face
  private tryFaceLook: Face
  private statusObject: SceneObject
  private statusText: Text
  private finalMessageObject: SceneObject
  private stopActive = true
  private tryActive = false
  private resetMode = false
  private built = false

  onAwake(): void {
    this.build()
  }

  private build(): void {
    if (this.built) return
    this.built = true
    const root = this.getSceneObject()
    const parent = root.getParent()
    this.stopFace = this.stopFace ?? (parent ? findChild(parent, "StopRing") : null)
    this.tryStartFace = this.tryStartFace ?? (parent ? findChild(parent, "TryStartRing") : null)
    this.stopFaceLook = this.ownFace(this.stopFace)
    this.tryFaceLook = this.ownFace(this.tryStartFace)

    const half = this.buttonSpacingCm / 2
    const stopPos = this.facePosition(this.stopFace, this.stackVertically ? new vec3(0, half, 0) : new vec3(-half, 0, 0))
    const tryPos = this.facePosition(this.tryStartFace, this.stackVertically ? new vec3(0, -half, 0) : new vec3(half, 0, 0))
    this.stopButton = this.makeButton(root, "StopButton", stopPos, () => this.onStop.invoke())
    this.tryStartButton = this.makeButton(root, "TryStartButton", tryPos, () => this.onTryStart.invoke())
    const caption = new vec3(0, this.buttonDiameterCm / 2 + 2.6, 0.2)
    this.stopCaption = this.makeText(root, "StopCaption", this.stopLabel, stopPos.add(caption), this.captionSize, CAPTION_COLOR)
      .getComponent("Component.Text") as Text
    this.tryCaption = this.makeText(root, "TryStartCaption", this.tryStartLabel, tryPos.add(caption), this.captionSize, CAPTION_COLOR)
      .getComponent("Component.Text") as Text
    this.statusObject = this.makeText(root, "StatusLine", "", this.statusOffset, this.statusSize, this.statusColor)
    this.statusText = this.statusObject.getComponent("Component.Text") as Text
    this.statusObject.enabled = false
    this.finalMessageObject = this.makeText(
      root,
      "FinalMessage",
      this.finalMessage,
      this.finalMessageOffset,
      this.finalMessageSize,
      this.finalMessageColor
    )
    this.finalMessageObject.enabled = false
    this.applyFaces()
  }

  /** Give the disc its own material copy so dimming it does not tint other parts sharing the material. */
  private ownFace(face: SceneObject | null): Face {
    const rmv = face ? (face.getComponent("Component.RenderMeshVisual") as RenderMeshVisual) : null
    if (!rmv || !rmv.mainMaterial) return {material: null, base: new vec4(1, 1, 1, 1)}
    const material = rmv.mainMaterial.clone()
    rmv.mainMaterial = material
    return {material, base: material.mainPass.baseColor}
  }

  /** Button centre in this object's local space: the disc centre, just in front of the disc face. */
  private facePosition(face: SceneObject | null, fallback: vec3): vec3 {
    if (!face) return fallback
    const inv = this.getSceneObject().getTransform().getInvertedWorldTransform()
    const p = inv.multiplyPoint(face.getTransform().getWorldPosition())
    return new vec3(p.x, p.y, 0)
  }

  private makeButton(parent: SceneObject, name: string, pos: vec3, onUp: () => void): Button {
    const obj = createChildSceneObjectWithParentLayer(name, parent)
    obj.getTransform().setLocalPosition(pos)
    const button = obj.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Round", style: "Ghost"})
    button.size = new vec3(this.buttonDiameterCm, this.buttonDiameterCm, 1)
    button.initialize()
    button.onTriggerUp.add(onUp)
    return button
  }

  private makeText(parent: SceneObject, name: string, value: string, pos: vec3, size: number, color: vec4): SceneObject {
    const obj = createChildSceneObjectWithParentLayer(name, parent)
    obj.getTransform().setLocalPosition(pos)
    const text = obj.createComponent("Component.Text") as Text
    text.text = value
    text.size = size
    text.depthTest = true
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.textFill.color = color
    return obj
  }

  private tint(face: Face, color: vec4): void {
    if (face.material) face.material.mainPass.baseColor = color
  }

  private dim(c: vec4, k: number): vec4 {
    return new vec4(c.x * k, c.y * k, c.z * k, c.w)
  }

  private applyFaces(): void {
    const stopColor = this.resetMode ? this.resetFaceColor : this.stopFaceLook.base
    const face = this.inactiveFaceDim
    this.tint(this.stopFaceLook, this.stopActive ? stopColor : this.dim(stopColor, face))
    this.tint(this.tryFaceLook, this.tryActive ? this.tryFaceLook.base : this.dim(this.tryFaceLook.base, face))
    this.stopCaption.text = this.resetMode ? this.resetLabel : this.stopLabel
    this.stopCaption.textFill.color = this.stopActive ? CAPTION_COLOR : this.dim(CAPTION_COLOR, this.captionDim)
    this.tryCaption.textFill.color = this.tryActive ? CAPTION_COLOR : this.dim(CAPTION_COLOR, this.captionDim)
  }

  setStopActive(active: boolean): void {
    this.build()
    this.stopActive = active
    this.stopButton.inactive = !active
    this.applyFaces()
  }

  setTryStartActive(active: boolean): void {
    this.build()
    this.tryActive = active
    this.tryStartButton.inactive = !active
    this.applyFaces()
  }

  /** Top button shows RESET (light face) instead of STOP. It still fires onStop. */
  setResetMode(reset: boolean): void {
    this.build()
    this.resetMode = reset
    this.applyFaces()
  }

  getTopCaption(): string {
    return this.built ? this.stopCaption.text : ""
  }

  isTopButtonActive(): boolean {
    return this.built && !this.stopButton.inactive
  }

  isTryStartActive(): boolean {
    return this.built && !this.tryStartButton.inactive
  }

  showStatus(value: string): void {
    this.build()
    this.statusText.text = value
    this.statusObject.enabled = true
  }

  hideStatus(): void {
    this.build()
    this.statusObject.enabled = false
  }

  getStatus(): string {
    return this.built && this.statusObject.enabled ? this.statusText.text : ""
  }

  showFinalMessage(): void {
    this.build()
    this.finalMessageObject.enabled = true
  }

  hideFinalMessage(): void {
    this.build()
    this.finalMessageObject.enabled = false
  }

  isFinalMessageVisible(): boolean {
    return this.built && this.finalMessageObject.enabled
  }
}
