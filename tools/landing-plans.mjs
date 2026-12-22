// The gateway landings' plans (Phase 4M). World units; [x0, y0, x1, y1) rectangles. at(rect, dx, dy, up, down) = one copy.
const at = (r, dx, dy, up = 0, down = 0, top = 0) => [...r, dx, dy, up, down, top];
// BN1 Comp 83-1: the map's own square (floor −392…−272 × 80…200) with a piece of its brown walkway leading to it.
const SQ = [-400, 80, -272, 208], sq = (x, y) => [at(SQ, x + 400, y - 80, 0, 18), ...[[-400, 80], [-272, 80], [-272, 208]].map(([a, b]) => at([a - 7, b - 7, a + 7, b + 7], x + 400, y - 80, 0, 6))], // the platform and its corner posts
  sqFloor = (x, y) => [x + 8, y, x + 128, y + 120];
const DOWN = [-352, 16, -320, 72], RIGHT = [-300, -16, -236, 16]; // walkway going down-right (y) and up-right (x)
const down = (x, y) => at(DOWN, x + 352, y - 16, 0, 16), right = (x, y) => at(RIGHT, x + 300, y + 16, 0, 16);
export const BN1 = {
  '83-0': { seed: [-336, 0], grow: [0, 8],
    copy: [right(-496, -112), right(-496, -32), sq(-592, -176), sq(-592, -32), down(-88, 160), sq(-96, 200), down(-208, 254), sq(-248, 296)].flatMap(c => Array.isArray(c[0]) ? c : [c]),
    floor: [sqFloor(-592, -176), [-472, -112, -432 + 8, -88], sqFloor(-592, -32), [-472, -32, -424, -8], sqFloor(-96, 200), [-80, 152, -56, 200], sqFloor(-248, 296), [-200, 240, -176, 296]] },
};
// BN3 ACDC Square: a second copy of its small green platform and bridge, on the same side of the plaza.
export const BN3 = {
  '90-3': { seed: [20, -60], copy: [at([-176, -32, -112, 0], 0, 96, 0, 14), at([-272, -64, -176, 32], 0, 128, 0, 24)], floor: [[-264, 64, -176, 152], [-176, 64, -104, 88]] },
};
// BN4 Comp 80-1: the middle platform, its two lower openings closed with the west platform's rim, and one truss.
export const BN4 = {
  '80-0': { seed: [28, -76], grate: true, grow: [6, 0], copy: [at([-48, -48, -12, -16], -344, 0, 0, 8, 1), at([-16, -80, 80, 16], -472, 0, 0, 18, 1), at([-368, -64, -352, -8], -122, 0, 0, 18, 1), at([-350, 0, -272, 16], -122, 0, 0, 24, 2), at([-250, 0, -208, 18], -182, 0, 0, 15, 2), at([-416, 228, -396, 244], 0, -200, 0, 0, 2)],
    floor: [[-480, -80, -392, 8], [-392, -48, -352, -24]] },
};
// BN4 Undernet 3: three copies of its platforms with their own piece of walkway.
BN4['94-2'] = { seed: [292, 90], grow: [14, 3],
  copy: [
    at([-468, -98, -440, -76], 236, -202, 34, 0, 2), // one small flame beside the west dead end makes way
    at([-600, 56, -504, 152], 352, -448, 0, 22, 1), at([88, -120, 112, -34], -256, -256, 0, 8, 1), at([40, -40, 73, -14], -240, -256, 0, 8, 1), at([56, -14, 73, -8], -240, -256, 0, 2, 1), at([-200, -262, -190, -240], 0, 0, 0, 10, 1), at([-190, -272, -168, -240], 0, 0, 3, 10, 1), // west: the south-west platform, its opening closed with the middle one's rim, and its walkway
    at([296, -392, 392, -296], 24, 448, 0, 22, 1), at([271, -368, 312, -328], 24, 448, 3, 8, 1), at([280, 80, 312, 112], 0, 0, 6, 10, 1), // east: the north platform
at([-600, 56, -504, 152], 1024, -448, 0, 22, 1), at([88, -120, 112, -34], 416, -256, 0, 8, 1), at([40, -40, 73, -14], 432, -256, 0, 8, 1), at([56, -14, 73, -8], 432, -256, 0, 2, 1), at([472, -262, 482, -240], 0, 0, 0, 10, 1), at([482, -272, 504, -240], 0, 0, 3, 10, 1), // north-east: the south-west platform again
    at([-600, 56, -504, 152], 96, -256, 0, 22, 1), at([-516, 84, -472, 112], 96, -256, 0, 8, 1), at([-376, -176, -344, -144], 0, 0, 6, 10, 1)], // the west loop's corner: and once more
  floor: [[-240, -392, -152, -304], [-192, -304, -168, -264], [328, 56, 416, 144], [296, 88, 328, 112], [432, -392, 520, -304], [480, -304, 504, -264], [-496, -200, -408, -112], [-408, -168, -360, -144]] };
// BN4 93-0: its yellow square and the straight of its yellow walkway, west of the walkway to the north-west dead end.
BN4['93-0'] = { seed: [-228, 292],
  copy: [...[72, 94, 116, 138, 150].map(x => at([-168, 272, -144, 312], x + 168, -656, 0, 6, 1)), at([-288, 244, -180, 348], 248, -688, 0, 8, 1), ...[24, 48].map(d => at([-207, 243, -182, 250], 248 - d, -688, 0, 0, 1))],
  floor: [[-32, -440, 72, -352], [72, -376, 176, -352]] };
export const PLANS = { bn1: BN1, bn3b: BN3, bn3w: BN3, bn4rs: BN4, bn4bm: BN4 };
