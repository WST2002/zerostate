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
    expect(main.areRamArrowsVisible()).toBe(true)
    // Real LEAF grab + drag: the block follows the grab and, released far from the slot, does not snap
    // and slides back to its bracket.
    const moved = await ix.grabAndDragBlock(main)
    expect(moved > 1).toBe(true)
    expect(main.isBlockSnapped()).toBe(false)
    expect(main.isSlotGlowing()).toBe(false)
    expect(main.getLineColor("gravity")).toBe("red")
    await sleep(600)
    expect(main.isBlockOnBracket()).toBe(true)
    const slot = main.getSlotWorldPosition()
    // Released 25 cm away (horizontally): no snap, slides back to the bracket, ram still live.
    main.dropBlockAt(slot.add(new vec3(25, 0, 0)))
    await sleep(100)
    expect(main.isBlockSnapped()).toBe(false)
    await sleep(600)
    expect(main.isBlockOnBracket()).toBe(true)
    expect(main.getLineColor("gravity")).toBe("red")
    // Released 16 cm away horizontally: just outside the 15 cm snap radius.
    main.dropBlockAt(slot.add(new vec3(0, 0, 16)))
    await sleep(700)
    expect(main.isBlockSnapped()).toBe(false)
    expect(main.isBlockOnBracket()).toBe(true)
    // Released 14 cm away horizontally and 20 cm too high: still snaps under the ram.
    main.dropBlockAt(slot.add(new vec3(10, 20, 9.8)))
    await sleep(100)
    expect(main.isBlockSnapped()).toBe(true)
    expect(main.getBlockWorldPosition().distance(main.getSlotWorldPosition()) < 0.5).toBe(true)
    expect(main.getLineColor("gravity")).toBe("grey")
    expect(main.areRamArrowsVisible()).toBe(false)
    // The ram settles onto the block.
    await sleep(700)
    expect(Math.abs(main.getRamGapCm()) < 0.5).toBe(true)
  }
}
