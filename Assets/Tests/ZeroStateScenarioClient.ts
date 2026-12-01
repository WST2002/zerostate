/**
 * ZeroStateScenarioClient — optional preview runner: runs every registered LEAF scenario in order
 * and prints one PASS/FAIL line per scenario plus a ZS_LEAF_SUMMARY line. Off by default.
 */
import {DefaultScenarioManager} from "Leaf.lspkg/Scenarios/scenario/manager/DefaultLeafScenarioManager"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"

@component
export class ZeroStateScenarioClient extends BaseScriptComponent {
  @input
  @hint("Run all LEAF scenarios automatically when the preview starts")
  autoRun: boolean = false

  @input
  @hint("Run only the scenario with this id (empty = run every registered scenario)")
  scenarioFilter: string = ""

  onAwake(): void {
    if (!this.autoRun) return
    this.createEvent("OnStartEvent").bind(() => {
      this.runAll().catch((e) => print(`ZS_LEAF_SUMMARY runner error: ${e}`))
    })
  }

  private async runAll(): Promise<void> {
    const manager = DefaultScenarioManager.getInstance()
    await sleep(2000)
    let passed = 0
    let failed = 0
    const ids = manager.listScenarioIds().filter((id) => this.scenarioFilter === "" || id === this.scenarioFilter)
    for (const id of ids) {
      try {
        await manager.startScenario(id)
        passed++
        print(`ZS_LEAF PASS ${id}`)
      } catch (e) {
        failed++
        print(`ZS_LEAF FAIL ${id}: ${e}`)
      }
      await sleep(500)
    }
    print(`ZS_LEAF_SUMMARY passed=${passed} failed=${failed}`)
  }
}
