// What MegaMan holds while he uses a BN1 / BN2 chip, as the games draw it (sprite, animation by frame, palette), logged from the running games
// (documentation/audit/2026-12-31-bn12-chip-looks.md). Frames count from the chip's use. Numbers only; the art comes from the imported ROM.
const bow = (key, n, gap) => ({ key, plan: [[0, 's0'], ...Array.from({ length: n }, (_, i) => [24 + i * gap, 's1']), [24 + n * gap, 's2']] });
const fan2 = { key: 'bn2:c:18', plan: [[0, 's0'], [11, 's1'], [12, 's2'], [44, 's3']] }, fan1 = { key: 'bn1:0:b4', plan: [[0, 's0'], [11, 's2'], [71, 's3']] };
const fire = { key: 'bn1:0:7c', plan: [[0, 's0'], [46, null]] }, pick = { key: 'bn1:0:74', plan: [[0, 's0'], [32, 's1']] };
const hammer = pal => ({ key: 'bn1:0:bb', pal, plan: [[0, 's0'], [76, 's1'], [81, null]] }), blade = key => ({ key, plan: [[0, 's0'], [22, null]] });
const flash = (key, seq) => ({ key, flash: true, plan: [[0, seq], [6, null]] }); // only the muzzle flash is the chip's own; the buster stays
export const ARM12 = {
  DoubNdl: bow('bn2:c:15', 2, 20), TripNdl: bow('bn2:c:15', 3, 20), QuadNdl: bow('bn2:c:15', 4, 20), Trident: bow('bn2:c:15', 3, 20),
  TriArrow: bow('bn1:0:98', 3, 20), TriSpear: bow('bn1:0:98', 3, 14), TriLance: bow('bn1:0:98', 3, 8),
  Twister: fan2, Blower: fan2, Typhoon: fan1, Huricane: fan1, Cyclone: fan1, FireTowr: fire, AquaTowr: fire, WoodTowr: fire,
  'X-Panel1': pick, 'X-Panel3': pick, Gaia1: hammer(0), Gaia2: hammer(1), Gaia3: hammer(2),
  CrossGun: flash('bn2:c:23', 's0'), BubCross: flash('bn2:c:23', 's0'), HeatCros: flash('bn2:c:23', 's0'), Heater: flash('bn1:0:d8', 's1'), Mindbndr: { flash: true, plan: [] },
  FireBlde: blade('bn2:c:10'), ElecBlde: blade('bn2:c:11'), AquaBlde: blade('bn2:c:12'),
};
// The games' own bursts, by the chip's game: effect 0 of BN2 (sprite 0x14/0x00) and BN1's explosion (sprite 0xD7).
export const BLAST = { bn2: ['bn2:14:0', 's0', 29], bn1: ['bn1:0:d7', 's0', 28] };
// Group shots: each panel of the burst (sprite, frames); the shot leaves on frame `at`.
export const BURST = { CrossGun: ['bn2:14:3', 10, 5], BubCross: ['bn2:c:8', 24, 5], HeatCros: ['bn2:c:7', 34, 5], Heater: ['bn1:0:7f', 38, 2] };
// BN2's hit effect (sprite 0x14/0x02) with a chip's animation, up to a few pixels off the enemy.
export const spark2 = (s, rng, x, y, anim, life) => s.effects.push({ kind: 'bfx', key: 'bn2:14:2', seq: 's' + anim, x, y, z: 16, dx: Math.floor(rng(s) * 9) - 4, t: 0, life });
