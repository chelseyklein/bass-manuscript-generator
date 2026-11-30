// Fretboard renderer. Produces ops into a shared op-list (consumed by render.js).
// Extracted verbatim from index.html's inline drawFB so manuscript output is unchanged;
// `highlights` is an optional overlay used by the explorer page.
(function () {
  window.BM = window.BM || {};

  // cfg: {ops, M, W, fy, ss, ns, names, frt, real, big}
  // Optional overlay cfg: {highlights, labelMode, colors} — drawn after the base diagram.
  // Returns geometry {fh, nx, ex, pos} so callers can place markers without recomputing.
  function draw(cfg) {
    const ops = cfg.ops, M = cfg.M, W = cfg.W, fy = cfg.fy, ss = cfg.ss,
      ns = cfg.ns, names = cfg.names, N = cfg.frt, real = cfg.real, big = cfg.big;
    const L = (a, b, c, d, w, g) => ops.push({ t: 'l', a, b, c, d, w, g: g || 0 });
    const C = (x, y, r, g) => ops.push({ t: 'c', x, y, r, g: g || 0 });
    const T = (x, y, s, sz, g, mid) => ops.push({ t: 't', x, y, s, sz, g: g || 0, mid });
    const fh = (ns - 1) * ss, nx = M + 16, ex = W - M;
    const pos = f => real ? nx + (ex - nx) * (1 - Math.pow(2, -f / 12)) / (1 - Math.pow(2, -N / 12)) : nx + f * (ex - nx) / N;
    for (const f of [3, 5, 7, 9, 12, 15, 17, 19, 21, 24]) {
      if (f > N) continue;
      const a = pos(f - 1), b = pos(f), cx = (a + b) / 2, r = Math.min(big ? 2.6 : 2, (b - a) / 4);
      if (f == 12 || f == 24) { C(cx, fy + .5 * ss, r, .72); C(cx, fy + (ns - 1.5) * ss, r, .72); } else C(cx, fy + 1.5 * ss, r, .72);
      T(cx, fy + fh + (big ? 10 : 8), String(f), big ? 7 : 6, .45, 1);
    }
    for (let f = 1; f <= N; f++) { const x = pos(f); L(x, fy, x, fy + fh, .6, .35); }
    for (let k = 0; k < ns; k++) { L(nx, fy + k * ss, ex, fy + k * ss, .5 + k * .2); T(M + 2, fy + k * ss + (big ? 2.8 : 2.3), names[k], big ? 8 : 6.5, .3); }
    L(nx, fy - .3, nx, fy + fh + .3, 3);

    const geom = { fh, nx, ex, pos };
    if (cfg.highlights) drawHighlights(ops, cfg, geom);
    return geom;
  }

  // Overlay scale/arpeggio note markers. highlights[string][fret] = {color, label} or null.
  function drawHighlights(ops, cfg, geom) {
    const C = (x, y, r, g) => ops.push({ t: 'c', x, y, r, g: g || 0 });
    const T = (x, y, s, sz, g, mid) => ops.push({ t: 't', x, y, s, sz, g: g || 0, mid });
    const ss = cfg.ss, fy = cfg.fy, ns = cfg.ns, big = cfg.big, pos = geom.pos, nx = geom.nx;
    const mr = cfg.markerR != null ? cfg.markerR : (big ? Math.min(ss * .42, 7.5) : ss * .42);
    const H = cfg.highlights;
    for (let k = 0; k < ns; k++) {
      const row = H[k]; if (!row) continue;
      for (const fStr in row) {
        const info = row[fStr]; if (!info) continue;
        const f = +fStr;
        const cx = f === 0 ? nx : (pos(f - 1) + pos(f)) / 2;
        const cy = fy + k * ss;
        C(cx, cy, mr, info.color);
        if (info.label) T(cx, cy + mr * .55, info.label, mr * 1.05, info.text != null ? info.text : 1, 1);
      }
    }
  }

  BM.fretboard = { draw };
})();
