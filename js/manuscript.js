// Blank manuscript template builder. Turns layout options into an op-list.
// A system is a vertical stack of optional elements (top->bottom): bass-clef staff, tab staff,
// and a per-system fretboard. One composition applies to every system on the page.
(function () {
  window.BM = window.BM || {};

  function build(o) {
    let W = o.paper === 'a4' ? 595.28 : 612, H = o.paper === 'a4' ? 841.89 : 792;
    if (o.land) { const t = W; W = H; H = t; }
    const M = 36, ops = [];
    const L = (a, b, c, d, w, g) => ops.push({ t: 'l', a, b, c, d, w, g: g || 0 });
    const C = (x, y, r, g) => ops.push({ t: 'c', x, y, r, g: g || 0 });
    const ns = o.str, names = { 4: ['G', 'D', 'A', 'E'], 5: ['G', 'D', 'A', 'E', 'B'], 6: ['C', 'G', 'D', 'A', 'E', 'B'] }[ns] || ['G', 'D', 'A', 'E'];
    const drawFB = (fy, ss, big) => BM.fretboard.draw({ ops, M, W, fy, ss, ns, names, frt: o.frt, real: o.real, big });
    const staff = !!o.staff, tab = !!o.tab, fbEach = o.fb === 'each';
    let top = 30; const bot = H - 30;
    if (o.fb === 'top') { top = 90; const ss = ns >= 6 ? 9 : ns == 5 ? 10 : 12; drawFB(top, ss, 1); top += (ns - 1) * ss + 56; }
    const fss = ns >= 6 ? 6.5 : ns == 5 ? 7.5 : 9, ffh = (ns - 1) * fss, s = 9, sh = 4 * s, ts = 8.5, th = (ns - 1) * ts, g2 = 30, g4 = tab ? 16 : 26;
    const bh = (staff ? sh : 0) + (tab ? (staff ? g2 : 0) + th : 0) + (fbEach ? ((staff || tab) ? g4 : 0) + ffh + 8 : 0);
    if (bh <= 0) return { W, H, ops, n: 0 };   // no per-system elements selected
    const maxN = Math.max(1, Math.floor((bot - top) / (bh + 10))), n = Math.min(o.sys, maxN), slot = (bot - top) / n;
    for (let i = 0; i < n; i++) {
      const y = top + i * slot + (slot - bh) / 2;
      let cur = y, notTop = null, notBot = null;
      if (staff) {
        for (let k = 0; k < 5; k++)L(M, y + k * s, W - M, y + k * s, .6);
        const x = M + 8;
        ops.push({ t: 'p', w: 1.4, d: [['M', x, y + s], ['C', x, y - .3 * s, x + 2.2 * s, y - .35 * s, x + 2.3 * s, y + s], ['C', x + 2.4 * s, y + 2.3 * s, x + 1.2 * s, y + 3.3 * s, x - .2 * s, y + 3.9 * s]] });
        C(x + .35 * s, y + s, .42 * s); C(x + 3 * s, y + .5 * s, .2 * s); C(x + 3 * s, y + 1.5 * s, .2 * s);
        notTop = y; cur = y + sh; notBot = cur;
      }
      if (tab) {
        const ty = staff ? cur + g2 : y;
        for (let k = 0; k < ns; k++)L(M, ty + k * ts, W - M, ty + k * ts, .5);
        ['T', 'A', 'B'].forEach((c, j) => ops.push({ t: 't', x: M + 11, y: ty + th * (2 * j + 1) / 6 + 2.6, s: c, sz: ns == 5 ? 8 : 7, g: 0, mid: 1 }));
        if (notTop == null) notTop = ty;
        cur = ty + th; notBot = cur;
      }
      if (notTop != null) { L(M, notTop, M, notBot, .8); L(W - M, notTop, W - M, notBot, .8); }
      if (fbEach) drawFB((staff || tab) ? cur + g4 : y, fss, 0);
    }
    return { W, H, ops, n };
  }

  BM.build = build;
})();
