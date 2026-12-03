import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 5a. Try start with a line still live sets off the alarm and flashes that line. */
@component
export class ZS5a_EarlyTryStartAlarms extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(main)
    await ix.pinch("Disconnect")
    await ix.pinch("TryStartButton")
    expect(main.isAlarmPlaying()).toBe(true)
    expect(main.isFlashing()).toBe(true)
    const flashed = main.getLastFlashedSources()
    expect(flashed.indexOf("pressure") >= 0).toBe(true)
    expect(flashed.indexOf("gravity") >= 0).toBe(true)
    expect(flashed.indexOf("power") >= 0).toBe(false)
    expect(main.getStatusLine()).toBe("Still live:\npressure, gravity")
    expect(main.getPhase()).toBe("stopped")
    expect(main.isFinalMessageVisible()).toBe(false)
    expect(main.isMachineGreen()).toBe(false)
    // The flash lasts longer than a glance (still on after 3 s) ...
    await sleep(3000)
    expect(main.isFlashing()).toBe(true)
    // ... and the next successful action ends it and hides the status line.
    await ix.pinch("BallValve")
    expect(main.isFlashing()).toBe(false)
    expect(main.getStatusLine()).toBe("")
  }
}
