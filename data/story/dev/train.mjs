// DEVELOPMENT ONLY — Phase 4J subway test route (20 Dec 2026). Not campaign content: the Chapter 3 script, encounters
// B07 / B08, rewards and progression come with the full chapter integration. Generic IDs, test lines, DEV_ flags, its own
// save slots (namespace 'dev.train'), never the live campaign's.
//
// Rooms (src/story/train.mjs): car 1 and car 2 are the same passenger car (source group 0, map = car number) with their
// own passengers, exits and door states; the cab is source group 1. Route: car 1 (doors open at the station) → doors close,
// the train leaves → car 2 → the cab → [TEST] missed stop from car 1's route map → the cab terminal: first inspection, the
// link choice (No keeps it usable) → a SIMULATED return from the network (clearly marked: the chapter's network isn't
// built) → Akira walks to his lever → Lan's lever, a fresh A → both levers, the clearance, the safe stop.
// Passengers are test occupants (BN6 NPC sprites with their own BN6 mugshots), independent of the Chapter 3 cast.
import { CLEARANCE_FRAMES } from '../../../src/story/train.mjs';
const F = { boarding: 'DEV_TRAIN_BOARDING', alert: 'DEV_TRAIN_ALERT', pilotFree: 'DEV_TRAIN_PILOT_FREE', levers: 'DEV_TRAIN_LEVERS', clearance: 'DEV_TRAIN_CLEARANCE', safe: 'DEV_TRAIN_SAFE' };
const MARKS = { akira: { x: 76, y: 20, dir: 1 }, lan: { x: 76, y: 52, dir: 1 } }; // data/story/train/train.src.mjs rooms.cab.marks
const actor = (name, npc) => ({ name, sets: { default: { game: 'bn6', npc } }, face: { game: 'bn6', id: npc } });
export const ACTORS = { // BN6 overworld NPC sprite n with BN6 mugshot n (the two tables line up for these, checked on the decoded sheets)
  'dev.train.schoolboy': actor('Schoolboy', 0x0B), 'dev.train.schoolgirl': actor('Schoolgirl', 0x0C), 'dev.train.commuter': actor('Commuter', 0x10),
  'dev.train.elder': actor('Older passenger', 0x1A), 'dev.train.casual': actor('Passenger', 0x0D),
  'dev.train.boy2': actor('Boy', 0x09), 'dev.train.girl2': actor('Girl', 0x13), 'dev.train.suit': actor('Office worker', 0x0F), 'dev.train.oldman': actor('Old man', 0x19), 'dev.train.mother': actor('Passenger', 0x18),
  'dev.train.akira': { ...actor('Akira', 0x14), standIn: 'Temporary school NPC (BN6 0x14) until Akira\'s final model exists' },
};
const MEGAMAN = { game: 'bn6', id: 0x37 }; // MegaMan's BN6 mugshot, the one the STATUS screen uses (src/ui/status.mjs); 0x34 is an empty slot
const say = (lines, face = null) => (face ? { say: lines, face } : { say: lines });
const P = (placement, id, x, y, dir, talk, when) => ({ placement, id, at: { x, y, z: 0, dir }, talk, ...(when ? { when } : {}) });
const car = (n, extra) => ({
  name: `Subway car ${n}`, source: { game: 'train', group: 0, map: n }, music: null, train: { room: 'car', instance: `car${n}`, flags: F },
  spawns: { start: { x: 30, y: 36, z: 0, dir: 1 }, from_rear: { x: 14, y: 36, z: 0, dir: 1 }, from_front: { x: 202, y: 36, z: 0, dir: 5 } },
  inspectDefault: [['Nothing special here.']], devices: {}, objects: {}, ...extra,
});
const SEATS = [['The blue bench seats.', 'Worn smooth by commuters.']], NEAR = [['A low-backed bench.', 'It faces the windows across the aisle.']];
const carSpots = n => [
  { id: `car${n}.seat.far1`, x: 60, y: 10, r: 10, text: SEATS }, { id: `car${n}.seat.far2`, x: 150, y: 10, r: 10, text: SEATS },
  { id: `car${n}.seat.near1`, x: 52, y: 62, r: 12, text: NEAR }, { id: `car${n}.seat.near2`, x: 164, y: 62, r: 12, text: NEAR },
  { id: `car${n}.window1`, x: 30, y: 10, r: 10, event: 'dev.train.ev.window' }, { id: `car${n}.window2`, x: 182, y: 10, r: 10, event: 'dev.train.ev.window' },
  { id: `car${n}.doors`, x: 108, y: 6, r: 6, event: 'dev.train.ev.doors' },
  { id: `car${n}.route.a`, x: 94, y: 8, r: 6, event: n === 1 ? 'dev.train.ev.route_test' : 'dev.train.ev.route' }, { id: `car${n}.route.b`, x: 122, y: 8, r: 6, event: n === 1 ? 'dev.train.ev.route_test' : 'dev.train.ev.route' },
  { id: `car${n}.plate`, x: 214, y: 58, r: 8, text: [[`Car ${n}.`, n === 1 ? 'Car 2 is up ahead.' : 'The driver\'s cab is up ahead.']] },
  { id: `car${n}.gangway`, x: 214, y: 36, r: 8, text: [['The gangway door to the', n === 1 ? 'next car.' : 'driver\'s cab.']] },
  { id: `car${n}.rear`, x: 2, y: 36, r: 8, text: n === 1 ? [['The rear door.', 'It\'s locked. This is the last car.']] : [['The gangway back to car 1.']] },
];
export const AREAS = {
  'dev.train.car1': car(1, {
    exits: { 1: { blocked: [['The rear door is locked.', 'This is the last car.']] }, 2: { to: 'dev.train.car2', spawn: 'from_rear' }, 3: { blocked: [['The platform isn\'t part', 'of this test route.']] } },
    spots: carSpots(1),
    actors: [
      P('car1.schoolboy', 'dev.train.schoolboy', 62, 22, 2, 'dev.train.talk.schoolboy'), P('car1.schoolgirl', 'dev.train.schoolgirl', 78, 24, 6, 'dev.train.talk.schoolgirl'),
      P('car1.commuter', 'dev.train.commuter', 150, 50, 7, 'dev.train.talk.commuter'), P('car1.elder', 'dev.train.elder', 174, 22, 3, 'dev.train.talk.elder'),
      P('car1.casual', 'dev.train.casual', 206, 60, 6, 'dev.train.talk.casual'),
    ],
  }),
  'dev.train.car2': car(2, {
    exits: { 1: { to: 'dev.train.car1', spawn: 'from_front' }, 2: { to: 'dev.train.cab', spawn: 'from_rear' }, 3: { blocked: [['The platform isn\'t part', 'of this test route.']] } },
    spots: carSpots(2),
    actors: [
      P('car2.boy', 'dev.train.boy2', 100, 48, 5, 'dev.train.talk.boy2'), P('car2.girl', 'dev.train.girl2', 26, 52, 1, 'dev.train.talk.girl2'),
      P('car2.suit', 'dev.train.suit', 132, 22, 3, 'dev.train.talk.suit'), P('car2.oldman', 'dev.train.oldman', 190, 50, 7, 'dev.train.talk.oldman'),
      P('car2.mother', 'dev.train.mother', 64, 22, 3, 'dev.train.talk.mother'),
    ],
  }),
  'dev.train.cab': {
    name: 'Driver\'s cab', source: { game: 'train', group: 1, map: 0 }, music: null, train: { room: 'cab', instance: 'cab', flags: F },
    spawns: { from_rear: { x: 14, y: 36, z: 0, dir: 1 }, lan_mark: { ...MARKS.lan, z: 0 } },
    exits: { 1: { to: 'dev.train.car2', spawn: 'from_front' } }, inspectDefault: [['Nothing special here.']], devices: {}, objects: {},
    spots: [
      { id: 'cab.terminal', x: 26, y: 6, r: 10, event: 'dev.train.ev.terminal' }, // the wall display's face (J07)
      { id: 'cab.lever.lan', x: 86, y: 52, r: 8, event: 'dev.train.ev.lever_lan' }, { id: 'cab.lever.akira', x: 86, y: 20, r: 8, event: 'dev.train.ev.lever_akira' },
      { id: 'cab.windshield', x: 88, y: 36, r: 7, event: 'dev.train.ev.windshield' },
      { id: 'cab.rear', x: 2, y: 36, r: 8, text: [['The gangway back to car 2.']] },
    ],
    actors: [
      P('cab.akira.wait', 'dev.train.akira', 30, 50, 1, 'dev.train.talk.akira', { notFlag: F.pilotFree }),
      P('cab.akira.mark', 'dev.train.akira', MARKS.akira.x, MARKS.akira.y, MARKS.akira.dir, 'dev.train.talk.akira', { flag: F.pilotFree }),
    ],
  },
};
const lan = 'actor.lan', ak = 'dev.train.akira', when = (c, ...d) => ({ when: c, do: d });
const byMode = (moving, extra = {}) => [ // a line per train state
  ...(extra.safe ? [when({ flag: F.safe }, ...extra.safe)] : []), ...(extra.alert ? [when({ any: [{ flag: F.alert }, { flag: F.pilotFree }] }, ...extra.alert)] : []),
  ...(extra.station ? [when({ flag: F.boarding }, ...extra.station)] : []), { do: moving }];
