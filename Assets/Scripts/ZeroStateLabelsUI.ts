/**
 * ZeroStateLabelsUI — one short world-space label per energy part ("480 V live" ...).
 * A label is shown only while its energy is present AND the user is within showDistanceCm of it.
 * Labels turn (yaw only) to face the user so they stay readable while walking around the press.
 * Exposes: registerLabel, setLabelText, setEnergyPresent. Passive view; holds no training state.
 * Attach to an authored SceneObject; label anchors are authored empties next to each part.
 */
import {createChildSceneObjectWithParentLayer} from "UIKit.lspkg/Scripts/Utility/SceneUtilities"

type LabelEntry = {root: SceneObject; text: Text; anchor: SceneObject; energyPresent: boolean}

@component
export class ZeroStateLabelsUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateLabelsUI – proximity energy labels</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Labels appear when the user is within this horizontal distance of the part, in cm")
  @widget(new SliderWidget(50, 300, 5))
  showDistanceCm: number = 120

  @input
  @hint("Text size of each label (font size)")
  @widget(new SliderWidget(30, 160, 2))
  labelTextSize: number = 110

  @input("vec4", "{1.0, 0.8, 0.72, 1.0}")
  @hint("Label colour (keep it light: black renders transparent on Specs)")
  @widget(new ColorWidget())
  labelColor: vec4 = new vec4(1.0, 0.8, 0.72, 1.0)
  @ui.group_end

  private labels: Record<string, LabelEntry> = {}
  private cameraTransform: Transform | null = null

  onAwake(): void {
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  setCamera(cameraObject: SceneObject): void {
    this.cameraTransform = cameraObject.getTransform()
  }

  registerLabel(key: string, anchor: SceneObject, value: string): void {
    const root = createChildSceneObjectWithParentLayer("Label_" + key, anchor)
    const text = root.createComponent("Component.Text") as Text
    text.text = value
    text.size = this.labelTextSize
    text.depthTest = true
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.textFill.color = this.labelColor
    root.enabled = false
    this.labels[key] = {root, text, anchor, energyPresent: true}
  }

  setLabelText(key: string, value: string): void {
    const l = this.labels[key]
    if (l) l.text.text = value
  }

  setEnergyPresent(key: string, present: boolean): void {
    const l = this.labels[key]
    if (l) l.energyPresent = present
  }

  isLabelVisible(key: string): boolean {
    const l = this.labels[key]
    return !!l && l.root.enabled
  }

  getLabelText(key: string): string {
    const l = this.labels[key]
    return l ? l.text.text : ""
  }

  private onUpdate(): void {
    if (!this.cameraTransform) return
    const cam = this.cameraTransform.getWorldPosition()
    for (const key in this.labels) {
      const l = this.labels[key]
      const p = l.anchor.getTransform().getWorldPosition()
      const dx = cam.x - p.x
      const dz = cam.z - p.z
      const near = Math.sqrt(dx * dx + dz * dz) <= this.showDistanceCm
      const show = near && l.energyPresent
      if (l.root.enabled !== show) l.root.enabled = show
      if (show) {
        // Yaw-only billboard: text front (+Z) faces the user.
        l.root.getTransform().setWorldRotation(quat.angleAxis(Math.atan2(dx, dz), vec3.up()))
      }
    }
  }
}
