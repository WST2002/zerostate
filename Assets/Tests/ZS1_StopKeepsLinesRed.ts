import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 1. After STOP the motor sound stops but all three lines are still red. */
@component
export class ZS1_StopKeepsLinesRed extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    main.resetSimulation()
    await sleep(500)
    expect(main.getPhase()).toBe("running")
    expect(main.isMotorHumPlaying()).toBe(true)
    await ix.pinch("StopButton")
    expect(main.getPhase()).toBe("stopped")
    expect(main.isMotorHumPlaying()).toBe(false)
    for (const s of ["power", "pressure", "gravity"] as const) {
      expect(main.isLineVisible(s)).toBe(true)
      expect(main.getLineColor(s)).toBe("red")
      const c = main.getLineMaterialColor(s)
      expect(c !== null && c.x > c.y * 2 && c.x > 0.3).toBe(true)
    }
  }
}
