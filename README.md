# ZeroState

**The machine is OFF. Is it safe?** A lockout/tagout trainer for Snap Spectacles.

**Demo video (2:26):** https://youtu.be/zc5N7mmJyJA

![After STOP: the press is quiet, but three energy lines are still live](devpost/screenshots/02-start-view-after-stop.png)

## The problem

A machine that has been switched off can still kill. Power can still be on at the disconnect, pressure can stay trapped in a hydraulic line, and a heavy ram can still be hanging in the air. NIOSH Alert 99-110 reviewed 152 workplace deaths from uncontrolled hazardous energy: 82% involved a failure to fully de-energize, isolate, block or dissipate the energy, and another 7% a failure to verify that it was off.

New maintenance technicians and ITI students mostly practise on unplugged classroom machines. Nothing in that room is trapped or suspended, so they never see the danger they will meet on the job.

## The solution

ZeroState puts a hydraulic press in front of you at real size and shows its hidden energy on the machine itself.

1. **Pinch STOP.** The flywheel stops and the motor goes quiet, but three red lines appear and keep pulsing: the 480 V power cable, the 2,400 psi pressure hose and the 450 kg ram on top. A short label on each part names the energy.
2. **Walk around the machine** and make each source safe, like on a real job:
   - **Power:** pinch the disconnect. The lever drops, and a padlock and tag appear. The cable from the disconnect to the motor turns grey. The wall feed stays red with a *Line side live* label, because the lock only isolates what is downstream of it.
   - **Pressure:** close the ball valve. The line turns **yellow**, because the pressure is still trapped. Only the bleed valve brings it to grey. Bleed first, and the bleed valve refuses with *Close valve first*.
   - **Gravity:** grab the orange safety block and place it under the ram. It snaps into place within 15 cm of its slot, the ram settles onto it (gap under 0.5 cm, checked by LEAF), the ram line turns grey and the arrows disappear.
3. **Try start to verify.** If any source is still live, the alarm sounds, every live line flashes red and a short line says what is still live. With all three safe, nothing moves and the machine turns green: *Zero energy verified · Training simulation.* Pinch **RESET** to train again.

Your hands stay free to pinch and grab the parts themselves, and the danger is shown exactly where you will put your hands. That is why it is built for glasses and not for a phone.

| Running | Disconnect locked | Pressure trapped |
|---|---|---|
| ![Press running, flywheel turning](devpost/screenshots/01-start-view-running.png) | ![Disconnect locked: load side grey, line side still live](devpost/screenshots/03-right-side-disconnect-locked.png) | ![Ball valve closed: pressure trapped (yellow)](devpost/screenshots/04-back-left-valves.png) |

| Bleed before the valve | Try start too early | Zero energy verified |
|---|---|---|
| ![Wrong order: Close valve first](devpost/screenshots/06-wrong-order.png) | ![Still live: the sources not yet safe](devpost/screenshots/07-still-live.png) | ![The whole machine green, block under the ram](devpost/screenshots/05-final-zero-energy-verified.png) |

## Who it is for

New maintenance technicians, ITI and vocational students, and the trainers who teach them lockout/tagout.

## On a real machine

The energy lines, labels, locks and the safety-block slot are a separate layer from the press body. The press in this Lens is a stand-in so that anyone can try the flow anywhere. The next step is to line that layer up once over a real press in a workshop, so the trainee sees the hidden energy on the actual disconnect, valve and ram they will lock out.

## How it was planned and built

- **Planned** with the Learn AR with SPECS skill pack (`plan-lens`). The approved design brief is in [`devpost/design-brief.md`](devpost/design-brief.md). Changes made after reviewing the first build are marked *(changed)* in the brief.
- **Built** with the CLAD plugin and the Lens Studio MCP server in Lens Studio 5.25.1, for SPECS, using the Spectacles Interaction Kit and UI Kit.
- **Tested** with one LEAF scenario per done criterion in the brief. All 7 pass in the Lens Studio preview (criterion 5 has two scenarios: an early Try start and a verified one):

| Done criterion | LEAF scenario |
|---|---|
| After STOP the motor stops but all three lines stay red | `ZS1_StopKeepsLinesRed` |
| The disconnect turns the load side grey, keeps the line side live and shows a lock and tag | `ZS2_DisconnectLocksPower` |
| The ball valve leaves pressure trapped (yellow); only the bleed valve turns it grey | `ZS3_PressureValveThenBleed` |
| The block under the ram turns the ram line grey and the ram rests on it | `ZS4_BlockUnderRam` |
| An early Try start sounds the alarm and flashes the live line | `ZS5a_EarlyTryStartAlarms` |
| With all three safe, Try start turns the machine green | `ZS5b_ZeroEnergyVerified` |
| RESET after Zero energy verified brings back the running press | `ZS6_ResetTrainsAgain` |

The latest run is in [`devpost/leaf-results.txt`](devpost/leaf-results.txt). To run them yourself, use the LEAF panel, or turn on **Auto Run** on the `ZeroStateScenarioClient` component of the `LeafIndex` object and start the preview; the Logger then prints `ZS_LEAF PASS` per scenario and a summary (turn **Auto Run** off again afterwards; it is off in the saved project). ZS4 grabs the block with a real LEAF hand and drags it to its slot under the ram. It also checks the edges of the release rule by placing the block at exact distances (25 cm and 16 cm away: no snap; 14 cm away and 20 cm too high: snaps).

- **Assets:** the press is built only from primitive shapes and simple materials. The six sound effects (motor hum, low pulse, clunk, hiss, thud, alarm) were synthesized for this project.

- **Reviewed** after the build in several rounds of testing in the preview (first-timers, speed runners, walkers at 1 m and 2.5 m, a trainer running RESET twice, wrong orders) and fixed each finding.

## Challenges and what I learned

- **Showing "off but not safe".** The first build covered the view with a large translucent press. An open frame with thin beams and bright, pulsing lines made the energy readable from 2 m.
- **Colours must not compete.** Trapped pressure first used amber, which looked like the orange safety block. It is now a clear yellow, so "still dangerous" and "safety device" read differently.
- **Labels that tell the truth from every side.** A far label could appear on top of a near part, so labels hide when a nearer part or line covers them.
- **Domain accuracy.** Locking the disconnect does not make the wall feed safe, so that part stays live.

## What's next

- Line the energy layer up on a real press in a workshop.
- More machines (conveyor, packaging line) with their own energy sources.
- A trainer view that shows every label at once for a class.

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

The project starts from the Lens Studio SPECS Base Template and the packages that came with it: Spectacles Interaction Kit, UI Kit, Icons, Motion, Bitmoji 3D, LEAF and the two Lens Studio preview agent packages. Everything else was made during the hackathon.

## Note

ZeroState is a training simulation on one fictional machine; the values (480 V, 2,400 psi, 450 kg) are illustrative. Always follow the lockout/tagout procedure written for your own machine.

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
