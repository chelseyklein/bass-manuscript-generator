// Notation engine checks: duration math, measure packing, glyph layout, hit-testing.
const fs = require('fs'), path = require('path');
global.window = global;
for (const file of ['theory.js', 'render.js', 'fretboard.js', 'explorer.js', 'notation.js', 'doc.js', 'manuscript.js'])
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'));
const BM = global.BM, N = BM.notation;
let fail = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fail++; };
const close = (a, b) => Math.abs(a - b) < 1e-9;
const note = (step, dur, dots, tuplet) => ({ kind: 'note', step, dur, dots: dots || 0, tuplet: tuplet || 0 });

// Duration math
ok('quarter = 1/4', close(N.eventDuration(note(0, 'quarter')), 0.25));
ok('dotted quarter = 3/8', close(N.eventDuration(note(0, 'quarter', 1)), 0.375));
ok('triplet eighth = 1/12', close(N.eventDuration(note(0, 'eighth', 0, 3)), 1 / 12));
ok('capacity 4/4 = 1', close(N.capacity({ num: 4, den: 4 }), 1));
ok('capacity 6/8 = 3/4', close(N.capacity({ num: 6, den: 8 }), 0.75));

// Measure packing: quarter + eighth + eighth + quarter = 0.75 (one bar in 4/4); add half -> overflow
let ev = [note(4, 'quarter'), note(4, 'eighth'), note(4, 'eighth'), note(4, 'quarter')];
let ms = N.groupIntoMeasures(ev, { num: 4, den: 4 });
ok('fits one 4/4 measure', ms.length === 1 && ms[0].events.length === 4);
ok('timeOffsets correct', close(ms[0].events[1].timeOffset, 0.25) && close(ms[0].events[2].timeOffset, 0.375));
ms = N.groupIntoMeasures(ev.concat(note(4, 'half')), { num: 4, den: 4 });
ok('half overflows to measure 2', ms.length === 2 && ms[1].events.length === 1);

// Layout glyphs on a real system
const p = BM.build({ land: false, fb: 'none', real: true, tab: false, notes: 0, npos: 'each', sys: 3, str: 4, frt: 12, paper: 'letter' });
const color = () => [.2, .2, .2];
const L1 = N.layout([note(4, 'quarter')], p.systems, { num: 4, den: 4 }, 2, { color, showGrid: true });
ok('quarter: one filled notehead', L1.ops.filter(o => o.t === 'c').length === 1);
ok('quarter: has a stem line', L1.ops.some(o => o.t === 'l' && o.w === 1.2));
ok('grid: barlines drawn', L1.ops.filter(o => o.t === 'l' && o.g === .15).length >= 2);
ok('grid: time signature numerals', L1.ops.filter(o => o.t === 't' && (o.s === '4')).length === 2);

const L2 = N.layout([note(0, 'half')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('half: open notehead = outer + inner-white circle', L2.ops.filter(o => o.t === 'c').length === 2 && L2.ops.some(o => o.t === 'c' && Array.isArray(o.g) && o.g[0] === 1));

const L3 = N.layout([note(6, 'sixteenth')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('lone sixteenth: 2 flags', L3.ops.filter(o => o.t === 'p').length === 2);
const L4 = N.layout([note(6, 'eighth')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('lone eighth: 1 flag', L4.ops.filter(o => o.t === 'p').length === 1);
ok('whole: no stem, no flag', N.layout([note(2, 'whole')], p.systems, { num: 4, den: 4 }, 2, { color }).ops.every(o => !(o.t === 'l' && o.w === 1.2) && o.t !== 'p'));

// Hit-testing round-trip
const L5 = N.layout([note(4, 'quarter'), note(2, 'quarter')], p.systems, { num: 4, den: 4 }, 2, { color });
const pos = L5.positions[1];
ok('hitEvent finds the 2nd note', N.hitEvent(L5.positions, pos.x, pos.y) === 1);
ok('hitEvent misses empty space', N.hitEvent(L5.positions, pos.x, pos.y - 300) === -1);

if (fail) { console.error('\n' + fail + ' failure(s)'); process.exit(1); }
console.log('\nall notation checks passed');
