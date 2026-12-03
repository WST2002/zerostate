import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {findChild} from "../Scripts/ZeroStateSceneContracts"
import {getProbe, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"
import {isGrey, isRed} from "./ZeroStateProbe"

/**
 * 2. Pinching the disconnect turns the power line grey and shows a lock and tag.
 * Only the load side (disconnect -> motor) goes grey; the line side (wall feed -> disconnect) stays live.
 */
@component
export class ZS2_DisconnectLocksPower extends Scenario {
  async run(): Promise<void> {
    const p = getProbe()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(p)
    expect(p.isLockVisible("power")).toBe(false)
    expect(p.isLabelVisible("power")).toBe(true)
    await ix.pinch("Disconnect")
    expect(p.getLineColor("power")).toBe("grey")
    expect(isGrey(p.getLineMaterialColor("power"))).toBe(true)
    expect(isRed(p.getLineSideMaterialColor())).toBe(true)
    expect(p.isLockVisible("power")).toBe(true)
    // The padlock and its tag hang on the disconnect.
    const lock = findSceneObjectByName("DisconnectLock")
    const tag = lock ? findChild(lock, "Tag") : null
    expect(lock !== null && lock.isEnabledInHierarchy).toBe(true)
    expect(tag !== null && tag.isEnabledInHierarchy).toBe(true)
    // Power is at zero on the machine side: its label hides, and the line-side reminder shows.
    expect(p.isLabelVisible("power")).toBe(false)
    expect(p.isLabelVisible("lineSide")).toBe(true)
    expect(p.getLabelText("lineSide")).toBe("Line side live")
    expect(p.getLineColor("pressure")).toBe("red")
    expect(p.getLineColor("gravity")).toBe("red")
    expect(p.isLabelVisible("pressure")).toBe(true)
    expect(p.isLabelVisible("gravity")).toBe(true)
  }
}
