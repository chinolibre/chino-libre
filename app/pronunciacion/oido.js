// Oído de sonidos v3: un modelo acústico pequeño (am.bin, 7 MB) que da, cada 20 ms, la probabilidad de silencio,
// de cada consonante inicial y de cada vocal final. Con la palabra esperada se alinea a la fuerza (Viterbi) y de cada
// tramo salen los rasgos que usa el verificador. Mismos números que la referencia en Python (infer.py): ver pruebas.
// Sirve en la página (worker) y en Node. Nada de audio sale del dispositivo.
(function (root) {
  "use strict";
  const INI = ["", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "zh", "ch", "sh", "r", "z", "c", "s"];
  const FIN = "a o e i u ü -i -ii er ai ei ao ou an en ang eng ong ia ie iao iu ian in iang ing iong ua uo uai ui uan un uang ueng üe üan ün".split(" ");
  const NC = 60, FRAME = 0.02, NSI = 12, NSF = 16;
  // Sonidos que se confunden entre sí.
  const CONF_I = [["zh", "ch", "sh", "r"], ["j", "q", "x"], ["z", "c", "s"], ["zh", "j", "z"], ["ch", "q", "c"], ["sh", "x", "s"], ["b", "p"], ["d", "t"], ["g", "k"],
    ["n", "l"], ["f", "h"], ["r", "l"], ["t", "q", "c", "ch"], ["d", "j", "z", "zh"], ["h", "k"], ["m", "n"], ["b", "d", "g"], ["p", "t", "k"]];
  const CONF_F = [["an", "ang"], ["en", "eng"], ["in", "ing"], ["ian", "iang"], ["uan", "uang"], ["un", "ong"], ["ün", "iong"], ["u", "ü"], ["i", "ü"], ["e", "o", "uo"], ["ian", "üan"],
    ["ie", "üe"], ["in", "ün"], ["ang", "eng"], ["eng", "ong"], ["-i", "-ii"], ["-i", "i"], ["-ii", "i"], ["e", "er"], ["ai", "ei"], ["ao", "ou"], ["uo", "ou"], ["u", "ou"],
    ["an", "en"], ["a", "e"], ["ia", "ie"], ["ua", "uo"], ["uai", "ui"], ["iao", "iu"], ["uan", "üan"], ["un", "ün"], ["e", "en"], ["a", "an"], ["i", "in"], ["e", "eng"], ["a", "ang"],
    ["i", "ie"], ["ü", "üe"], ["u", "uo"], ["en", "un"], ["eng", "ueng"], ["ing", "iong"], ["i", "ei"], ["ou", "iu"], ["ei", "ui"]];
  function rivals(groups, names) {
    const m = Object.fromEntries(names.map((n) => [n, new Set()]));
    for (const g of groups) for (const a of g) for (const b of g) if (a !== b) m[a].add(b);
    return m;
  }
  const CMI = rivals(CONF_I, INI.slice(1)), CMF = rivals(CONF_F, FIN);
  const CI_IDX = [[], ...INI.slice(1).map((i) => [...CMI[i]].map((c) => INI.indexOf(c)).sort((a, b) => a - b))]; // por índice de INI
  const CF_IDX = FIN.map((f) => [...CMF[f]].map((c) => FIN.indexOf(c)).sort((a, b) => a - b));               // por índice de FIN

  // Nivel de fuerza de la grabación: media del 20 % de instantes más fuertes. Entrada del modelo: (fbank − nivel + 4) / 4.
  function level(fb) {
    const T = fb.frames, e = new Float64Array(T);
    for (let t = 0; t < T; t++) { let s = 0; for (let j = 0; j < 80; j++) s += fb.data[t * 80 + j]; e[t] = s / 80; }
    const k = Math.max(1, Math.floor(T * 0.2)), top = Array.from(e).sort((a, b) => a - b).slice(T - k);
    return top.reduce((a, b) => a + b, 0) / k;
  }
  function norm(fb) {
    const lv = level(fb), x = new Float32Array(fb.frames * 80);
    for (let i = 0; i < x.length; i++) x[i] = (fb.data[i] - lv + 4) / 4;
    return x;
  }
  function logSoftmax(logits, T) {
    const lp = new Float64Array(T * NC);
    for (let t = 0; t < T; t++) {
      let m = -Infinity; for (let c = 0; c < NC; c++) if (logits[t * NC + c] > m) m = logits[t * NC + c];
      let s = 0; for (let c = 0; c < NC; c++) s += Math.exp(logits[t * NC + c] - m);
      const z = m + Math.log(s); for (let c = 0; c < NC; c++) lp[t * NC + c] = logits[t * NC + c] - z;
    }
    return lp;
  }
  // Cadena de estados: silencio? [inicial] final final+ silencio? ... Cada estado: [clase, se repite, se puede saltar, sílaba, tipo 0 sil / 1 inicial / 2 final]
  function targets(syl) {
    const st = [[0, 1, 1, -1, 0]];
    syl.forEach((s, k) => {
      if (s.i) st.push([INI.indexOf(s.i), 1, 0, k, 1]);
      const f = 22 + FIN.indexOf(s.f); st.push([f, 0, 0, k, 2], [f, 1, 0, k, 2], [0, 1, 1, -1, 0]);
    });
    return st;
  }
  function viterbi(lp, T, st) {
    const S = st.length, NEG = -1e30, bp = new Int8Array(T * S);
    let v = new Float64Array(S).fill(NEG); v[0] = lp[st[0][0]]; if (S > 1) v[1] = lp[st[1][0]];
    for (let t = 1; t < T; t++) {
      const w = new Float64Array(S);
      for (let s = 0; s < S; s++) {
        const a = v[s] + (st[s][1] ? 0 : NEG), b = s >= 1 ? v[s - 1] : NEG, c = s >= 2 ? v[s - 2] + (st[s - 1][2] ? 0 : NEG) : NEG;
        let k = 0, m = a; if (b > m) { m = b; k = 1; } if (c > m) { m = c; k = 2; } // empates: quedarse, avanzar, saltar
        bp[t * S + s] = k; w[s] = m + lp[t * NC + st[s][0]];
      }
      v = w;
    }
    let s = S - 1; if (S > 1 && v[S - 2] > v[S - 1]) s = S - 2;
    const score = v[s], path = new Int32Array(T);
    for (let t = T - 1; t >= 0; t--) { path[t] = s; s -= bp[t * S + s]; }
    return { path, score };
  }
  // → por sílaba [s, m, e] en marcos de 20 ms (inicio, inicio de la vocal, fin sin incluir), o null si el audio es demasiado corto.
  function align(lp, T, syl) {
    const st = targets(syl);
    if (T < st.filter((a) => !a[2]).length) return null;
    const { path, score } = viterbi(lp, T, st), seg = syl.map(() => [-1, -1, -1]);
    for (let t = 0; t < T; t++) {
      const k = st[path[t]][3], kind = st[path[t]][4]; if (k < 0) continue;
      const o = seg[k]; if (o[0] < 0) o[0] = t; if (kind === 2 && o[1] < 0) o[1] = t; o[2] = t + 1;
    }
    return { seg, score };
  }
  const lse = (L, t, lo, hi) => { let m = -Infinity; for (let c = lo; c < hi; c++) if (L[t * NC + c] > m) m = L[t * NC + c]; let s = 0; for (let c = lo; c < hi; c++) s += Math.exp(L[t * NC + c] - m); return m + Math.log(s); };
  const argmaxAll = (L, t) => { let k = 0; for (let c = 1; c < NC; c++) if (L[t * NC + c] > L[t * NC + k]) k = c; return k; };
  function meanCols(L, a, b, lo, hi) { const q = new Float64Array(hi - lo); for (let t = a; t < b; t++) for (let c = lo; c < hi; c++) q[c - lo] += L[t * NC + c]; for (let c = 0; c < q.length; c++) q[c] /= (b - a); return q; }
  const maxOther = (q, skip, lo = 0) => { let m = -Infinity; for (let k = lo; k < q.length; k++) if (k !== skip && q[k] > m) m = q[k]; return m; };
  // Rasgos de la inicial de clase c (1..21) en los marcos [a, b). 12 números, la inicial esperada (21) y el promedio por clase (22).
  function featIni(L, a, b, c, single) {
    const n = b - a, q = meanCols(L, a, b, 0, 22), best = maxOther(q, c, 1), cf = CI_IDX[c].length ? Math.max(...CI_IDX[c].map((k) => q[k])) : -20, h = Math.max(1, n >> 1);
    let vmax = 0, frac = 0, lr = 0, h1 = 0, h2 = 0;
    for (let t = a; t < b; t++) {
      let m = -Infinity; for (let k = 22; k < NC; k++) if (L[t * NC + k] > m) m = L[t * NC + k];
      vmax += m; if (argmaxAll(L, t) === c) frac++; lr += L[t * NC + c] - lse(L, t, 1, 22);
      if (t < a + h) h1 += L[t * NC + c]; if (t >= b - h) h2 += L[t * NC + c];
    }
    const sc = [q[c], best, q[c] - best, q[c] - cf, q[0], vmax / n, Math.log(n), frac / n, lr / n, h1 / h, h2 / h, single ? 1 : 0];
    const out = new Float64Array(55); out.set(sc); out[NSI + c - 1] = 1;
    for (let k = 0; k < 22; k++) out[33 + k] = Math.min(Math.max(q[k], -12), 0) / 4;
    return out;
  }
  // Rasgos de la final de índice f (0..37) en los marcos [a, b). 16 números, la final esperada (38) y el promedio por clase (38).
  function featFin(L, a, b, f, single, hasIni, last) {
    const n = b - a, c = 22 + f, q = meanCols(L, a, b, 22, NC), best = maxOther(q, f), cf = CF_IDX[f].length ? Math.max(...CF_IDX[f].map((k) => q[k])) : -20, h = Math.max(1, n >> 1);
    const q1 = meanCols(L, a, a + h, 22, NC), q2 = meanCols(L, b - h, b, 22, NC);
    let sil = 0, imax = 0, frac = 0, lr = 0;
    for (let t = a; t < b; t++) {
      sil += L[t * NC]; let m = -Infinity; for (let k = 1; k < 22; k++) if (L[t * NC + k] > m) m = L[t * NC + k];
      imax += m; if (argmaxAll(L, t) === c) frac++; lr += L[t * NC + c] - lse(L, t, 22, NC);
    }
    const sc = [q[f], best, q[f] - best, q[f] - cf, sil / n, imax / n, Math.log(n), frac / n, lr / n, q1[f], q2[f], q1[f] - maxOther(q1, f), q2[f] - maxOther(q2, f), single ? 1 : 0, hasIni ? 1 : 0, last ? 1 : 0];
    const out = new Float64Array(92); out.set(sc); out[NSF + f] = 1;
    for (let k = 0; k < 38; k++) out[54 + k] = Math.min(Math.max(q[k], -12), 0) / 4;
    return out;
  }
  // Verificador: los primeros números se normalizan y se recortan a ±6; una capa oculta; probabilidad.
  function mlp(v, W) {
    const ns = W.mu.length, x = Array.from(v);
    for (let i = 0; i < ns; i++) x[i] = Math.min(Math.max((x[i] - W.mu[i]) / W.sd[i], -6), 6);
    let z = W.b2;
    for (let j = 0; j < W.w1.length; j++) { let a = W.b1[j]; const row = W.w1[j]; for (let i = 0; i < x.length; i++) a += row[i] * x[i]; if (a > 0) z += W.w2[j] * a; }
    return 1 / (1 + Math.exp(-z));
  }
  // session: sesión ONNX del modelo acústico (o null: solo las cuentas). verifier: verifier.json.
  function make({ ort, session, verifier }) {
    // fb: {data, frames} de ZipaFront.fbank → {lp: Float64Array [T × 60] con log-probabilidades, T}
    async function posterior(fb) {
      const r = await session.run({ x: new ort.Tensor("float32", norm(fb), [1, fb.frames, 80]) }), o = r.logits || r[Object.keys(r)[0]];
      return { lp: logSoftmax(o.data, o.dims[1]), T: o.dims[1] };
    }
    // syllables: [{i, f}] tal como suenan (canon). → por sílaba {s, m, e (marcos), ini: {p, f} | null, fin: {p, f}} o null (audio muy corto).
    function units(lp, T, syllables) {
      const al = align(lp, T, syllables); if (!al) return null;
      const n = syllables.length;
      return al.seg.map(([s, m, e], k) => {
        const y = syllables[k], o = { s, m, e, ini: null, fin: null };
        if (y.i) { const f = featIni(lp, s, m, INI.indexOf(y.i), n === 1); o.ini = { p: mlp(f, verifier.ini), f }; }
        const f = featFin(lp, m, e, FIN.indexOf(y.f), n === 1, !!y.i, k === n - 1); o.fin = { p: mlp(f, verifier.fin), f };
        return o;
      });
    }
    return { posterior, units, align: (lp, T, syl) => align(lp, T, syl) };
  }
  const api = { make, level, norm, logSoftmax, targets, viterbi, align, featIni, featFin, mlp, INI, FIN, CI_IDX, CF_IDX, FRAME, NC };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Oido = api;
})(typeof self !== "undefined" ? self : globalThis);
