import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/**
 * 6. After "Zero energy verified", pinching RESET restores the running press so the user can train again.
 * A second pinch within 0.8 s of RESET (a double pinch) does nothing: the top button rests, dim, for that time.
 */
@component
export class ZS6_ResetTrainsAgain extends Scenario {
  async run(): Promise<void> {
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    await ix.completeFlow(p)
    expect(p.getPhase()).toBe("complete")
    const top = findInteractableByName("StopButton")
    if (!top) throw new Error('Interactable "StopButton" not found')
    await ix.trigger(top) // reads RESET now
    expect(p.getPhase()).toBe("running")
    // Double pinch: the second pinch lands inside the 0.8 s rest and must not press STOP.
    expect(p.isTopButtonLocked()).toBe(true)
    expect(p.isTopButtonActive()).toBe(false)
    // A real second pinch is short: give it 250 ms. Without a timeout LEAF keeps the pinch held until the button
    // wakes up, which is a long hold, not a double pinch.
    ix.eventTimeoutMs = 250
    try {
      await ix.trigger(top)
    } catch (e) {
      // Expected: the resting (inactive) button refuses the pinch, so LEAF's 250 ms wait times out.
      // Anything else is a real failure.
      if (!/timed out|inactive|not enabled/i.test(String(e))) throw e
    }
    ix.eventTimeoutMs = -1
    // The second pinch did nothing: the press is still running, not stopped (the rest itself may already be over
    // here in a slow preview, so it is not asserted again).
    expect(p.getPhase()).toBe("running")
    await sleep(1000)
    expect(p.isTopButtonLocked()).toBe(false)
    expect(p.getPhase()).toBe("running")
    expect(p.isMotorHumPlaying()).toBe(true)
    for (const s of ["power", "pressure", "gravity"] as const) {
      expect(p.getSourceState(s)).toBe("live")
      expect(p.isLineVisible(s)).toBe(false)
    }
    expect(p.isFinalMessageVisible()).toBe(false)
    expect(p.isLabelVisible("lineSide")).toBe(false)
    // The press runs again: the flywheel turns.
    const angle = p.getFlywheelAngle()
    await sleep(300)
    expect(p.getFlywheelAngle() !== angle).toBe(true)
    expect(p.isBlockSnapped()).toBe(false)
    expect(p.isBlockOnBracket()).toBe(true)
    expect(p.isLockVisible("power")).toBe(false)
    expect(p.isLockVisible("pressure")).toBe(false)
    expect(p.isMachineGreen()).toBe(false)
    expect(p.isSlotOutlineGreen()).toBe(false)
    expect(p.getTopButtonCaption()).toBe("STOP")
    expect(p.isTopButtonActive()).toBe(true)
    expect(p.isTryStartActive()).toBe(false)
    // And the press can be stopped again.
    await ix.pinch("StopButton")
    expect(p.getPhase()).toBe("stopped")
    expect(p.getLineColor("power")).toBe("red")
  }
}
