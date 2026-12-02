# ZeroState

**The machine is OFF. Is it safe?** A lockout/tagout trainer for Snap Spectacles.

![After STOP: the press is quiet, but three energy lines are still live](devpost/screenshots/02-start-view-after-stop.png)

## The problem

A machine that has been switched off can still kill. Power can still be on at the disconnect, pressure can stay trapped in a hydraulic line, and a heavy ram can still be hanging in the air. NIOSH Alert 99-110 reviewed 152 workplace deaths from uncontrolled hazardous energy: 82% involved a failure to fully de-energize, isolate, block or dissipate the energy, and another 7% a failure to verify that it was off.

New maintenance technicians and ITI students mostly practise on unplugged classroom machines. Nothing in that room is trapped or suspended, so they never see the danger they will meet on the job.

## The solution

ZeroState puts a hydraulic press in front of you at real size and shows its hidden energy on the machine itself.

1. **Pinch STOP.** The motor goes quiet, but three red lines keep pulsing: the 480 V power cable, the 2,400 psi pressure hose and the 450 kg ram on top.
2. **Walk around the machine** and make each source safe, like on a real job:
   - **Power:** pinch the disconnect. The lever drops, and a padlock and tag appear. The line turns grey.
   - **Pressure:** close the ball valve. The line turns **amber**, because the pressure is still trapped. Only the bleed valve brings it to grey.
   - **Gravity:** grab the steel safety block and place it under the ram. It snaps into place and the arrows go grey.
3. **Try start to verify.** If any line is still live, the alarm sounds and that line flashes red. With all three safe, nothing moves and the whole machine turns green: *Zero energy verified · Training simulation.*

Your hands stay free to pinch and grab the parts themselves, and the danger is shown exactly where you will put your hands. That is why it is built for glasses and not for a phone.

| Running | Disconnect locked | Pressure trapped | Zero energy verified |
|---|---|---|---|
| ![](devpost/screenshots/01-start-view-running.png) | ![](devpost/screenshots/03-right-side-disconnect-locked.png) | ![](devpost/screenshots/04-back-left-valves.png) | ![](devpost/screenshots/05-final-zero-energy-verified.png) |

## Who it is for

New maintenance technicians, ITI and vocational students, and the trainers who teach them lockout/tagout.

## How it was planned and built

- **Planned** with the Learn AR with SPECS skill pack (`plan-lens`). The approved design brief is in [`devpost/design-brief.md`](devpost/design-brief.md). Changes made after reviewing the first build are marked *(changed)* in the brief.
- **Built** with the CLAD plugin and the Lens Studio MCP server in Lens Studio 5.25.1, for SPECS, using the Spectacles Interaction Kit and UI Kit.
- **Tested** with one LEAF scenario per done criterion in the brief. All 6 pass in the Lens Studio preview:

| Done criterion | LEAF scenario |
|---|---|
| After STOP the motor stops but all three lines stay red | `ZS1_StopKeepsLinesRed` |
| The disconnect turns the power line grey and shows a lock and tag | `ZS2_DisconnectLocksPower` |
| The ball valve leaves pressure amber; only the bleed valve turns it grey | `ZS3_PressureValveThenBleed` |
| The block under the ram turns the ram line grey | `ZS4_BlockUnderRam` |
| An early Try start sounds the alarm and flashes the live line | `ZS5a_EarlyTryStartAlarms` |
| With all three safe, Try start turns the machine green | `ZS5b_ZeroEnergyVerified` |

To run them, turn on **Auto Run** on the `ZeroStateScenarioClient` component of the `LeafIndex` object and start the preview. The Logger prints one PASS line per scenario and a summary.

- **Assets:** the press is built only from primitive shapes and simple materials. The six sound effects (motor hum, low pulse, clunk, hiss, thud, alarm) were synthesized for this project.

## Run it

1. Install [Lens Studio](https://ar.snap.com/download) 5.25 or newer.
2. Open `BaseTemplate.esproj`.
3. In the Preview panel, choose Interactive Preview. Use WASD to walk, Q and E to move down and up, and right-drag to look around. A click is a pinch, and a click-drag grabs the safety block.

## Project layout

```text
Assets/Scripts/       ZeroState state, controls, labels and audio
Assets/Tests/         LEAF scenarios, one per done criterion
Assets/GeneratedSFX/  synthesized sound effects
Assets/ZeroState/     meshes and materials of the press
devpost/              design brief and preview screenshots
```

## Starting point

The project starts from the Lens Studio SPECS Base Template with the Spectacles Interaction Kit, UI Kit, Motion and LEAF packages. Everything else was made during the hackathon.

## Note

ZeroState is a training simulation on one fictional machine; the values (480 V, 2,400 psi, 450 kg) are illustrative. Always follow the lockout/tagout procedure written for your own machine.

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
