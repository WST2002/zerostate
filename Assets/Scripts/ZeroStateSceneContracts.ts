/**
 * ZeroStateSceneContracts — names of the authored SceneObjects under the ZeroStateMachine root.
 * The machine is authored in the scene (move/tune it in the editor); scripts find parts by these names.
 * Also: small helpers for name lookup and collider + Interactable setup on authored part roots.
 */
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"

export const PART = {
  ram: "Ram",
  ramMesh: "RamMesh",
  disconnect: "Disconnect",
  disconnectLever: "DisconnectLever",
  disconnectLock: "DisconnectLock",
  ballValve: "BallValve",
  ballValveHandle: "BallValveHandle",
  ballValveLock: "BallValveLock",
  bleedValve: "BleedValve",
  bleedKnob: "BleedKnob",
  safetyBlock: "SafetyBlock",
  blockMesh: "BlockMesh",
  blockSlot: "BlockSlot",
  powerLine: "PowerLine",
  /** Load side of the power line (disconnect -> motor): goes safe when the disconnect is locked. */
  powerLoadCable: "PowerMotorCable",
  /** Line side of the power line (wall feed -> disconnect): stays live, it is upstream of the lock. */
  powerLineSide: ["PowerFeed", "PowerFeedRun"],
  flywheel: "Flywheel",
  pressureLine: "PressureLine",
  gravityLine: "GravityLine",
  labelPower: "LabelAnchor_Power",
  labelPressure: "LabelAnchor_Pressure",
  labelGravity: "LabelAnchor_Gravity",
  labelLineSide: "LabelAnchor_LineSide",
  visual: "Visual",
} as const

/** Depth-first search for a descendant by exact name. */
export function findChild(root: SceneObject, name: string): SceneObject | null {
  for (let i = 0; i < root.getChildrenCount(); i++) {
    const c = root.getChild(i)
    if (c.name === name) return c
    const deep = findChild(c, name)
    if (deep) return deep
  }
  return null
}

export function requireChild(root: SceneObject, name: string): SceneObject {
  const c = findChild(root, name)
  if (!c) throw new Error(`[ZeroState] Authored object "${name}" missing under ${root.name}`)
  return c
}

/** First RenderMeshVisual material found on obj or its descendants. */
export function firstMaterial(obj: SceneObject): Material | null {
  const rmv = obj.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
  if (rmv && rmv.mainMaterial) return rmv.mainMaterial
  for (let i = 0; i < obj.getChildrenCount(); i++) {
    const m = firstMaterial(obj.getChild(i))
    if (m) return m
  }
  return null
}

/**
 * Collider (box, sizeCm, centred on the unit-scale part root; author visuals around it) + IK Interactable.
 * Hover enlarges the part's "Visual" child slightly so big targets highlight when aimed at.
 */
export function makeInteractable(part: SceneObject, sizeCm: vec3, debug: boolean): Interactable {
  const collider = part.createComponent("Physics.ColliderComponent") as ColliderComponent
  const shape = Shape.createBoxShape()
  shape.size = sizeCm
  collider.shape = shape
  collider.debugDrawEnabled = debug
  const interactable = part.createComponent(Interactable.getTypeName()) as Interactable
  const visual = findChild(part, PART.visual)
  if (visual) {
    const t = visual.getTransform()
    const base = t.getLocalScale()
    interactable.onHoverEnter.add(() => t.setLocalScale(base.uniformScale(1.08)))
    interactable.onHoverExit.add(() => t.setLocalScale(base))
  }
  return interactable
}
