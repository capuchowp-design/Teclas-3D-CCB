/* Teclas 3D CCB — aproximação das duas vozes de cada teclado do órgão.
 *
 * Especificação (W, 2026-12-29): órgão de DOIS teclados — em cima
 * soprano+contralto (mão direita), embaixo tenor+baixo (mão esquerda).
 * Em cada teclado as duas digitações precisam ficar PRÓXIMAS: quando se
 * distanciam muito, dificulta tocar com uma mão só. A correção é por
 * trecho: subir a passagem da voz de baixo uma oitava OU descer a voz
 * de cima uma oitava, calculando o que fica melhor em cada caso.
 * No teclado de cima W pediu no máximo UMA OITAVA (12 semitons) entre
 * soprano e contralto, preferindo mover o contralto — a melodia do
 * soprano é a referência e só desce se não houver jeito melhor.
 *
 * Algoritmo: programação dinâmica sobre os segmentos entre fronteiras
 * de nota das duas vozes. Estado por segmento:
 *   tenor ∈ {0, −12}  ×  baixo ∈ {0, +12}   (4 estados)
 * A oitava de uma voz só pode trocar em fronteira de nota dela mesma —
 * nota segurada NUNCA muda de oitava no meio. Custos (ver WEIGHTS):
 *   - distância simultânea tenor−baixo acima de 14 semitons: penalidade
 *     forte (meta: uma oitava e pouco, tocável por uma mão);
 *   - distância acima de 9 semitons: penalidade suave crescente, para
 *     preferir o trecho mais junto quando o custo melódico é baixo;
 *   - cruzamento de vozes (baixo acima do tenor): penalidade forte —
 *     além de confundir a digitação (as cores trocam de ordem), sem
 *     cruzamento o baixo ajustado nunca passa do tenor original nem o
 *     tenor ajustado desce abaixo do baixo original, então a harmonia
 *     com soprano/contralto do teclado de cima fica intacta;
 *   - uníssono (as duas vozes na mesma tecla): penalidade pequena;
 *   - trocar de oitava: penalidade por troca + extra pelo salto
 *     melódico resultante na voz que muda (continuidade da linha);
 *     troca depois de pausa custa menos (frase nova, salto menos
 *     perceptível);
 *   - preferência leve pelo original: cada voz deslocada paga um custo
 *     pequeno por tempo soando, então trecho já confortável não mexe.
 *
 * Entrada: notas já expandidas no tempo (um verso com coro, repetições
 * resolvidas), cada nota {t, d, p} com t/d em semínimas e p = MIDI.
 * Saída de adjustTenorBass: { tenorShifts, bassShifts } — deslocamento
 * em semitons por nota, na mesma ordem da entrada (tenor: 0 ou −12;
 * baixo: 0 ou +12). adjustSopranoAlto é o mesmo cálculo para o teclado
 * de cima, com teto de 12 semitons e preferência por mover o contralto:
 * saída { sopranoShifts, altoShifts } (soprano: 0 ou −12; contralto:
 * 0 ou +12).
 * Não altera as notas de entrada. JavaScript puro, sem dependências;
 * funciona no navegador (global TeclasOrganAdjust) e no Node
 * (module.exports).
 */
