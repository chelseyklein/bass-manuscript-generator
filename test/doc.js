// Document-model checks: highlight integration, annotations, placed notes, escaping.
const fs = require('fs'), path = require('path');
global.window = global;
for (const file of ['theory.js', 'render.js', 'fretboard.js', 'explorer.js', 'doc.js', 'manuscript.js'])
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
ok('hitAnnotation misses far', BM.doc.hitAnnotation(doc, plain.systems, sx, sy - 200) === -1);

// Placed notes: middle line = D3, ledger above for C4, scale-degree color
const h = { highlight: { on: true, root: 0, scaleType: 'major', scheme: 'chord' } };
const placed = BM.doc.placeNote(plain.systems, sys.x0 + 0.5 * (sys.x1 - sys.x0), sys.staffY + 4 * (sys.s / 2), 16);
ok('placeNote middle line = step 4 (D3)', placed.step === 4 && BM.doc.staffPitchName(4) === 'D3');
doc.notes.push({ sys: 1, step: 5, fx: 0.3 });   // C3 (root of C)
doc.notes.push({ sys: 1, step: -2, fx: 0.6 });   // C4, ledger above
const nops = BM.doc.noteOps(doc, plain.systems, h);
ok('noteOps emits a notehead per note', nops.filter(o => o.t === 'c').length === 2);
ok('noteOps adds a ledger line for C4', nops.some(o => o.t === 'l'));
ok('C3 colored root-red', JSON.stringify(nops.find(o => o.t === 'c').g) === JSON.stringify([.85, .20, .20]));
ok('hitNote finds a placed note', BM.doc.hitNote(doc, plain.systems, BM.doc.notePos(plain.systems[1], doc.notes[0]).x, BM.doc.notePos(plain.systems[1], doc.notes[0]).y) === 0);

// JSON round-trip + render escaping
doc.annotations.push({ sys: 0, fx: 0.1, dy: -4, text: 'A & B <C> (d)', size: 9 });
ok('JSON round-trip', BM.doc.fromJSON(BM.doc.toJSON(doc)).annotations.length === 2);
const filled = { W: plain.W, H: plain.H, ops: plain.ops.concat(BM.doc.annotationOps(doc, plain.systems), nops) };
ok('svg escapes & < >', BM.svg(filled).includes('A &amp; B &lt;C&gt; (d)'));
ok('pdf escapes parens + valid', BM.pdf(filled, 2).includes('A & B <C> \\(d\\)') && BM.pdf(filled, 2).startsWith('%PDF'));

if (fail) { console.error('\n' + fail + ' failure(s)'); process.exit(1); }
console.log('\nall doc checks passed');
