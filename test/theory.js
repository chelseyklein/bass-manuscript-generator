// Theory + explorer-render checks. Loads js/ modules in a browser-like global.
const fs = require('fs'), path = require('path');
global.window = global;
for (const file of ['theory.js', 'render.js', 'fretboard.js', 'explorer.js'])
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'));
const BM = global.BM, T = BM.theory;

let fails = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) { fails++; console.error(`FAIL ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); } else console.log(`ok   ${name}`); };

// Scale/arpeggio pitch classes
eq('C major', [...T.scaleSet(0, 'major').pcs].sort((a, b) => a - b), [0, 2, 4, 5, 7, 9, 11]);
eq('A natural minor', [...T.scaleSet(9, 'natural_minor').pcs].sort((a, b) => a - b), [0, 2, 4, 5, 7, 9, 11]);
eq('E minor pentatonic', [...T.scaleSet(4, 'minor_pentatonic').pcs].sort((a, b) => a - b), [2, 4, 7, 9, 11]);
eq('C dom7 arpeggio', [...T.scaleSet(0, 'dom7').pcs].sort((a, b) => a - b), [0, 4, 7, 10]);

// fretInfo: open low-E string (pc4) is the root of E; fret 3 = G
eq('E string open in Emaj = root', (i => [i.isRoot, i.intervalName, i.noteName])(T.fretInfo(4, 0, 4, 'major')), [true, 'R', 'E']);
eq('E string fret3 in Cmaj = G, 5th', (i => [i.noteName, i.intervalName])(T.fretInfo(4, 3, 0, 'major')), ['G', '5']);

// Spelling: flat-leaning root uses flats
eq('Bb major spells flats', T.pcName(10, T.prefersFlats(10)), 'Bb');

// Bass-clef staff mapping
eq('staff step0 = A3', T.staffStepToPitch(0).name, 'A3');
eq('staff step4 = D3 (middle line)', T.staffStepToPitch(4).name, 'D3');
eq('staff step8 = G2 (bottom line)', T.staffStepToPitch(8).name, 'G2');
eq('staff step-2 = C4 (above staff)', T.staffStepToPitch(-2).name, 'C4');

// Explorer renders a diagram + legend into a valid op-list
const cfg = { root: 7, scaleType: 'major', strings: 4, frets: 24, real: false, labels: 'note', scheme: 'chord', useFlats: null };
const ops = []; let y = BM.explorer.drawDiagram(ops, 42, 820, 20, 30, cfg); y = BM.explorer.drawLegend(ops, 42, 820, y + 6, cfg);
const p = { W: 820, H: y + 10, ops };
const colored = ops.filter(o => o.t === 'c' && Array.isArray(o.g)).length;
if (colored < 20) { fails++; console.error(`FAIL explorer markers: only ${colored} colored markers`); } else console.log(`ok   explorer markers (${colored})`);
if (!BM.svg(p).startsWith('<svg') || !BM.pdf(p, 1).startsWith('%PDF')) { fails++; console.error('FAIL explorer render output'); } else console.log('ok   explorer svg+pdf render');

// Scale positions: G major, position 0 (root) -> box in frets [2,5] on a 4-string neck.
// Root G at E-string fret 3 is red & in-box; B at E-string fret 7 is outside -> dimmed grey.
const posH = BM.explorer.buildHighlights({ root: 7, scaleType: 'major', strings: 4, frets: 24, labels: 'note', scheme: 'position', position: 0, useFlats: null });
eq('position: root in box (E fret3)', posH[3][3].color, [.85, .20, .20]);
eq('position: 3rd in box (A fret2 = B)', posH[2][2].color, [.20, .62, .36]);
eq('position: B on E fret7 dimmed', posH[3][7].color, [.85, .85, .85]);

if (fails) { console.error(`\n${fails} failure(s)`); process.exit(1); }
console.log('\nall theory/explorer checks passed');
