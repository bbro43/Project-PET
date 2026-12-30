// Poses a cutscene can ask for by name (engine 1.14; the Navis' own tables 1.18, 28 Dec 2026). Every one is a sequence the games draw for that
// character on the map; nothing here is app-made. Read from the decoded sheets of BN3–BN6 (documentation/audit/2026-12-28-story-readiness.md).
// A Navi's sprites in the games of the BN4–6 net size are one character: a pose another game holds is drawn from that game's ROM (its
// colours and floor point match), and a game that isn't imported just leaves the character standing.
//   n                       a sequence of the sprite itself        [game, npc, seq]   another game's sprite of the same character
//   { 1, 3, 5, 7 }          one per facing (up-right, down-right, down-left, up-left); a straight facing takes its neighbour
//   once: 1                 played once and held on its last frame (a swing; Lan's `rise`: from the floor back to his feet)
const SAME = { 'bn6/55': 'mega', 'bn5/48': 'mega', 'bn4/64': 'mega', 'bn6/59': 'proto', 'bn5/52': 'proto', 'bn4/68': 'proto', 'bn6/57': 'guts', 'bn5/50': 'guts', 'bn4/66': 'guts', 'bn6/56': 'roll', 'bn5/49': 'roll', 'bn4/65': 'roll', 'bn6/58': 'glyde', 'bn5/51': 'glyde', 'bn4/67': 'glyde', 'bn1/57': 'roll1', 'bn2/69': 'roll1', 'bn3/71': 'num', 'bn4/80': 'num', 'bn6/0': 'lan', 'bn5/0': 'lan', 'bn4/0': 'lan' };
const six = (npc, a) => ({ 1: ['bn6', npc, a], 3: ['bn6', npc, a + 1], 5: ['bn6', npc, a + 2], 7: ['bn6', npc, a + 3] }), five = (npc, a, once) => ({ 1: ['bn5', npc, a], 3: ['bn5', npc, a + 1], 5: ['bn5', npc, a + 2], 7: ['bn5', npc, a + 3], ...(once ? { once: 1 } : {}) });
export const POSES = {
  mega: { prone: ['bn6', 55, 58], kneel: ['bn6', 55, 65], ready: six(55, 41), brace: six(55, 46), buster: six(55, 51), hurt: ['bn6', 55, 57], thrown: ['bn6', 55, 60], fallen: ['bn6', 55, 61], leap: ['bn6', 55, 67], crouch: ['bn6', 55, 70] },
  proto: { prone: ['bn4', 68, 27], kneel: { 3: ['bn6', 59, 44], 5: ['bn6', 59, 45] }, ready: five(52, 41), slash: five(52, 51, true), guard: ['bn5', 52, 46], hurt: ['bn5', 52, 56], fallen: ['bn5', 52, 57], signal: ['bn5', 52, 55] },
  guts: { ready: { 3: ['bn6', 57, 41], 5: ['bn5', 50, 45], 1: ['bn5', 50, 46] }, punch: { 3: ['bn6', 57, 41], 5: ['bn5', 50, 45], 1: ['bn5', 50, 46] }, slam: ['bn1', 93, 13], hurt: ['bn2', 76, 14], fallen: ['bn2', 76, 15], fists: ['bn2', 76, 16], prone: ['bn4', 66, 12] },
  roll1: { kneel: ['bn1', 57, 18], crouch: ['bn1', 57, 12], hurt: ['bn2', 69, 14], fallen: ['bn2', 69, 15], prone: ['bn2', 69, 15] }, // BN1's and BN2's Roll (engine 1.20)
  num: { beam: ['bn4', 80, 8] },
  roll: { ready: { 3: ['bn6', 56, 41], 5: ['bn5', 49, 45], 1: ['bn5', 49, 46] } },
  glyde: { ready: { 3: ['bn6', 58, 41], 1: ['bn5', 51, 46] }, prone: ['bn4', 67, 12], hover: ['bn2', 68, 14], glide: ['bn2', 68, 13], hurt: ['bn2', 68, 16], fallen: ['bn2', 68, 17], lunge: ['bn1', 56, 12], shoot: ['bn1', 56, 13] },
  lan: { prone: ['bn6', 0, 34], rise: ['bn4', 0, 34], sit: ['bn6', 0, 42], thrown: ['bn6', 0, 40], fallen: ['bn6', 0, 44], shock: ['bn6', 0, 43] },
};
export const POSE_NAMES = [...new Set(Object.values(POSES).flatMap(P => Object.keys(P)))];
export const POSES_1_20 = ['slam', 'fists', 'hover', 'glide', 'lunge', 'shoot', 'beam']; // first in engine 1.20
export const POSES_1_14 = ['prone', 'kneel']; // what engine 1.14 knew (packages written for it ask for no newer capability)
// The pose for a sprite and a facing: { game, npc, seq, once } or null (the character has no such view: it stands).
export function poseFor(o, name, dir = 3) {
  const who = SAME[`${o?.game || 'bn6'}/${o?.sprite}`], P = who && POSES[who][name]; if (!P) return null;
  if (Array.isArray(P)) return { game: P[0], npc: P[1], seq: P[2], once: name === 'rise' };
  const near = [[1, 7], [1, 3], [3, 1], [3, 5], [5, 3], [5, 7], [7, 5], [7, 1]][dir & 7], q = P[near[0]] || P[near[1]] || P[3] || P[5] || P[1];
  return { game: q[0], npc: q[1], seq: q[2], once: !!P.once };
}
