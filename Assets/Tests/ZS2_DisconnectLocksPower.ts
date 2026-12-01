import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 2. Pinching the disconnect turns the power line grey and shows a lock and tag. */
@component
export class ZS2_DisconnectLocksPower extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(main)
    expect(main.isLockVisible("power")).toBe(false)
    await ix.pinch("Disconnect")
    expect(main.getLineColor("power")).toBe("grey")
    expect(main.isLockVisible("power")).toBe(true)
    expect(main.getLineColor("pressure")).toBe("red")
    expect(main.getLineColor("gravity")).toBe("red")
  }
}
