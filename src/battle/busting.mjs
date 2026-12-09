// Busting level and the net-battle reward (owner, 8 Dec 2026: Zenny and HP recovery after battles on the net).
//
// The level follows BN6's rules as players' guides give them; the game code that scores it is not traced yet (the result
// screen reads it from the battle's result struct, 0x802C34E, but where that is filled was not found), so these points
// are unverified:
//   delete time — viruses: ≤ 5 s 7, ≤ 12 s 6, ≤ 36 s 5, else 4; a Navi: ≤ 30 s 10, ≤ 40 s 8, ≤ 50 s 6, else 4
//   hits taken  — none +1, one 0, two −1, three −2, more −3
//   moved two panels or fewer +1; two enemies deleted at once +2, three +4; +1 per counter hit
// 11 or more shows as S. The reward is app-made: Zenny from the level and the enemies' total HP, and HP back.
export const S_RANK = 11;
export function bustingLevel(tally, navi = false) {
  const t = tally?.t ?? 0, sec = t / 60;
  let lv = navi ? (sec <= 30 ? 10 : sec <= 40 ? 8 : sec <= 50 ? 6 : 4) : (sec <= 5 ? 7 : sec <= 12 ? 6 : sec <= 36 ? 5 : 4);
  const h = tally?.hits ?? 0; lv += h === 0 ? 1 : -Math.min(3, h - 1);
  if ((tally?.moves ?? 0) <= 2) lv += 1;
  const m = tally?.multi ?? 1; lv += m >= 3 ? 4 : m === 2 ? 2 : 0;
  lv += tally?.counters ?? 0;
  return Math.max(1, Math.min(S_RANK, lv));
}
// Zenny: 10 × ⌈level × the enemies' total max HP ÷ 200⌉; HP back: 3% of max HP per level (app-made).
export function netReward(level, enemyHp, maxHp) {
  return { zenny: 10 * Math.max(1, Math.ceil(level * enemyHp / 200)), heal: Math.round(maxHp * level * 3 / 100) };
}
export const deleteTime = frames => { const cs = Math.floor(frames * 100 / 60), m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60; return `${m}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
