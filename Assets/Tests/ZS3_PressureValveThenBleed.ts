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
    // Bleeding before the ball valve is closed must not make the line safe,
    // but it gives feedback: "Close valve first", the pressure line flashes red, a short buzz.
    const buzzesBefore = main.getBuzzCount()
    await ix.pinch("BleedValve")
    expect(main.getSourceState("pressure")).toBe("live")
    expect(main.getLineColor("pressure")).toBe("red")
    expect(main.isWrongOrderWarning()).toBe(true)
    expect(main.getLabelText("pressure")).toBe("Close valve first")
    expect(main.isLineFlashing("pressure")).toBe(true)
    expect(main.isLineFlashing("power")).toBe(false)
    expect(main.getBuzzCount()).toBe(buzzesBefore + 1)
    // The warning ends after about 2 s and the label returns to normal.
    await sleep(2200)
    expect(main.isWrongOrderWarning()).toBe(false)
    expect(main.getLabelText("pressure")).toBe("2400 psi live")
    await ix.pinch("BallValve")
    expect(main.getLineColor("pressure")).toBe("amber")
    expect(main.isLockVisible("pressure")).toBe(true)
    expect(main.getLabelText("pressure")).toBe("2400 psi trapped")
    // Other actions do not release trapped pressure.
    await ix.pinch("Disconnect")
    await sleep(500)
    expect(main.getLineColor("pressure")).toBe("amber")
    await ix.pinch("BleedValve")
    expect(main.getLineColor("pressure")).toBe("grey")
    expect(main.isWrongOrderWarning()).toBe(false)
  }
}
