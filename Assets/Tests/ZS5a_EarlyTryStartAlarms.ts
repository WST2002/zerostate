import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/**
 * 5a. Try start with a line still live sets off the alarm and flashes that line.
 * Checked right after the pinch with an alarm start count and the remaining flash time (Lens time), so a slow
 * preview cannot make it flaky.
 */
@component
export class ZS5a_EarlyTryStartAlarms extends Scenario {
  async run(): Promise<void> {
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(p)
    await ix.pinch("Disconnect")
    const alarmsBefore = p.getAlarmCount()
    const tryStart = findInteractableByName("TryStartButton", undefined, true)
    if (!tryStart) throw new Error('Interactable "TryStartButton" not found or not enabled')
    await ix.trigger(tryStart)
    expect(p.getAlarmCount()).toBe(alarmsBefore + 1)
    expect(p.isFlashing()).toBe(true)
    // The flash lasts longer than a glance: well over 2 s are still left right after the pinch.
    expect(p.getFlashSecondsLeft() > 2).toBe(true)
    expect(p.isLineFlashing("pressure")).toBe(true)
    expect(p.isLineFlashing("gravity")).toBe(true)
    expect(p.isLineFlashing("power")).toBe(false)
    const flashed = p.getLastFlashedSources()
    expect(flashed.indexOf("pressure") >= 0).toBe(true)
    expect(flashed.indexOf("gravity") >= 0).toBe(true)
    expect(flashed.indexOf("power") >= 0).toBe(false)
    expect(p.getStatusLine()).toBe("Still live:\npressure, gravity")
    expect(p.getPhase()).toBe("stopped")
    expect(p.isFinalMessageVisible()).toBe(false)
    expect(p.isMachineGreen()).toBe(false)
    // The next successful action ends the flash and hides the status line.
    await ix.pinch("BallValve")
    expect(p.isFlashing()).toBe(false)
    expect(p.getStatusLine()).toBe("")
  }
}
