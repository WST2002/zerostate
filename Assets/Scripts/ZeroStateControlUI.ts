/**
 * ZeroStateControlUI — the press control box face: big STOP and Try start buttons (UIKit Button)
 * plus the final "Zero energy verified" message. Passive view.
 * Emits: onStop, onTryStart. Exposes: setStopActive, setTryStartActive, showFinalMessage, hideFinalMessage.
 * Must not: hold training state or decide outcomes; ZeroStateMain owns that.
 * Attach to an authored SceneObject on the control box front face (local +Z points at the user).
 * Buttons use the Ghost style (no dark fill): the bright face colour comes from the authored discs
 * behind them (StopRing red, TryStartRing light), because dark fills vanish on the additive display.
 */
import Event from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {createChildSceneObjectWithParentLayer} from "UIKit.lspkg/Scripts/Utility/SceneUtilities"

@component
export class ZeroStateControlUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateControlUI – control box buttons</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Diameter of the STOP and Try start buttons, in cm")
  @widget(new SliderWidget(4, 14, 0.5))
  buttonDiameterCm: number = 8

  @input
  @hint("Distance between the two button centres, in cm")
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
  @hint("Caption above the Try start button")
  tryStartLabel: string = "TRY START"

  @input
  @hint("Final message shown after a successful Try start (a line break starts a new line)")
  finalMessage: string = "Zero energy verified\nTraining simulation"

  @input("vec4", "{0.9, 1.0, 0.9, 1.0}")
  @hint("Colour of the final message (keep it light: the display is additive)")
  @widget(new ColorWidget())
  finalMessageColor: vec4 = new vec4(0.9, 1.0, 0.9, 1.0)

  @input
  @hint("Final message position relative to this object, in cm (above and left of the control box by default, so it stays in view)")
  finalMessageOffset: vec3 = new vec3(-12, 44, 0)

  @input
  @hint("Text size of the final message (font size)")
  @widget(new SliderWidget(30, 240, 2))
  finalMessageSize: number = 140
  @ui.group_end

  readonly onStop = new Event<void>()
  readonly onTryStart = new Event<void>()

  private stopButton: Button
  private tryStartButton: Button
  private finalMessageObject: SceneObject
  private built = false

  onAwake(): void {
    this.build()
  }

  private build(): void {
    if (this.built) return
    this.built = true
    const root = this.getSceneObject()
    const half = this.buttonSpacingCm / 2
    const stopPos = this.stackVertically ? new vec3(0, half, 0) : new vec3(-half, 0, 0)
    const tryPos = this.stackVertically ? new vec3(0, -half, 0) : new vec3(half, 0, 0)
    this.stopButton = this.makeButton(root, "StopButton", stopPos, "Ghost", () => this.onStop.invoke())
    this.tryStartButton = this.makeButton(root, "TryStartButton", tryPos, "Ghost", () => this.onTryStart.invoke())
    const caption = new vec3(0, this.buttonDiameterCm / 2 + 2.6, 0.2)
    const captionColor = new vec4(1, 0.95, 0.92, 1)
    this.makeText(root, "StopCaption", this.stopLabel, stopPos.add(caption), this.captionSize, captionColor)
    this.makeText(root, "TryStartCaption", this.tryStartLabel, tryPos.add(caption), this.captionSize, captionColor)
    this.finalMessageObject = this.makeText(
      root,
      "FinalMessage",
      this.finalMessage,
      this.finalMessageOffset,
      this.finalMessageSize,
      this.finalMessageColor
    )
    this.finalMessageObject.enabled = false
  }

  private makeButton(parent: SceneObject, name: string, pos: vec3, style: string, onUp: () => void): Button {
    const obj = createChildSceneObjectWithParentLayer(name, parent)
    obj.getTransform().setLocalPosition(pos)
    const button = obj.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Round", style})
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

  setStopActive(active: boolean): void {
    this.build()
    this.stopButton.inactive = !active
  }

  setTryStartActive(active: boolean): void {
    this.build()
    this.tryStartButton.inactive = !active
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
