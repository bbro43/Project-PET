# Elevators in BN1–BN6, 28 Dec 2026

Read from the ROMs' maps, warp tables and scripts; bn6f used only to find code.

| Where | Rooms | What the game does | ROM |
|---|---|---|---|
| BN6 Sky Town | 5/0 port ↔ 5/1 Sky Town | Warp type 0x20 (0x8005A50 → 0x800536E): fade, 0xA0 frames, sound 0xE7 up / 0xEC down, 0x171 on arrival. No menu, no moving doors | BN6 |
| BN6 inner doors | 5/1 ↔ 5/1, 5/2 ↔ 5/3 | Type 0x1C, 60 frames, sound 0x171 | BN6 |
| BN3 Hospital | 6/1 lobby, 6/2 2nd floor, 6/4 3rd floor, 6/5 basement | Button text, floor menu, then script command `FB 1C n`: a warp with a fade. No sound or doors | BN3 |
| BN3 SciLab | 2/1 lobby ↔ 2/3 Dad's lab floor | The same | BN3 |
| BN3 others | TV station 4/3, 4/5, 5/3; rock lift 3/6, 5/0, 7/1–7/3 | The same command | BN3 |
| BN2 Kotobuki | 7/1 lobby, 7/2–7/11 | Wall switch and floor menu. Doors face the camera | BN2 |
| BN2 Official Center | 1/2 ↔ 1/5 | Wall switch | BN2 |
| BN1 SciLab | 2/2, 2/3, 2/5, 2/6, 4/0 | Switch, needs the SciLab ID, floor menu | BN1 |
| BN4 NAXA | 5/3 lobby ↔ 5/1 roof | Ordinary warp at the door | BN4 |
| BN5 SciLab | 1/2 lobby ↔ 1/0 Dad's lab | Ordinary warp (type 0) at the door | BN5 |

Earlier candidates: bn3/human/2/3 is SciLab's upstairs with Dad's lab, 6/2 the Hospital's second floor, bn6/human/5/0 Sky Town's port. All three have an elevator door.

**Verified and used as is:** the rooms with their closed doors, call buttons and lamps; BN6's three sounds and its order of events.
**Not found in any of the games:** door-opening frames (object sheets of BN1, 3, 5, 6 and the rooms' unused tiles looked through), a door-slide sound, a car interior. BN6 object 7/110 is a whole car seen from outside, one still frame.
**Made by the app:** the opening, by sliding the room's own door pixels apart over a dark car; the floor names on black; the timing between the steps.

`DOORS` in src/story/elevators.mjs holds each door's place, measured on the drawn map. Missing BN6: the ride is silent. Missing the room's own ROM: that map can't be drawn at all, as anywhere in a story.
