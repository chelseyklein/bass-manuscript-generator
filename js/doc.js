// Interactive manuscript document: user annotations, placed notes (Phase 5), and an
// optional key highlight. Positions are stored relative to a system (fraction across the
// staff + pixel offset from the top staff line) so they survive paper/orientation changes.
(function () {
  window.BM = window.BM || {};

  function create() { return { annotations: [], notes: [], highlight: { on: false, root: 0, scaleType: 'major' } }; }
  function sanitize(d) {
    d = d || {};
    return {
      annotations: Array.isArray(d.annotations) ? d.annotations : [],
      notes: Array.isArray(d.notes) ? d.notes : [],
      highlight: Object.assign({ on: false, root: 0, scaleType: 'major' }, d.highlight || {})
    };
  }
  function load(key) { try { return sanitize(JSON.parse(localStorage.getItem(key))); } catch (e) { return create(); } }
  function save(key, doc) { try { localStorage.setItem(key, JSON.stringify(doc)); } catch (e) { } }
  function toJSON(doc) { return JSON.stringify(doc, null, 2); }
  function fromJSON(str) { return sanitize(JSON.parse(str)); }

  // Nearest system (by vertical center) to a y coordinate.
  function sysAt(systems, sy) {
    let best = -1, bd = Infinity;
    systems.forEach((s, i) => { const d = Math.abs(sy - (s.top + s.bottom) / 2); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function toRel(sys, sx, sy) { return { fx: (sx - sys.x0) / (sys.x1 - sys.x0), dy: sy - sys.staffY }; }
  function annPos(sys, a) { return { x: sys.x0 + a.fx * (sys.x1 - sys.x0), y: sys.staffY + a.dy }; }

  function annotationOps(doc, systems) {
    const ops = [];
    for (const a of doc.annotations) { const s = systems[a.sys]; if (!s) continue; const p = annPos(s, a); ops.push({ t: 't', x: p.x, y: p.y, s: a.text, sz: a.size || 9, g: 0, mid: 0 }); }
    return ops;
  }
  function hitAnnotation(doc, systems, sx, sy) {
    for (let i = doc.annotations.length - 1; i >= 0; i--) {
      const a = doc.annotations[i], s = systems[a.sys]; if (!s) continue;
      const p = annPos(s, a), w = a.text.length * (a.size || 9) * 0.55, h = a.size || 9;
      if (sx >= p.x - 4 && sx <= p.x + w + 4 && sy >= p.y - h && sy <= p.y + 4) return i;
    }
    return -1;
  }

  // --- Placed notes (pitched noteheads on the bass-clef staff) ---
  // A note is {sys, step, fx}: step = diatonic staff position (0 = top line A3, +down),
  // fx = fraction across the staff. Pitch/pitch-class derive from step via theory.js.
  const PC_COLORS = [
    [.85, .20, .20], [.90, .45, .15], [.90, .70, .10], [.70, .70, .12], [.35, .70, .25], [.20, .70, .55],
    [.20, .65, .80], [.25, .45, .85], [.45, .35, .85], [.65, .30, .80], [.85, .30, .65], [.80, .30, .45]
  ];
  function noteColor(pc, highlight) {
    if (highlight && highlight.on) {
      const iv = ((pc - highlight.root) % 12 + 12) % 12;
      if (iv === 0) return [.85, .20, .20];
      if (iv === 3 || iv === 4) return [.20, .62, .36];
      if (iv === 7) return [.20, .47, .80];
      if (iv === 10 || iv === 11) return [.90, .55, .15];
      return [.46, .50, .58];
    }
    return PC_COLORS[((pc % 12) + 12) % 12];
  }
  function notePos(sys, n) { const half = sys.s / 2; return { x: sys.x0 + n.fx * (sys.x1 - sys.x0), y: sys.staffY + n.step * half, r: sys.s * 0.52, half }; }
  function noteOps(doc, systems, o) {
    const ops = [], highlight = o && o.highlight;
    for (const n of doc.notes) {
      const sys = systems[n.sys]; if (!sys) continue;
      const p = notePos(sys, n), lw = p.r * 2.1;
      if (n.step < 0) for (let st = -2; st >= n.step; st -= 2) ops.push({ t: 'l', a: p.x - lw, b: sys.staffY + st * p.half, c: p.x + lw, d: sys.staffY + st * p.half, w: .8, g: 0 });
      else if (n.step > 8) for (let st = 10; st <= n.step; st += 2) ops.push({ t: 'l', a: p.x - lw, b: sys.staffY + st * p.half, c: p.x + lw, d: sys.staffY + st * p.half, w: .8, g: 0 });
      ops.push({ t: 'c', x: p.x, y: p.y, r: p.r, g: noteColor(BM.theory.staffStepToPitch(n.step).pc, highlight) });
    }
    return ops;
  }
  function hitNote(doc, systems, sx, sy) {
    for (let i = doc.notes.length - 1; i >= 0; i--) {
      const n = doc.notes[i], sys = systems[n.sys]; if (!sys) continue;
      const p = notePos(sys, n), r = p.r * 1.3;
      if ((sx - p.x) ** 2 + (sy - p.y) ** 2 <= r * r) return i;
    }
    return -1;
  }
  // Snap a raw click to a note {sys, step, fx}. sub = horizontal subdivisions.
  function placeNote(systems, sx, sy, sub) {
    const si = sysAt(systems, sy); if (si < 0) return null;
    const sys = systems[si], half = sys.s / 2;
    let step = Math.round((sy - sys.staffY) / half); step = Math.max(-8, Math.min(16, step));
    let fx = (sx - sys.x0) / (sys.x1 - sys.x0); fx = Math.max(0, Math.min(1, Math.round(fx * (sub || 16)) / (sub || 16)));
    return { sys: si, step, fx };
  }

  BM.doc = { create, sanitize, load, save, toJSON, fromJSON, sysAt, toRel, annPos, annotationOps, hitAnnotation, noteColor, notePos, noteOps, hitNote, placeNote, staffPitchName: s => BM.theory.staffStepToPitch(s).name };
})();
