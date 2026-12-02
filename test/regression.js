// Build stability guard: load the js/ modules in a fake window and assert BM.build()
// output matches the golden hashes (test/golden.json) across the option matrix.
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
console.log(`OK: ${list.length} combos byte-identical to golden.`);
// sanity: a fretboard-only system (no staff/tab) draws no barlines; staff-only draws them
const fbOnly = BM.build({ land: false, fb: 'each', real: true, tab: false, staff: false, sys: 6, str: 4, frt: 12, paper: 'letter' });
const staffOnly = BM.build({ land: false, fb: 'none', real: true, tab: false, staff: true, sys: 6, str: 4, frt: 12, paper: 'letter' });
const barlines = p => p.ops.filter(o => o.t === 'l' && o.w === .8 && o.a === o.c).length; // vertical w=.8 lines
if (barlines(fbOnly) !== 0) { console.error('fretboard-only should have no barlines'); process.exit(1); }
if (barlines(staffOnly) < 2) { console.error('staff-only should have barlines'); process.exit(1); }
console.log(`sanity: fretboard-only barlines=${barlines(fbOnly)}, staff-only barlines=${barlines(staffOnly)}`);
