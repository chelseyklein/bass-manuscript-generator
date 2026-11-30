// Music-theory engine shared by the explorer and manuscript pages.
// Pitch classes are 0..11 (C=0). Fretboard rows are high string -> low string,
// matching the `names` arrays used by manuscript.js / fretboard.js.
(function () {
  window.BM = window.BM || {};

  const NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const INTERVAL_NAMES = ['R', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];

  // Scale / mode / pentatonic / arpeggio formulas (semitones from root).
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    natural_minor: [0, 2, 3, 5, 7, 8, 10],
    harmonic_minor: [0, 2, 3, 5, 7, 8, 11],
    melodic_minor: [0, 2, 3, 5, 7, 9, 11],
    ionian: [0, 2, 4, 5, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
    major_pentatonic: [0, 2, 4, 7, 9],
    minor_pentatonic: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    maj_triad: [0, 4, 7],
    min_triad: [0, 3, 7],
    dim_triad: [0, 3, 6],
    aug_triad: [0, 4, 8],
    maj7: [0, 4, 7, 11],
    min7: [0, 3, 7, 10],
    dom7: [0, 4, 7, 10],
    m7b5: [0, 3, 6, 10],
    dim7: [0, 3, 6, 9]
  };

  // Human labels + grouping for UI menus.
  const SCALE_LABELS = {
    major: 'Major', natural_minor: 'Natural minor', harmonic_minor: 'Harmonic minor',
    melodic_minor: 'Melodic minor', ionian: 'Ionian', dorian: 'Dorian', phrygian: 'Phrygian',
    lydian: 'Lydian', mixolydian: 'Mixolydian', aeolian: 'Aeolian', locrian: 'Locrian',
    major_pentatonic: 'Major pentatonic', minor_pentatonic: 'Minor pentatonic', blues: 'Blues',
    maj_triad: 'Major triad', min_triad: 'Minor triad', dim_triad: 'Diminished triad',
    aug_triad: 'Augmented triad', maj7: 'Major 7th', min7: 'Minor 7th', dom7: 'Dominant 7th',
    m7b5: 'Half-diminished (m7b5)', dim7: 'Diminished 7th'
  };
  const SCALE_GROUPS = [
    { label: 'Scales', keys: ['major', 'natural_minor', 'harmonic_minor', 'melodic_minor'] },
    { label: 'Modes', keys: ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'] },
    { label: 'Pentatonic / blues', keys: ['major_pentatonic', 'minor_pentatonic', 'blues'] },
    { label: 'Arpeggios', keys: ['maj_triad', 'min_triad', 'dim_triad', 'aug_triad', 'maj7', 'min7', 'dom7', 'm7b5', 'dim7'] }
  ];

  // Open-string pitch classes, high string first (match manuscript/fretboard name order).
  const TUNINGS = { 4: [7, 2, 9, 4], 5: [7, 2, 9, 4, 11], 6: [0, 7, 2, 9, 4, 11] };

  const mod = (n, m) => ((n % m) + m) % m;

  function noteToPc(name) {
    let pc = LETTER_PC[name[0].toUpperCase()];
    if (pc == null) return 0;
    for (let i = 1; i < name.length; i++) { const ch = name[i]; if (ch === '#') pc++; else if (ch === 'b' || ch === '♭') pc--; }
    return mod(pc, 12);
  }

  function pcName(pc, useFlats) { return (useFlats ? NAMES_FLAT : NAMES_SHARP)[mod(pc, 12)]; }

  // Flat-leaning roots spell with flats by default (nicer for F, Bb, Eb, ...).
  function prefersFlats(rootPc) { return [1, 3, 5, 8, 10].indexOf(mod(rootPc, 12)) !== -1; }

  // Returns {pcs:Set, formula:[...]}  for a root pitch class + scale type.
  function scaleSet(rootPc, type) {
    const formula = SCALES[type] || SCALES.major;
    const pcs = new Set(formula.map(iv => mod(rootPc + iv, 12)));
    return { pcs, formula };
  }

  // Info for one fret on one string. useFlats optional (defaults from root).
  function fretInfo(openPc, fret, rootPc, type, useFlats) {
    const pc = mod(openPc + fret, 12);
    const interval = mod(pc - rootPc, 12);
    const formula = SCALES[type] || SCALES.major;
    const idx = formula.indexOf(interval);
    if (useFlats == null) useFlats = prefersFlats(rootPc);
    return {
      pc, interval, inScale: idx !== -1, isRoot: interval === 0,
      degree: idx === -1 ? 0 : idx + 1,            // position within the formula (1-based)
      intervalName: INTERVAL_NAMES[interval],       // R, b3, 5, b7, ...
      noteName: pcName(pc, useFlats)
    };
  }

  // --- Bass-clef staff mapping (for click-to-place in Phase 5) ---
  // step 0 = top staff line (A3); +step goes DOWN one diatonic step; negatives go above.
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_SEMI = [0, 2, 4, 5, 7, 9, 11];
  function staffStepToPitch(step) {
    const di = 26 - step;                 // A3 -> diatonic index 26 (octave*7 + letterIndex)
    const li = mod(di, 7), octave = Math.floor(di / 7);
    return { letter: LETTERS[li], octave, pc: mod(LETTER_SEMI[li], 12), name: LETTERS[li] + octave };
  }

  BM.theory = {
    NAMES_SHARP, NAMES_FLAT, INTERVAL_NAMES, SCALES, SCALE_LABELS, SCALE_GROUPS, TUNINGS,
    noteToPc, pcName, prefersFlats, scaleSet, fretInfo, staffStepToPitch, mod
  };
})();