(function (G) {
  'use strict';

  var WEIGHTS = {
    /* distância simultânea d = tenor − baixo (semitons, com sinal),
       custo por semínima soando as duas vozes */
    softFrom: 9,        // acima disto começa a penalidade suave
    softQuad: 0.02,     // 0.02·(d−9)²  → d=12: 0,18 · d=14: 0,50
    hardFrom: 14,       // acima disto (nona) a penalidade é forte
    hardLin: 14,        // 14·(d−14)
    hardQuad: 4,        // 4·(d−14)²    → d=15: ~18,7 · d=16: ~45
                        //                d=17: ~79   · d=19: ~172 /semínima
                        // (forte o bastante para corrigir até uma
                        //  semicolcheia a 15–16 semitons; ver README)
    crossBase: 25,      // cruzamento (d<0): 25 + 6·|d| + 1,5·d² /semínima
    crossLin: 6,
    crossQuad: 1.5,
    unison: 0.5,        // d=0: mesma tecla para as duas vozes
    /* preferência pelo original, por semínima da voz soando deslocada */
    shiftedPerBeat: 0.25,
    /* troca de oitava de uma voz (por evento) */
    changeBase: 3,      // notas vizinhas, sem pausa
    changeAfterRest: 1.2, // com pausa de pelo menos restGap antes da nota
    restGap: 0.5,       // semínimas
    changeAtStart: 1.5, // já começar o hino deslocado
    leapFrom: 7,        // salto melódico resultante acima de uma quinta
    leapQuad: 0.15,     // 0.15·(|salto|−7)² → salto 12: 3,75 · 14: 7,35
    leapAfterRestFactor: 0.3
  };

  var EPS = 1e-6;
  /* estados: [deslocamento do tenor, deslocamento do baixo] */
  var STATES = [[0, 0], [0, 12], [-12, 0], [-12, 12]];

  function segmentCost(dist, dur, w) {
    var c;
    if (dist < 0) {
      var a = -dist;
      c = w.crossBase + w.crossLin * a + w.crossQuad * a * a;
    } else if (dist === 0) {
      c = w.unison;
    } else {
      c = 0;
      if (dist > w.softFrom) c += w.softQuad * (dist - w.softFrom) * (dist - w.softFrom);
      if (dist > w.hardFrom) {
        var e = dist - w.hardFrom;
        c += w.hardLin * e + w.hardQuad * e * e;
      }
    }
    return c * dur;
  }

  /* Custo de uma voz trocar de oitava numa fronteira, dado o deslocamento
     antes (from) e depois (to), a nota anterior e a próxima da voz. */
  function changeCost(from, to, prev, next, w) {
    if (from === to) return 0;
    if (!prev) return w.changeAtStart;           // antes da 1ª nota
    if (!next) return w.changeBase;              // depois da última: inútil, desestimula
    var gap = next.t - (prev.t + prev.d);
    var afterRest = gap >= w.restGap - EPS;
    var c = afterRest ? w.changeAfterRest : w.changeBase;
    /* salto melódico que a troca produz entre as duas notas */
    var leap = Math.abs((next.p + to) - (prev.p + from));
    if (leap > w.leapFrom) {
      var extra = w.leapQuad * (leap - w.leapFrom) * (leap - w.leapFrom);
      c += afterRest ? extra * w.leapAfterRestFactor : extra;
    }
    return c;
  }

  function adjustPair(upperNotes, lowerNotes, options) {
    var w = WEIGHTS;
    if (options && options.weights) {
      w = {};
      for (var k in WEIGHTS) w[k] = WEIGHTS[k];
      for (var k2 in options.weights) w[k2] = options.weights[k2];
    }
    var voices = [upperNotes || [], lowerNotes || []];
    var result = {
      upperShifts: voices[0].map(function () { return 0; }),
      lowerShifts: voices[1].map(function () { return 0; })
    };
    if (!voices[0].length || !voices[1].length) return result;

    /* fronteiras: todos os inícios e fins de nota das duas vozes */
    var boundSet = {};
    voices.forEach(function (notes) {
      notes.forEach(function (n) {
        boundSet[Math.round(n.t / EPS)] = n.t;
        boundSet[Math.round((n.t + n.d) / EPS)] = n.t + n.d;
      });
    });
    var bounds = Object.keys(boundSet).map(function (k) { return boundSet[k]; })
      .sort(function (a, b) { return a - b; });
    var nSeg = bounds.length - 1;
    if (nSeg <= 0) return result;

    /* por voz: nota ativa em cada segmento; e, em cada fronteira, se a
       voz pode trocar de oitava (nenhuma nota dela atravessa a fronteira)
       e quais são a nota anterior/próxima (para o custo melódico) */
    var active = [], canChange = [], prevNote = [], nextNote = [];
    voices.forEach(function (notes, vi) {
      var sorted = notes.map(function (n, i) { return { n: n, i: i }; })
        .sort(function (a, b) { return a.n.t - b.n.t; });
      var act = new Array(nSeg).fill(null);
      sorted.forEach(function (e) {
        for (var s = 0; s < nSeg; s++) {
          var mid = (bounds[s] + bounds[s + 1]) / 2;
          if (e.n.t - EPS <= mid && mid < e.n.t + e.n.d - EPS) act[s] = e;
        }
      });
      active[vi] = act;
      var can = [], prev = [], next = [];
      for (var b = 0; b < bounds.length; b++) {
        var t = bounds[b], held = false, pv = null, nx = null;
        sorted.forEach(function (e) {
          if (e.n.t < t - EPS && e.n.t + e.n.d > t + EPS) held = true;
          if (e.n.t + e.n.d <= t + EPS && e.n.t < t - EPS) pv = e.n;
          if (!nx && e.n.t >= t - EPS) nx = e.n;
        });
        can.push(!held); prev.push(pv); next.push(nx);
      }
      canChange[vi] = can; prevNote[vi] = prev; nextNote[vi] = next;
    });

    /* custo de cada estado em cada segmento */
    var segCost = [];
    for (var s = 0; s < nSeg; s++) {
      var dur = bounds[s + 1] - bounds[s];
      var tAct = active[0][s], bAct = active[1][s];
      segCost.push(STATES.map(function (st) {
        var c = 0.001 * ((st[0] !== 0) + (st[1] !== 0)); // desempate: original
        if (tAct && st[0] !== 0) c += (w.shiftedPerBeatUpper != null ? w.shiftedPerBeatUpper : w.shiftedPerBeat) * dur;
        if (bAct && st[1] !== 0) c += (w.shiftedPerBeatLower != null ? w.shiftedPerBeatLower : w.shiftedPerBeat) * dur;
        if (tAct && bAct) {
          var dist = (tAct.n.p + st[0]) - (bAct.n.p + st[1]);
          c += segmentCost(dist, dur, w);
        }
        return c;
      }));
    }

    /* programação dinâmica */
    var INF = Infinity;
    var dp = [0, INF, INF, INF]; // estado virtual inicial: tudo original
    var back = [];               // back[s][estado] = estado anterior
    for (var s2 = 0; s2 < nSeg; s2++) {
      var ndp = [INF, INF, INF, INF], bk = [-1, -1, -1, -1];
      for (var st2 = 0; st2 < 4; st2++) {
        for (var ps = 0; ps < 4; ps++) {
          if (dp[ps] === INF) continue;
          var c2 = dp[ps] + segCost[s2][st2], ok = true;
          for (var vi2 = 0; vi2 < 2; vi2++) {
            if (STATES[ps][vi2] !== STATES[st2][vi2]) {
              if (!canChange[vi2][s2]) { ok = false; break; }
              c2 += changeCost(STATES[ps][vi2], STATES[st2][vi2],
                prevNote[vi2][s2], nextNote[vi2][s2], w) *
                (vi2 === 0 ? (w.changeFactorUpper || 1) : (w.changeFactorLower || 1));
            }
          }
          if (ok && c2 < ndp[st2] - 1e-9) { ndp[st2] = c2; bk[st2] = ps; }
        }
      }
      dp = ndp; back.push(bk);
    }
    var best = 0;
    for (var st3 = 1; st3 < 4; st3++) if (dp[st3] < dp[best] - 1e-9) best = st3;
    var stateAt = new Array(nSeg);
    for (var s3 = nSeg - 1; s3 >= 0; s3--) { stateAt[s3] = best; best = back[s3][best]; }

    /* deslocamento por nota: estado do primeiro segmento da nota
       (a proibição de trocar no meio garante constância na nota toda) */
    voices.forEach(function (notes, vi) {
      var shifts = vi === 0 ? result.upperShifts : result.lowerShifts;
      notes.forEach(function (n, i) {
        for (var s4 = 0; s4 < nSeg; s4++) {
          if (bounds[s4] >= n.t - EPS && bounds[s4] < n.t + n.d - EPS) {
            shifts[i] = STATES[stateAt[s4]][vi];
            break;
          }
        }
      });
    });
    result.cost = dp[stateAt[nSeg - 1]];
    return result;
  }

  function adjustTenorBass(tenorNotes, bassNotes, options) {
    var r = adjustPair(tenorNotes, bassNotes, options);
    r.tenorShifts = r.upperShifts; r.bassShifts = r.lowerShifts;
    return r;
  }

  /* Teclado de cima (mão direita): teto de uma oitava entre soprano e
     contralto. Penalidade dura bem mais forte que a do teclado de baixo
     para corrigir até passagem breve acima de 12; mover o soprano custa
     caro (melodia de referência), então o contralto sobe quase sempre. */
  var UPPER_WEIGHTS = {
    hardFrom: 12,
    hardLin: 60,
    hardQuad: 20,
    shiftedPerBeatUpper: 2.5,
    changeFactorUpper: 4
  };
  function adjustSopranoAlto(sopranoNotes, altoNotes) {
    var r = adjustPair(sopranoNotes, altoNotes, { weights: UPPER_WEIGHTS });
    r.sopranoShifts = r.upperShifts; r.altoShifts = r.lowerShifts;
    return r;
  }

  var api = { adjustTenorBass: adjustTenorBass, adjustSopranoAlto: adjustSopranoAlto,
              adjustPair: adjustPair, WEIGHTS: WEIGHTS, UPPER_WEIGHTS: UPPER_WEIGHTS };
  G.TeclasOrganAdjust = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
