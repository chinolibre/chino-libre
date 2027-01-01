// La curva de la voz y la limpieza del audio. Sin dependencias: sirve en la página y en Node (para pruebas).
(function (root) {
  "use strict";

  // ---------- Curva de la voz (método YIN + camino más suave) ----------
  // Devuelve [{t, st, rms}] cada 10 ms; st = semitonos sobre 55 Hz, o null si no hay voz.
  function pitch(input, inputRate) {
    // Suaviza y baja a unos 8 kHz: la altura vive en los graves y así pesa menos en el teléfono.
    const D = Math.max(1, Math.round(inputRate / 8000)), sr = inputRate / D;
    let x = new Float32Array(Math.floor(input.length / D));
    for (let i = 0; i < x.length; i++) { let s = 0; for (let k = 0; k < D; k++) s += input[i * D + k]; x[i] = s / D; }
    for (let pass = 0; pass < 2; pass++) {
      const y = new Float32Array(x.length);
      for (let i = 2; i < x.length - 2; i++) y[i] = (x[i - 2] + x[i - 1] + x[i] + x[i + 1] + x[i + 2]) / 5;
      x = y;
    }
    const hop = sr * 0.01, W = Math.round(sr * 0.03), maxLag = Math.round(sr / 65), minLag = Math.round(sr / 480);
    const frames = [], d = new Float32Array(maxLag + 2);
    let peak = 0;
    for (let n = 0; Math.round(n * hop) + W + maxLag + 1 < x.length; n++) {
      const s = Math.round(n * hop);
      let e = 0;
      for (let i = 0; i < W; i++) e += x[s + i] * x[s + i];
      const rms = Math.sqrt(e / W);
      if (rms > peak) peak = rms;
      frames.push({ s, t: (s + (W + maxLag / 2) / 2) / sr, rms, st: null, cand: [] });
    }
    for (const f of frames) {
      if (f.rms < Math.max(peak * 0.05, 0.0008)) continue;
      let sum = 0;
      d[0] = 1;
      for (let lag = 1; lag <= maxLag + 1; lag++) {
        let q = 0;
        for (let i = 0; i < W; i++) { const z = x[f.s + i] - x[f.s + i + lag]; q += z * z; }
        sum += q;
        d[lag] = sum > 0 ? q * lag / sum : 1;
      }
      for (let lag = Math.max(2, minLag); lag <= maxLag; lag++) {
        if (d[lag] < 0.4 && d[lag] <= d[lag - 1] && d[lag] < d[lag + 1]) {
          const den = d[lag - 1] - 2 * d[lag] + d[lag + 1];
          const fine = lag + (den ? (d[lag - 1] - d[lag + 1]) / (2 * den) : 0);
          f.cand.push({ st: 12 * Math.log2(sr / fine / 55), v: d[lag] });
        }
      }
    }
    // Entre los candidatos de cada instante, elige el camino con menos saltos.
    const v = frames.filter((f) => f.cand.length);
    v.forEach((f, i) => {
      const p = v[i - 1], gap = p ? f.t - p.t : 0;
      for (const c of f.cand) {
        const own = c.v - 0.004 * c.st;
        c.cost = own; c.prev = null;
        if (!p) continue;
        let best = Infinity;
        for (const q of p.cand) {
          const w = q.cost + Math.min(1.2, 0.09 * Math.max(0, Math.abs(c.st - q.st) - 0.5) / (1 + 8 * Math.max(0, gap - 0.011)));
          if (w < best) { best = w; c.prev = q; }
        }
        c.cost = own + best;
      }
    });
    if (v.length) {
      let c = v[v.length - 1].cand.reduce((a, b) => (b.cost < a.cost ? b : a));
      for (let i = v.length - 1; i >= 0; i--) { v[i].st = c.st; v[i].weak = c.v > 0.3; c = c.prev; }
    }
    const raw = frames.map((f) => (f.weak ? null : f.st));
    frames.forEach((f, i) => {
      const near = [];
      for (let k = Math.max(0, i - 2); k <= Math.min(raw.length - 1, i + 2); k++) if (raw[k] !== null) near.push(raw[k]);
      f.st = raw[i] === null || near.length < 3 ? null : median(near);
    });
    return frames.map(({ t, st, rms }) => ({ t, st, rms }));
  }
  function median(a) { const b = [...a].sort((p, q) => p - q); return b.length ? b[b.length >> 1] : null; }

  // ---------- Curva para dibujar, en la escala china de cinco alturas (1 = grave, 5 = aguda) ----------
  const N = 20, ST_PER_STEP = 2.6;
  // El centro de la escala queda un poco por debajo de la altura media de la voz: así aguanta
  // unos 2 semitonos de error en el ajuste, hacia arriba o hacia abajo.
  const SHIFT = -1.5;

  // Trozo de curva entre dos instantes, en alturas 1–5 según el centro de esa voz.
  function contour(frames, from, to, center, after) {
    let v = frames.filter((f) => f.t >= from && f.t < to && f.st !== null);
    if (v.length < 4) return null;
    const cut = Math.floor(v.length * 0.08);
    // Tras otra sílaba, el primer cuarto es el puente desde el tono anterior.
    v = v.slice(after ? Math.floor(v.length * 0.22) : cut, v.length - cut);
    const t0 = v[0].t, t1 = v[v.length - 1].t, out = [];
    let k = 0;
    for (let i = 0; i < N; i++) {
      const t = t0 + (t1 - t0) * i / (N - 1);
      while (k < v.length - 2 && v[k + 1].t < t) k++;
      const a = v[k], b = v[k + 1], u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
      out.push(3 + (a.st + (b.st - a.st) * u - center - SHIFT) / ST_PER_STEP);
    }
    return { points: out, from: t0, to: t1 };
  }
  // Ruido de relleno que se repite igual cada vez: el mismo audio da siempre el mismo veredicto.
  function noise(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // Dónde está la palabra dentro de lo grabado. Devuelve {from, to} en muestras (con 0,12 s de margen) y los trozos
  // de sonido con lo que se decidió de cada uno, o null si no hay voz.
  //  - Un sonido cuenta si dura al menos 50 ms: así se ignoran golpes y clics.
  //  - Los trozos fuertes y con voz son la palabra. Un trozo flojo PEGADO a ella (a menos de NEAR) también es
  //    palabra si tiene voz: la segunda sílaba dicha bajito, la subida de un tercer tono ronco.
  //  - Lo que queda lejos solo cuenta si es fuerte y tiene voz: respiraciones, roces y golpes quedan fuera.
  //  - Si antes del primer sonido hay un soplo sostenido (s, f, h, x, q dichas flojo), el arranque se adelanta hasta él.
  const NEAR = 50, LOUD = 0.25, VOICED = 5; // 0,5 s; parte del pico; 50 ms con voz
  function locate(x, sr) {
    const h = Math.round(sr * 0.01), e = [];
    for (let i = 0; i + h <= x.length; i += h) { let s = 0; for (let k = 0; k < h; k++) s += x[i + k] ** 2; e.push(Math.sqrt(s / h)); }
    let peak = 0; for (const v of e) if (v > peak) peak = v;
    const floor = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.1)] || 0;
    const th = Math.max(peak * 0.05, floor * 2.5, 0.002);
    const parts = [];
    for (let i = 0, run = 0; i < e.length; i++) {
      run = e[i] > th ? run + 1 : 0;
      if (run < 5) continue;
      const p = parts[parts.length - 1], a = i - 4;
      if (p && a <= p.b + 20) p.b = i + 1; else parts.push({ a, b: i + 1 });
    }
    if (!parts.length || peak < 0.004) return null;
    // Sonidos muy flojos (hasta el 2 % del pico) que quedan sueltos, sin tocar ningún trozo de arriba: candidatos a
    // sílaba dicha muy bajito. Solo valen si tienen voz y están pegados a la palabra (se decide abajo).
    const th2 = Math.max(peak * 0.02, floor * 2.5, 0.0015);
    if (th2 < th) {
      const weak = [];
      for (let i = 0, run = 0; i < e.length; i++) {
        run = e[i] > th2 ? run + 1 : 0;
        if (run < 5) continue;
        const p = weak[weak.length - 1], a = i - 4;
        if (p && a <= p.b + 20) p.b = i + 1; else weak.push({ a, b: i + 1 });
      }
      for (const q of weak) if (parts.every((p) => q.a > p.b + 20 || q.b < p.a - 20)) parts.push({ ...q, weak: true });
      parts.sort((p, q) => p.a - q.a);
    }
    for (const p of parts) { p.peak = 0; for (let i = p.a; i < p.b; i++) if (e[i] > p.peak) p.peak = e[i]; p.voiced = null; }
    // Cuánta voz (en centésimas de segundo) hay en un trozo; se mide solo si hay más de un trozo.
    const voiced = (p) => {
      if (p.voiced === null) { const a = Math.max(0, p.a - 6) * h, b = Math.min(e.length, p.b + 6) * h; p.voiced = pitch(x.subarray(a, b), sr).filter((f) => f.st !== null).length; }
      return p.voiced;
    };
    let keep;
    if (parts.length === 1) keep = parts;
    else {
      const withVoice = parts.filter((p) => !p.weak && voiced(p) >= VOICED), ref = withVoice.length ? Math.max(...withVoice.map((p) => p.peak)) : peak;
      const loud = (p) => p.peak > ref * LOUD;
      for (const p of parts) p.keep = !p.weak && loud(p) && (!withVoice.length || p.voiced >= VOICED);
      for (let changed = true; changed;) {
        changed = false;
        for (const p of parts) {
          if (p.keep || !parts.some((q) => q.keep && (q.b <= p.a ? p.a - q.b : q.a - p.b) <= NEAR)) continue;
          if (voiced(p) >= VOICED || (loud(p) && !p.weak)) p.keep = changed = true;
        }
      }
      keep = parts.filter((p) => p.keep);
      if (!keep.length) return null;
    }
    let a = keep[0].a, b = keep[keep.length - 1].b;
    // Soplo flojo y sostenido justo antes: es el arranque de la consonante, no ruido de fondo.
    const low = Math.max(peak * 0.012, floor * 2.5, 0.0008);
    // Tiene que empezar desde el silencio dentro de lo grabado y durar de 60 a 240 ms: si sigue más atrás, es ruido de fondo.
    let soft = 0; while (a - soft - 1 >= 0 && soft < 25 && e[a - soft - 1] > low) soft++;
    if (soft < 6 || soft >= 25 || a - soft - 1 < 0) soft = 0;
    a -= soft;
    a = Math.max(0, a - 12); b = Math.min(e.length, b + 12);
    return { from: a * h, to: b * h, parts: parts.map((p) => ({ from: p.a * h, to: p.b * h, peak: p.peak, voiced: p.voiced, keep: keep.includes(p) })), soft: soft * h };
  }
  // Recorta el silencio y deja 0,4 s limpios a cada lado, que ZIPA necesita para no inventar sonidos.
  function prepare(x, sr) {
    const w = locate(x, sr);
    if (!w) return null;
    const pad = Math.round(sr * 0.4), body = x.subarray(w.from, w.to), y = new Float32Array(body.length + 2 * pad), rnd = noise(20261226);
    for (let i = 0; i < y.length; i++) y[i] = (rnd() - 0.5) * 2e-4;
    let top = 0; for (let i = 0; i < body.length; i++) { const v = Math.abs(body[i]); if (v > top) top = v; }
    const gain = 0.5 / Math.max(0.05, top);
    for (let i = 0; i < body.length; i++) y[i + pad] += body[i] * gain;
    return y;
  }

  const api = { pitch, contour, prepare, locate, noise, median };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Jueces = api;
})(typeof self !== "undefined" ? self : globalThis);
