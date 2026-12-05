/**
 * ZeroStateLabelsUI — one short world-space label per energy part ("480 V live" ...).
 * A label is shown only while its energy is present AND the user is within showDistanceCm of it AND no solid
 * part (registered occluder box: disconnect, control box, valve body, block ...) blocks the straight line from the
 * user to it, so a far label never shows through a nearer part. The open frame is not an occluder.
 * Labels turn (yaw only) to face the user so they stay readable while walking around the press.
 * Each label has a soft, semi-transparent dark backing so it reads cleanly over light machine parts.
 * Exposes: registerLabel, addOccluder, addPlateOccluder, addBehindOccluder, setLabelText, setEnergyPresent. Passive view; holds no training state.
 * Attach to an authored SceneObject; label anchors are authored empties next to each part.
 */
import {createChildSceneObjectWithParentLayer} from "UIKit.lspkg/Scripts/Utility/SceneUtilities"

/** endGap: cm between the anchor and the text end, towards the viewer's left (0 = text centred on the anchor). */
type LabelEntry = {
  root: SceneObject
  text: Text
  anchor: SceneObject
  energyPresent: boolean
  blocked: boolean
  endGap: number
}
/**
 * onlyFor: label keys this occluder hides (null = every label).
 * inFront: hides them while it is between the user and the label.
 * frontHalfSize: when set, the in-front check runs through a 3 x 3 grid on the label plate (half width, half height
 * in cm) instead of only its centre, so a thin part crossing the plate edge is caught too.
 * whileEnabled: only counts while this SceneObject is enabled in the hierarchy (e.g. arrows that come and go).
 * behindHalfSize: when set, it hides them while it sits behind any part of the label plate (half width, half
 * height in cm) on the line of sight.
 */
type Occluder = {
  t: Transform
  onlyFor: string[] | null
  inFront: boolean
  frontHalfSize: vec2 | null
  whileEnabled: SceneObject | null
  behindHalfSize: vec2 | null
}
/** How far (cm) past a label the line of sight is checked for an occluder behind it. */
const BEHIND_CHECK_CM = 300

