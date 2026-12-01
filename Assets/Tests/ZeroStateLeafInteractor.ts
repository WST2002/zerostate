/**
 * ZeroStateLeafInteractor — shared LEAF actions for the ZeroState trainer scenarios.
 */
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ZeroStateMain} from "../Scripts/ZeroStateMain"

export function getMain(): ZeroStateMain {
  const obj = findSceneObjectByName("ZeroStateMain")
  if (!obj) throw new Error("ZeroStateMain scene object not found")
  const main = obj.getComponent(ZeroStateMain.getTypeName()) as ZeroStateMain
  if (!main) throw new Error("ZeroStateMain component not found")
  return main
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
  async resetAndStop(main: ZeroStateMain): Promise<void> {
    main.resetSimulation()
    await sleep(300)
    await this.pinch("StopButton")
  }

  /**
   * Grab the safety block with a real LEAF drag (IK grab + release through InteractableManipulation),
   * returning how far the drag moved it. LEAF's mocked ray cannot steer the block to an exact point,
   * so the final placement uses ZeroStateMain.dropBlockAt, which runs the same release rule.
   */
  async grabAndDragBlock(main: ZeroStateMain): Promise<number> {
    const block = findInteractableByName("SafetyBlock", undefined, true)
    if (!block) throw new Error('Interactable "SafetyBlock" not found or not enabled')
    const before = main.getBlockWorldPosition()
    await this.drag(block, new vec3(2, 0, 0), 300)
    await sleep(250)
    return main.getBlockWorldPosition().distance(before)
  }
}
