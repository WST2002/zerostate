import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {ZS1_StopKeepsLinesRed} from "./ZS1_StopKeepsLinesRed"
import {ZS2_DisconnectLocksPower} from "./ZS2_DisconnectLocksPower"
import {ZS3_PressureValveThenBleed} from "./ZS3_PressureValveThenBleed"
import {ZS4_BlockUnderRam} from "./ZS4_BlockUnderRam"
import {ZS5a_EarlyTryStartAlarms} from "./ZS5a_EarlyTryStartAlarms"
import {ZS5b_ZeroEnergyVerified} from "./ZS5b_ZeroEnergyVerified"
import {ZS6_ResetTrainsAgain} from "./ZS6_ResetTrainsAgain"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "zs1-stop-keeps-lines-red", typename: ZS1_StopKeepsLinesRed.getTypeName()},
    {id: "zs2-disconnect-locks-power", typename: ZS2_DisconnectLocksPower.getTypeName()},
    {id: "zs3-pressure-valve-then-bleed", typename: ZS3_PressureValveThenBleed.getTypeName()},
    {id: "zs4-block-under-ram", typename: ZS4_BlockUnderRam.getTypeName()},
    {id: "zs5a-early-try-start-alarms", typename: ZS5a_EarlyTryStartAlarms.getTypeName()},
    {id: "zs5b-zero-energy-verified", typename: ZS5b_ZeroEnergyVerified.getTypeName()},
    {id: "zs6-reset-trains-again", typename: ZS6_ResetTrainsAgain.getTypeName()},
  ]
}
