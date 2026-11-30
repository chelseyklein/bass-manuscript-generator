// Interactive manuscript document: user annotations, placed notes (Phase 5), and an
// optional key highlight. Positions are stored relative to a system (fraction across the
// staff + pixel offset from the top staff line) so they survive paper/orientation changes.
(function () {
  window.BM = window.BM || {};

  function create() { return { annotations: [], events: [], highlight: { on: false, root: 0, scaleType: 'major' } }; }
  function sanitize(d) {
    d = d || {};
    let events = Array.isArray(d.events) ? d.events : [];
    // Migrate legacy free-placement notes [{sys, step, fx}] to quarter-note events (ordered).
    if (!events.length && Array.isArray(d.notes) && d.notes.length) {
      events = d.notes.slice().sort((a, b) => (a.sys - b.sys) || (a.fx - b.fx)).map(n => ({ kind: 'note', step: n.step, dur: 'quarter', dots: 0, tuplet: 0 }));
    }
    return {
      annotations: Array.isArray(d.annotations) ? d.annotations : [],
      events,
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
  // Lay out the timed-notation events via the notation engine (color-coded like free notes were).
  function eventsLayout(doc, systems, o) {
    const ts = (o && o.timeSig) || { num: 4, den: 4 }, mps = (o && o.mps) || 2, highlight = o && o.highlight;
    return BM.notation.layout(doc.events || [], systems, ts, mps, {
      color: step => noteColor(BM.theory.staffStepToPitch(step).pc, highlight),
      showGrid: o && o.showGrid
    });
  }
  function noteOps(doc, systems, o) { return eventsLayout(doc, systems, o).ops; }
  // Snap a raw click to a pitch step (for appending a note). sy -> nearest staff step.
  function pitchAt(systems, sx, sy) {
    const si = sysAt(systems, sy); if (si < 0) return null;
    const sys = systems[si], half = sys.s / 2;
    let step = Math.round((sy - sys.staffY) / half); step = Math.max(-8, Math.min(16, step));
    return step;
  }

  BM.doc = { create, sanitize, load, save, toJSON, fromJSON, sysAt, toRel, annPos, annotationOps, hitAnnotation, noteColor, eventsLayout, noteOps, pitchAt, staffPitchName: s => BM.theory.staffStepToPitch(s).name };
})();
