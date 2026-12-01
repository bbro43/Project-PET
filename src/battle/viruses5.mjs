// BN5 virus families (data/bn5-viruses.mjs; AI read from the Team ProtoMan ROM: virus object t1 0 → actor type 0 0x8104444,
// attack lists 0x81044EC by AI index, sprites 4/AI from enemy_getStruct1 0x8104578, palette = version × its byte 2).
// Values and their sources are in data/rules.mjs AI (BN5 families). Shared families (Mettaur, Trumpy, WindBox, Catack,
// Champy) stay BN6's.
import BN5V from '../../data/bn5-viruses.mjs';
import { AI } from '../../data/rules.mjs';
import { standable } from './panels.mjs';

export const BN5_VIRUS_FAMILIES = ['Powie', 'Bugtank'];
export const BN5_VIRUS_SPRITE = Object.fromEntries(Object.keys(BN5V.families).map(f => [f, 'bn5' + f.toLowerCase()]));
const PAL_STEP = { Powie: 3, Bugtank: 1, Handi: 1, Dominerd: 1, MetFire: 2, Shakey: 3, NinJoy: 1, Lark: 1, BomBoy: 1, Zomon: 1, CanGard: 1, Drixol: 1, Batty: 1, Skarab: 1, Draggin: 3, Whirly: 1, Marina: 1, Flashy: 2, Eleogre: 1, Cactikil: 1, WuNote: 1, Appley: 1, BigBrute: 1, TinHawk: 1, Bladia: 1 }; // enemy_getStruct1 byte 2
export const bn5Palette = (family, v) => v * (PAL_STEP[family] ?? 1);

const setAnim = (e, anim) => { e.anim = anim; e.animT = 0; };
const go = (e, state, anim) => { e.state = state; e.stateT = 0; if (anim) setAnim(e, anim); };
const dazed = e => e.blind > 0 || e.confused > 0;
const pv = (param, v) => Array.isArray(param.value) ? param.value[v] : param.value;
// a short ROM effect (t4 0x0 types 0x14 / 0x15: sprite 0x14/0x0D animation 2 / 3, 4 frames)
const fx = (api, e, seq, x, y, z = 16, n = 4) => (api.s.spawning || api.s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) { h.draw = { key: 'bn5fx13', seq, x, y, z }; return h.t < n; } });
const freeOwn = (api, e, test = () => true) => { const out = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'e' && standable(api.s, x, y) && !api.at(x, y) && test(x, y)) out.push([x, y]); return out; };
const pick = (api, l) => l.length ? l[Math.floor(api.rng() * l.length)] : null;
const OFF = { 0: [], 5: [[0, -1], [0, 1]], 30: [[1, 0], [-1, 0]], 10: [[0, -1], [0, 1], [1, 0], [-1, 0]] }; // hit regions (data/rules.mjs REGIONS)

