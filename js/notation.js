// Time-based notation layout engine. Pure functions over an event timeline; emits ops that
// overlay the manuscript staff (reads per-system geometry from BM.build). No renderer changes.
(function () {
  window.BM = window.BM || {};

  // Base durations as whole-note fractions.
  const DURATIONS = { whole: 1, half: 1 / 2, quarter: 1 / 4, eighth: 1 / 8, sixteenth: 1 / 16 };
  const FLAGS = { eighth: 1, sixteenth: 2 };
  const isOpen = d => d === 'whole' || d === 'half';   // open (hollow) notehead
  const hasStem = d => d !== 'whole';

  function eventDuration(ev) {
    let t = DURATIONS[ev.dur] != null ? DURATIONS[ev.dur] : 0.25;
    if (ev.dots) t *= 1.5;
    if (ev.tuplet === 3) t *= 2 / 3;
    return t;
  }
  function capacity(ts) { return ts.num / ts.den; }

  // Pack events left-to-right into measures (partial measures allowed).
  function groupIntoMeasures(events, ts) {
    const cap = capacity(ts), measures = []; let cur = [], t = 0;
    for (const ev of events) {
      const d = eventDuration(ev);
      if (cur.length && t + d > cap + 1e-9) { measures.push({ events: cur }); cur = []; t = 0; }
      cur.push({ ev, timeOffset: t }); t += d;
    }
    if (cur.length) measures.push({ events: cur });
    return measures;
  }

  // --- glyph helpers ---
  function ledgerOps(ops, sys, x, step, r) {
    const half = sys.s / 2, lw = r * 2.1;
    if (step < 0) for (let st = -2; st >= step; st -= 2) ops.push({ t: 'l', a: x - lw, b: sys.staffY + st * half, c: x + lw, d: sys.staffY + st * half, w: .8, g: 0 });
    else if (step > 8) for (let st = 10; st <= step; st += 2) ops.push({ t: 'l', a: x - lw, b: sys.staffY + st * half, c: x + lw, d: sys.staffY + st * half, w: .8, g: 0 });
  }
  function flagOps(ops, sx, tipY, stemUp, s, n) {
    for (let k = 0; k < n; k++) {
      const oy = tipY + (stemUp ? 1 : -1) * k * s * 0.72;
      const dir = stemUp ? 1 : 1; // hook curves toward increasing y on the right
      ops.push({ t: 'p', w: 1.4, d: [['M', sx, oy], ['C', sx + s * 0.3, oy + dir * s * 0.45, sx + s * 1.05, oy + dir * s * 0.5, sx + s * 0.72, oy + dir * s * 1.35]] });
    }
  }
  // Approximated rest glyphs (no music font) centered on the staff.
  function drawRest(ops, positions, sys, x, ev, index) {
    const s = sys.s, mid = sys.staffY + 2 * s;
    if (ev.dur === 'whole') ops.push({ t: 'l', a: x - s * 0.55, b: sys.staffY + s + s * 0.2, c: x + s * 0.55, d: sys.staffY + s + s * 0.2, w: s * 0.42, g: 0 });
    else if (ev.dur === 'half') ops.push({ t: 'l', a: x - s * 0.55, b: sys.staffY + 2 * s - s * 0.2, c: x + s * 0.55, d: sys.staffY + 2 * s - s * 0.2, w: s * 0.42, g: 0 });
    else if (ev.dur === 'quarter') ops.push({ t: 'p', w: 1.4, d: [['M', x - 0.15 * s, mid - 1.4 * s], ['C', x + 0.5 * s, mid - 0.7 * s, x - 0.55 * s, mid - 0.35 * s, x + 0.3 * s, mid + 0.05 * s], ['C', x - 0.65 * s, mid + 0.45 * s, x + 0.25 * s, mid + 0.95 * s, x + 0.45 * s, mid + 1.45 * s]] });
    else { // eighth / sixteenth: diagonal stroke with one/two blobs
      const n = ev.dur === 'sixteenth' ? 2 : 1;
      ops.push({ t: 'l', a: x + 0.25 * s, b: mid - 0.8 * s, c: x - 0.4 * s, d: mid + (n === 2 ? 1.3 : 0.9) * s, w: 1.3, g: 0 });
      for (let k = 0; k < n; k++) ops.push({ t: 'c', x: x + 0.05 * s - k * 0.28 * s, y: mid - 0.55 * s + k * 0.62 * s, r: s * 0.26, g: 0 });
    }
    if (ev.dots) ops.push({ t: 'c', x: x + s * 0.7, y: mid - s * 0.5, r: s * 0.3, g: 0 });
    positions.push({ x, y: mid, r: s * 0.9, index });
  }

  function drawNote(ops, positions, sys, x, ev, index, color, beamed) {
    const s = sys.s, half = s / 2, r = s * 0.55, y = sys.staffY + ev.step * half;
    const col = color ? color(ev.step) : 0;
    ledgerOps(ops, sys, x, ev.step, r);
    if (isOpen(ev.dur)) { ops.push({ t: 'c', x, y, r, g: col }); ops.push({ t: 'c', x, y, r: r * 0.52, g: [1, 1, 1] }); }
    else ops.push({ t: 'c', x, y, r, g: col });
    const stemUp = ev.step > 4;
    if (hasStem(ev.dur)) {
      const sx = x + (stemUp ? r * 0.9 : -r * 0.9), stemLen = 3.3 * s, tipY = stemUp ? y - stemLen : y + stemLen;
      ops.push({ t: 'l', a: sx, b: y, c: sx, d: tipY, w: 1.2, g: 0 });
      if (!beamed && FLAGS[ev.dur]) flagOps(ops, sx, tipY, stemUp, s, FLAGS[ev.dur]);
    }
    if (ev.dots) ops.push({ t: 'c', x: x + r + 4, y: ev.step % 2 === 0 ? y - half : y, r: r * 0.34, g: 0 });
    positions.push({ x, y, r, index });
  }

  // Per-system measure grid origin: clear the clef (every system) + the time signature (system 0).
  function systemGrid(sys, si, mps) {
    const clefPad = sys.s * 2.3, tsPad = si === 0 ? sys.s * 2.3 : 0;
    const left = sys.x0 + clefPad + tsPad;
    return { left, slotW: (sys.x1 - left) / mps, clefPad, tsPad };
  }
  // Measure barlines + (system 0) time signature, drawn in the clef-cleared gap.
  function drawGrid(ops, sys, ts, first, g) {
    const top = sys.staffY, bot = sys.staffY + 4 * sys.s;
    for (let i = 1; i <= g.mps; i++) { const x = g.left + i * g.slotW; ops.push({ t: 'l', a: x, b: top, c: x, d: bot, w: .7, g: .15 }); }
    if (first) {
      const xts = sys.x0 + g.clefPad + g.tsPad * 0.5, sz = sys.s * 1.9;
      ops.push({ t: 't', x: xts, y: top + 2 * sys.s + sz * 0.33, s: String(ts.num), sz, g: 0, mid: 1 });
      ops.push({ t: 't', x: xts, y: top + 4 * sys.s + sz * 0.33, s: String(ts.den), sz, g: 0, mid: 1 });
    }
  }

  // Beat unit used for beam grouping: compound meters (6/8, 9/8, 12/8) beam in threes.
  function beamUnit(ts) { return (ts.den === 8 && ts.num % 3 === 0) ? 3 / ts.den : 1 / ts.den; }
  const beamable = ev => ev.kind === 'note' && (ev.dur === 'eighth' || ev.dur === 'sixteenth');

  // Partition a measure's placed items into singles and beam groups (runs of >=2 beamable
  // notes within one beat window). placed = [{ev, x, timeOffset}].
  function beamGroups(placed, ts) {
    const bu = beamUnit(ts), out = []; let run = [];
    const flush = () => { if (run.length >= 2) out.push({ type: 'beam', items: run }); else if (run.length === 1) out.push({ type: 'single', item: run[0] }); run = []; };
    for (const it of placed) {
      if (!beamable(it.ev)) { flush(); out.push({ type: 'single', item: it }); continue; }
      if (run.length && Math.floor(it.timeOffset / bu + 1e-9) !== Math.floor(run[0].timeOffset / bu + 1e-9)) flush();
      run.push(it);
    }
    flush();
    return out;
  }

  function drawBeamGroup(ops, positions, sys, items, color) {
    const s = sys.s, half = s / 2, r = s * 0.55, stemLen = 3.3 * s;
    const ys = items.map(it => sys.staffY + it.ev.step * half);
    const stemUp = items.reduce((a, it) => a + it.ev.step, 0) / items.length > 4;
    const beamY = stemUp ? Math.min.apply(null, ys) - stemLen : Math.max.apply(null, ys) + stemLen;
    const stemX = [];
    items.forEach((it, i) => {
      const x = it.x, y = ys[i], col = color ? color(it.ev.step) : 0, sx = x + (stemUp ? r * 0.9 : -r * 0.9);
      ledgerOps(ops, sys, x, it.ev.step, r);
      ops.push({ t: 'c', x, y, r, g: col });
      ops.push({ t: 'l', a: sx, b: y, c: sx, d: beamY, w: 1.2, g: 0 });
      if (it.ev.dots) ops.push({ t: 'c', x: x + r + 4, y: it.ev.step % 2 === 0 ? y - half : y, r: r * 0.34, g: 0 });
      positions.push({ x, y, r, index: it.ev._i });
      stemX.push(sx);
    });
    const bw = s * 0.45, off = (stemUp ? 1 : -1) * s * 0.55;
    ops.push({ t: 'l', a: stemX[0], b: beamY, c: stemX[stemX.length - 1], d: beamY, w: bw, g: 0 });   // primary beam
    let i = 0;                                                                                          // secondary (16th) beams
    while (i < items.length) {
      if (items[i].ev.dur === 'sixteenth') {
        let j = i; while (j + 1 < items.length && items[j + 1].ev.dur === 'sixteenth') j++;
        if (j > i) ops.push({ t: 'l', a: stemX[i], b: beamY + off, c: stemX[j], d: beamY + off, w: bw, g: 0 });
        else { const dir = i < items.length - 1 ? 1 : -1; ops.push({ t: 'l', a: stemX[i], b: beamY + off, c: stemX[i] + dir * s * 0.7, d: beamY + off, w: bw, g: 0 }); }
        i = j + 1;
      } else i++;
    }
  }

  // Tuplet bracket + "3" above a group (up to 3 items).
  function drawTuplet(ops, sys, items) {
    if (!items.length) return;
    const s = sys.s, half = s / 2, xs = items.map(it => it.x);
    const xL = Math.min.apply(null, xs) - s * 0.5, xR = Math.max.apply(null, xs) + s * 0.5, mid = (xL + xR) / 2;
    const yTop = Math.min.apply(null, items.map(it => sys.staffY + it.ev.step * half)) - s * 3.7, gap = s * 0.7;
    ops.push({ t: 'l', a: xL, b: yTop, c: xL, d: yTop + s * 0.5, w: 1, g: .2 });
    ops.push({ t: 'l', a: xR, b: yTop, c: xR, d: yTop + s * 0.5, w: 1, g: .2 });
    ops.push({ t: 'l', a: xL, b: yTop, c: mid - gap, d: yTop, w: 1, g: .2 });
    ops.push({ t: 'l', a: mid + gap, b: yTop, c: xR, d: yTop, w: 1, g: .2 });
    ops.push({ t: 't', x: mid, y: yTop + s * 0.45, s: '3', sz: s * 1.3, g: .2, mid: 1 });
  }

  // Lay out events over the systems. opts: {color, showGrid}. Returns {ops, positions}.
  function layout(events, systems, ts, mps, opts) {
    opts = opts || {};
    events.forEach((e, i) => { e._i = i; });   // original-index tag for hit-testing
    const ops = [], positions = [], cap = capacity(ts);
    const measures = groupIntoMeasures(events, ts);
    const usedSystems = opts.showGrid ? systems.length : Math.min(systems.length, Math.ceil(measures.length / mps) || 0);
    for (let si = 0; si < usedSystems; si++) { const g = systemGrid(systems[si], si, mps); g.mps = mps; drawGrid(ops, systems[si], ts, si === 0, g); }
    measures.forEach((m, mi) => {
      const si = Math.floor(mi / mps); if (si >= systems.length) return;
      const sys = systems[si], slot = mi % mps, g = systemGrid(sys, si, mps);
      const lead = sys.s * 0.7, tail = sys.s * 0.5;
      const left = g.left + slot * g.slotW + lead, span = g.slotW - lead - tail;
      const placed = m.events.map(({ ev, timeOffset }) => ({ ev, timeOffset, x: left + (timeOffset / cap) * span }));
      for (const grp of beamGroups(placed, ts)) {
        if (grp.type === 'beam') { drawBeamGroup(ops, positions, sys, grp.items, opts.color); continue; }
        const it = grp.item;
        if (it.ev.kind === 'rest') drawRest(ops, positions, sys, it.x, it.ev, it.ev._i);
        else drawNote(ops, positions, sys, it.x, it.ev, it.ev._i, opts.color);
      }
      // tuplet brackets over runs of tuplet events, chunked in threes
      let k = 0;
      while (k < placed.length) {
        if (placed[k].ev.tuplet === 3) {
          let e = k; while (e + 1 < placed.length && placed[e + 1].ev.tuplet === 3) e++;
          for (let a = k; a <= e; a += 3) drawTuplet(ops, sys, placed.slice(a, Math.min(a + 3, e + 1)));
          k = e + 1;
        } else k++;
      }
    });
    return { ops, positions };
  }

  function hitEvent(positions, sx, sy) {
    for (let i = positions.length - 1; i >= 0; i--) { const p = positions[i]; const rr = p.r * 1.5; if ((sx - p.x) ** 2 + (sy - p.y) ** 2 <= rr * rr) return p.index; }
    return -1;
  }

  BM.notation = { DURATIONS, FLAGS, isOpen, hasStem, eventDuration, capacity, groupIntoMeasures, beamUnit, beamGroups, layout, hitEvent, drawNote, drawRest, drawGrid };
})();
