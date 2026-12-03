/**
 * ZeroStateLeafInteractor — shared LEAF actions for the ZeroState trainer scenarios.
 */
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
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
   * so the distance is measured at the release point. LEAF's mocked ray cannot steer the block to an exact
   * point, so the final placement uses ZeroStateProbe.dropBlockAt, which runs the same release rule.
   */
  async grabAndDragBlock(p: ZeroStateProbe): Promise<number> {
    const block = findInteractableByName("SafetyBlock", undefined, true)
    if (!block) throw new Error('Interactable "SafetyBlock" not found or not enabled')
    const before = p.getBlockWorldPosition()
    await this.drag(block, new vec3(2, 0, 0), 300)
    await sleep(100)
    const released = p.getLastReleasePosition()
    return released ? released.distance(before) : 0
  }

  /**
   * Full correct procedure: STOP, disconnect, ball valve, bleed, block (real grab, then snap), Try start.
   * Returns the block position just before Try start.
   */
  async completeFlow(p: ZeroStateProbe): Promise<vec3> {
    await this.resetAndStop(p)
    await this.pinch("Disconnect")
    await this.pinch("BallValve")
    await this.pinch("BleedValve")
    await this.grabAndDragBlock(p)
    await sleep(500)
    p.dropBlockAt(p.getSlotWorldPosition().add(new vec3(0, 2, 2)))
    await sleep(600)
    if (!p.isBlockSnapped()) throw new Error("Safety block did not snap")
    const blockBefore = p.getBlockWorldPosition()
    await this.pinch("TryStartButton")
    await sleep(300)
    return blockBefore
  }
}
