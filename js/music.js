/* Teclas 3D CCB — regras musicais: piano/teclado (arranjo do esboço de W)
   e órgão de DOIS teclados (cima: soprano+contralto; baixo: tenor+baixo),
   com ajuste de oitava para tenor e baixo ficarem próximos na mão
   esquerda, como W pediu (exemplo dela: passagem do baixo no Hino 1
   enquanto o tenor segura nota lá em cima). */
(function (G) {
  'use strict';
  const INS = {
    piano: { n: 'PIANO', clef: 'G', sample: 'piano', label: 'Piano / teclado' },
    orgao: { n: 'ÓRGÃO', clef: 'G', sample: 'organ', label: 'Órgão (quatro vozes)' },
  };
  const PT = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Si♭', 'Si'];
  function noteName(w, flat) {
    const n = PT[((w % 12) + 12) % 12];
    return flat ? ({ 'Dó♯': 'Ré♭', 'Fá♯': 'Sol♭', 'Sol♯': 'Lá♭' })[n] || n : n;
  }
  function writtenFifths(fifths, transpose) {
    let f = fifths + [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5][((transpose % 12) + 12) % 12];
    while (f > 6) f -= 12; while (f < -6) f += 12;
    return f;
  }

  /* Acordes por tempo a partir das quatro vozes expandidas (mesma leitura
     do esboço): saída no formato do Arranger [tick, duração, raiz, qualidade]. */
  function chordsFrom(allNotes, totalBeats) {
    const out = [], IV = [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10], [0, 3, 7, 10], [0, 4, 7, 11], [0, 3, 6]];
    for (let q = 0; q < totalBeats - .01; q++) {
      const w = Array(12).fill(0); let low = 999;
      for (const n of allNotes) {
        const o = Math.min(n.tl + n.d, q + 1) - Math.max(n.tl, q);
        if (o > 0) { w[((n.p % 12) + 12) % 12] += o; low = Math.min(low, n.p); }
      }
      const sum = w.reduce((a, b) => a + b, 0); if (!sum) continue;
      let best, bs = -1e9;
      for (let r = 0; r < 12; r++) IV.forEach((iv, qi) => {
        const p = iv.map(x => (r + x) % 12), cov = p.reduce((a, x) => a + w[x], 0);
        const s = cov - .9 * (sum - cov) - .35 * p.filter(x => !w[x]).length * sum / 3 +
          (low % 12 === r ? .3 * sum : 0) - (qi > 1 ? .05 : 0);
        if (s > bs) { bs = s; best = [r, qi]; }
      });
      const l = out[out.length - 1];
      if (l && l[2] === best[0] && l[3] === best[1]) l[1] += 96;
      else out.push([q * 96, 96, best[0], best[1]]);
    }
    return out;
  }

  /* ---------- aproximação tenor–baixo no teclado de baixo do órgão ----------
     Algoritmo auditado nos 480 hinos em js/organ-adjust.js (programação
     dinâmica por trecho: baixo sobe uma oitava ou tenor desce uma,
     o que custar menos melodicamente; nota segurada nunca muda).
     Entrada: notas expandidas {tl,d,p}; saída: deslocamento por nota. */
  function adjustLower(tenor, baixo) {
    const r = G.TeclasOrganAdjust.adjustTenorBass(
      tenor.map(n => ({ t: n.tl, d: n.d, p: n.p })),
      baixo.map(n => ({ t: n.tl, d: n.d, p: n.p })));
    const stats = { maxBefore: 0, maxAfter: 0, over14Before: 0, over14After: 0,
      timeBoth: 0, tenorDown: r.tenorShifts.filter(x => x !== 0).length,
      baixoUp: r.bassShifts.filter(x => x !== 0).length };
    const bounds = new Set();
    for (const n of [...tenor, ...baixo]) { bounds.add(n.tl); bounds.add(n.tl + n.d); }
    const ts = [...bounds].sort((a, b) => a - b);
    for (let i = 0; i < ts.length - 1; i++) {
      const mid = (ts[i] + ts[i + 1]) / 2, dur = ts[i + 1] - ts[i];
      const ti = tenor.findIndex(n => mid >= n.tl && mid < n.tl + n.d);
      const bi = baixo.findIndex(n => mid >= n.tl && mid < n.tl + n.d);
      if (ti < 0 || bi < 0) continue;
      const d0 = tenor[ti].p - baixo[bi].p;
      const d1 = d0 + r.tenorShifts[ti] - r.bassShifts[bi];
      stats.timeBoth += dur;
      stats.maxBefore = Math.max(stats.maxBefore, d0);
      stats.maxAfter = Math.max(stats.maxAfter, d1);
      if (d0 > 14) stats.over14Before += dur;
      if (d1 > 14) stats.over14After += dur;
    }
    return { tenor: r.tenorShifts, baixo: r.bassShifts, stats };
  }

  G.TeclasMusic = { INS, noteName, writtenFifths, chordsFrom, adjustLower };
})(typeof window !== 'undefined' ? window : globalThis);
