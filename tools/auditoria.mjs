/* Auditoria musical do Teclas 3D CCB: 480 hinos × piano e órgão.
   Órgão de dois teclados: confere a aproximação nos dois manuais antes/
   depois do ajuste de oitava pedido por W — em cima soprano–contralto
   (mão direita, teto de uma oitava = 12 semitons) e embaixo tenor–baixo
   —, vozes cruzadas e faixa de teclas. Piano: arranjo completo sem erro,
   faixa usada e distância simultânea da mão direita (todas as combinações
   de mão esquerda × adornos) dentro de uma oitava.
   Uso: node tools/auditoria.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.window = globalThis;
for (const f of ['js/xml.js', 'js/mxl.js', 'js/organ-adjust.js', 'js/music.js'])
  eval(fs.readFileSync(path.join(root, f), 'utf8'));
const Arranger = createRequire(import.meta.url)(path.join(root, 'js/arranger.js'));
const { chordsFrom, adjustLower, adjustUpper } = globalThis.TeclasMusic;
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'hinos/index.json'), 'utf8'));

let combos = 0, notas = 0, erros = 0;
let maxBefore = 0, maxAfter = 0, overB = 0, overA = 0, timeBoth = 0;
let tenorDown = 0, baixoUp = 0, hinosAjustados = 0, cruzadas = 0;
let saMaxBefore = 0, saMaxAfter = 0, saOverB = 0, saOverA = 0, saBoth = 0;
let sopranoDown = 0, contraltoUp = 0, hinosAjustadosCima = 0, cruzadasCima = 0;
const saHist = {}, saPiores = [];
let rhSpanMax = 0, rhOver12 = 0; const rhPiores = [];
const piores = [];
const pianoRange = [999, 0], orgaoRange = [999, 0];
const distHist = {};

for (const h of catalog) {
  const buf = fs.readFileSync(path.join(root, 'hinos', h.file));
  const sc = DH.mxl.parseScore(DH.xml.loadMusicXML(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)));
  const lines = DH.mxl.extractVoices(sc);
  const order = DH.mxl.unroll(sc, { verseMode: 'one' });
  const offsets = []; let totalBeats = 0;
  for (const e of order) { offsets.push(totalBeats); totalBeats += sc.measures[e.mi].len; }
  const expand = notes => {
    const byM = new Map();
    for (const n of notes) { if (!byM.has(n.m)) byM.set(n.m, []); byM.get(n.m).push(n); }
    const out = [];
    order.forEach((e, k) => {
      for (const n of byM.get(e.mi) || [])
        out.push({ tl: offsets[k] + (n.t - sc.measures[e.mi].start), d: n.d, p: n.p, fm: n.fm });
    });
    return out.sort((a, b) => a.tl - b.tl);
  };
  const V = { S: expand(lines.S || []), A: expand(lines.A || []),
              T: expand(lines.T || []), B: expand(lines.B || []) };
  try {
    /* órgão */
    combos++;
    const adjU = adjustUpper(V.S, V.A);
    const su = adjU.stats;
    saMaxBefore = Math.max(saMaxBefore, su.maxBefore);
    saMaxAfter = Math.max(saMaxAfter, su.maxAfter);
    saOverB += su.over12Before; saOverA += su.over12After; saBoth += su.timeBoth;
    sopranoDown += su.sopranoDown; contraltoUp += su.contraltoUp;
    if (su.sopranoDown || su.contraltoUp) hinosAjustadosCima++;
    saHist[su.maxAfter] = (saHist[su.maxAfter] || 0) + 1;
    if (su.maxAfter > 12) saPiores.push(`hino ${h.n}: soprano–contralto a ${su.maxAfter} semitons após ajuste`);
    const adj = adjustLower(V.T, V.B);
    const st = adj.stats;
    maxBefore = Math.max(maxBefore, st.maxBefore);
    maxAfter = Math.max(maxAfter, st.maxAfter);
    overB += st.over14Before; overA += st.over14After; timeBoth += st.timeBoth;
    tenorDown += st.tenorDown; baixoUp += st.baixoUp;
    if (st.tenorDown || st.baixoUp) hinosAjustados++;
    distHist[st.maxAfter] = (distHist[st.maxAfter] || 0) + 1;
    if (st.maxAfter > 14) piores.push(`hino ${h.n}: distância máxima ${st.maxAfter} semitons após ajuste`);
    const ev = [];
    V.S.forEach((n, j) => ev.push(n.p + adjU.soprano[j]));
    V.A.forEach((n, j) => ev.push(n.p + adjU.contralto[j]));
    V.T.forEach((n, j) => ev.push(n.p + adj.tenor[j]));
    V.B.forEach((n, j) => ev.push(n.p + adj.baixo[j]));
    notas += ev.length;
    orgaoRange[0] = Math.min(orgaoRange[0], ...ev);
    orgaoRange[1] = Math.max(orgaoRange[1], ...ev);
    /* vozes cruzadas após ajuste (baixo acima do tenor soando junto) */
    for (const tn of V.T) {
      const tj = V.T.indexOf(tn);
      for (const bn of V.B) {
        if (bn.tl < tn.tl + tn.d && tn.tl < bn.tl + bn.d &&
            bn.p + adj.baixo[V.B.indexOf(bn)] > tn.p + adj.tenor[tj]) cruzadas++;
      }
    }
    /* vozes cruzadas no teclado de cima (contralto acima do soprano) */
    V.S.forEach((sn, sj) => V.A.forEach((an, aj) => {
      if (an.tl < sn.tl + sn.d && sn.tl < an.tl + an.d &&
          an.p + adjU.contralto[aj] > sn.p + adjU.soprano[sj]) cruzadasCima++;
    }));
    /* piano */
    combos++;
    const all = [...V.S, ...V.A, ...V.T, ...V.B];
    const hymn = { t: h.title, k: sc.fifths, md: 0, tp: sc.tempo || 72,
      ms: order.map(e => { const m = sc.measures[e.mi];
        return { l: Math.round(m.len * 96), b: [m.beats || sc.beats || 4, m.beatType || sc.beatType || 4] }; }),
      mel: V.S.map(n => [Math.round(n.tl * 96), Math.round(n.d * 96), n.p, n.fm ? 1 : 0]),
      ch: chordsFrom(all, totalBeats) };
    const a = Arranger.arrange(hymn, { level: 'arp1', orn: 'moderado', mode: 'facil', T: 0 });
    if (!a.events.length) throw Error('piano sem eventos');
    notas += a.events.length;
    pianoRange[0] = Math.min(pianoRange[0], a.lo);
    pianoRange[1] = Math.max(pianoRange[1], a.hi);
    /* mão direita simultânea em todas as combinações de opções:
       distância entre a tecla mais grave e a mais aguda brilhando
       ao mesmo tempo (sd = tempo de tecla apertada/brilhando) */
    for (const level of ['arp1', 'arp2', 'acordes'])
      for (const orn of ['none', 'moderado', 'rico']) {
        const aa = (level === 'arp1' && orn === 'moderado') ? a
          : Arranger.arrange(hymn, { level, orn, mode: 'facil', T: 0 });
        const rh = aa.events.filter(e => e.hand === 'R');
        const bset = new Set();
        for (const e of rh) { bset.add(e.pt); bset.add(e.pt + (e.sd || e.d)); }
        const bts = [...bset].sort((x, y) => x - y);
        for (let i = 0; i < bts.length - 1; i++) {
          const mid = (bts[i] + bts[i + 1]) / 2;
          const act = rh.filter(e => mid >= e.pt && mid < e.pt + (e.sd || e.d));
          if (act.length < 2) continue;
          const span = Math.max(...act.map(e => e.midi)) - Math.min(...act.map(e => e.midi));
          rhSpanMax = Math.max(rhSpanMax, span);
          if (span > 12) { rhOver12++;
            if (rhPiores.length < 20) rhPiores.push(`hino ${h.n} (${level}/${orn}): mão direita simultânea a ${span} semitons`); }
        }
      }
  } catch (e) {
    erros++;
    if (piores.length < 20) piores.push(`hino ${h.n}: ERRO ${e.message}`);
  }
}

