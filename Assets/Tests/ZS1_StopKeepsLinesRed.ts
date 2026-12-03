import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"
import {isRed} from "./ZeroStateProbe"

/** 1. After STOP the motor sound stops but all three lines are still red. */
@component
export class ZS1_StopKeepsLinesRed extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    p.resetSimulation()
    await sleep(500)
    expect(p.getPhase()).toBe("running")
    expect(p.isMotorHumPlaying()).toBe(true)
    // While running: no labels, and the flywheel on the hydraulic unit turns.
    for (const s of ["power", "pressure", "gravity"] as const) expect(p.isLabelVisible(s)).toBe(false)
    const a0 = p.getFlywheelAngle()
    await sleep(300)
    expect(p.getFlywheelAngle() !== a0).toBe(true)
    await ix.pinch("StopButton")
    expect(p.getPhase()).toBe("stopped")
    expect(p.isMotorHumPlaying()).toBe(false)
    for (const s of ["power", "pressure", "gravity"] as const) {
      expect(p.isLineVisible(s)).toBe(true)
      expect(p.getLineColor(s)).toBe("red")
      expect(isRed(p.getLineMaterialColor(s))).toBe(true)
      // From the start position every energy label is shown after STOP.
      expect(p.isLabelVisible(s)).toBe(true)
    }
    expect(isRed(p.getLineSideMaterialColor())).toBe(true)
    expect(p.isLabelVisible("lineSide")).toBe(false)
    // The flywheel stops on STOP and stays still.
    const a1 = p.getFlywheelAngle()
    await sleep(300)
    expect(p.getFlywheelAngle()).toBe(a1)
  }
}
