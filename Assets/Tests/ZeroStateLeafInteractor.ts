/**
 * ZeroStateLeafInteractor — shared LEAF actions for the ZeroState trainer scenarios.
 */
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {InteractorTriggerType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {awaitEventOnce, findSceneObjectByName, nextFrame, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {ZeroStateMain} from "../Scripts/ZeroStateMain"
import {ZeroStateProbe} from "./ZeroStateProbe"

/** Test view of the trainer in the running Lens. */
export function getProbe(): ZeroStateProbe {
  const obj = findSceneObjectByName("ZeroStateMain")
  if (!obj) throw new Error("ZeroStateMain scene object not found")
  const main = obj.getComponent(ZeroStateMain.getTypeName()) as ZeroStateMain
  if (!main) throw new Error("ZeroStateMain component not found")
  return new ZeroStateProbe(main)
}

/** Closed-loop steering of the dragged block: fraction of the error per frame, max step, and stop radius (cm). */
const STEER_GAIN = 0.5
const STEER_MAX_STEP_CM = 3
const STEER_STOP_CM = 2
/** Frames the block must stay at the target before the hand lets go. */
const ARRIVED_FRAMES = 5
/** IK BaseInteractor's default maxRaycastDistance. */
const IK_DEFAULT_RAY_REACH_CM = 500

export class ZeroStateLeafInteractor extends DefaultLeafInteractor {
  /** Pinch a part or UIKit button by scene-object name (must be enabled). */
  async pinch(name: string): Promise<void> {
    const target = findInteractableByName(name, undefined, true)
    if (!target) throw new Error(`Interactable "${name}" not found or not enabled`)
    await this.trigger(target)
    await sleep(400)
  }

  /** Fresh run: reset the trainer to the running state, then pinch STOP. */
  async resetAndStop(p: ZeroStateProbe): Promise<void> {
    p.resetSimulation()
    await sleep(300)
    await this.pinch("StopButton")
  }

  /**
   * Grab the safety block with a real LEAF drag (IK grab + release through InteractableManipulation),
   * returning how far the drag moved it. Released away from the slot the block slides back to its bracket,
   * so the distance is measured at the release point.
   */
  async grabAndDragBlock(p: ZeroStateProbe): Promise<number> {
    const block = this.blockInteractable()
    const before = p.getBlockWorldPosition()
    await this.withRealRayReach(() => this.drag(block, new vec3(2, 0, 0), 300))
    await sleep(100)
    const released = p.getLastReleasePosition()
    return released ? released.distance(before) : 0
  }

  /**
   * Carry the safety block to a world point with a real LEAF grab and release it there.
   * Same hover -> pinch -> drag -> release sequence as LEAF's drag(), but the grab is held until the block has
   * arrived (not for a fixed time), so a slow preview cannot release it early.
   * The hand aims its ray closed-loop, like a user pointing: on every drag update the ray's end point shifts by a
   * clamped step toward the target (error = target - block position) while the ray origin stays put (moving the
   * origin would change IK's arm-stretch and push the block along the ray). IK's InteractableManipulation moves
   * the block and the normal release path (onManipulationEnd) decides snap or slide back.
   * Returns the block position at release.
   */
  async dragBlockTo(p: ZeroStateProbe, target: vec3, timeoutMs = 15000): Promise<vec3 | null> {
    const block = this.blockInteractable()
    const unsubscribe = block.onDragUpdate.add(() => {
      const error = target.sub(p.getBlockWorldPosition())
      if (error.length <= STEER_STOP_CM) return
      let step = error.uniformScale(STEER_GAIN)
      if (step.length > STEER_MAX_STEP_CM) step = step.normalize().uniformScale(STEER_MAX_STEP_CM)
      this.endPoint = this.endPoint.add(step)
    })
    this.setRayReach(IK_DEFAULT_RAY_REACH_CM)
    try {
      await this.enterHover(block)
      await nextFrame()
      await nextFrame()
      const dragStarted = awaitEventOnce(block.onDragStart, {description: 'onDragStart on "SafetyBlock"'})
      this.setTriggerType(InteractorTriggerType.Select)
      await nextFrame()
      this.overrideDragVector = vec3.zero()
      await dragStarted
      let settledFrames = 0
      await waitUntil(
        () => {
          const arrived = target.distance(p.getBlockWorldPosition()) <= STEER_STOP_CM + 0.5
          settledFrames = arrived ? settledFrames + 1 : 0
          return settledFrames >= ARRIVED_FRAMES
        },
        timeoutMs,
        () => `block at ${p.getBlockWorldPosition()}, target ${target}`,
      )
      const dragEnded = awaitEventOnce(block.onDragEnd, {description: 'onDragEnd on "SafetyBlock"'})
      this.setTriggerType(InteractorTriggerType.None)
      await dragEnded
    } catch (e) {
      this.setTriggerType(InteractorTriggerType.None)
      this.overrideInteractable = undefined
      throw e
    } finally {
      unsubscribe()
      this.overrideDragVector = undefined
      this.resetStartEndPoint()
      this.setRayReach(0)
    }
    await this.exitHover()
    await sleep(100)
    return p.getLastReleasePosition()
  }

  /** Carry the safety block to its slot under the ram with a real LEAF grab. */
  async dragBlockToSlot(p: ZeroStateProbe): Promise<vec3 | null> {
    return this.dragBlockTo(p, p.getSlotWorldPosition())
  }

  /**
   * LEAF mocks the hand's maxRaycastDistance as 0, which makes IK's far-field stretch pull a grabbed object
   * to 1 cm from the ray origin. Give the test hand IK's default 500 cm reach while it moves the block
   * (dragBlockTo does the same around its own grab).
   */
  private async withRealRayReach(action: () => Promise<void>): Promise<void> {
    this.setRayReach(IK_DEFAULT_RAY_REACH_CM)
    try {
      await action()
    } finally {
      this.setRayReach(0)
    }
  }

  private setRayReach(cm: number): void {
    Object.defineProperty(this.sikInteractor, "maxRaycastDistance", {get: () => cm, configurable: true})
  }

  private blockInteractable() {
    const block = findInteractableByName("SafetyBlock", undefined, true)
    if (!block) throw new Error('Interactable "SafetyBlock" not found or not enabled')
    return block
  }

  /**
   * Full correct procedure: STOP, disconnect, ball valve, bleed, block (real drag to the slot), Try start.
   * Returns the block position just before Try start.
   */
  async completeFlow(p: ZeroStateProbe): Promise<vec3> {
    await this.resetAndStop(p)
    await this.pinch("Disconnect")
    await this.pinch("BallValve")
    await this.pinch("BleedValve")
    const released = await this.dragBlockToSlot(p)
    await sleep(600)
    if (!p.isBlockSnapped()) {
      throw new Error(`Safety block did not snap (released at ${released}, slot ${p.getSlotWorldPosition()})`)
    }
    const blockBefore = p.getBlockWorldPosition()
    await this.pinch("TryStartButton")
    await sleep(300)
    return blockBefore
  }
}
