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

// Rests
const rest = (dur, dots) => ({ kind: 'rest', dur, dots: dots || 0, tuplet: 0 });
ok('rest counts toward measure time', N.groupIntoMeasures([rest('quarter'), note(4, 'quarter'), note(4, 'quarter'), note(4, 'quarter')], { num: 4, den: 4 }).length === 1);
ok('quarter rest = path glyph', N.layout([rest('quarter')], p.systems, { num: 4, den: 4 }, 2, { color }).ops.some(o => o.t === 'p'));
ok('whole rest = thick bar', N.layout([rest('whole')], p.systems, { num: 4, den: 4 }, 2, { color }).ops.some(o => o.t === 'l' && o.w > 2));
ok('eighth rest = stroke + 1 blob', N.layout([rest('eighth')], p.systems, { num: 4, den: 4 }, 2, { color }).ops.filter(o => o.t === 'c').length === 1);
ok('sixteenth rest = stroke + 2 blobs', N.layout([rest('sixteenth')], p.systems, { num: 4, den: 4 }, 2, { color }).ops.filter(o => o.t === 'c').length === 2);
const Lr = N.layout([rest('quarter')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('hitEvent finds a rest', N.hitEvent(Lr.positions, Lr.positions[0].x, Lr.positions[0].y) === 0);

// Beaming
const place = (evs, ts) => N.groupIntoMeasures(evs, ts)[0].events.map(({ ev, timeOffset }) => ({ ev, timeOffset, x: timeOffset * 100 }));
// four eighths in 4/4 -> two beam groups of 2 (one per quarter beat)
let gs = N.beamGroups(place([note(4, 'eighth'), note(4, 'eighth'), note(4, 'eighth'), note(4, 'eighth')], { num: 4, den: 4 }), { num: 4, den: 4 });
ok('4/4 four eighths -> two beam groups', gs.filter(g => g.type === 'beam').length === 2 && gs.every(g => g.type !== 'beam' || g.items.length === 2));
// 6/8 six eighths -> two groups of 3 (compound beaming)
gs = N.beamGroups(place(Array.from({ length: 6 }, () => note(4, 'eighth')), { num: 6, den: 8 }), { num: 6, den: 8 });
ok('6/8 six eighths -> two groups of 3', gs.filter(g => g.type === 'beam').length === 2 && gs.every(g => g.type !== 'beam' || g.items.length === 3));
// a rest breaks the beam
gs = N.beamGroups(place([note(4, 'eighth'), rest('eighth'), note(4, 'eighth')], { num: 4, den: 4 }), { num: 4, den: 4 });
ok('rest breaks beaming (no beam groups)', gs.every(g => g.type === 'single'));
// beamed run suppresses flags, draws a beam line
const Lb = N.layout([note(4, 'eighth'), note(4, 'eighth')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('beamed eighths: no flags', Lb.ops.filter(o => o.t === 'p').length === 0);
ok('beamed eighths: a thick beam line', Lb.ops.some(o => o.t === 'l' && o.w > 2));
// two beamed sixteenths -> primary + secondary beam
const Ls = N.layout([note(4, 'sixteenth'), note(4, 'sixteenth')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('beamed sixteenths: 2 beam lines', Ls.ops.filter(o => o.t === 'l' && o.w > 2).length === 2);

// Triplets
const trip = (step, dur) => ({ kind: 'note', step, dur, dots: 0, tuplet: 3 });
ok('eighth triplet x3 = one quarter beat', close(N.eventDuration(trip(4, 'eighth')) * 3, 0.25));
const Lt = N.layout([trip(4, 'eighth'), trip(3, 'eighth'), trip(2, 'eighth')], p.systems, { num: 4, den: 4 }, 2, { color });
ok('triplet draws a "3"', Lt.ops.some(o => o.t === 't' && o.s === '3'));
ok('triplet eighths beam (no flags)', Lt.ops.filter(o => o.t === 'p').length === 0 && Lt.ops.some(o => o.t === 'l' && o.w > 2));

// Hit-testing round-trip
const L5 = N.layout([note(4, 'quarter'), note(2, 'quarter')], p.systems, { num: 4, den: 4 }, 2, { color });
const pos = L5.positions[1];
ok('hitEvent finds the 2nd note', N.hitEvent(L5.positions, pos.x, pos.y) === 1);
ok('hitEvent misses empty space', N.hitEvent(L5.positions, pos.x, pos.y - 300) === -1);

if (fail) { console.error('\n' + fail + ' failure(s)'); process.exit(1); }
console.log('\nall notation checks passed');