console.log(`Combinações: ${combos} (480 hinos × piano e órgão) · notas/eventos: ${notas} · erros: ${erros}`);
console.log(`Órgão teclado de cima, distância soprano–contralto simultânea: máxima ${saMaxBefore} → ${saMaxAfter} semitons após ajuste (teto pedido: 12)`);
console.log(`Tempo com soprano+contralto soando juntos acima de 12 semitons: ${(100 * saOverB / saBoth).toFixed(3)}% → ${(100 * saOverA / saBoth).toFixed(3)}%`);
console.log(`Hinos com ajuste em cima: ${hinosAjustadosCima}/480 · notas de contralto uma oitava acima: ${contraltoUp} · notas de soprano uma oitava abaixo: ${sopranoDown}`);
console.log(`Pares soprano×contralto cruzados após ajuste: ${cruzadasCima}`);
console.log(`Distribuição da distância máxima soprano–contralto por hino (semitons: hinos): ${JSON.stringify(saHist)}`);
console.log(`Órgão teclado de baixo, distância tenor–baixo simultânea: máxima ${maxBefore} → ${maxAfter} semitons após ajuste`);
console.log(`Tempo com tenor+baixo soando juntos acima de 14 semitons: ${(100 * overB / timeBoth).toFixed(2)}% → ${(100 * overA / timeBoth).toFixed(2)}%`);
console.log(`Hinos com ajuste: ${hinosAjustados}/480 · notas de tenor uma oitava abaixo: ${tenorDown} · notas de baixo uma oitava acima: ${baixoUp}`);
console.log(`Pares tenor×baixo cruzados após ajuste: ${cruzadas}`);
console.log(`Distribuição da distância máxima por hino (semitons: hinos): ${JSON.stringify(distHist)}`);
console.log(`Piano, mão direita simultânea (9 combinações de opções × 480 hinos): distância máxima ${rhSpanMax} semitons · trechos acima de 12: ${rhOver12}`);
console.log(`Faixa de teclas: piano MIDI ${pianoRange[0]}–${pianoRange[1]} · órgão MIDI ${orgaoRange[0]}–${orgaoRange[1]}`);
const todosPiores = [...saPiores, ...rhPiores, ...piores];
if (todosPiores.length) console.log('Piores casos:\n' + todosPiores.slice(0, 20).join('\n'));
