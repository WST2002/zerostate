import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getMain, ZeroStateLeafInteractor} from "./ZeroStateLeafInteractor"

/** 5b. With all three sources safe, Try start moves nothing; machine turns green with the message. */
@component
export class ZS5b_ZeroEnergyVerified extends Scenario {
  async run(): Promise<void> {
    const main = getMain()
    const ix = new ZeroStateLeafInteractor()
    await ix.resetAndStop(main)
    await ix.pinch("Disconnect")
    await ix.pinch("BallValve")
    await ix.pinch("BleedValve")
    await ix.grabAndDragBlock(main)
    main.dropBlockAt(main.getSlotWorldPosition().add(new vec3(0, 2, 2)))
    await sleep(200)
    expect(main.isBlockSnapped()).toBe(true)
    const blockBefore = main.getBlockWorldPosition()
    const humBefore = main.isMotorHumPlaying()
    await ix.pinch("TryStartButton")
    await sleep(500)
    expect(main.getPhase()).toBe("complete")
    expect(main.isAlarmPlaying()).toBe(false)
    expect(humBefore || main.isMotorHumPlaying()).toBe(false)
    expect(main.getBlockWorldPosition().distance(blockBefore) < 0.01).toBe(true)
    expect(main.isMachineGreen()).toBe(true)
    expect(main.isFinalMessageVisible()).toBe(true)
  }
}
