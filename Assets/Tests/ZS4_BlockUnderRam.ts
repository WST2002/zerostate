import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 4. Dropping the block under the ram turns the ram line grey. */
@component
export class ZS4_BlockUnderRam extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(main)
    expect(main.getLineColor("gravity")).toBe("red")
    // Real LEAF grab + drag: the block follows the grab and, released far from the slot, does not snap.
    const moved = await ix.grabAndDragBlock(main)
    expect(moved > 1).toBe(true)
    expect(main.isBlockSnapped()).toBe(false)
    expect(main.getLineColor("gravity")).toBe("red")
    const slot = main.getSlotWorldPosition()
    // Dropped 25 cm away: stays exactly where it was dropped, ram still live.
    const far = slot.add(new vec3(25, 0, 0))
    main.dropBlockAt(far)
    await sleep(200)
    expect(main.isBlockSnapped()).toBe(false)
    expect(main.getBlockWorldPosition().distance(far) < 0.5).toBe(true)
    expect(main.getLineColor("gravity")).toBe("red")
    // Dropped 6 cm from the slot (inside the 10 cm snap radius): snaps under the ram.
    main.dropBlockAt(slot.add(new vec3(4, 3, 3)))
    await sleep(200)
    expect(main.isBlockSnapped()).toBe(true)
    expect(main.getBlockWorldPosition().distance(main.getSlotWorldPosition()) < 0.5).toBe(true)
    expect(main.getLineColor("gravity")).toBe("grey")
  }
}