@component
export class ZeroStateLabelsUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateLabelsUI – proximity energy labels</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Labels appear when the user is within this horizontal distance of the part, in cm")
  @widget(new SliderWidget(50, 400, 5))
  showDistanceCm: number = 280

  @input
  @hint("Text size of each label (font size)")
  @widget(new SliderWidget(30, 160, 2))
  labelTextSize: number = 110

  @input("vec4", "{1.0, 0.8, 0.72, 1.0}")
  @hint("Label colour (keep it light: black renders transparent on Specs)")
  @widget(new ColorWidget())
  labelColor: vec4 = new vec4(1.0, 0.8, 0.72, 1.0)

  @input("vec4", "{0.05, 0.06, 0.08, 0.55}")
  @hint("Soft backing plate behind each label (dark and semi-transparent; on the additive display it simply fades out)")
  @widget(new ColorWidget())
  backingColor: vec4 = new vec4(0.05, 0.06, 0.08, 0.55)

  @input
  @hint("Hide a label while a registered solid part is between the user and the label")
  hideWhenBlocked: boolean = true

  @input
  @hint("Seconds between line-of-sight checks")
  @widget(new SliderWidget(0.05, 1, 0.05))
  blockCheckSeconds: number = 0.15
  @ui.group_end

  private labels: Record<string, LabelEntry> = {}
  private cameraTransform: Transform | null = null
  private occluders: Occluder[] = []
  private sinceCheck = 0

  onAwake(): void {
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  setCamera(cameraObject: SceneObject): void {
    this.cameraTransform = cameraObject.getTransform()
  }

  /**
   * endGap > 0: the anchor sits inside a thin part (the red feed riser) and the text ends endGap cm to the viewer's
   * left of it, so from every angle the label touches that part instead of floating over its neighbours.
   */
  registerLabel(key: string, anchor: SceneObject, value: string, endGap: number = 0): void {
    const root = createChildSceneObjectWithParentLayer("Label_" + key, anchor)
    const text = root.createComponent("Component.Text") as Text
    text.text = value
    text.size = this.labelTextSize
    text.depthTest = true
    text.horizontalAlignment = endGap > 0 ? HorizontalAlignment.Right : HorizontalAlignment.Center
    // Right-aligned in a layout rect that ends at the label origin, so the text ends exactly there.
    if (endGap > 0) text.layoutRect = Rect.create(-15, 0, -2.25, 2.25)
    text.verticalAlignment = VerticalAlignment.Center
    text.textFill.color = this.labelColor
    text.backgroundSettings.enabled = true
    text.backgroundSettings.fill.color = this.backingColor
    text.backgroundSettings.margins = Rect.create(1.2, 1.2, 0.6, 0.6)
    text.backgroundSettings.cornerRadius = 0.8
    root.enabled = false
    this.labels[key] = {root, text, anchor, energyPresent: true, blocked: false, endGap}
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

  /**
   * A solid part whose mesh is a unit primitive scaled to size (box, or a cylinder treated as its box).
   * onlyFor limits it to some labels (e.g. an invisible box over a part that only one far label must not sit on).
   */
  addOccluder(mesh: SceneObject, onlyFor: string[] | null = null): void {
    this.occluders.push({
      t: mesh.getTransform(),
      onlyFor,
      inFront: true,
      frontHalfSize: null,
      whileEnabled: null,
      behindHalfSize: null
    })
  }

  /**
   * A thin part that can sit in front of part of a label plate (half size in cm): the labels in onlyFor hide while
   * the line of sight to any point of a 3 x 3 grid on their plate passes through it. Counts only while it is enabled.
   */
  addPlateOccluder(mesh: SceneObject, onlyFor: string[], plateHalfSize: vec2): void {
    this.occluders.push({
      t: mesh.getTransform(),
      onlyFor,
      inFront: true,
      frontHalfSize: plateHalfSize,
      whileEnabled: mesh,
      behindHalfSize: null
    })
  }

  /**
   * The labels in onlyFor hide while this box (unit primitive scaled to size) is behind any part of their plate
   * (half size in cm) on the line of sight, so they never sit on it. Being in front of them is not checked here.
   */
  addBehindOccluder(mesh: SceneObject, onlyFor: string[], plateHalfSize: vec2): void {
    this.occluders.push({
      t: mesh.getTransform(),
      onlyFor,
      inFront: false,
      frontHalfSize: null,
      whileEnabled: null,
      behindHalfSize: plateHalfSize
    })
  }

  /**
   * True when the segment from the user to the label passes through an in-front occluder, away from both ends, or
   * when an occluder with behindHalfSize lies on the line of sight past the label plate.
   */
  private isBlocked(key: string, cam: vec3, target: vec3): boolean {
    const length = cam.distance(target)
    if (length < 1) return false
    for (const o of this.occluders) {
      if (o.onlyFor && o.onlyFor.indexOf(key) < 0) continue
      if (o.whileEnabled && !o.whileEnabled.isEnabledInHierarchy) continue
      const inv = o.t.getInvertedWorldTransform()
      if (o.behindHalfSize && isBehindPlate(inv, cam, target, o.behindHalfSize)) return true
      if (!o.inFront) continue
      const points = o.frontHalfSize ? platePoints(cam, target, o.frontHalfSize) : [target]
      for (const p of points) {
        const enter = segmentEntersUnitBox(inv.multiplyPoint(cam), inv.multiplyPoint(p))
        if (enter < 0) continue
        const d = enter * length
        if (d > 25 && length - d > 20) return true
      }
    }
    return false
  }

  private checkLineOfSight(cam: vec3): void {
    for (const key in this.labels) {
      const l = this.labels[key]
      l.blocked = this.isBlocked(key, cam, l.anchor.getTransform().getWorldPosition())
    }
  }

  private onUpdate(): void {
    if (!this.cameraTransform) return
    const cam = this.cameraTransform.getWorldPosition()
    if (this.hideWhenBlocked) {
      this.sinceCheck += getDeltaTime()
      if (this.sinceCheck >= this.blockCheckSeconds) {
        this.sinceCheck = 0
        this.checkLineOfSight(cam)
      }
    }
    for (const key in this.labels) {
      const l = this.labels[key]
      const p = l.anchor.getTransform().getWorldPosition()
      const dx = cam.x - p.x
      const dz = cam.z - p.z
      const near = Math.sqrt(dx * dx + dz * dz) <= this.showDistanceCm
      const show = near && l.energyPresent && !(this.hideWhenBlocked && l.blocked)
      if (l.root.enabled !== show) l.root.enabled = show
      if (show) {
        // Yaw-only billboard: text front (+Z) faces the user.
        const facing = quat.angleAxis(Math.atan2(dx, dz), vec3.up())
        const t = l.root.getTransform()
        t.setWorldRotation(facing)
        if (l.endGap > 0) t.setWorldPosition(p.add(facing.multiplyVec3(new vec3(-l.endGap, 0, 0))))
      }
    }
  }
}

/**
 * True when the line of sight through a 3 x 3 grid on the plate (centre, edge midpoints, corners; yaw-facing plate)
 * hits the box past it, so a box narrower than the plate is not missed between the corners.
 */
function isBehindPlate(inv: mat4, cam: vec3, target: vec3, half: vec2): boolean {
  for (const p of platePoints(cam, target, half)) {
    const beyond = p.add(p.sub(cam).normalize().uniformScale(BEHIND_CHECK_CM))
    if (segmentEntersUnitBox(inv.multiplyPoint(p), inv.multiplyPoint(beyond)) >= 0) return true
  }
  return false
}

/** 3 x 3 grid on a yaw-facing plate centred on target (centre, edge midpoints, corners); empty when cam is above it. */
function platePoints(cam: vec3, target: vec3, half: vec2): vec3[] {
  const flat = new vec3(target.x - cam.x, 0, target.z - cam.z)
  if (flat.length < 1) return []
  const f = flat.normalize()
  const right = new vec3(f.z, 0, -f.x)
  const points: vec3[] = []
  for (const sx of [-1, 0, 1]) {
    for (const sy of [-1, 0, 1]) points.push(target.add(right.uniformScale(sx * half.x)).add(new vec3(0, sy * half.y, 0)))
  }
  return points
}

/** Segment a->b (local space) against the unit box [-0.5, 0.5]^3: entry interpolant in [0, 1], or -1 when it misses. */
function segmentEntersUnitBox(a: vec3, b: vec3): number {
  let tMin = 0
  let tMax = 1
  const from = [a.x, a.y, a.z]
  const to = [b.x, b.y, b.z]
  for (let i = 0; i < 3; i++) {
    const d = to[i] - from[i]
    if (Math.abs(d) < 1e-6) {
      if (from[i] < -0.5 || from[i] > 0.5) return -1
      continue
    }
    let t1 = (-0.5 - from[i]) / d
    let t2 = (0.5 - from[i]) / d
    if (t1 > t2) {
      const tmp = t1
      t1 = t2
      t2 = tmp
    }
    tMin = Math.max(tMin, t1)
    tMax = Math.min(tMax, t2)
    if (tMin > tMax) return -1
  }
  return tMin
}
