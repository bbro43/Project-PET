// Story content validator (Checkpoint C): checks a scenario against its areas, devices, Net destinations and actors before
// it runs. Returns { errors, warnings } as strings naming the record responsible. Checks: unknown ops, references to
// missing events / objectives / encounters / areas / spawns / devices / Net IDs / actors, grants without a claim ID and
// claim IDs used twice, devices without a return anchor, encounters without a defeat path, guest Navis that aren't
// playable, events that transfer straight back into an area whose arrival event transfers again with nothing that waits
// (an automatic cycle), objectives no event sets (unreachable), and areas with no way out (dead ends).
import { OPS, FUTURE_OPS, opName } from './script.mjs';

export function validateScenario(SC, { areas, devices = {}, nets = {}, actors = {}, playable = [] }) {
  const errors = [], warnings = [], claims = new Map(), setObjectives = new Set([SC.objective]);
  const ref = (ok, what, where) => { if (!ok) errors.push(`${where}: ${what}`); };
  const ids = new Set();
  for (const [k, E] of Object.entries(SC.events || {})) { ref(E.id === k, `id ${E.id} differs from its key`, k); if (ids.has(E.id)) errors.push(`${k}: duplicate event id`); ids.add(E.id); }
  const spawnOk = (a, s) => !!areas[a] && (!s || !!areas[a].spawns?.[s]);
  ref(spawnOk(SC.start?.area, SC.start?.spawn), `start ${SC.start?.area}/${SC.start?.spawn} unknown`, SC.id);
  const walk = (ops, where) => {
    for (const op of ops || []) {
      const k = opName(op);
      if (!k) { errors.push(`${where}: unknown op ${JSON.stringify(op)}`); continue; }
      if (FUTURE_OPS.includes(k)) warnings.push(`${where}: op ${k} is architectural only (not run yet)`);
      if (k === 'say') { ref(Array.isArray(op.say) && op.say.every(p => Array.isArray(p)), 'say needs pages of lines', where); if (typeof op.face === 'string') ref(!!actors[op.face], `face ${op.face} unknown`, where); }
      if (k === 'objective' && op.objective != null) { ref(!!SC.objectives?.[op.objective], `objective ${op.objective} unknown`, where); setObjectives.add(op.objective); }
      if (k === 'grant') { const c = op.grant?.claim; if (!c) errors.push(`${where}: grant without a claim ID`); else if (claims.has(c) && claims.get(c) !== where) errors.push(`${where}: claim ${c} also used in ${claims.get(c)}`); else claims.set(c, where); }
      if (k === 'encounter') ref(!!SC.encounters?.[op.encounter], `encounter ${op.encounter} unknown`, where);
      if (k === 'jackIn') { const D = devices[op.jackIn]; ref(!!D, `device ${op.jackIn} unknown`, where); if (D) { ref(!!nets[D.net], `device ${op.jackIn}: Net ${D.net} unknown`, where); ref(spawnOk(D.area, D.returnSpawn) && !!D.returnSpawn, `device ${op.jackIn}: no return anchor`, where); } }
      if (k === 'transfer') ref(spawnOk(op.transfer?.area, op.transfer?.spawn), `transfer ${op.transfer?.area}/${op.transfer?.spawn} unknown`, where);
      if (k === 'guest') ref(playable.includes(op.guest?.navi), `guest ${op.guest?.navi} is not a playable Navi`, where);
      if (k === 'if') { walk(op.then, where + ' then'); walk(op.else, where + ' else'); }
    }
  };
  for (const [k, E] of Object.entries(SC.events || {})) { if (E.cases) E.cases.forEach((C, i) => walk(C.do, `${k} case ${i}`)); else walk(E.do, k); }
  const evRef = (e, where) => ref(!e || !!SC.events?.[e], `event ${e} unknown`, where);
  for (const [o, e] of Object.entries(SC.inspect || {})) evRef(e, `inspect ${o}`);
  for (const [d, e] of Object.entries(SC.devices || {})) { ref(!!devices[d], `device ${d} unknown`, 'devices'); evRef(e, `device ${d}`); }
  for (const [a, e] of Object.entries(SC.onEnter || {})) { ref(!!areas[a], `area ${a} unknown`, 'onEnter'); evRef(e, `onEnter ${a}`); }
  for (const [n, N] of Object.entries(SC.net || {})) { ref(!!nets[n], `Net ${n} unknown`, 'net'); evRef(N.onEnter, `net ${n}`); evRef(N.afterReturn, `net ${n}`); for (const Z of N.zones || []) evRef(Z.event, `zone ${Z.id}`); }
  for (const [id, X] of Object.entries(SC.encounters || {})) {
    for (const [r, e] of Object.entries(X.results || {})) if (e !== 'retry') evRef(e, `encounter ${id} ${r}`);
    if (!X.results?.lose) errors.push(`encounter ${id}: no defeat path`);
    if (X.noCustom || X.noChips) warnings.push(`encounter ${id}: Custom Screen / chips turned off by its own setting`);
  }
  for (const [a, A] of Object.entries(areas)) for (const P of A.actors || []) { ref(!!actors[P.id], `actor ${P.id} unknown`, a); if (P.talk) ref(!!SC.events?.[P.talk], `talk ${P.talk} unknown`, a); }
  for (const [a, A] of Object.entries(areas)) { for (const E of Object.values(A.exits || {})) if (E.to) ref(spawnOk(E.to, E.spawn), `exit to ${E.to}/${E.spawn} unknown`, a);
    if (!Object.values(A.exits || {}).some(E => E.to) && !Object.keys(A.devices || {}).length) warnings.push(`${a}: no way out (dead end)`); }
  for (const o of Object.keys(SC.objectives || {})) if (!setObjectives.has(o)) warnings.push(`objective ${o} is never set (unreachable)`);
  // automatic cycles: an arrival event that transfers with nothing waiting, into an area whose arrival event does the same
  const autoTo = e => { const E = SC.events?.[e]; if (!E) return null; const all = (E.cases ? E.cases.flatMap(c => c.do) : E.do) || []; if (all.some(op => ['say', 'wait', 'fade', 'encounter'].includes(opName(op)))) return null; const t = all.find(op => opName(op) === 'transfer'); return t ? t.transfer.area : null; };
  for (const a of Object.keys(SC.onEnter || {})) { const seen = new Set([a]); let cur = a; for (let i = 0; i < 16; i++) { const n = autoTo(SC.onEnter[cur]); if (!n) break; if (seen.has(n)) { errors.push(`onEnter ${a}: automatic transfer cycle`); break; } seen.add(n); cur = n; } }
  return { errors, warnings };
}
