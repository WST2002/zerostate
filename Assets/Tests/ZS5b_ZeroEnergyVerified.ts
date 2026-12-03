import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 5b. With all three sources safe, Try start moves nothing; machine turns green with the message. */
@component
export class ZS5b_ZeroEnergyVerified extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    const blockBefore = await ix.completeFlow(main)
    expect(main.getPhase()).toBe("complete")
    expect(main.isAlarmPlaying()).toBe(false)
    expect(main.isMotorHumPlaying()).toBe(false)
    expect(main.getBlockWorldPosition().distance(blockBefore) < 0.01).toBe(true)
    expect(main.isFinalMessageVisible()).toBe(true)
    // Every machine body material is green, the lines are green and the ram arrows are gone.
    expect(main.getBodyMaterialCount() >= 4).toBe(true)
    expect(main.isMachineGreen()).toBe(true)
    for (const s of ["power", "pressure", "gravity"] as const) {
      expect(main.getLineColor(s)).toBe("green")
    }
    expect(main.areRamArrowsVisible()).toBe(false)
    // The safety block keeps its own safety colour so "block under the ram" stays visible; the slot outline turns green.
    expect(main.isSafetyBlockGreen()).toBe(false)
    expect(main.isSlotOutlineGreen()).toBe(true)
    // The top button now reads RESET and is active; Try start is inactive.
    expect(main.getTopButtonCaption()).toBe("RESET")
    expect(main.isTopButtonActive()).toBe(true)
    expect(main.isTryStartActive()).toBe(false)
  }
}