export const BN5_VIRUS_BEHAVIOUR = {
  // Bugtank (AI 3, attack list 0x8105DBC): slides up and down its column 3–5 times (turning at the edges), then lobs a bomb at
  // MegaMan's panel that hits his column (t3 0x24 types 4 / 6 / 7: plain, paralysis, 0xFB "reduce power").
  Bugtank(e, api) {
    const P = AI.Bugtank, s = api.s, p = s.player, v = e.variant;
    if (e.c === undefined) { e.dir = e.y === 2 ? 0 : e.y === 0 ? 1 : Math.floor(api.rng() * 2); e.c = 0; e.moves = 0; e.think = 40; } // 0x8105E0C
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'slide': { const t = e.stateT, n = e.slideN, f = Math.min(1, t / n);
        e.drawY = e.from + (e.dest - e.from) * f; if (t === Math.ceil(n / 2)) e.y = e.dest;
        if (t >= n) { e.y = e.dest; e.drawY = e.y; setAnim(e, 'idle'); go(e, 'idle', null); e.think = 1; } return; }
      case 'fire': { const F = P.fire.value, t = e.stateT - 1;
        if (t === 0) { setAnim(e, 'fire'); e.counterT = 20; e.tx = p.x; e.ty = p.y; e.flight = F.flight[Math.min(5, Math.abs(e.tx - e.x))]; }
        if (t === 3) bomb();
        if (t >= e.flight) { setAnim(e, 'idle'); go(e, 'idle', null); e.think = pv(P.after, v) || 1; } return; }
    }
    function step() { // 0x8105FAC: the panel above / below (by its direction), else the other way
      for (const d of [e.dir, 1 - e.dir]) { const y = e.y + d * 2 - 1; if (y >= 0 && y <= 2 && standable(s, e.x, y) && !api.at(e.x, y) && api.side(e.x, y) === 'e') { e.dir = d; return y; } }
      return null; }
    function decide() {
      if (!e.moves) e.moves = 3 + Math.floor(api.rng() * 3);
      if (e.moves > 0) { const y = step(); if (y === null) { e.think = 60; return; }
        e.from = e.y; e.dest = y; e.slideN = Math.ceil(24 / pv(P.speed, v)); setAnim(e, 'move'); go(e, 'slide', null);
        if (--e.moves === 0) e.moves = -1; return; }
      e.moves = 0;
      if (dazed(e) && api.rng() < 0.5) { e.think = pv(P.after, v) || 1; return; }
      go(e, 'fire', null);
    }
    function bomb() { // t3 0x24 from 21 px ahead, 26 px up, to MegaMan's panel in the version's flight time; a column hit there
      const F = P.fire.value, type = pv(P.type, v), d = pv(P.damage, v), tx = e.tx, ty = e.ty, x0 = e.x - 21 / 40, n = e.flight - 3, g = 0.1875;
      const vz = (n * g) / 2 - 26 / n; (s.spawning || s.hazards).push({ kind: 'fn', owner: e.id, t: 0, step(h) {
        const k = h.t, f = Math.min(1, k / n); h.draw = { key: 'bn5throwbomb', seq: 'ball', x: x0 + (tx - x0) * f, y: e.y + (ty - e.y) * f, z: Math.max(0, 26 + vz * k - g * k * k / 2) };
        if (type >= 4 && ((k >> 3) & 1) === 0) h.lit = [[tx, ty]]; else h.lit = null;
        if (k < n) return true;
        if (standable(s, tx, ty)) api.hitPlayerCells([[tx, ty - 1], [tx, ty], [tx, ty + 1]].filter(([, y]) => y >= 0 && y <= 2), d, type === 6 ? { status: 0x10 } : {});
        s.effects.push({ kind: 'blast', x: tx, y: ty, t: 0 }); return false; } });
    }
  },
  // Powie (AI 2, attack list 0x8105A1C): hops about its area; every 2+ hops (counter + 1, or + 2 one time in 5) with no other
  // Powie stomping, it warps over MegaMan and stomps his panel.
  Powie(e, api) {
    const P = AI.Powie, s = api.s, p = s.player, v = e.variant;
    if (e.c === undefined) { e.c = 0; e.think = 1; }
    switch (e.state) {
      case 'idle': if (--e.think > 0) return; return decide();
      case 'wait': if (e.stateT >= pv(P.wait, v)) { go(e, 'idle', null); e.think = 1; e.next = 'hop'; } return;
      case 'hop': { // attack 8 0x81056A8: animation 1 for 5, then a 40-frame arc (6.25 px a frame up, gravity 6.25 / 20); animation 2 to its end
        const H = P.hop.value, t = e.stateT - 1;
        if (t === 0) { setAnim(e, 'crouch'); e.from = [e.x, e.y]; }
        if (t < 5) return;
        const k = t - 5, f = Math.min(1, k / H.frames);
        if (k === 0) { setAnim(e, 'idle'); e.airborne = true; }
        e.drawX = e.from[0] + (e.dest[0] - e.from[0]) * f; e.drawY = e.from[1] + (e.dest[1] - e.from[1]) * f;
        e.z = Math.max(0, H.rise * k - H.rise / (H.frames / 2) * k * (k - 1) / 2);
        if (k < H.frames) return;
        e.z = 0; e.airborne = false; [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; setAnim(e, 'land');
        return go(e, 'landed', null);
      }
      case 'landed': if (e.stateT >= P.hop.value.land) { go(e, 'idle', 'idle'); e.think = 1; } return;
      case 'stomp': { // attack 9 0x81057EE
        const S = P.stomp.value, t = e.stateT - 1, hold = pv(P.hold, v);
        if (t === 0) { fx(api, e, 'warp', e.dest[0], e.dest[1], 80); e.home = [e.x, e.y]; } // effect 0x15 80 px over the target
        if (t === 3) { fx(api, e, 'boom', e.x, e.y); [e.x, e.y] = e.dest; e.drawX = e.x; e.drawY = e.y; e.z = 50; e.airborne = true; setAnim(e, 'drop'); }
        if (t > 3 + hold && t <= 3 + hold + 4) e.z = Math.max(0, 50 - 12.5 * (t - 3 - hold));
        const L = 3 + hold + 4;
        if (t === L) { e.z = 0; e.airborne = false; e.counterT = 15; setAnim(e, 'stomp');
          api.hitPlayerAt(e.x, e.y, e.damage); }
        if (t === L + 2 && standable(s, e.x, e.y)) { // 0x810593C: shake, sound 0xC0, the shock (region by version), the panel cracks
          s.effects.push({ kind: 'shake', t: 0, life: 20 });
          const R = OFF[pv(P.shock, v)]; if (R.length) api.hitPlayerCells(R.map(([dx, dy]) => [e.x + dx, e.y + dy]), e.damage);
          if (api.panelType(e.x, e.y) === 'cracked') e.breakLater = true; else api.crackPanel(e.x, e.y);
        }
        if (t === L + 37) fx(api, e, 'warp', e.home[0], e.home[1], 16);
        if (t === L + 40) { fx(api, e, 'boom', e.x, e.y); const at = [e.x, e.y]; [e.x, e.y] = e.home; e.drawX = e.x; e.drawY = e.y; if (e.breakLater) api.crackPanel(...at); e.breakLater = false; e.attacking = false; go(e, 'idle', 'idle'); e.think = 1; }
        return;
      }
    }
    function decide() {
      if (e.next === 'hop') { e.next = null; const d = pick(api, freeOwn(api, e, (x, y) => x !== e.x || y !== e.y)); if (!d) { go(e, 'wait', 'idle'); return; } e.dest = d; return go(e, 'hop', null); }
      if (e.c >= 2 && !s.enemies.some(o => o !== e && o.hp > 0 && o.family === 'Powie' && o.attacking)) { // 0x8105A90
        e.c = 0; e.attacking = true;
        if (dazed(e)) { const l = []; for (let x = 0; x <= 5; x++) for (let y = 0; y < 3; y++) if (api.side(x, y) === 'p' && standable(s, x, y)) l.push([x, y]); e.dest = pick(api, l) || [p.x, p.y]; }
        else e.dest = [p.x, p.y];
        return go(e, 'stomp', null);
      }
      if (!(dazed(e) && api.rng() < 0.5)) e.c += Math.floor(api.rng() * 5) === 0 ? 2 : 1;
      go(e, 'wait', 'idle');
    }
  },
};
