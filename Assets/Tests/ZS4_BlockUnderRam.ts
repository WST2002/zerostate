import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 4. Dragging the block under the ram turns the ram line grey. */
@component
export class ZS4_BlockUnderRam extends Scenario {
  async run(): Promise<void> {
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(p)
    expect(p.getLineColor("gravity")).toBe("red")
    expect(p.areRamArrowsVisible()).toBe(true)
    // Real LEAF grab + drag: the block follows the grab and, released far from the slot, does not snap
    // and slides back to its bracket.
    const moved = await ix.grabAndDragBlock(p)
    expect(moved > 1).toBe(true)
    expect(p.isBlockSnapped()).toBe(false)
    expect(p.isSlotGlowing()).toBe(false)
    expect(p.getLineColor("gravity")).toBe("red")
    await sleep(600)
    expect(p.isBlockOnBracket()).toBe(true)
    const slot = p.getSlotWorldPosition()
    // Boundary checks of the same release rule (onBlockReleased), placing the block at exact distances:
    // released 25 cm away horizontally: no snap, slides back to the bracket, ram still live.
    p.dropBlockAt(slot.add(new vec3(25, 0, 0)))
    await sleep(100)
    expect(p.isBlockSnapped()).toBe(false)
    await sleep(600)
    expect(p.isBlockOnBracket()).toBe(true)
    expect(p.getLineColor("gravity")).toBe("red")
    // Released 16 cm away horizontally: just outside the 15 cm snap radius.
    p.dropBlockAt(slot.add(new vec3(0, 0, 16)))
    await sleep(700)
    expect(p.isBlockSnapped()).toBe(false)
    expect(p.isBlockOnBracket()).toBe(true)
    // Released 14 cm away horizontally and 20 cm too high: still snaps under the ram.
    p.dropBlockAt(slot.add(new vec3(10, 20, 9.8)))
    await sleep(100)
    expect(p.isBlockSnapped()).toBe(true)
    // Fresh run for the real placement.
    await ix.resetAndStop(p)
    expect(p.isBlockOnBracket()).toBe(true)
    expect(p.getLineColor("gravity")).toBe("red")
    // Real LEAF grab carries the block to its slot and releases it there: it snaps under the ram.
    const released = await ix.dragBlockToSlot(p)
    expect(released !== null).toBe(true)
    expect(p.isBlockSnapped()).toBe(true)
    expect(p.getBlockWorldPosition().distance(p.getSlotWorldPosition()) < 0.5).toBe(true)
    expect(p.getLineColor("gravity")).toBe("grey")
    expect(p.areRamArrowsVisible()).toBe(false)
    // The ram settles onto the block.
    await sleep(700)
    expect(Math.abs(p.getRamGapCm()) < 0.5).toBe(true)
  }
}
