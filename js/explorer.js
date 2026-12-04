// Explorer rendering: highlighted fretboard diagrams built on top of BM.fretboard + BM.theory.
// A "diagram" is one labeled, highlighted neck; the gallery stacks several of these.
(function () {
  window.BM = window.BM || {};
  const T = BM.theory;

  const STRING_NAMES = { 4: ['G', 'D', 'A', 'E'], 5: ['G', 'D', 'A', 'E', 'B'], 6: ['C', 'G', 'D', 'A', 'E', 'B'] };
  const TITLE_GAP = 20, FRET_LABEL = 18, DIAGRAM_GAP = 22;
  // Gap below the title so the top string's open-note marker never covers it.
  function titleGap(markerR) { return Math.max(TITLE_GAP, (markerR || 8) + 20); }

  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const hk = t => { t = (t + 1) % 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    return [hk(h + 1 / 3), hk(h), hk(h - 1 / 3)];
  }

  // Color for a fret's info. scheme: 'chord' (emphasize R/3/5/7) or 'degree' (rainbow by position).
  function colorFor(info, scheme, formulaLen) {
    if (scheme === 'degree') { return info.interval === 0 ? [.85, .20, .20] : hsl2rgb((info.degree - 1) / formulaLen * 320, .60, .50); }
    const iv = info.interval;
    if (iv === 0) return [.85, .20, .20];              // root
    if (iv === 3 || iv === 4) return [.20, .62, .36];  // 3rd
    if (iv === 7) return [.20, .47, .80];              // 5th
    if (iv === 10 || iv === 11) return [.90, .55, .15];// 7th
    return [.46, .50, .58];                            // other tones
  }

  // --- Scale positions ("boxes") ---
  // A "position" is a playing box: the fretting hand stays in a ~4-fret window and crosses
  // strings. There is one position per scale degree, anchored on that degree along the lowest
  // string; the box is every scale note inside the fret window [anchor-1, anchor+2]. (Bass is
  // tuned in fourths, so adjacent strings open 5 semitones apart.) We highlight one position at
  // a time — the boxes overlap, so they can't all be colored cleanly at once.
  const POS_DIM = [.85, .85, .85], POS_DIM_TEXT = [.55, .55, .55];
  const POS_OUTLINE = [.20, .47, .80];
  // Fret window for position p (0-based, anchored on scale degree p of the lowest string).
  function positionWindow(p, ns, rootPc, scaleType) {
    const lowestPc = T.TUNINGS[ns][ns - 1];
    const formula = T.SCALES[scaleType] || T.SCALES.major;
    const pp = ((p % formula.length) + formula.length) % formula.length;
    const targetPc = (rootPc + formula[pp]) % 12;
    const anchor = (((targetPc - lowestPc) % 12) + 12) % 12; // lowest fret of that degree
    return { anchor, lo: anchor - 1, hi: anchor + 2 };
  }

  function labelText(info, mode) {
    if (mode === 'note') return info.noteName;
    if (mode === 'interval') return info.intervalName;
    if (mode === 'degree') return String(info.degree);
    return '';
  }

  function buildHighlights(cfg) {
    const ns = cfg.strings, tuning = T.TUNINGS[ns], rootPc = cfg.root;
    const useFlats = cfg.useFlats != null ? cfg.useFlats : T.prefersFlats(rootPc);
    const formula = T.SCALES[cfg.scaleType] || T.SCALES.major;
    const win = cfg.scheme === 'position' ? positionWindow(cfg.position || 0, ns, rootPc, cfg.scaleType) : null;
    const H = [];
    for (let k = 0; k < ns; k++) {
      const row = {};
      for (let f = 0; f <= cfg.frets; f++) {
        const info = T.fretInfo(tuning[k], f, rootPc, cfg.scaleType, useFlats);
        if (info.inScale) {
          if (win) {
            // On the lowest string the box starts ON the anchor degree (you begin the pattern
            // there); upper strings reach one fret below into the hand window.
            const lb = k === ns - 1 ? win.anchor : win.lo;
            const inBox = f >= lb && f <= win.hi;
            row[f] = inBox
              ? { color: colorFor(info, 'chord', formula.length), label: labelText(info, cfg.labels), text: [1, 1, 1] }
              : { color: POS_DIM, label: labelText(info, cfg.labels), text: POS_DIM_TEXT };
          } else {
            row[f] = { color: colorFor(info, cfg.scheme, formula.length), label: labelText(info, cfg.labels), text: [1, 1, 1] };
          }
        }
      }
      H.push(row);
    }
    return H;
  }

  function diagramHeight(ss, ns, markerR) { return titleGap(markerR) + (ns - 1) * ss + FRET_LABEL; }

  // Draw one labeled, highlighted neck starting at y=top. Returns the bottom y.
  function drawDiagram(ops, M, W, top, ss, cfg) {
    const ns = cfg.strings, names = STRING_NAMES[ns] || STRING_NAMES[4];
    ops.push({ t: 't', x: M, y: top + 12, s: `${T.pcName(cfg.root, cfg.useFlats != null ? cfg.useFlats : T.prefersFlats(cfg.root))} ${T.SCALE_LABELS[cfg.scaleType]}`, sz: 13, g: .15, mid: 0 });
    const fy = top + titleGap(cfg.markerR);
    const geom = BM.fretboard.draw({ ops, M, W, fy, ss, ns, names, frt: cfg.frets, real: cfg.real, big: true, highlights: buildHighlights(cfg), markerR: cfg.markerR });
    if (cfg.scheme === 'position') {
      const win = positionWindow(cfg.position || 0, ns, cfg.root, cfg.scaleType);
      const mr = cfg.markerR || 8, lo = Math.max(0, win.lo), hi = Math.min(cfg.frets, win.hi);
      const x1 = lo <= 0 ? geom.nx : geom.pos(lo - 1), x2 = geom.pos(hi);
      const y1 = fy - mr - 3, y2 = fy + (ns - 1) * ss + mr + 3;
      const box = (a, b, c, d) => ops.push({ t: 'l', a, b, c, d, w: 1.4, g: POS_OUTLINE });
      box(x1, y1, x2, y1); box(x1, y2, x2, y2); box(x1, y1, x1, y2); box(x2, y1, x2, y2);
    }
    return fy + (ns - 1) * ss + FRET_LABEL;
  }

  // Legend row showing the colors present in the scale/arpeggio.
  function drawLegend(ops, M, W, top, cfg) {
    const formula = T.SCALES[cfg.scaleType] || T.SCALES.major;
    const useFlats = cfg.useFlats != null ? cfg.useFlats : T.prefersFlats(cfg.root);
    if (cfg.scheme === 'position') {
      const p = cfg.position || 0, win = positionWindow(p, cfg.strings, cfg.root, cfg.scaleType);
      const lo = Math.max(0, win.lo), hi = Math.min(cfg.frets, win.hi);
      let x = M; const cy = top + 8;
      ops.push({ t: 't', x, y: cy + 3, s: `Position ${(((p % formula.length) + formula.length) % formula.length) + 1} of ${formula.length} · frets ${lo}–${hi}:`, sz: 9, g: .3, mid: 0 });
      x += 150;
      const dot = (g, lbl) => { ops.push({ t: 'c', x, y: cy, r: 5, g }); ops.push({ t: 't', x: x + 8, y: cy + 3, s: lbl, sz: 9, g: .2, mid: 0 }); x += 20 + lbl.length * 5.4 + 12; };
      dot([.85, .20, .20], 'root'); dot([.20, .62, .36], '3rd'); dot([.20, .47, .80], '5th'); dot([.90, .55, .15], '7th'); dot([.46, .50, .58], 'other'); dot(POS_DIM, 'out of position');
      return cy + 20;
    }
    let x = M, cy = top + 8; const r = 5;
    ops.push({ t: 't', x, y: cy + 3, s: 'Legend:', sz: 9, g: .3, mid: 0 }); x += 44;
    for (const iv of formula) {
      const info = { interval: iv, degree: formula.indexOf(iv) + 1, intervalName: T.INTERVAL_NAMES[iv], noteName: T.pcName(cfg.root + iv, useFlats), isRoot: iv === 0, inScale: true };
      ops.push({ t: 'c', x, y: cy, r, g: colorFor(info, cfg.scheme, formula.length) });
      const lbl = `${info.intervalName} ${info.noteName}`;
      ops.push({ t: 't', x: x + r + 3, y: cy + 3, s: lbl, sz: 9, g: .2, mid: 0 });
      x += r + 6 + lbl.length * 5.2 + 8;
      if (x > W - 60) { x = M + 44; cy += 16; }
    }
    return cy + 20;
  }

  // Scheme legend (one per gallery page): explains the colors generically, since a
  // gallery mixes scales whose intervals differ.
  function drawSchemeLegend(ops, M, W, y, scheme) {
    const dot = (x, g, lbl) => { ops.push({ t: 'c', x, y, r: 5, g }); ops.push({ t: 't', x: x + 8, y: y + 3, s: lbl, sz: 9, g: .2, mid: 0 }); };
    let x = M;
    ops.push({ t: 't', x, y: y + 3, s: 'Colors:', sz: 9, g: .3, mid: 0 }); x += 42;
    if (scheme === 'position') {
      for (const [g, lbl] of [[[.85, .20, .20], 'root'], [[.20, .62, .36], '3rd'], [[.20, .47, .80], '5th'], [[.90, .55, .15], '7th'], [[.46, .50, .58], 'other']]) { dot(x, g, lbl); x += 20 + lbl.length * 5.4 + 14; }
      dot(x, POS_DIM, 'out of position');
    }
    else if (scheme === 'degree') { dot(x, [.85, .20, .20], 'root'); x += 58; dot(x, hsl2rgb(160, .6, .5), 'by scale degree'); }
    else {
      for (const [g, lbl] of [[[.85, .20, .20], 'root'], [[.20, .62, .36], '3rd'], [[.20, .47, .80], '5th'], [[.90, .55, .15], '7th'], [[.46, .50, .58], 'other']]) { dot(x, g, lbl); x += 20 + lbl.length * 5.4 + 14; }
    }
  }

  BM.explorer = { STRING_NAMES, TITLE_GAP, FRET_LABEL, DIAGRAM_GAP, colorFor, labelText, buildHighlights, diagramHeight, drawDiagram, drawLegend, drawSchemeLegend };
})();
