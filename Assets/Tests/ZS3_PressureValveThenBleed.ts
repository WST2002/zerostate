import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"
import {isGrey} from "./ZeroStateProbe"

/** 3. Closing the pressure valve turns its line yellow; only the bleed valve turns it grey. */
@component
export class ZS3_PressureValveThenBleed extends Scenario {
  async run(): Promise<void> {
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(p)
    // Bleeding before the ball valve is closed must not make the line safe,
    // but it gives feedback: "Close valve first", the pressure line flashes red, a short buzz.
    const buzzesBefore = p.getBuzzCount()
    await ix.pinch("BleedValve")
    expect(p.getSourceState("pressure")).toBe("live")
    expect(p.getLineColor("pressure")).toBe("red")
    expect(p.isWrongOrderWarning()).toBe(true)
    expect(p.getLabelText("pressure")).toBe("Close valve first")
    expect(p.isLineFlashing("pressure")).toBe(true)
    expect(p.isLineFlashing("power")).toBe(false)
    expect(p.getBuzzCount()).toBe(buzzesBefore + 1)
    // The warning ends after about 2 s and the label returns to normal.
    await sleep(2200)
    expect(p.isWrongOrderWarning()).toBe(false)
    expect(p.getLabelText("pressure")).toBe("2,400 psi live")
    await ix.pinch("BallValve")
    expect(p.getLineColor("pressure")).toBe("yellow")
    // Trapped reads as a clear yellow, not the orange of the safety block (ratios: the line pulses 0.6-1.0 bright).
    const trapped = p.getLineMaterialColor("pressure")
    expect(trapped !== null && trapped.x > 0.2 && trapped.y > trapped.x * 0.75 && trapped.z < trapped.y * 0.4).toBe(true)
    expect(p.isLockVisible("pressure")).toBe(true)
    expect(p.getLabelText("pressure")).toBe("2,400 psi trapped")
    // Other actions do not release trapped pressure.
    await ix.pinch("Disconnect")
    await sleep(500)
    expect(p.getLineColor("pressure")).toBe("yellow")
    await ix.pinch("BleedValve")
    expect(p.getLineColor("pressure")).toBe("grey")
    expect(isGrey(p.getLineMaterialColor("pressure"))).toBe(true)
    expect(p.isWrongOrderWarning()).toBe(false)
  }
}
