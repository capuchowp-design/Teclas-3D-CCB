/* Teclas 3D CCB — PDF da partitura, gerado no navegador, sem biblioteca
   externa: A4, melodia na clave de Sol e, sob cada nota, o desenho do
   trecho do teclado com as teclas apertadas em PRETO (sem número de
   dedo, como W pediu). No órgão são dois desenhos: manual de cima
   (soprano+contralto) e manual de baixo (tenor+baixo). Sem trava por
   enquanto — Pro/preço ainda não aprovado por W. */
(function () {
  'use strict';
  const PT = ['Dó', 'Dó#', 'Ré', 'Mib', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Sib', 'Si'];
  const STEPS = [0, 0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6], STEPS_F = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
  const BASESTEP = 30;
  const isBlack = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);

  function win(s) {
    return String(s || '')
      .replace(/♯/g, '#').replace(/♭/g, 'b').replace(/♮/g, '')
      .replace(/[—–]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
      .replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
  }
  const esc = s => win(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  function textW(s, size, bold) {
    let w = 0;
    for (const ch of win(s)) {
      if ('ilj.,:;!|\' '.includes(ch)) w += 278;
      else if ('mwMW'.includes(ch)) w += 889;
      else if (ch >= 'A' && ch <= 'Z') w += 667;
      else if (ch >= '0' && ch <= '9') w += 556;
      else w += 500;
    }
    return w * size / 1000 * (bold ? 1.04 : 1);
  }

  function generate(song, meta) {
    const PW = 595, PH = 842, MX = 42, CW = PW - MX * 2;
    const orgao = song.ins === 'orgao';
    const flat = song.fifths < 0, sig = Math.abs(song.fifths);
    const altered = (flat ? [6, 2, 5, 1, 4, 0, 3] : [3, 0, 4, 1, 5, 2, 6]).slice(0, sig);
    const noteName = w => {
      let n = PT[((w % 12) + 12) % 12];
      if (flat) n = ({ 'Dó#': 'Réb', 'Fá#': 'Solb', 'Sol#': 'Láb' })[n] || n;
      return n;
    };
    const barBeats = song.barBeats && song.barBeats.length > 1
      ? song.barBeats : [0, Math.max(4, ...song.notes.map(n => (n.q || 0) + n.beats))];
    const measures = [];
    for (let i = 0; i < barBeats.length - 1; i++) {
      const from = barBeats[i], to = barBeats[i + 1];
      if (to - from < 0.01) continue;
      measures.push({ from, beats: to - from, notes: song.notes.filter(n => (n.q || 0) >= from - 1e-6 && (n.q || 0) < to - 1e-6) });
    }
    if (!measures.length) measures.push({ from: 0, beats: 4, notes: song.notes });
    const segments = [];
    for (const m of measures) {
      if (m.notes.length <= 8) { segments.push({ ...m, endBar: true }); continue; }
      for (let i = 0; i < m.notes.length; i += 8) {
        const chunk = m.notes.slice(i, i + 8);
        const from = i === 0 ? m.from : (chunk[0].q || 0);
        const to = i + 8 < m.notes.length ? (m.notes[i + 8].q || 0) : m.from + m.beats;
        segments.push({ from, beats: Math.max(0.5, to - from), notes: chunk, endBar: i + 8 >= m.notes.length });
      }
    }
    const HEAD = 34 + sig * 8;
    const systems = []; let cur = [], curW = 0;
    for (const m of segments) {
      const w = Math.max(70, m.beats * 32, m.notes.length * 58);
      if (cur.length && HEAD + curW + w > CW) { systems.push(cur); cur = []; curW = 0; }
      cur.push({ ...m, w }); curW += w;
    }
    if (cur.length) systems.push(cur);

    const GAP = 7, STAFF = GAP * 4, SYS_H = orgao ? 252 : 208;
    const pages = [[]]; let y = PH - 300;
    const newPage = () => { pages.push([]); y = PH - 64; };
    const line = (c, x1, y1, x2, y2, w) => c.push(`${w || 0.7} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
    const text = (c, s, x, yy, size, bold, align, white) => {
      const w = textW(s, size, bold);
      const tx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      c.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${white ? '1 1 1' : '0 0 0'} rg ${tx.toFixed(1)} ${yy.toFixed(1)} Td (${esc(s)}) Tj ET`);
    };
    function clefG(c, x, bottom) {
      const s = GAP / 8, X = v => (x + v * s).toFixed(1), Y = v => (bottom + GAP + v * s).toFixed(1);
      c.push('1.3 w 0 0 0 RG',
        `${X(1)} ${Y(-14)} m ${X(-8)} ${Y(-14)} ${X(-12)} ${Y(-6)} ${X(-10)} ${Y(1)} c ` +
        `${X(-8)} ${Y(9)} ${X(8)} ${Y(10)} ${X(11)} ${Y(1)} c ${X(13)} ${Y(-8)} ${X(0)} ${Y(-11)} ${X(-4)} ${Y(-5)} c ` +
        `${X(-7)} ${Y(1)} ${X(-2)} ${Y(5)} ${X(3)} ${Y(4)} c S`,
        `${X(1)} ${Y(-14)} m ${X(13)} ${Y(-14)} ${X(20)} ${Y(-1)} ${X(9)} ${Y(8)} c ` +
        `${X(-4)} ${Y(18)} ${X(-6)} ${Y(24)} ${X(2)} ${Y(30)} c ${X(8)} ${Y(36)} ${X(-6)} ${Y(36)} ${X(-3)} ${Y(24)} c ` +
        `${X(7)} ${Y(-24)} l ${X(9)} ${Y(-34)} ${X(-8)} ${Y(-34)} ${X(-8)} ${Y(-27)} c S`);
    }
    function noteHead(c, x, yy, hollow) {
      const rx = 4.6, ry = 3.4, k = 0.5523;
      c.push(`${(x - rx).toFixed(1)} ${yy.toFixed(1)} m ` +
        `${(x - rx).toFixed(1)} ${(yy + ry * k).toFixed(1)} ${(x - rx * k).toFixed(1)} ${(yy + ry).toFixed(1)} ${x.toFixed(1)} ${(yy + ry).toFixed(1)} c ` +
        `${(x + rx * k).toFixed(1)} ${(yy + ry).toFixed(1)} ${(x + rx).toFixed(1)} ${(yy + ry * k).toFixed(1)} ${(x + rx).toFixed(1)} ${yy.toFixed(1)} c ` +
        `${(x + rx).toFixed(1)} ${(yy - ry * k).toFixed(1)} ${(x + rx * k).toFixed(1)} ${(yy - ry).toFixed(1)} ${x.toFixed(1)} ${(yy - ry).toFixed(1)} c ` +
        `${(x - rx * k).toFixed(1)} ${(yy - ry).toFixed(1)} ${(x - rx).toFixed(1)} ${(yy - ry * k).toFixed(1)} ${(x - rx).toFixed(1)} ${yy.toFixed(1)} c ` +
        (hollow ? '1.1 w S' : 'f'));
    }
    /* Trecho do teclado centrado nas teclas apertadas (2 oitavas):
       tecla apertada em preto cheio; as outras brancas com contorno e
       pretas pequenas em cinza. Sem número de dedo. */
    function keyboard(c, px, top, pressed, sc) {
      const W2 = 52 * sc, H2 = 44 * sc, x0 = px - W2 / 2, y0 = top - H2;
      const center = pressed.length ? (Math.min(...pressed) + Math.max(...pressed)) / 2 : 60;
      let lo = Math.round(center) - 12; lo -= ((lo % 12) + 12) % 12; /* começa num Dó */
      const whites = [];
      for (let m = lo; m < lo + 25; m++) if (!isBlack(m)) whites.push(m);
      const kw = W2 / whites.length;
      whites.forEach((m, i) => {
        const on = pressed.includes(m);
        c.push((on ? '0 0 0 rg' : '1 1 1 rg') + ' 0.3 0.3 0.3 RG 0.6 w ' +
          `${(x0 + i * kw).toFixed(1)} ${y0.toFixed(1)} ${kw.toFixed(1)} ${H2.toFixed(1)} re B`);
      });
      for (let m = lo; m < lo + 25; m++) {
        if (!isBlack(m)) continue;
        const wi = whites.filter(w => w < m).length;
        const on = pressed.includes(m);
        c.push((on ? '0 0 0 rg' : '0.45 0.45 0.45 rg') + ' 0 0 0 RG 0.6 w ' +
          `${(x0 + wi * kw - kw * .3).toFixed(1)} ${(y0 + H2 * .38).toFixed(1)} ${(kw * .6).toFixed(1)} ${(H2 * .62).toFixed(1)} re B`);
        if (on) { /* anel branco p/ destacar a preta apertada */
          c.push('1 1 1 RG 1.6 w ' +
            `${(x0 + wi * kw - kw * .3 - 1.2).toFixed(1)} ${(y0 + H2 * .38 - 1.2).toFixed(1)} ${(kw * .6 + 2.4).toFixed(1)} ${(H2 * .62 + 2.4).toFixed(1)} re S`);
        }
      }
      c.push('0 0 0 RG 0 0 0 rg');
      return { x0, y0, W2, H2 };
    }
    function diagram(c, px, top, n, label) {
      const ev = (song.pdfEvents || []).filter(e => e.q <= (n.q || 0) + 1e-6 && e.q + e.d > (n.q || 0) + 1e-6);
      if (orgao) {
        if (label) text(c, 'cima', px - 30, top - 8, 7, true, 'right');
        keyboard(c, px + 4, top, ev.filter(e => e.b === 0).map(e => e.m), 1);
        if (label) text(c, 'baixo', px - 30, top - 56, 7, true, 'right');
        keyboard(c, px + 4, top - 48, ev.filter(e => e.b === 1).map(e => e.m), 1);
        return top - 48 - 44;
      }
      keyboard(c, px, top, ev.map(e => e.m), 1);
      return top - 44;
    }

    for (const sys of systems) {
      if (y < (orgao ? 300 : 256)) newPage();
      const c = pages[pages.length - 1];
      const bottom = y - STAFF - 22;
      const stepY = st => bottom + (st - BASESTEP) * GAP / 2;
      const scale = (CW - HEAD) / Math.max(1, sys.reduce((s, m) => s + m.w, 0));
      c.push('0 0 0 RG 0 0 0 rg');
      for (let l = 0; l < 5; l++) line(c, MX, bottom + l * GAP, MX + CW, bottom + l * GAP, 0.6);
      line(c, MX, bottom, MX, bottom + STAFF, 1.1);
      clefG(c, MX + 13, bottom);
      const order = flat ? [34, 37, 33, 36, 32, 35, 31] : [38, 35, 39, 36, 33, 37, 34];
      for (let s = 0; s < sig; s++)
        text(c, flat ? 'b' : '#', MX + 27 + s * 8, stepY(order[s]) - 3.5, 11, false, 'center');
      let x = MX + HEAD;
      for (const m of sys) {
        const mw = m.w * scale, x0 = x + 24, x1 = x + mw - 24;
        const pxs = m.notes.map(n => {
          const frac = m.beats ? ((n.q || 0) - m.from) / m.beats : 0;
          return m.notes.length === 1 ? (x0 + x1) / 2 : x0 + frac * Math.max(8, x1 - x0);
        });
        for (let i = 1; i < pxs.length; i++) pxs[i] = Math.max(pxs[i], pxs[i - 1] + 56);
        for (let i = pxs.length - 1; i >= 0; i--)
          pxs[i] = Math.min(pxs[i], i === pxs.length - 1 ? x1 : pxs[i + 1] - 56);
        m.notes.forEach((n, ni) => {
          const px = pxs[ni];
          const table = flat ? STEPS_F : STEPS, letter = table[((n.w % 12) + 12) % 12];
          const step = Math.floor(n.w / 12 - 1) * 7 + letter, py = stepY(step);
          for (let st = BASESTEP - 2; st >= step; st -= 2) line(c, px - 7, stepY(st), px + 7, stepY(st), 0.7);
          for (let st = BASESTEP + 10; st <= step; st += 2) line(c, px - 7, stepY(st), px + 7, stepY(st), 0.7);
          const natural = [0, 2, 4, 5, 7, 9, 11][letter];
          const alt = ((((n.w % 12) + 12) % 12) - natural + 18) % 12 - 6;
          const keyAlt = altered.includes(letter) ? (flat ? -1 : 1) : 0;
          if (alt !== keyAlt) text(c, alt > 0 ? '#' : alt < 0 ? 'b' : 'n', px - 10, py - 3.5, 10, false, 'center');
          noteHead(c, px, py, n.beats >= 1.9);
          const up = step < BASESTEP + 4, sx = up ? px + 4.3 : px - 4.3;
          const ey = up ? py + 24 : Math.max(py - 24, bottom - 4);
          line(c, sx, py, sx, ey, 0.9);
          const flags = n.beats < 0.3 ? 2 : n.beats < 0.8 ? 1 : 0;
          for (let f = 0; f < flags; f++) {
            const fy = ey + (up ? -f * 6 : f * 6);
            c.push(`0.9 w ${sx.toFixed(1)} ${fy.toFixed(1)} m ${(sx + 7).toFixed(1)} ${(fy + (up ? -3 : 3)).toFixed(1)} ${(sx + 6).toFixed(1)} ${(fy + (up ? -10 : 10)).toFixed(1)} ${(sx + 1).toFixed(1)} ${(fy + (up ? -13 : 13)).toFixed(1)} c S`);
          }
          if ([0.75, 1.5, 3].some(d => Math.abs(n.beats - d) < 0.05))
            c.push(`${(px + 8.5).toFixed(1)} ${(py + 2).toFixed(1)} m ${(px + 10.2).toFixed(1)} ${(py + 2).toFixed(1)} l 1.7 w S`);
          const dBottom = diagram(c, px, bottom - 10, n, ni === 0);
          text(c, noteName(n.w), px, dBottom - 12, 8, true, 'center');
          if (n.lyr) text(c, n.lyr, px, dBottom - 24, 7.5, false, 'center');
        });
        x += mw;
        if (m.endBar) line(c, x, bottom, x, bottom + STAFF, 0.8);
      }
      y -= SYS_H;
    }
    const head = [];
    text(head, meta.title || 'Sem título', PW / 2, PH - 52, 19, true, 'center');
    const sub = [meta.credit, orgao ? 'Órgão em quatro vozes (dois teclados)' : 'Piano / teclado']
      .filter(Boolean).join('  ·  ');
    text(head, sub, PW / 2, PH - 70, 10.5, false, 'center');
    const lx = MX, ly = PH - 94;
    text(head, 'Como ler o desenho embaixo de cada nota:', lx, ly, 11, true, 'left');
    if (orgao) {
      text(head, 'cima', lx + 62, ly - 22, 8, true, 'right');
      keyboard(head, lx + 100, ly - 14, [64, 67], 1.25);
      text(head, 'baixo', lx + 62, ly - 82, 8, true, 'right');
      keyboard(head, lx + 100, ly - 74, [55, 60], 1.25);
    } else {
      keyboard(head, lx + 46, ly - 14, [55, 60, 64], 1.35);
    }
    const tx = lx + 185;
    text(head, 'Tecla em PRETO = aperte essa tecla.', tx, ly - 34, 10.5, true, 'left');
    text(head, 'As outras ficam brancas (ou cinza,', tx, ly - 52, 10, false, 'left');
    text(head, 'nas teclas pretas do instrumento).', tx, ly - 68, 10, false, 'left');
    if (orgao) {
      text(head, '"cima" = teclado de cima (soprano e', tx, ly - 92, 10, false, 'left');
      text(head, 'contralto); "baixo" = teclado de baixo', tx, ly - 108, 10, false, 'left');
      text(head, '(tenor e baixo, perto um do outro).', tx, ly - 124, 10, false, 'left');
    } else {
      text(head, 'Aperte juntas as teclas pretas do desenho', tx, ly - 92, 10, false, 'left');
      text(head, 'quando a nota da partitura chegar.', tx, ly - 108, 10, false, 'left');
    }
    text(head, 'Embaixo do desenho vem o nome da nota da melodia e a letra.', lx, ly - 168, 10, false, 'left');
    pages[0] = head.concat(pages[0]);
    pages.forEach((c, i) => {
      text(c, 'Teclas 3D CCB', MX, 34, 8.5, false, 'left');
      text(c, 'página ' + (i + 1) + ' de ' + pages.length, PW - MX, 34, 8.5, false, 'right');
    });

    const objs = [];
    const addObj = body => { objs.push(body); return objs.length; };
    const font1 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const font2 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const pageIds = [];
    for (const c of pages) {
      const stream = c.join('\n');
      const contentId = addObj('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
      pageIds.push(addObj('<< /Type /Page /Parent PAGES /MediaBox [0 0 ' + PW + ' ' + PH + '] ' +
        '/Resources << /Font << /F1 ' + font1 + ' 0 R /F2 ' + font2 + ' 0 R >> >> /Contents ' + contentId + ' 0 R >>'));
    }
    const pagesId = addObj('<< /Type /Pages /Kids [' + pageIds.map(id => id + ' 0 R').join(' ') + '] /Count ' + pageIds.length + ' >>');
    const catalogId = addObj('<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>');
    for (const id of pageIds) objs[id - 1] = objs[id - 1].replace('PAGES', pagesId + ' 0 R');
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    objs.forEach((body, i) => {
      offsets.push(pdf.length);
      pdf += (i + 1) + ' 0 obj\n' + body + '\nendobj\n';
    });
    const xref = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    for (const off of offsets) pdf += String(off).padStart(10, '0') + ' 00000 n \n';
    pdf += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalogId + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xFF;
    return new Blob([bytes], { type: 'application/pdf' });
  }

  window.TeclasPdf = { generate };
})();
