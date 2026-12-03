---
status: approved
---

# Design brief: ZeroState

## The one spatial moment
I stand in front of a hydraulic press and pinch STOP. It goes quiet, but three red lines on the outside of the machine keep pulsing: the power cable, the pressure hose and the heavy ram on top. The machine is OFF, but it is not safe yet. I walk around it, isolate and lock each energy source, release or block what is stored, then verify zero energy before I touch anything.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free.
- Why it's better than the phone or laptop version: the danger is shown on the machine itself, where I will put my hands, at real size, and I have to walk around the machine to find each source, like on a real job. Both hands stay free for the lock and tools. New maintenance technicians and ITI students usually train on unplugged classroom machines and never see trapped pressure or a suspended load.

## Product or overlay
- Type: product. It is a lockout/tagout trainer on one stand-in machine.
- What the real version would sense: in real use it would sit over a real machine; this version senses nothing.
- Stand-in for the preview: a virtual hydraulic press built from simple shapes, about 1.55 m wide overall (open frame 1.2 m plus the hydraulic unit on the left; the disconnect now sits in front of the right column) *(changed, was 1.8 m)*, 1.6 m tall, about 1.2 m deep including the control post *(changed, was 1.1 m)*, on the floor 2.0 m in front of the user *(changed, was 1.5 m)*, placed automatically at start (no setup screen). Open frame built from thin beams (two slim side columns, a thin crown beam with the cylinder on top, a narrow bed plate, the ram between) so it reads as lines with clear gaps and the room shows through; no large flat panels *(changed)*. Light sea-green frame with yellow edge trim, light steel ram, yellow control box and disconnect, red controls, bright orange safety block *(changed, was grey/green body; block was steel)*. Values (480 V, 2,400 psi, 450 kg) are illustrative for a fictional machine.

## Where things live
- Where the user is looking during the main task: at the part of the machine they are working on, at chest to waist height, about arm's length away (they walk up to each side).
- Energy lines: run OUTSIDE the machine like on a real one, no x-ray or see-through effect, about 4 cm thick, bright and unlit *(changed)*. Power: wall → disconnect → cable down the right side and along under the bed to the motor *(changed: the motor now sits under the bed so the cable is visible from the start view)*. Pressure: hose → cylinder. Gravity: the ram on top with downward arrows.
- Control box (front, right of the ram): one big STOP button (bright red face) above one big Try start button (light face) *(changed: side by side before; faces brightened so they do not vanish on the additive display)*, about 1.1 m high (default), each about 8 cm across (default). STOP is in view from the start position. Each button is centred exactly on its disc *(changed)*. An inactive button has a dim face (about 45 % brightness, so it reads as a dimmed button, not a hole) and a dim caption: TRY START is dim until STOP, STOP is dim after it is pressed. Active: STOP bright red, TRY START light grey, RESET light *(changed)*.
- Electrical, 480 V: disconnect switch at the front right corner at chest height, about 1.3 m, on a short bracket about 20 cm in front of the right column, so it is reachable from the right side and from the front and nothing solid sits behind it when you stand at the right side (the wall feed pole stands behind the column) *(changed: moved about 34 cm in from 30 cm outside the column, so the "480 V live" label and the red feed cable are in the start view)*. Padlock + tag appear on it when locked.
- Hydraulic, 2,400 psi: ball valve at the back left, about 1.1 m high, and a bleed valve below it at about 0.8 m. Padlock appears on the ball valve when closed. The bleed knob has a pointer with a marker at one end and turns 90° when bled, so the turn is visible *(changed)*.
- Gravity, 450 kg ram: on top of the machine, held about 40 cm above its rest position (default). The safety block (about 15 × 15 × 30 cm, default, bright orange safety colour *(changed)*) sits on a bracket on the left side at about 1.0 m, 8 cm forward of the frame so it starts at the same distance from the start position as the slot and a mouse drag carries it straight in *(changed)*.
- Labels: one small label per part, 5 words max, right next to the part, never in front of the face. Examples: "480 V live", "2400 psi trapped", "450 kg suspended". "480 V live" sits just above and left of the disconnect, beside its red feed cable, at about 1.55 m *(changed, was right of the disconnect at 1.3 m and outside the start view)*; "2400 psi live / trapped" is larger (1.4×) and sits beside the ball valve, between the valve and the left column, clear of the column's yellow trim, readable from the start position *(changed)*; "450 kg suspended" sits next to the ram on the front-left, so it is seen from the safety block station and never over the disconnect *(changed)*. A label is hidden while a solid machine part is between the user and it, so far labels never show through the machine *(changed)*.

