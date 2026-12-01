import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 3. Closing the pressure valve turns its line amber; only the bleed valve turns it grey. */
@component
export class ZS3_PressureValveThenBleed extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(main)
    // Bleeding before the ball valve is closed must not make the line safe.
    await ix.pinch("BleedValve")
    expect(main.getLineColor("pressure")).toBe("red")
    await ix.pinch("BallValve")
    expect(main.getLineColor("pressure")).toBe("amber")
    expect(main.isLockVisible("pressure")).toBe(true)
    // Other actions do not release trapped pressure.
    await ix.pinch("Disconnect")
    await sleep(500)
    expect(main.getLineColor("pressure")).toBe("amber")
    await ix.pinch("BleedValve")
    expect(main.getLineColor("pressure")).toBe("grey")
  }
}
