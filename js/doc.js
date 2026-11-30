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

  BM.doc = { create, sanitize, load, save, toJSON, fromJSON, sysAt, toRel, annPos, annotationOps, hitAnnotation };
})();
