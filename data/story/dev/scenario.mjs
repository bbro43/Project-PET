// DEVELOPMENT ONLY — the Checkpoint C integration test (owner, 15 Dec 2026). Generic IDs, test lines, no campaign content
// and no campaign progress: its flags start with DEV_ and its save says campaign 'dev.test'. Route: Lan's room → inspect
// → downstairs → Mom → objective → outside → home → PC → jack in to BN6 Lan's HP → MegaMan → test encounter → test
// reward (inventory only) → jack out → back at the PC → Mom's new line → save and reload.
export default {
  id: 'dev.test', name: 'Engine test', chapter: null,
  start: { area: 'dev.lan_room', spawn: 'start' }, objective: 'dev.obj.look',
  objectives: {
    'dev.obj.look': { text: 'Look around your room.', hint: 'Press A at the bed.' },
    'dev.obj.see_mom': { text: 'Go downstairs and talk to Mom.', hint: "The door is at the room's lower corner." },
    'dev.obj.go_outside': { text: 'Step outside.', hint: "The front door is on the house's left side." },
    'dev.obj.go_home': { text: 'Go back home to your PC.', hint: 'Through the front door, then upstairs.' },
    'dev.obj.jack_in': { text: 'Jack in at your PC.', hint: 'Face the PC and press A.' },
    'dev.obj.clear': { text: 'Delete the viruses on your HP.', hint: 'Walk ahead of the entrance.' },
    'dev.obj.jack_out': { text: 'Jack out.', hint: 'Press R to jack out.' },
    'dev.obj.tell_mom': { text: 'Tell Mom.', hint: 'She is downstairs.' },
    'dev.obj.done': { text: 'Test complete. Save your game.', hint: 'START → SAVE.' },
  },
  // What A does, by area and target; dev areas' own object texts are used when an inspect point has no event here.
  inspect: { 'dev.room.bed': 'dev.ev.bed' },
  devices: { 'dev.device.lan_pc': 'dev.ev.pc' },
  onEnter: { 'dev.central_town': 'dev.ev.outside', 'dev.lan_room': 'dev.ev.room' },
  net: {
    'net.bn6.lan_hp': { onEnter: 'dev.ev.net_enter', zones: [{ id: 'dev.zone.viruses', x: -130, y: -14, r: 16, event: 'dev.ev.zone' }], exits: { blocked: [['MegaMan: Let\'s finish', 'the test first.']] }, jackOut: 'allowed', afterReturn: 'dev.ev.returned' },
  },
  encounters: {
    // A standard battle: Custom Screen, chips and folder as in any battle (noCustom / noChips default false; only an
    // explicit encounter setting turns them off). Outcomes route to events; a loss retries from the checkpoint at full HP.
    'dev.enc.test': { kind: 'virus', enemies: [['Mettaur', 0, 4, 2], ['Mettaur', 0, 5, 1]], field: 'normal', objective: 'dev.obj.clear',
      results: { win: 'dev.ev.won', lose: 'retry', escape: 'dev.ev.escaped' }, retry: { hp: 'full' }, noCustom: false, noChips: false },
  },
  events: {
    'dev.ev.room': { id: 'dev.ev.room', cases: [{ when: { notFlag: 'DEV_STARTED' }, do: [{ flag: { set: 'DEV_STARTED' } }, { say: [['Lan: Another day.', 'Let me look around.']], face: 'actor.lan' }] }] },
    'dev.ev.bed': { id: 'dev.ev.bed', cases: [
      { when: { notFlag: 'DEV_LOOKED' }, do: [{ say: [['My bed. Still unmade.', 'Mom will notice...']] }, { flag: { set: 'DEV_LOOKED' } }, { objective: 'dev.obj.see_mom' }] },
      { do: [{ say: [['My bed.']] }] }] },
    'dev.talk.mom': { id: 'dev.talk.mom', cases: [
      { when: { flag: 'DEV_CLEARED' }, do: [{ say: [['Mom: Your HP is clean', 'again? Good job, you two!']], face: 'actor.mom' }, { flag: { set: 'DEV_TOLD_MOM' } }, { objective: 'dev.obj.done' }, { checkpoint: true }] },
      { when: { flag: 'DEV_WENT_OUT' }, do: [{ say: [['Mom: Back already?', 'Your PC kept beeping.']], face: 'actor.mom' }, { objective: 'dev.obj.jack_in' }] },
      { when: { flag: 'DEV_TALKED_MOM' }, do: [{ say: [['Mom: Go on, a little', 'fresh air first!']], face: 'actor.mom' }] },
      { do: [{ say: [['Mom: Good morning, Lan.', 'Get some fresh air,'], ['then check your PC.', 'It was beeping.']], face: 'actor.mom' }, { flag: { set: 'DEV_TALKED_MOM' } }, { objective: 'dev.obj.go_outside' }, { checkpoint: true }] }] },
    'dev.ev.outside': { id: 'dev.ev.outside', cases: [{ when: { all: [{ flag: 'DEV_TALKED_MOM' }, { notFlag: 'DEV_WENT_OUT' }] }, do: [{ flag: { set: 'DEV_WENT_OUT' } }, { say: [['Lan: Nice day out!', 'Now, that PC...']], face: 'actor.lan' }, { objective: 'dev.obj.go_home' }, { checkpoint: true }] }] },
    'dev.ev.pc': { id: 'dev.ev.pc', cases: [
      { when: { notFlag: 'DEV_WENT_OUT' }, do: [{ say: [['Lan: Mom said fresh air', 'first...']], face: 'actor.lan' }] },
      { when: { flag: 'DEV_CLEARED' }, do: [{ say: [['Lan: All clean. I should', 'tell Mom.']], face: 'actor.lan' }] },
      { do: [{ objective: 'dev.obj.clear' }, { say: [['Lan: Jack in!', 'MegaMan, execute!']], face: 'actor.lan' }, { jackIn: 'dev.device.lan_pc' }] }] },
    'dev.ev.net_enter': { id: 'dev.ev.net_enter', cases: [{ when: { notFlag: 'DEV_CLEARED' }, do: [{ say: [['MegaMan: Viruses just', 'ahead, Lan!']] }] }] },
    'dev.ev.zone': { id: 'dev.ev.zone', cases: [{ when: { notFlag: 'DEV_CLEARED' }, do: [{ checkpoint: true }, { encounter: 'dev.enc.test' }] }] },
    'dev.ev.won': { id: 'dev.ev.won', do: [{ flag: { set: 'DEV_CLEARED' } }, { grant: { claim: 'dev.claim.test_reward', chips: { 'Cannon A': 1 } } }, { objective: 'dev.obj.jack_out' }, { checkpoint: true }, { say: [['Got a test chip:', 'Cannon A (to the pack).'], ['MegaMan: All clear!', 'Jack me out, Lan. (R)']] }] },
    'dev.ev.escaped': { id: 'dev.ev.escaped', do: [{ say: [['MegaMan: We got away,', 'but they are still here.']] }] },
    'dev.ev.returned': { id: 'dev.ev.returned', cases: [{ when: { flag: 'DEV_CLEARED' }, do: [{ objective: 'dev.obj.tell_mom' }, { checkpoint: true }] }] },
  },
};
