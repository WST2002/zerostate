import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"
import {isRed} from "./ZeroStateProbe"

/** 5b. With all three sources safe, Try start moves nothing; machine turns green with the message. */
@component
export class ZS5b_ZeroEnergyVerified extends Scenario {
  async run(): Promise<void> {
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    const blockBefore = await ix.completeFlow(p)
    expect(p.getPhase()).toBe("complete")
    expect(p.isAlarmPlaying()).toBe(false)
    expect(p.isMotorHumPlaying()).toBe(false)
    expect(p.getBlockWorldPosition().distance(blockBefore) < 0.01).toBe(true)
    expect(p.isFinalMessageVisible()).toBe(true)
    // Every machine body material is green, the lines are green and the ram arrows are gone.
    expect(p.getBodyMaterialCount() >= 4).toBe(true)
    expect(p.isMachineGreen()).toBe(true)
    for (const s of ["power", "pressure", "gravity"] as const) {
      expect(p.getLineColor(s)).toBe("green")
    }
    expect(p.areRamArrowsVisible()).toBe(false)
    // Every energy label is hidden at zero; the line side upstream of the lock stays live (red, with its label).
    for (const s of ["power", "pressure", "gravity"] as const) expect(p.isLabelVisible(s)).toBe(false)
    expect(isRed(p.getLineSideMaterialColor())).toBe(true)
    expect(p.isLabelVisible("lineSide")).toBe(true)
    // The safety block keeps its own safety colour so "block under the ram" stays visible; the slot outline turns green.
    expect(p.isSafetyBlockGreen()).toBe(false)
    expect(p.isSlotOutlineGreen()).toBe(true)
    // The top button now reads RESET and is active; Try start is inactive.
    expect(p.getTopButtonCaption()).toBe("RESET")
    expect(p.isTopButtonActive()).toBe(true)
    expect(p.isTryStartActive()).toBe(false)
  }
}
