// Document-model checks: highlight integration, annotations, legacy-note migration, escaping.
const fs = require('fs'), path = require('path');
global.window = global;
for (const file of ['theory.js', 'render.js', 'fretboard.js', 'explorer.js', 'notation.js', 'doc.js', 'manuscript.js'])
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'));
const BM = global.BM;
let fail = 0; const ok = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fail++; };

const base = { land: false, fb: 'each', real: true, tab: true, notes: 2, npos: 'each', sys: 5, str: 4, frt: 12, paper: 'letter' };
const plain = BM.build(base);
const hot = BM.build(Object.assign({}, base, { highlight: { on: true, root: 7, scaleType: 'major', scheme: 'chord' } }));
ok('plain manuscript has no colored markers', plain.ops.filter(o => o.t === 'c' && Array.isArray(o.g)).length === 0);
ok('highlighted manuscript adds colored markers', hot.ops.filter(o => o.t === 'c' && Array.isArray(o.g)).length > 0);

// Annotations
const doc = BM.doc.create();
const sys = plain.systems[1], sx = sys.x0 + 0.5 * (sys.x1 - sys.x0), sy = sys.staffY + 6, rel = BM.doc.toRel(sys, sx, sy);
doc.annotations.push({ sys: 1, fx: rel.fx, dy: rel.dy, text: 'walk up', size: 9 });
ok('annotationOps emits text op', BM.doc.annotationOps(doc, plain.systems).length === 1);
const back = BM.doc.annPos(plain.systems[1], doc.annotations[0]);
ok('annotation position round-trips', Math.abs(back.x - sx) < 0.01 && Math.abs(back.y - sy) < 0.01);
ok('hitAnnotation finds it', BM.doc.hitAnnotation(doc, plain.systems, sx + 8, sy - 3) === 0);

// Legacy free-note migration -> quarter events
const migrated = BM.doc.sanitize({ notes: [{ sys: 0, step: 4, fx: 0.5 }, { sys: 0, step: 2, fx: 0.1 }] });
ok('legacy notes migrate to events', migrated.events.length === 2 && migrated.events.every(e => e.kind === 'note' && e.dur === 'quarter'));
ok('migration orders by sys then fx', migrated.events[0].step === 2 && migrated.events[1].step === 4);

// pitchAt snapping (append entry)
ok('pitchAt middle line = step 4 (D3)', BM.doc.pitchAt(plain.systems, sys.x0 + 0.5 * (sys.x1 - sys.x0), sys.staffY + 4 * (sys.s / 2)) === 4);

// JSON round-trip + render escaping
doc.events.push({ kind: 'note', step: 5, dur: 'quarter', dots: 0, tuplet: 0 });
doc.annotations.push({ sys: 0, fx: 0.1, dy: -4, text: 'A & B <C> (d)', size: 9 });
const d2 = BM.doc.fromJSON(BM.doc.toJSON(doc));
ok('JSON round-trip (events + annotations)', d2.events.length === 1 && d2.annotations.length === 2);
const lay = BM.doc.eventsLayout(doc, plain.systems, { timeSig: { num: 4, den: 4 }, mps: 2, showGrid: true });
const filled = { W: plain.W, H: plain.H, ops: plain.ops.concat(lay.ops, BM.doc.annotationOps(doc, plain.systems)) };
ok('svg escapes & < >', BM.svg(filled).includes('A &amp; B &lt;C&gt; (d)'));
ok('pdf escapes parens + valid', BM.pdf(filled, 2).includes('A & B <C> \\(d\\)') && BM.pdf(filled, 2).startsWith('%PDF'));

if (fail) { console.error('\n' + fail + ' failure(s)'); process.exit(1); }
console.log('\nall doc checks passed');
