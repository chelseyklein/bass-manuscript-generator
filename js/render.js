// Op-list renderers, moved verbatim from index.html. The op-list is the stable
// interchange format shared by the manuscript and explorer pages.
(function () {
  window.BM = window.BM || {};

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function svg(p) {
    let h = `<svg viewBox="0 0 ${p.W} ${p.H}" width="100%" xmlns="http://www.w3.org/2000/svg">`;
    const col = g => { const a = Array.isArray(g) ? g : [g, g, g]; return `rgb(${a.map(v => Math.round(v * 255)).join(',')})`; };
    for (const o of p.ops) {
      if (o.t == 'l') h += `<line x1="${o.a}" y1="${o.b}" x2="${o.c}" y2="${o.d}" stroke="${col(o.g)}" stroke-width="${o.w}"/>`;
      else if (o.t == 'c') h += `<circle cx="${o.x}" cy="${o.y}" r="${o.r}" fill="${col(o.g)}"/>`;
      else if (o.t == 't') h += `<text x="${o.x}" y="${o.y}" font-size="${o.sz}" font-family="Helvetica,Arial,sans-serif" fill="${col(o.g)}" ${o.mid ? 'text-anchor="middle"' : ''}>${esc(o.s)}</text>`;
      else h += `<path d="${o.d.map(q => q[0] + q.slice(1).join(' ')).join(' ')}" fill="none" stroke="#000" stroke-width="${o.w}" stroke-linecap="round"/>`;
    }
    return h + '</svg>';
  }

  // Build the PDF content stream for one page {W,H,ops}.
  function streamFor(p) {
    const f = v => v.toFixed(2), Y = y => f(p.H - y); let c = '';
    const SC = g => Array.isArray(g) ? `${g.join(' ')} RG` : `${g} G`;      // stroke color
    const FC = g => Array.isArray(g) ? `${g.join(' ')} rg` : `${g} g`;      // fill color
    for (const o of p.ops) {
      if (o.t == 'l') c += `q ${o.w} w ${SC(o.g)} ${f(o.a)} ${Y(o.b)} m ${f(o.c)} ${Y(o.d)} l S Q\n`;
      else if (o.t == 'c') {
        const r = o.r, k = .5523 * r, x = o.x, y = p.H - o.y;
        c += `q ${FC(o.g)} ${f(x + r)} ${f(y)} m ${f(x + r)} ${f(y + k)} ${f(x + k)} ${f(y + r)} ${f(x)} ${f(y + r)} c ${f(x - k)} ${f(y + r)} ${f(x - r)} ${f(y + k)} ${f(x - r)} ${f(y)} c ${f(x - r)} ${f(y - k)} ${f(x - k)} ${f(y - r)} ${f(x)} ${f(y - r)} c ${f(x + k)} ${f(y - r)} ${f(x + r)} ${f(y - k)} ${f(x + r)} ${f(y)} c f Q\n`;
      }
      else if (o.t == 't') { const x = o.mid ? o.x - o.s.length * o.sz * .3 : o.x, str = String(o.s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); c += `BT /F1 ${o.sz} Tf ${FC(o.g)} ${f(x)} ${Y(o.y)} Td (${str}) Tj ET\n`; }
      else {
        c += `q 1 J 1 j ${o.w} w 0 G `;
        for (const q of o.d) { if (q[0] == 'M') c += `${f(q[1])} ${Y(q[2])} m `; else c += `${f(q[1])} ${Y(q[2])} ${f(q[3])} ${Y(q[4])} ${f(q[5])} ${Y(q[6])} c `; }
        c += 'S Q\n';
      }
    }
    return c;
  }

  // Serialize PDF objects (ob[0] unused). Shared by pdf() and pdfMulti().
  function serialize(ob) {
    let out = '%PDF-1.4\n'; const off = [];
    for (let i = 1; i < ob.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${ob[i]}\nendobj\n`; }
    const x = out.length;
    out += `xref\n0 ${ob.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < ob.length; i++) out += String(off[i]).padStart(10, '0') + ' 00000 n \n';
    out += `trailer\n<< /Size ${ob.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    return out;
  }

  // Single page content, repeated `pages` times (manuscript: identical blank pages).
  function pdf(p, pages) {
    const f = v => v.toFixed(2), c = streamFor(p);
    const ob = [null, '<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${c.length} >>\nstream\n${c}\nendstream`];
    const kids = [];
    for (let i = 0; i < pages; i++) { kids.push(`${5 + i} 0 R`); ob.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.W)} ${f(p.H)}] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>`); }
    ob[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`;
    return serialize(ob);
  }

  // Multiple distinct pages, each its own {W,H,ops}. Used by the explorer gallery.
  function pdfMulti(pages) {
    const f = v => v.toFixed(2);
    const ob = [null, '<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const kids = [];
    for (const p of pages) {
      const c = streamFor(p);
      const contentNum = ob.length; ob.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
      const pageNum = ob.length; ob.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.W)} ${f(p.H)}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentNum} 0 R >>`);
      kids.push(`${pageNum} 0 R`);
    }
    ob[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
    return serialize(ob);
  }

  BM.svg = svg;
  BM.pdf = pdf;
  BM.pdfMulti = pdfMulti;
})();
