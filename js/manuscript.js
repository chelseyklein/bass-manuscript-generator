// Manuscript template builder, moved from index.html. Turns layout options into an op-list.
// Unchanged geometry/output vs. the original inline build(); additionally returns per-system
// geometry in `systems` (additive — used for click hit-testing on the staff).
(function () {
  window.BM = window.BM || {};
  const BLUE = [.55, .71, .88], RED = [.86, .36, .36];

  function build(o) {
    let W = o.paper === 'a4' ? 595.28 : 612, H = o.paper === 'a4' ? 841.89 : 792;
    if (o.land) { const t = W; W = H; H = t; }
    const M = 36, ops = [];
    const L = (a, b, c, d, w, g) => ops.push({ t: 'l', a, b, c, d, w, g: g || 0 });
    const C = (x, y, r, g) => ops.push({ t: 'c', x, y, r, g: g || 0 });
    const ns = o.str, names = { 4: ['G', 'D', 'A', 'E'], 5: ['G', 'D', 'A', 'E', 'B'], 6: ['C', 'G', 'D', 'A', 'E', 'B'] }[ns] || ['G', 'D', 'A', 'E'];
    const hl = o.highlight && o.highlight.on ? o.highlight : null;
    const highlights = hl && window.BM.explorer ? BM.explorer.buildHighlights({ strings: ns, frets: o.frt, root: hl.root, scaleType: hl.scaleType, labels: 'none', scheme: hl.scheme || 'chord', useFlats: null }) : null;
    const drawFB = (fy, ss, big) => BM.fretboard.draw({ ops, M, W, fy, ss, ns, names, frt: o.frt, real: o.real, big, highlights });
    const topNotes = o.notes && o.npos == 'top';
    let top = 30; const bot = H - 30;
    if (o.fb == 'top') { top = 90; const ss = ns >= 6 ? 9 : ns == 5 ? 10 : 12; drawFB(top, ss, 1); top += (ns - 1) * ss + (topNotes ? 30 : 56); }
    const fss = ns >= 6 ? 6.5 : ns == 5 ? 7.5 : 9, ffh = (ns - 1) * fss, s = 7, sh = 28, ts = 6.5, th = (ns - 1) * ts, g2 = 30, rule = 20.25, g3 = 16, g4 = o.tab ? 16 : 26;
    const drawNotes = (y, lines) => { for (let k = 1; k <= lines; k++)L(M, y + k * rule, W - M, y + k * rule, .5, BLUE); L(M + 48, y + 2, M + 48, y + lines * rule + 3, .6, RED); return lines * rule + g3; };
    if (topNotes) top += drawNotes(top, o.notes);
    const headroom = topNotes ? 20 : 0;
    const perNotes = o.notes && o.npos != 'top' ? o.notes : 0;
    const bh = headroom + (perNotes ? perNotes * rule + g3 : 0) + sh + (o.tab ? g2 + th : 0) + (o.fb == 'each' ? g4 + ffh + 8 : 0);
    const maxN = Math.max(1, Math.floor((bot - top) / (bh + 10))), n = Math.min(o.sys, maxN), slot = (bot - top) / n;
    const systems = [];
    for (let i = 0; i < n; i++) {
      let y = top + i * slot + (slot - bh) / 2 + headroom;
      if (perNotes) y += drawNotes(y, perNotes);
      for (let k = 0; k < 5; k++)L(M, y + k * s, W - M, y + k * s, .6);
      const x = M + 8;
      ops.push({ t: 'p', w: 1.4, d: [['M', x, y + s], ['C', x, y - .3 * s, x + 2.2 * s, y - .35 * s, x + 2.3 * s, y + s], ['C', x + 2.4 * s, y + 2.3 * s, x + 1.2 * s, y + 3.3 * s, x - .2 * s, y + 3.9 * s]] });
      C(x + .35 * s, y + s, .42 * s); C(x + 3 * s, y + .5 * s, .2 * s); C(x + 3 * s, y + 1.5 * s, .2 * s);
      let end = y + sh;
      if (o.tab) {
        const ty = y + sh + g2;
        for (let k = 0; k < ns; k++)L(M, ty + k * ts, W - M, ty + k * ts, .5);
        ['T', 'A', 'B'].forEach((c, j) => ops.push({ t: 't', x: M + 11, y: ty + th * (2 * j + 1) / 6 + 2.6, s: c, sz: ns == 5 ? 8 : 7, g: 0, mid: 1 }));
        end = ty + th;
      }
      L(M, y, M, end, .8); L(W - M, y, W - M, end, .8);
      if (o.fb == 'each') drawFB(end + g4, fss, 0);
      // staffY = y of the top (highest) staff line; x0..x1 = note-placement span; s = line spacing.
      systems.push({ i, staffY: y, s, x0: M + 14, x1: W - M - 6, top: y, bottom: end });
    }
    return { W, H, ops, n, systems };
  }

  BM.build = build;
  BM.BLUE = BLUE;
  BM.RED = RED;
})();