## Hands and input
- STOP: pinch the big button on the control box.
- Disconnect: pinch it; the lever moves to OFF (short animation), a clunk, the lock and tag appear.
- Ball valve: pinch it; the lock appears, the line turns amber (pressure still trapped).
- Bleed valve: pinch it; hiss, the knob turns 90°, the pressure line turns grey. Pinched before the ball valve is closed, nothing changes but the pressure label reads "Close valve first" for 2 s, the pressure line flashes red for 2 s and a short buzz plays *(changed: wrong-order feedback)*.
- Safety block: grab it, move it under the ram and release. While it is held, the slot outline glows brighter and thicker *(changed)*. It snaps into place if released within 15 cm of the slot horizontally (height may be off by up to 25 cm) *(changed, was 10 cm)*; released anywhere else, it slides back to its bracket in about 0.4 s, so it never floats or stays inside the ram *(changed, was: stays where dropped)*. On snap the ram lowers onto the block in about 0.4 s and rests on it, then the thud plays and the downward arrows hide *(changed: ram settles)*.
- Try start: pinch the big button on the control box.
- RESET: after "Zero energy verified" the top button reads RESET (light face, active). Pinching it restores the running press with its hum and every source live, so the user can train again. For 0.8 s after RESET the top button rests (dim, ignores pinches), so a double pinch cannot press STOP straight away *(changed)*.
- Pinch only plus one grab. No custom gestures, no voice.
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none.

## When things show
- Machine at start: running, with motor hum. Only STOP is active.
- Energy lines: red after STOP → amber for trapped pressure → grey when that source is safe → the whole machine turns green at the end: every body part (frame, bed, crown, ram, cylinder, control box, disconnect, valves, hydraulic unit) and all lines, with the ram arrows hidden *(changed, was the bed only)*. The safety block keeps its orange safety colour so "block under the ram" stays visible in the final frame, and the slot outline under it turns green *(changed)*.
- Labels: appear after STOP when I am within about 2.8 m of that part *(changed, was 1.2 m; 2.5 m was asked, but the pressure label sits about 2.55 m from the start position, so 2.8 m keeps a margin)* and disappear when that energy is at zero. From the start position all three labels are in view, together with a stretch of the red power cable *(changed: the power label was about 27° to the right)*.
- Lock and tag: hidden until that source is locked, then stay visible.
- Final message: "Zero energy verified · Training simulation", light text on two lines, large enough to read from 2 m (still small next to the machine), above and left of the control box, in clear air above the crown beam, so the second line no longer crosses it *(changed, about 8 cm higher; 15 cm pushed the first line out of the start view)*, only after a successful Try start.
- Sounds: motor hum while running; silence plus a low pulse after STOP; clunk for the lock; hiss for the bleed; thud when the block snaps; alarm if Try start is pressed too early; a short, quieter buzz for a wrong-order bleed *(changed)*.
- If something needs attention out of view: the low pulse after STOP, and on an early Try start the live lines flash red for 5 s (or until the next successful action) with the alarm, and a short light text on two lines names them, e.g. "Still live:" / "power, pressure, gravity", centred over the ram between the ram and the crown beam, left of the control box, so the whole text is in the start view *(changed: one line above the control box ran past the right edge of the start view)*. No arrows.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. After STOP the motor sound stops but all three lines are still red.
2. Pinching the disconnect turns the power line grey and shows a lock and tag.
3. Closing the pressure valve turns its line amber; only the bleed valve turns it grey.
4. Dropping the block under the ram turns the ram line grey.
5. Try start with any line still live sets off the alarm and flashes that line; with all three safe, nothing moves and the machine turns green with "Zero energy verified".
6. RESET after "Zero energy verified" brings back the running press with every source live and the block on its bracket *(changed)*.

## Out of scope
- More than one machine, levels, scores, badges or a score screen.
- X-ray / see-through effects, machine shaking.
- Real valve rotation physics (pinch = short animation; only the block is drag-and-snap).
- Voice-over inside the Lens, AI, recognizing a real machine, marker or image tracking.
- AI-generated 3D models, textures, icons or music: no Snap login, so build only from primitive shapes and simple materials, with our own synthesized WAV sound effects.

## Risks and open questions
- At 1.8 m wide and 1.5 m away the whole machine does not fit in the glasses' narrow view at once. Kept on purpose: walking around the machine to each source is part of the training. Each task area (control box, right side, back left, top/left bracket) should fit in view when standing at it.
- Real lockout procedures are machine-specific, and real verification is more than pressing Try start. The Lens says "Training simulation" and does not claim to replace a real procedure.
- Feel unproven: comfort over time, real hand tracking on small valves, how it reads on top of a real machine.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
