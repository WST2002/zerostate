import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/**
 * 6. After "Zero energy verified", pinching RESET restores the running press so the user can train again.
 * A second pinch within 0.8 s of RESET (a double pinch) does nothing: the top button rests, dim, for that time.
 */
@component
export class ZS6_ResetTrainsAgain extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.completeFlow(main)
    expect(main.getPhase()).toBe("complete")
    const top = findInteractableByName("StopButton")
    if (!top) throw new Error('Interactable "StopButton" not found')
    await ix.trigger(top) // reads RESET now
    expect(main.getPhase()).toBe("running")
    // Double pinch: the second pinch lands inside the 0.8 s rest and must not press STOP.
    expect(main.isTopButtonLocked()).toBe(true)
    expect(main.isTopButtonActive()).toBe(false)
    // A real second pinch is short: give it 250 ms. Without a timeout LEAF keeps the pinch held until the button
    // wakes up, which is a long hold, not a double pinch.
    ix.eventTimeoutMs = 250
    try {
      await ix.trigger(top)
    } catch (e) {
      // The resting (inactive) button refuses the pinch; that is the expected outcome.
    }
    ix.eventTimeoutMs = -1
    expect(main.isTopButtonLocked()).toBe(true)
    expect(main.getPhase()).toBe("running")
    await sleep(1000)
    expect(main.isTopButtonLocked()).toBe(false)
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
    expect(main.isSlotOutlineGreen()).toBe(false)
    expect(main.getTopButtonCaption()).toBe("STOP")
    expect(main.isTopButtonActive()).toBe(true)
    expect(main.isTryStartActive()).toBe(false)
    // And the press can be stopped again.
    await ix.pinch("StopButton")
    expect(main.getPhase()).toBe("stopped")
    expect(main.getLineColor("power")).toBe("red")
  }
}
