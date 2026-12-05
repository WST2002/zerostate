/**
 * ZeroStateLabelsUI — one short world-space label per energy part ("480 V live" ...).
 * A label is shown only while its energy is present AND the user is within showDistanceCm of it AND no nearer part
 * registered as a text occluder (machine bodies, frame beams, wall feed, energy lines) really covers its text, so a
 * far label is never drawn over a nearer part.
 * Labels turn (yaw only) to face the user so they stay readable while walking around the press.
 * Each label has a soft, semi-transparent dark backing so it reads cleanly over light machine parts.
 * Exposes: registerLabel, sightThrough, addOccluder, addTextOccluder, addBehindOccluder, setLabelText, setEnergyPresent. Passive view; holds no training state.
 * Attach to an authored SceneObject; label anchors are authored empties next to each part.
 */
import {createChildSceneObjectWithParentLayer} from "UIKit.lspkg/Scripts/Utility/SceneUtilities"

/**
 * endGap > 0: the text ends endGap cm to the viewer's left of the anchor; endGap < 0: it starts -endGap cm to the
 * viewer's right of it; 0: it is centred on the anchor.
 */
type LabelEntry = {
  root: SceneObject
  text: Text
  anchor: SceneObject
  energyPresent: boolean
  blocked: boolean
  endGap: number
  /** Character box half size (cm) measured for textHalfFor; measured again only when the text changes. */
  textHalf: vec2 | null
  textHalfFor: string
  /** When set, the label slides up or down along its part so the user sees it through this gap (see sightThrough). */
  sight: SightGap | null
}
/**
 * A horizontal gap between nearer parts (e.g. between a column top and the crown beam above it), given in the
 * frame's local space (cm, upright): the plane z = planeZ, the gap's middle at height gapY. While the user stands in
 * front of that plane, the label slides along its part so the line from the eye to its text centre crosses the plane
 * at gapY, so the text stays in the gap at any head height; from behind the plane it sits at its authored height.
 * minRise / maxRise: how far (cm) it may move below / above the authored anchor.
 */
type SightGap = {
  frame: Transform
  planeZ: number
  gapY: number
  minRise: number
  maxRise: number
}
/**
 * Shape of a unit mesh inside [-0.5, 0.5]^3: a box; a cone (apex at local +Y, base radius 0.5 at local -Y); or a
 * cylinder (along local Y, radius 0.5). Round shapes are tested by their true shape, not their box.
 */
export type OccluderShape = "box" | "cone" | "cylinder"
/**
 * onlyFor: label keys this occluder hides (null = every label).
 * inFront: hides them while it is between the user and the label.
 * onText: the in-front check runs through a 9 x 3 grid on the label's text as it is shown now (its real character box,
 * so "trapped" counts wider than "live") instead of only its centre, and hides the label only when at least
 * FRONT_MIN_HITS of those points are covered, so a part that merely touches a corner of the text does not hide it.
 * shape: the unit mesh's shape (see OccluderShape).
 * whileEnabled: only counts while this SceneObject is enabled in the hierarchy (e.g. arrows that come and go).
 * behindHalfSize: when set, it hides them while it sits behind any part of the label plate (half width, half
 * height in cm) on the line of sight.
 */
type Occluder = {
  t: Transform
  onlyFor: string[] | null
  inFront: boolean
  onText: boolean
  shape: OccluderShape
  whileEnabled: SceneObject | null
  behindHalfSize: vec2 | null
}
/** How far (cm) past a label the line of sight is checked for an occluder behind it. */
const BEHIND_CHECK_CM = 300
/** Columns of the in-front grid on a label's text (rows are always 3). */
const FRONT_GRID_COLUMNS = 9
/** Grid points of the text that must be covered before a part in front hides the label. */
const FRONT_MIN_HITS = 2
/** A part closer than this (cm) to the eye never hides a label (the user is reaching into it). */
const NEAR_EYE_CM = 25
/**
 * A part must enter the line of sight at least this far (cm) in front of the text to hide it. Small, because the
 * parts a label belongs to are left out of its occluders instead, so a nearer part just in front of the text counts.
 */
