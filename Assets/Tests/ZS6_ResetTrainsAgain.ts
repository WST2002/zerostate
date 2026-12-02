import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 6. After "Zero energy verified", pinching RESET restores the running press so the user can train again. */
@component
export class ZS6_ResetTrainsAgain extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.completeFlow(main)
    expect(main.getPhase()).toBe("complete")
    await ix.pinch("StopButton") // reads RESET now
    await sleep(300)
    expect(main.getPhase()).toBe("running")
    expect(main.isMotorHumPlaying()).toBe(true)
    for (const s of ["power", "pressure", "gravity"] as const) {
      expect(main.getSourceState(s)).toBe("live")
      expect(main.isLineVisible(s)).toBe(false)
    }
    expect(main.isFinalMessageVisible()).toBe(false)
    expect(main.isBlockSnapped()).toBe(false)
    expect(main.isBlockOnBracket()).toBe(true)
    expect(main.isLockVisible("power")).toBe(false)
    expect(main.isLockVisible("pressure")).toBe(false)
    expect(main.isMachineGreen()).toBe(false)
    expect(main.getTopButtonCaption()).toBe("STOP")
    expect(main.isTopButtonActive()).toBe(true)
    expect(main.isTryStartActive()).toBe(false)
    // And the press can be stopped again.
    await ix.pinch("StopButton")
    expect(main.getPhase()).toBe("stopped")
    expect(main.getLineColor("power")).toBe("red")
  }
}