const talk = (id, face, moving, alert, safe) => ({ id, cases: byMode([say(moving, face)], { alert: [say(alert, face)], safe: [say(safe, face)] }) });
export const SCENARIO = {
  id: 'dev.train', name: 'Train test (development)', chapter: null,
  start: { area: 'dev.train.car1', spawn: 'start' }, objective: 'dev.train.obj.ride', startEvent: 'dev.train.ev.start',
  objectives: {
    'dev.train.obj.ride': { text: 'Go to the front cab.', hint: 'The gangway doors are at the upper right.' },
    'dev.train.obj.terminal': { text: 'Check the terminal.', hint: 'It stands by the cab\'s left wall.' },
    'dev.train.obj.levers': { text: 'Pull the levers.', hint: 'Face your lever and press A.' },
    'dev.train.obj.done': { text: 'Test done.', hint: 'Save, reload, or reset from car 1\'s route map.' },
  },
  inspect: {}, devices: {}, onEnter: {}, net: {}, encounters: {},
  events: {
    'dev.train.ev.start': { id: 'dev.train.ev.start', do: [
      { flag: { set: F.boarding } }, { insert: { lines: ['TEST ROUTE', 'DEV ONLY'], style: 'notice', frames: 90 } },
      say([['Lan: Made it! Good thing', 'the doors were still open.']], lan), { wait: 20 },
      say([['DOORS CLOSING.', 'PLEASE STAND CLEAR.']]), { flag: { clear: F.boarding } }, { wait: 40 }, { checkpoint: true }] },
    'dev.train.ev.window': { id: 'dev.train.ev.window', cases: byMode([say([['Tunnel lights streak', 'past the window.']])], {
      station: [say([['The platform is right', 'outside.']])], alert: [say([['We\'re going way too fast!', 'That was our station!']], lan)], safe: [say([['The train has stopped', 'in the tunnel.']])] }) },
    'dev.train.ev.doors': { id: 'dev.train.ev.doors', cases: byMode([say([['The doors stay shut while', 'the train is moving.']])], { station: [say([['The doors are open.']])] }) },
    'dev.train.ev.route': { id: 'dev.train.ev.route', cases: byMode([say([['The line map. The next', 'stop is lit.']])], { alert: [say([['The stop we just passed', 'is flashing red!']])] }) },
    'dev.train.ev.route_test': { id: 'dev.train.ev.route_test', do: [
      say([['The line map over the doors.']]),
      { choice: { ask: [['TEST: Set the train state?']], options: [
        { label: 'Moving', do: [{ flag: { clear: [F.boarding, F.alert] } }] },
        { label: 'At station', do: [{ flag: { clear: F.alert, set: F.boarding } }] },
        { label: 'Missed stop', do: [{ flag: { clear: F.boarding, set: F.alert } }, { objective: 'dev.train.obj.terminal' }] },
        { label: 'Reset test', do: [{ flag: { clear: [F.boarding, F.alert, F.pilotFree, F.levers, F.clearance, F.safe, 'DEV_TRAIN_TERM_SEEN', 'DEV_TRAIN_LINKED'] } }, { objective: 'dev.train.obj.ride' }] },
      ] } }] },
    'dev.train.ev.terminal': { id: 'dev.train.ev.terminal', cases: [
      when({ flag: F.pilotFree }, say([['The terminal reads:', 'PILOT PROGRAM ONLINE.']])),
      when({ all: [{ flag: F.alert }, { notFlag: 'DEV_TRAIN_TERM_SEEN' }] }, // hook: first terminal inspection
        say([['TERMINAL: AUTOPILOT NOT', 'RESPONDING.'], ['UNKNOWN PROGRAM IN', 'CONTROL OF THE TRAIN.']]), // machine output: the standard box, no portrait (J08)
        say([['Lan: Something\'s taken over', 'the autopilot!'], ['MegaMan, we have to get', 'in there!']], lan), { flag: { set: 'DEV_TRAIN_TERM_SEEN' } }, { objective: 'dev.train.obj.terminal' },
        { ask: [['Jack in to the train\'s', 'control network?']], yes: [{ flag: { set: 'DEV_TRAIN_LINKED' } }, ...linkAndReturn()], no: [say([['Lan: Not yet...']], lan)] }),
      when({ flag: F.alert }, { ask: [['Jack in to the train\'s', 'control network?']], yes: [{ flag: { set: 'DEV_TRAIN_LINKED' } }, ...linkAndReturn()], no: [say([['Lan: Not yet...']], lan)] }),
      { do: [say([['The cab terminal. It links', 'to the train\'s network.'], ['Autopilot: normal.']])] },
    ] },
    'dev.train.ev.lever_lan': { id: 'dev.train.ev.lever_lan', cases: [
      when({ flag: F.safe }, say([['The brake lever is locked', 'in the stop position.']])),
      when({ all: [{ flag: F.pilotFree }, { notFlag: F.levers }] }, // hook: paired lever operation (a fresh A at Lan's control)
        { lock: { input: true } }, { playerMove: { path: [{ x: MARKS.lan.x, y: MARKS.lan.y }], face: MARKS.lan.dir } },
        say([['Lan: Akira, together!', 'Now!']], lan), { flag: { set: F.levers } }, { sound: 0x75 }, { wait: 36 },
        { flag: { set: F.clearance } }, { wait: CLEARANCE_FRAMES }, { flag: { set: F.safe } }, { wait: 90 },
        say([['Akira: The signal\'s green...', 'We\'re stopping!']], ak), say([['Lan: Phew... That was close.']], lan),
        { objective: 'dev.train.obj.done' }, { lock: { input: false } }, { checkpoint: true }),
      when({ any: [{ flag: F.alert }, { flag: F.pilotFree }] }, say([['The controls won\'t budge.', 'The autopilot has them locked.']])),
      { do: [say([['The emergency brake lever.', 'Better not touch it.']])] },
    ] },
    'dev.train.ev.lever_akira': { id: 'dev.train.ev.lever_akira', cases: [when({ flag: F.pilotFree }, say([['That\'s Akira\'s lever.']])), { do: [say([['The second brake lever.', 'It takes two people.']])] }] },
    'dev.train.ev.windshield': { id: 'dev.train.ev.windshield', cases: byMode([say([['The tunnel rushes toward', 'the windshield.']])], {
      alert: [say([['The warning beacon is', 'flashing!']])], safe: [say([['A green signal ahead.', 'The tracks are clear.']])] }) },
    'dev.train.talk.schoolboy': talk('dev.train.talk.schoolboy', 'dev.train.schoolboy', [['I always ride up front.', 'You can see the tunnel!']], [['Hey, we missed our stop!']], [['That was awesome!', '...I mean, scary.']]),
    'dev.train.talk.schoolgirl': talk('dev.train.talk.schoolgirl', 'dev.train.schoolgirl', [['We\'re going to the', 'museum on a field trip.']], [['Why isn\'t it stopping?!']], [['We stopped... I think', 'we\'re okay now.']]),
    'dev.train.talk.commuter': talk('dev.train.talk.commuter', 'dev.train.commuter', [['Same train every', 'morning.']], [['This can\'t be right.', 'I\'ll be late!']], [['Late again. Well,', 'at least we\'re safe.']]),
    'dev.train.talk.elder': talk('dev.train.talk.elder', 'dev.train.elder', [['Mind the gap, dear.']], [['Oh my, oh my!', 'Hold on tight!']], [['My heart! I\'ll take', 'the bus next time.']]),
    'dev.train.talk.casual': talk('dev.train.talk.casual', 'dev.train.casual', [['Nice quiet ride today.']], [['Uh... is this normal?']], [['Who\'s driving this', 'thing, anyway?']]),
    'dev.train.talk.boy2': talk('dev.train.talk.boy2', 'dev.train.boy2', [['Car 2 is the best car.', 'Fewer people.']], [['We\'re speeding up!']], [['Can we do that again?']]),
    'dev.train.talk.girl2': talk('dev.train.talk.girl2', 'dev.train.girl2', [['I\'m counting the lights', 'in the tunnel.']], [['I lost count! It\'s', 'going too fast!']], [['Everything stopped.']]),
    'dev.train.talk.suit': talk('dev.train.talk.suit', 'dev.train.suit', [['Big meeting today.']], [['Someone call the', 'operator!']], [['I\'m calling in sick.']]),
    'dev.train.talk.oldman': talk('dev.train.talk.oldman', 'dev.train.oldman', [['In my day, trains', 'had drivers.']], [['See? Drivers!', 'That\'s what we need!']], [['Hmph. Well done,', 'young man.']]),
    'dev.train.talk.mother': talk('dev.train.talk.mother', 'dev.train.mother', [['Shopping day.']], [['What\'s going on?!']], [['Thank goodness.']]),
    'dev.train.talk.akira': { id: 'dev.train.talk.akira', cases: [
      when({ flag: F.safe }, say([['Akira: We did it!']], ak)),
      when({ flag: F.pilotFree }, say([['Akira: I\'m ready on my side.', 'Grab yours, Lan!']], ak)),
      when({ flag: F.alert }, say([['Akira: The controls are', 'locked! Check the terminal!']], ak)),
      { do: [say([['Akira: The cab\'s usually', 'locked. Lucky it\'s open.']], ak)] },
    ] },
  },
};
// hooks: link confirmation, then the return from the network — SIMULATED here (the chapter network is pending); the
// chapter replaces this with a real jackIn to its own Net and its afterReturn event.
function linkAndReturn() {
  return [
    { sound: 0x77 }, { insert: { lines: ['TEST ONLY:', 'SIMULATED', 'NET RETURN'], style: 'notice' } },
    { fade: { to: 'black', frames: 24 } }, { wait: 40 }, { flag: { set: F.pilotFree } }, { fade: { to: 'clear', frames: 24 } },
    say([['MegaMan: The pilot program', 'is free! It\'s handing the', 'brakes back to you!']], MEGAMAN),
    { actorMove: { actor: 'cab.akira.wait', path: [{ x: MARKS.akira.x, y: MARKS.akira.y }], face: MARKS.akira.dir } },
    say([['Akira: I\'ve got this lever!', 'Get to yours, Lan!']], ak), { objective: 'dev.train.obj.levers' }, { checkpoint: true },
  ];
}
export default { areas: AREAS, devices: {}, scenario: SCENARIO, actors: ACTORS, flags: F, marks: MARKS, terminalApproach: [26, 14, 7] };