const TEXT_END_GAP_CM = 5
/** The same for a single-point check (the anchor): the part must enter at least this far (cm) in front of it. */
const POINT_END_GAP_CM = 20
/** Samples along the part of a sight line inside a cone's bounding box. */
const CONE_SAMPLES = 24
/** A sliding label starts to follow its gap when the user is this far (cm) in front of the gap plane ... */
const SIGHT_FRONT_FROM_CM = 30
/** ... and follows it fully from this far. */
const SIGHT_FRONT_FULL_CM = 60

@component
export class ZeroStateLabelsUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">ZeroStateLabelsUI – proximity energy labels</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Labels appear when the user is within this horizontal distance of the part, in cm")
  @widget(new SliderWidget(50, 400, 5))
  showDistanceCm: number = 350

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
   * endGap < 0: the same, but the text starts -endGap cm to the viewer's right of the anchor (the pressure riser).
   */
  registerLabel(key: string, anchor: SceneObject, value: string, endGap: number = 0): void {
    const root = createChildSceneObjectWithParentLayer("Label_" + key, anchor)
    const text = root.createComponent("Component.Text") as Text
    text.text = value
    text.size = this.labelTextSize
    text.depthTest = true
    text.horizontalAlignment =
      endGap > 0 ? HorizontalAlignment.Right : endGap < 0 ? HorizontalAlignment.Left : HorizontalAlignment.Center
    // Aligned in a layout rect that ends (or starts) at the label origin, so the text ends (or starts) exactly there.
    if (endGap > 0) text.layoutRect = Rect.create(-15, 0, -2.25, 2.25)
    if (endGap < 0) text.layoutRect = Rect.create(0, 30, -2.25, 2.25)
    text.verticalAlignment = VerticalAlignment.Center
    text.textFill.color = this.labelColor
    text.backgroundSettings.enabled = true
    text.backgroundSettings.fill.color = this.backingColor
    text.backgroundSettings.margins = Rect.create(1.2, 1.2, 0.6, 0.6)
    text.backgroundSettings.cornerRadius = 0.8
    root.enabled = false
    this.labels[key] = {root, text, anchor, energyPresent: true, blocked: false, endGap, textHalf: null, textHalfFor: "", sight: null}
  }

  /**
   * Lets the label slide up or down its part (between minRise and maxRise cm of its authored anchor) so that, seen
   * from in front of the frame plane z = planeZ, its text sits in the gap at height gapY at any head height
   * (frame-local cm).
   */
  sightThrough(key: string, frame: SceneObject, planeZ: number, gapY: number, minRise: number, maxRise: number): void {
    this.labels[key].sight = {frame: frame.getTransform(), planeZ, gapY, minRise, maxRise}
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
   * A box (unit primitive scaled to size) that hides labels while it is between the user and the label's anchor.
   * onlyFor limits it to some labels (e.g. an invisible box over a part that only one far label must not sit on).
   */
  addOccluder(mesh: SceneObject, onlyFor: string[] | null = null): void {
    this.occluders.push({
      t: mesh.getTransform(),
      onlyFor,
      inFront: true,
      onText: false,
      shape: "box",
      whileEnabled: null,
      behindHalfSize: null
    })
  }

  /**
   * A part that can sit in front of part of a label: the labels in onlyFor hide while it really covers their text,
   * i.e. the lines of sight to at least FRONT_MIN_HITS points of a 9 x 3 grid on the text's character box (placed on
   * the text, which for an endGap label lies to one side of its anchor) pass through it. shape: a round unit mesh
   * (cone, cylinder) is tested by its true shape, not its box. Counts only while it is enabled.
   */
  addTextOccluder(mesh: SceneObject, onlyFor: string[], shape: OccluderShape = "box"): void {
    this.occluders.push({
      t: mesh.getTransform(),
      onlyFor,
      inFront: true,
      onText: true,
      shape,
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
      onText: false,
      shape: "box",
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
    let measured = false
    let textHalf: vec2 | null = null
    let textCentre = target
    let textLength = length
    for (const o of this.occluders) {
      if (o.onlyFor && o.onlyFor.indexOf(key) < 0) continue
      if (o.whileEnabled && !o.whileEnabled.isEnabledInHierarchy) continue
      const inv = o.t.getInvertedWorldTransform()
      if (o.behindHalfSize && isBehindPlate(inv, cam, target, o.behindHalfSize)) return true
      if (!o.inFront) continue
      if (o.onText && !measured) {
        textHalf = this.textHalfSize(key)
        textCentre = this.textCentre(key, cam)
        textLength = cam.distance(textCentre)
        measured = true
      }
      const half = o.onText ? textHalf : null
      // Quick reject: every grid point lies within the half diagonal of the text centre, so a part whose bounding
      // sphere is farther than that from the centre line of sight cannot cover any of them.
      if (half && segmentPointDistance(cam, textCentre, o.t.getWorldPosition()) > boundingRadius(o.t) + half.length) continue
      const points = half ? platePoints(cam, textCentre, half, FRONT_GRID_COLUMNS) : [target]
      const needed = half ? FRONT_MIN_HITS : 1
      const along = half ? textLength : length
      const localCam = inv.multiplyPoint(cam)
      let hits = 0
      for (const p of points) {
        const localP = inv.multiplyPoint(p)
        const enter = segmentEntersShape(o.shape, localCam, localP)
        if (enter < 0) continue
        const d = enter * along
        const endGap = half ? TEXT_END_GAP_CM : POINT_END_GAP_CM
        if (d > NEAR_EYE_CM && along - d > endGap && ++hits >= needed) return true
      }
    }
    return false
  }

  /**
   * Half width and height (cm) of the label's characters as shown now, or null before the text has a layout.
   * Measured once per text (getBoundingBox is rate-limited per frame).
   */
  private textHalfSize(key: string): vec2 | null {
    const l = this.labels[key]
    if (l.textHalf && l.textHalfFor === l.text.text) return l.textHalf
    const box = l.text.getBoundingBox()
    const scale = l.root.getTransform().getWorldScale()
    const half = new vec2(((box.right - box.left) / 2) * scale.x, ((box.top - box.bottom) / 2) * scale.y)
    if (half.x <= 0 || half.y <= 0) return null
    l.textHalf = half
    l.textHalfFor = l.text.text
    return half
  }

  private checkLineOfSight(cam: vec3): void {
    for (const key in this.labels) this.labels[key].blocked = this.isBlocked(key, cam, this.labelCentre(key, cam))
  }

  /**
   * Where the label is checked from the user's side (line of sight and distance): the anchor, or for a label that
   * starts at its anchor (endGap < 0) the middle of its text, which sits well to the side of the anchor.
   */
  private labelCentre(key: string, cam: vec3): vec3 {
    const l = this.labels[key]
    const p = this.labelOrigin(key, cam)
    if (l.endGap >= 0) return p
    const half = this.textHalfSize(key)
    if (!half) return p
    return p.add(yawFacing(cam, p).multiplyVec3(new vec3(-l.endGap + half.x, 0, 0)))
  }

  /**
   * The middle of the label's text as shown now: the anchor for a centred label; for a label that ends at its anchor
   * (endGap > 0) the text lies to the viewer's left of it, for one that starts there (endGap < 0) to the right.
   */
  private textCentre(key: string, cam: vec3): vec3 {
    const l = this.labels[key]
    if (l.endGap < 0) return this.labelCentre(key, cam)
    const p = this.labelOrigin(key, cam)
    const half = this.textHalfSize(key)
    if (l.endGap === 0 || !half) return p
    return p.add(yawFacing(cam, p).multiplyVec3(new vec3(-l.endGap - half.x, 0, 0)))
  }

  /** The anchor position, raised or lowered along its part for a label that slides to stay in a gap (sightThrough). */
  private labelOrigin(key: string, cam: vec3): vec3 {
    const l = this.labels[key]
    const p = l.anchor.getTransform().getWorldPosition()
    const g = l.sight
    if (!g) return p
    const half = this.textHalfSize(key)
    const c = p.add(yawFacing(cam, p).multiplyVec3(new vec3(half ? -l.endGap + half.x : 0, 0, 0)))
    const inv = g.frame.getInvertedWorldTransform()
    const camL = inv.multiplyPoint(cam)
    const cL = inv.multiplyPoint(c)
    const w = Math.min(1, (camL.z - g.planeZ - SIGHT_FRONT_FROM_CM) / (SIGHT_FRONT_FULL_CM - SIGHT_FRONT_FROM_CM))
    if (w <= 0 || cL.z >= g.planeZ) return p
    // Fraction of the way from the eye to the text where the line crosses the gap plane.
    const t = (camL.z - g.planeZ) / (camL.z - cL.z)
    const rise = camL.y + (g.gapY - camL.y) / t - cL.y
    const pL = inv.multiplyPoint(p)
    pL.y += w * Math.min(g.maxRise, Math.max(g.minRise, rise))
    return g.frame.getWorldTransform().multiplyPoint(pL)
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
      const p = this.labelOrigin(key, cam)
      const c = l.endGap < 0 && l.energyPresent ? this.labelCentre(key, cam) : p
      const near = Math.hypot(cam.x - c.x, cam.z - c.z) <= this.showDistanceCm
      const show = near && l.energyPresent && !(this.hideWhenBlocked && l.blocked)
      if (l.root.enabled !== show) l.root.enabled = show
      if (show) {
        // Yaw-only billboard: text front (+Z) faces the user.
        const facing = yawFacing(cam, p)
        const t = l.root.getTransform()
        t.setWorldRotation(facing)
        if (l.endGap !== 0) t.setWorldPosition(p.add(facing.multiplyVec3(new vec3(-l.endGap, 0, 0))))
      }
    }
  }
}

/** Radius (cm) of a sphere round the unit mesh of this transform, whatever its rotation. */
function boundingRadius(t: Transform): number {
  return t.getWorldScale().length / 2
}

/** Distance (cm) from p to the segment a->b. */
function segmentPointDistance(a: vec3, b: vec3, p: vec3): number {
  const ab = b.sub(a)
  const len2 = ab.dot(ab)
  const k = len2 > 0 ? Math.min(1, Math.max(0, p.sub(a).dot(ab) / len2)) : 0
  return p.distance(a.add(ab.uniformScale(k)))
}

/** Yaw-only rotation that turns a label at p so its front (+Z) faces the user; its +X is then the viewer's right. */
function yawFacing(cam: vec3, p: vec3): quat {
  return quat.angleAxis(Math.atan2(cam.x - p.x, cam.z - p.z), vec3.up())
}

/**
 * True when the line of sight through a 3 x 3 grid on the plate (centre, edge midpoints, corners; yaw-facing plate)
 * hits the box past it, so a box narrower than the plate is not missed between the corners.
 */
function isBehindPlate(inv: mat4, cam: vec3, target: vec3, half: vec2): boolean {
  for (const p of platePoints(cam, target, half, 3)) {
    const beyond = p.add(p.sub(cam).normalize().uniformScale(BEHIND_CHECK_CM))
    if (segmentEntersUnitBox(inv.multiplyPoint(p), inv.multiplyPoint(beyond)) >= 0) return true
  }
  return false
}

/**
 * columns x 3 grid on a yaw-facing plate centred on target, edges included (3 columns: centre, edge midpoints,
 * corners); empty when cam is above it.
 */
function platePoints(cam: vec3, target: vec3, half: vec2, columns: number): vec3[] {
  const flat = new vec3(target.x - cam.x, 0, target.z - cam.z)
  if (flat.length < 1) return []
  const f = flat.normalize()
  const right = new vec3(f.z, 0, -f.x)
  const points: vec3[] = []
  for (let i = 0; i < columns; i++) {
    const sx = -1 + (2 * i) / (columns - 1)
    for (const sy of [-1, 0, 1]) points.push(target.add(right.uniformScale(sx * half.x)).add(new vec3(0, sy * half.y, 0)))
  }
  return points
}

/** Segment a->b (local space) against the unit box [-0.5, 0.5]^3: entry interpolant in [0, 1], or -1 when it misses. */
function segmentEntersUnitBox(a: vec3, b: vec3): number {
  const range = segmentUnitBoxRange(a, b)
  return range ? range[0] : -1
}

/** Segment a->b (local space) against the unit mesh of the given shape: entry interpolant in [0, 1], or -1. */
function segmentEntersShape(shape: OccluderShape, a: vec3, b: vec3): number {
  if (shape === "cone") return segmentEntersUnitCone(a, b)
  if (shape === "cylinder") return segmentEntersUnitCylinder(a, b)
  return segmentEntersUnitBox(a, b)
}

/**
 * Segment a->b (local space) against the unit cylinder inside [-0.5, 0.5]^3 (axis along y, radius 0.5): entry
 * interpolant in [0, 1], or -1 when it misses. The box range clips it to the cylinder's height; inside that range
 * the first point with x^2 + z^2 <= 0.25 is solved exactly.
 */
function segmentEntersUnitCylinder(a: vec3, b: vec3): number {
  const range = segmentUnitBoxRange(a, b)
  if (!range) return -1
  const dx = b.x - a.x
  const dz = b.z - a.z
  const qa = dx * dx + dz * dz
  const qb = 2 * (a.x * dx + a.z * dz)
  const qc = a.x * a.x + a.z * a.z - 0.25
  if (qa < 1e-12) return qc <= 0 ? range[0] : -1
  const disc = qb * qb - 4 * qa * qc
  if (disc < 0) return -1
  const root = Math.sqrt(disc)
  const t0 = Math.max(range[0], (-qb - root) / (2 * qa))
  const t1 = Math.min(range[1], (-qb + root) / (2 * qa))
  return t0 <= t1 ? t0 : -1
}

/**
 * Segment a->b (local space) against the unit cone inside [-0.5, 0.5]^3 (apex at y = 0.5, base radius 0.5 at
 * y = -0.5): first sampled interpolant inside the cone, or -1 when it misses.
 */
function segmentEntersUnitCone(a: vec3, b: vec3): number {
  const range = segmentUnitBoxRange(a, b)
  if (!range) return -1
  for (let i = 0; i <= CONE_SAMPLES; i++) {
    const t = range[0] + ((range[1] - range[0]) * i) / CONE_SAMPLES
    const p = a.add(b.sub(a).uniformScale(t))
    const r = 0.5 * (0.5 - p.y)
    if (p.x * p.x + p.z * p.z <= r * r) return t
  }
  return -1
}

/** Segment a->b (local space) against the unit box [-0.5, 0.5]^3: [entry, exit] interpolants in [0, 1], or null. */
function segmentUnitBoxRange(a: vec3, b: vec3): [number, number] | null {
  let tMin = 0
  let tMax = 1
  const from = [a.x, a.y, a.z]
  const to = [b.x, b.y, b.z]
  for (let i = 0; i < 3; i++) {
    const d = to[i] - from[i]
    if (Math.abs(d) < 1e-6) {
      if (from[i] < -0.5 || from[i] > 0.5) return null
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
    if (tMin > tMax) return null
  }
  return [tMin, tMax]
}
