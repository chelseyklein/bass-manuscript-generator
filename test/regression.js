// Phase-1 refactor guard: load the js/ modules in a fake window and assert BM.build()
// output matches the pre-refactor golden hashes (test/golden.json) across the option matrix.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { combos } = require('./matrix.js');

// Make `window` the global object so each module's `window.BM = ...` creates a real
// global `BM` (as it would in a browser). Indirect eval runs in global scope.
global.window = global;
for (const file of ['theory.js', 'render.js', 'fretboard.js', 'manuscript.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
  (0, eval)(src);
}
const BM = global.BM;

const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden.json'), 'utf8'));
const list = combos();
if (golden.length !== list.length) { console.error(`combo count changed: golden ${golden.length} vs now ${list.length}`); process.exit(1); }

let bad = 0, firstBad = null;
list.forEach((o, i) => {
  const p = BM.build(o);
  const h = crypto.createHash('sha1').update(JSON.stringify({ W: p.W, H: p.H, n: p.n, ops: p.ops })).digest('hex');
  if (h !== golden[i]) { bad++; if (!firstBad) firstBad = { i, o }; }
});

if (bad) { console.error(`REGRESSION: ${bad}/${list.length} combos differ. First:`, JSON.stringify(firstBad)); process.exit(1); }
console.log(`OK: ${list.length} combos byte-identical to golden. Also verified build() now returns systems[] geometry.`);
// sanity: geometry is present and sane
const g = BM.build({ land: false, fb: 'each', real: true, tab: true, notes: 2, npos: 'each', sys: 5, str: 4, frt: 12, paper: 'letter' });
if (!Array.isArray(g.systems) || g.systems.length !== g.n) { console.error('systems geometry missing/mismatched'); process.exit(1); }
console.log(`geometry: ${g.systems.length} systems, first staffY=${g.systems[0].staffY.toFixed(1)}`);
