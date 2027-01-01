// El juez de pronunciación. Sirve en la página (juez-worker.js) y en Node (pruebas).
// Tres oídos: ZIPA (sonidos), el detector de pinyin (sonidos y tono) y la curva de la voz (tono).
// Dos redes pequeñas, entrenadas con más de 200 voces nativas, reúnen lo que oyen los tres y responden
// «¿a qué consonante, a qué vocal y a qué tono se parece más?».
// Desde la versión 3 hay dos oídos más: el de sonidos (oido.js: un modelo propio que alinea la palabra esperada y mide cada
// consonante y cada vocal) y el de tonos (tono.js: una red sobre la curva de la voz). Una fusión (fusion.js) junta todo y da
// un puntaje por consonante, vocal y tono; la unidad vale si el puntaje llega al umbral. Nada de audio sale del dispositivo.
(function (root) {
  "use strict";
  const INI = ["", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "zh", "ch", "sh", "r", "z", "c", "s"];
  const FIN = "a o e i u ü -i -ii er ai ei ao ou an en ang eng ong ia ie iao iu ian in iang ing iong ua uo uai ui uan un uang ueng üe üan ün".split(" ");
  const Y = { ue: "üe", uan: "üan", un: "ün", u: "ü", ou: "iu", ong: "iong", an: "ian", e: "ie", a: "ia", ao: "iao", ang: "iang" };
  const W = { ei: "ui", en: "un", eng: "ueng", a: "ua", o: "uo", ai: "uai", an: "uan", ang: "uang" };
  // Pinyin escrito → cómo suena: y y w son parte de la vocal («wen» = «un»), y la i de «shi» no es la de «xi».
  function canon(i, f) {
    if (i === "y") return ["", Y[f] || f];
    if (i === "w") return ["", W[f] || f];
    if (i && "jqx".includes(i) && f[0] === "u") return [i, "ü" + f.slice(1)];
    if (["zh", "ch", "sh", "r"].includes(i) && f === "i") return [i, "-ii"];
    if (["z", "c", "s"].includes(i) && f === "i") return [i, "-i"];
    if (i && "bpmf".includes(i) && f === "o") return [i, "uo"];
    return [i, f];
  }
  // De vuelta al pinyin que la persona conoce.
  function written(i, f) {
    if (f === "-i" || f === "-ii") return "i";
    if (i) return "jqx".includes(i) ? f.replace("ü", "u") : "bpmf".includes(i) && f === "uo" ? "o" : f;
    for (const k in W) if (W[k] === f) return "w" + k;
    for (const k in Y) if (Y[k] === f) return "y" + k;
    return { i: "yi", u: "wu", in: "yin", ing: "ying" }[f] || f;
  }
  // Qué tan exigente es el juez: "estricto" (deja pasar a lo sumo 1 de cada 10 errores) o "laxo" (rechaza menos intentos buenos).
  const EXIGENCIA = "estricto";
  // Cómo se decide cada consonante, vocal y tono cuando están los oídos nuevos:
  //   "tres"     — tres estados. «ok»: la fusión acepta. «mal»: la fusión rechaza y el juez anterior (v2) también.
  //                «duda»: la fusión rechaza pero v2 acepta; la página no lo cuenta ni como acierto ni como fallo y pide repetir.
  //   "estricto" — solo la fusión (ok o mal).
  //   "v2"       — solo el juez anterior: lo esperado tiene que ganarle a todo lo demás (ok o mal).
  const VEREDICTO = "tres";
  const POCA_VOZ = "No alcancé a medir el tono. Repite un poco más largo y claro, sin susurrar.";
  const MUY_CORTO = "Sonó demasiado corto para oír todos los sonidos. Repite la palabra completa.";
  const MARKS = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" };
  function mark(final, tone) {
    const at = final.includes("a") ? final.indexOf("a") : final.includes("e") ? final.indexOf("e") : final.includes("ou") ? final.indexOf("o")
      : Math.max(...[...final].map((c, k) => (MARKS[c] ? k : -1)));
    return final.slice(0, at) + MARKS[final[at]][tone - 1] + final.slice(at + 1);
  }

  // Lo nuevo es opcional: am (sesión ONNX del oído de sonidos), Oido (oido.js), verifier (su verificador),
  // tono (Tono.make(...)), Fusion (fusion.js) y fusion (fusion.json). Si falta algo, juzga como la versión 2.
  function make({ ort, zipa, encoder, decoder, joiner, tokens, nets, Front, Jueces, am, Oido, verifier, tono, Fusion, fusion }) {
    const oido = am && Oido && verifier ? Oido.make({ ort, session: am, verifier }) : null, v3on = !!(oido && tono && Fusion && fusion);
    const DIM = 320, CHUNK = 45, STEP = 32, SEC = 0.04, ZV = 127, PARTS = 5, ZipaFront = Front;
    const ids = Object.fromEntries(tokens.map((t, k) => [t, k]));
    const tokenOf = (f, t) => { const c = t ? [mark(f, t)] : [f, ...[1, 2, 3, 4].map((k) => mark(f, k))]; for (const x of [...c, ...[1, 2, 3, 4].map((k) => mark(f, k))]) if (ids[x] !== undefined) return ids[x]; };
    // Memoria del codificador, que oye por trozos de 0,32 s.
    function freshState() {
      const s = {}, left = [64, 32, 16, 8, 16, 32], heads = [4, 4, 4, 8, 4, 4], conv = [15, 15, 7, 7, 7, 15];
      const zero = (name, dims) => { s[name] = new ort.Tensor("float32", new Float32Array(dims.reduce((a, b) => a * b, 1)), dims); };
      left.forEach((n, k) => {
        zero("cached_key_" + k, [n, 1, 32 * heads[k]]); zero("cached_nonlin_attn_" + k, [1, 1, n, 96]);
        zero("cached_val1_" + k, [n, 1, 12 * heads[k]]); zero("cached_val2_" + k, [n, 1, 12 * heads[k]]);
        zero("cached_conv1_" + k, [1, 128, conv[k]]); zero("cached_conv2_" + k, [1, 128, conv[k]]);
      });
      zero("embed_states", [1, 128, 3, 19]);
      s.processed_lens = new ort.Tensor("int64", new BigInt64Array(1), [1]);
      return s;
    }
    async function encode(samples) {
      // El codificador mira un poco hacia adelante: silencio extra al final para que oiga la última sílaba.
      // Ese silencio es ruido muy bajo con semilla fija: el mismo audio da siempre el mismo veredicto.
      const x = new Float32Array(samples.length + 9600), rnd = Jueces.noise ? Jueces.noise(977) : Math.random;
      for (let i = 0; i < x.length; i++) x[i] = i < samples.length ? samples[i] : (rnd() - 0.5) * 2e-4;
      const { data, frames } = ZipaFront.fbank(x);
      let state = freshState(); const parts = [];
      for (let f = 0; f + CHUNK <= frames; f += STEP) {
        const out = await encoder.run({ x: new ort.Tensor("float32", data.slice(f * 80, (f + CHUNK) * 80), [1, CHUNK, 80]), ...state });
        parts.push(out.encoder_out.data);
        state = Object.fromEntries(Object.keys(state).map((k) => [k, out["new_" + k]]));
      }
      const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
      for (const p of parts) { all.set(p, o); o += p.length; }
      return { data: all, T: all.length / DIM };
    }

    // Para cada contexto (los dos símbolos anteriores), probabilidad de cada símbolo en cada instante.
    async function tables(enc, contexts) {
      const keys = [...contexts], C = keys.length, V = tokens.length;
      const y = new BigInt64Array(C * 2);
      keys.forEach((k, c) => k.split(",").forEach((v, j) => { y[c * 2 + j] = BigInt(v); }));
      const dec = (await decoder.run({ y: new ort.Tensor("int64", y, [C, 2]) })).decoder_out.data;
      const table = {}, B = 24; // contextos por tanda
      for (let c0 = 0; c0 < C; c0 += B) {
        const n = Math.min(B, C - c0), rows = n * enc.T, e = new Float32Array(rows * DIM), d = new Float32Array(rows * DIM);
        for (let c = 0; c < n; c++) for (let t = 0; t < enc.T; t++) {
          const r = (c * enc.T + t) * DIM;
          e.set(enc.data.subarray(t * DIM, (t + 1) * DIM), r); d.set(dec.subarray((c0 + c) * DIM, (c0 + c + 1) * DIM), r);
        }
        const logit = (await joiner.run({ encoder_out: new ort.Tensor("float32", e, [rows, DIM]), decoder_out: new ort.Tensor("float32", d, [rows, DIM]) })).logit.data;
        for (let r = 0; r < rows; r++) {
          let m = -Infinity, s = 0;
          for (let v = 0; v < V; v++) m = Math.max(m, logit[r * V + v]);
          for (let v = 0; v < V; v++) s += Math.exp(logit[r * V + v] - m);
          const z = m + Math.log(s);
          for (let v = 0; v < V; v++) logit[r * V + v] -= z;
        }
        for (let c = 0; c < n; c++) table[keys[c0 + c]] = logit.subarray(c * enc.T * V, (c + 1) * enc.T * V);
      }
      return table;
    }
    const context = (seq, l) => (l === 0 ? "-1,0" : (l === 1 ? 0 : seq[l - 2]) + "," + seq[l - 1]);
    const logAdd = (a, b) => { if (a < b) [a, b] = [b, a]; return b === -Infinity ? a : a + Math.log1p(Math.exp(b - a)); };
    function score(table, seq, T, wantTimes) {
      const L = seq.length, V = tokens.length, tb = Array.from({ length: L + 1 }, (_, l) => table[context(seq, l)]);
      let a = new Float64Array(L + 1).fill(-Infinity); a[0] = 0;
      const back = [];
      for (let t = 0; t < T; t++) {
        const b = new Float64Array(L + 1), from = [];
        for (let l = 0; l <= L; l++) {
          const stay = a[l] + tb[l][t * V], move = l ? a[l - 1] + tb[l - 1][t * V + seq[l - 1]] : -Infinity;
          b[l] = wantTimes ? Math.max(stay, move) : logAdd(stay, move); from.push(move > stay);
        }
        a = b; back.push(from);
      }
      if (!wantTimes) return a[L];
      const times = []; for (let t = T - 1, l = L; t >= 0; t--) if (back[t][l]) { times.unshift(t * SEC); l--; }
      return times;
    }

    // Media de PARTS tramos entre s y e (segundos).
    function pool(a, V, T, s, e, dt, to, at) {
      for (let k = 0; k < PARTS; k++) {
        const x = (s + (e - s) * k / PARTS) / dt, y = (s + (e - s) * (k + 1) / PARTS) / dt;
        const i = Math.min(Math.max(Math.floor(x + .5), 0), T - 1), j = Math.min(Math.max(Math.floor(y + .5), i + 1), T);
        for (let v = 0; v < V; v++) { let q = 0; for (let t = i; t < j; t++) q += a[t * V + v]; to[at + k * V + v] = q / (j - i); }
      }
    }
    const lin = (n, a, b) => Array.from({ length: n }, (_, k) => a + (b - a) * k / (n - 1));
    function interp(g, x, y) { let k = 0; return g.map((t) => { if (t <= x[0]) return y[0]; if (t >= x[x.length - 1]) return y[y.length - 1]; while (x[k + 1] < t) k++; return y[k] + (y[k + 1] - y[k]) * (t - x[k]) / (x[k + 1] - x[k]); }); }
    const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    // La curva entre s y e: forma, altura frente al centro de esa voz, duración y fuerza.
    function curve(frames, s, e, c) {
      const v = frames.filter((f) => f.t >= s && f.t < e && f.st !== null);
      if (v.length < 6) return null;
      const g = lin(20, v[0].t, v[v.length - 1].t), st = interp(g, v.map((f) => f.t), v.map((f) => f.st)), mu = mean(st);
      let en = interp(g, frames.map((f) => f.t), frames.map((f) => f.rms)).map((r) => Math.log(r + 1e-4)); const top = Math.max(...en); en = en.map((r) => (r - top) / 2);
      const slope = st.map((_, k) => k === 0 ? st[1] - st[0] : k === 19 ? st[19] - st[18] : (st[k + 1] - st[k - 1]) / 2);
      const h = (x) => (x - c) / 3, voiced = lin(9, s, e).slice(0, 8).map((a, k) => v.filter((f) => f.t >= a && f.t < s + (e - s) * (k + 1) / 8).length / Math.max(1, (e - s) / 8 / .01));
      return [...st.map((x) => (x - mu) / 3), ...slope, h(mu), h(st[0]), h(st[19]), h(Math.min(...st)), h(Math.max(...st)), (g[19] - g[0]) * 3, Math.sqrt(mean(st.map((x) => (x - mu) ** 2))) / 3, ...en, ...voiced];
    }
    // Red: entrada normalizada → capa oculta → puntajes. mask: tramo de la entrada que se tapa.
    function run(net, x, mask) {
      const { D, H, K, mu, sd, A, a, B, b } = net, h = new Float64Array(H), o = Array.from(b);
      for (let i = 0; i < D; i++) { if (mask && i >= mask[0] && i < mask[1]) continue; const v = (x[i] - mu[i]) / sd[i]; for (let j = 0; j < H; j++) h[j] += v * A[i * H + j]; }
      for (let j = 0; j < H; j++) { const v = Math.max(0, h[j] + a[j]); if (v) for (let k = 0; k < K; k++) o[k] += v * B[j * K + k]; }
      return o;
    }
    const logSoft = (o) => { const m = Math.max(...o), z = m + Math.log(o.reduce((s, v) => s + Math.exp(v - m), 0)); return o.map((v) => v - z); };
    const avg = (list) => list[0].map((_, k) => mean(list.map((l) => l[k])));

    // Lo que oye el detector sin que nadie le diga la palabra: sirve para contar sílabas.
    async function free(enc) {
      let ctx = "-1,0", hist = [0, 0], out = [];
      for (let t = 0; t < enc.T; t++) {
        const tb = (await tables({ data: enc.data.subarray(t * DIM, (t + 1) * DIM), T: 1 }, new Set([ctx])))[ctx];
        let k = 0; for (let v = 1; v < tokens.length; v++) if (tb[v] > tb[k]) k = v;
        if (k) { out.push({ s: tokens[k], t: t * SEC }); hist = [hist[1], k]; ctx = out.length === 1 ? "0," + k : hist.join(","); }
      }
      return out;
    }
    // Lo que no depende de la palabra esperada: curva de la voz, ZIPA, detector y oído de sonidos. samples: 16 kHz, ya recortado por Jueces.prepare.
    async function acoustics(samples) {
      const ms = {}; let t0 = Date.now();
      const lap = (k) => { const t = Date.now(); ms[k] = t - t0; t0 = t; };
      const frames = Jueces.pitch(samples, 16000); lap("curva");
      let z = null, zl = null, zT = 0, lp = null, lpT = 0, zr = null;
      const fb = zipa || oido ? Front.fbank(samples) : null; lap("fbank");
      if (zipa) {
        // Si ZIPA vive en otro hilo (zipa.remote) arranca ya y se recoge al final; si no, corre aquí y se espera.
        const feed = { x: new ort.Tensor("float32", fb.data, [1, fb.frames, 80]), x_lens: new ort.Tensor("int64", BigInt64Array.from([BigInt(fb.frames)]), [1]) };
        if (zipa.remote) { zr = zipa.run(feed); zr.catch(() => {}); } else zr = await zipa.run(feed);
      }
      lap("zipa");
      if (oido) { const r = await oido.posterior(fb); lp = r.lp; lpT = r.T; }
      lap("oido");
      const enc = await encode(samples); lap("detector");
      if (zr) { const r = await zr, o = r.log_probs || r[Object.keys(r)[0]]; zT = o.dims[1]; zl = o.data; z = zl.map(Math.exp); lap("espera_zipa"); }
      return { dur: samples.length / 16000, frames, z, zl, zT, lp, lpT, enc, ms };
    }
    // Lo que sí depende de la palabra. syllables: [{i, f, t}] tal como se escriben en pinyin (t = 0: neutro).
    async function judgeWith(ac, syllables, center) {
      const { dur, frames, z, zT, enc } = ac, n = syllables.length;
      const seq = [], first = [];
      for (const s of syllables) { first.push(seq.length); if (s.i) seq.push(ids[s.i]); seq.push(tokenOf(s.f, s.t)); }
      const on = .42, off = dur - .42, edge = [on]; // prepare deja 0,4 s de silencio y 0,12 s de margen
      if (n > 1) {
        const contexts = new Set(); for (let l = 0; l <= seq.length; l++) contexts.add(context(seq, l));
        const times = score(await tables(enc, contexts), seq, enc.T, true);
        for (let k = 1; k < n; k++) edge.push(Math.min(off - .1, Math.max(on, times[first[k]] - .14)));
      }
      edge.push(off);
      const span = edge.slice(1).map((e, k) => e - edge[k]), typical = mean(span), loudest = Math.log(Math.max(...frames.map((f) => f.rms)) + 1e-4);
      let before = null; // altura de la sílaba anterior: el tono neutro se reconoce por contraste
      const heard = syllables.map((_, k) => {
        const a = edge[k], e = edge[k + 1], X = new Float32Array(PARTS * (ZV + DIM)), nz = PARTS * ZV;
        if (z) { pool(z, ZV, zT, a, e + .04, .02, X, 0); for (let i = 0; i < nz; i++) X[i] = Math.log(X[i] + 1e-3); }
        pool(enc.data, DIM, enc.T, a + .10, e + .18, .04, X, nz);
        const so = nets.S.map((net) => run(net, X, z ? null : [0, nz]));
        const c = curve(frames, k ? a + .06 : a - .05, e + .06, center), XT = new Float32Array(nets.T[0].D), nk = PARTS * DIM; XT.set(X.subarray(nz));
        if (c) {
          const loud = Math.max(0, ...frames.filter((f) => f.t >= a && f.t < e + .06).map((f) => f.rms));
          XT.set([...c, k ? 1 : 0, span[k] * 2, span[k] / typical, (Math.log(loud + 1e-4) - loudest) / 2, before ? c[41] - before[42] : 0, before ? c[40] - before[40] : 0], nk);
        }
        before = c;
        // La curva sola pesa 0,4 y la curva junto al detector 0,6.
        const both = avg(nets.T.map((net) => logSoft(run(net, XT, c ? null : [nk, XT.length])))), alone = c ? avg(nets.T.map((net) => logSoft(run(net, XT, [0, nk])))) : both;
        return { ini: avg(so.map((o) => logSoft(o.slice(0, INI.length)))), fin: avg(so.map((o) => logSoft(o.slice(INI.length)))), tone: both.map((v, t) => .6 * v + .4 * alone[t]), curve: !!c, x: [X, XT] };
      });
      return { heard, edge, enc, frames, zipa: !!z, z, zT, v3: fuse(ac, syllables, heard, center), ms: ac.ms };
    }
    // Cabeza de fusión que toca: la elegida. Sin ZIPA: la de fusion.sin_zipa (ajustada con lo que da la app sin ZIPA) y, si no viene,
    // la alternativa «fusión» (los mismos rasgos sin el bloque de ZIPA).
    const headOf = (dim, haveZipa) => {
      if (!haveZipa && fusion.sin_zipa && fusion.sin_zipa[dim]) return fusion.sin_zipa[dim];
      const H = fusion[dim], needs = H.zipa || (H.extra && H.extra.includes("zclass"));
      return needs && !haveZipa ? (fusion.alternativas && fusion.alternativas[dim] && fusion.alternativas[dim]["fusión"]) || null : H;
    };
    // Versión 3: por sílaba, puntaje z de la consonante, la vocal y el tono. null si faltan los modelos nuevos; {short: true} si el audio no alcanza.
    function fuse(ac, syllables, heard, center) {
      if (!v3on || !ac.lp) return null;
      const can = syllables.map((s) => { const [i, f] = s.c || canon(s.i, s.f); return { i, f, t: s.t }; }), n = can.length; // s.c: pareja ya canónica (solo pruebas)
      const U = oido.units(ac.lp, ac.lpT, can); if (!U) return { short: true };
      const T = tono.judgeTones(ac.frames, U.map((u) => [u.s * .02, u.m * .02, u.e * .02]), center === undefined ? null : center);
      const HI = headOf("ini", !!ac.zl), HF = headOf("fin", !!ac.zl), HT = headOf("tone", !!ac.zl), out = { syl: [], heads: [HI, HF, HT].map((h) => h && (h.nombre || "fusión")), level: EXIGENCIA };
      const judgeUnit = (H, dim, raw, ctx) => {
        if (!H) return { z: null, ok: false, raw };
        const extra = Fusion.extraFor(H, dim, ctx), z = Fusion.head(H, raw, extra);
        return { z, thr: H["thr_" + EXIGENCIA], ok: z >= H["thr_" + EXIGENCIA], raw, extra };
      };
      can.forEach((y, k) => {
        const u = U[k], h = heard[k], o = { s: u.s, m: u.m, e: u.e, ini: null }, ctx = { zl: ac.zl, zT: ac.zT, s: u.s, m: u.m };
        if (y.i) {
          const exp = INI.indexOf(y.i);
          o.ini = judgeUnit(HI, "ini", Fusion.rawIni(h.ini, u.ini.p, u.ini.f, exp, n === 1, k === 0, Oido.CI_IDX), { ...ctx, exp, amF: u.ini.f });
        }
        const ef = FIN.indexOf(y.f);
        o.fin = judgeUnit(HF, "fin", Fusion.rawFin(h.fin, h.ini, u.fin.p, u.fin.f, ef, !!y.i, n === 1, k === n - 1, Oido.CF_IDX), { ...ctx, exp: ef });
        const t = T[k], c = (y.t + 4) % 5;
        o.tone = judgeUnit(HT, "tone", Fusion.rawTone(h.tone, h.curve, t.logp, t.sc, t.n_voiced, c), {});
        o.tone.measurable = t.measurable;
        out.syl.push(o);
      });
      return out;
    }
    async function listen(samples, syllables, center) { return judgeWith(await acoustics(samples), syllables, center); }
    return { listen, acoustics, judgeWith, free, encode, tables, score, tokenOf, v3: v3on };
  }
  // ---------- ¿Están todas las sílabas, y solo esas? ----------
  // Usa lo que el juez ya devuelve: lo que oyó el detector sin saber la palabra (free), la curva y la fuerza
  // de la voz (frames) y los cortes entre sílabas (edge, opcional). Devuelve {problem} o null.
  const VOWEL = /[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/, SORDAS = ["b", "p", "f", "d", "t", "g", "k", "h", "j", "q", "x", "zh", "ch", "sh", "z", "c", "s"];
  const DE_MAS = "Me pareció oír sílabas de más. Di la palabra una sola vez.";
  const DE_MENOS = "Me pareció oír menos sílabas de las que tiene la palabra. Dila completa, sin cortar el final.";
  const mid = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
  // Tramos seguidos con voz (se perdonan cortes de hasta 30 ms).
  function voicedRuns(frames) {
    const runs = []; let cur = null;
    for (const f of frames) {
      if (f.st === null) continue;
      if (cur && f.t - cur.to <= 0.045) { cur.to = f.t; cur.st.push(f.st); } else runs.push(cur = { from: f.t, to: f.t, st: [f.st] });
    }
    return runs.filter((r) => r.to - r.from >= 0.04);
  }
  function count(h, syllables) {
    const n = syllables.length, finals = h.free.filter((x) => VOWEL.test(x.s)).length, heardIni = h.free.filter((x) => !VOWEL.test(x.s)).map((x) => x.s);
    const runs = voicedRuns(h.frames), ini = syllables.map((s) => canon(s.i, s.f)[0]);
    // Un tercer tono ronco se parte en dos: la voz baja hasta su fondo, se corta, y vuelve sin bajar más (se queda grave o sube).
    // Eso explica un trozo de más por cada tercer tono. Una palabra repetida no: tras el corte la voz vuelve a empezar.
    const third = syllables.filter((s) => s.t === 3).length;
    let cuts = 0, creaks = 0, islands = runs.length ? 1 : 0;
    for (let k = 1; k < runs.length; k++) {
      const a = runs[k - 1], b = runs[k], gapS = b.from - a.to;
      if (gapS < 0.06) continue;
      const creak = third > 0 && mid(a.st.slice(-5)) <= Math.min(...a.st) + 1.5 && mid(b.st.slice(-5)) >= mid(b.st.slice(0, 5)) - 0.5;
      cuts++; if (creak) creaks++;
      // Dos trozos largos de voz separados por 0,2 s o más de silencio son dos sílabas (o más).
      if (gapS >= 0.2 && !creak && a.to - a.from >= 0.15 && b.to - b.from >= 0.15) islands++;
    }
    const allowed = cuts ? Math.min(third, creaks) : third;
    if (islands > n) return { problem: DE_MAS, kind: "extra" };
    if (finals >= 2 * n) {
      // El detector oyó el doble de vocales o más. Vale solo si el tercer tono ronco lo explica y la primera consonante no se repite.
      const c = ini.find((i) => i), twice = c ? heardIni.filter((i) => i === c).length >= 2 * ini.filter((i) => i === c).length : false;
      if (finals - n > allowed || twice) return { problem: DE_MAS, kind: "extra" };
    }
    // En frases largas al detector se le escapa alguna vocal: ahí hace falta que falten más (una de cada cuatro sílabas).
    if (n > 1 && n - finals >= Math.max(1, Math.ceil(n / 4))) {
      // El detector oyó menos vocales que sílabas. Solo se avisa si además el corte dejó una sílaba sin sitio
      // (0,16 s o menos) o si faltan los cortes de voz que ponen las consonantes sordas entre sílabas.
      const span = h.edge ? Math.min(...h.edge.slice(1).map((e, k) => e - h.edge[k])) : Infinity;
      const expected = 1 + ini.slice(1).filter((i) => SORDAS.includes(i)).length;
      if (span <= 0.16 || runs.length < expected) return { problem: DE_MENOS, kind: "missing" };
    }
    return null;
  }
  // Estado de una unidad según lo que dicen la fusión (f: true, false o null si no hay oídos nuevos) y el juez anterior (v).
  function estadoDe(f, v, modo) {
    if (f === null || f === undefined || modo === "v2") return v ? "ok" : "mal";
    if (modo === "estricto") return f ? "ok" : "mal";
    return f ? "ok" : v ? "duda" : "mal";
  }
  // Palabra: «bien» si todo está ok; «mal» si algo está mal; si no, «duda».
  function estadoPalabra(estados) { return estados.includes("mal") ? "mal" : estados.includes("duda") ? "duda" : "bien"; }
  // Versión 3 (h.v3): cada consonante, vocal y tono tiene dos opiniones. La fusión acepta si su puntaje llega al umbral; el juez
  // anterior (v2) acepta si lo esperado le gana a todos los demás sonidos y tonos. Con VEREDICTO = "tres" salen tres estados (ver arriba).
  // Sin los modelos nuevos (h.v3 nulo) solo opina v2. Cada unidad lleva `estado` y, por compatibilidad, `ok` (estado === "ok").
  // El resultado lleva `estado` ("bien" | "duda" | "mal") y `ok` (estado === "bien"). `modo` solo lo usan las pruebas.
  function verdict(h, syllables, modo) {
    const top = (a) => a.indexOf(Math.max(...a)), wrong = count(h, syllables), M = modo || VEREDICTO;
    if (wrong) return wrong;
    const v3 = h.v3;
    if (v3 && v3.short) return { problem: MUY_CORTO, kind: "short" };
    // Si en alguna sílaba casi no hubo voz, el tono no se puede medir: no se da veredicto, se pide repetir.
    if (v3 && v3.syl.some((u) => !u.tone.measurable)) return { problem: POCA_VOZ, kind: "unvoiced" };
    const units = [], tones = [], put = (o, f, v, u) => { o.estado = estadoDe(f, v, M); o.ok = o.estado === "ok"; o.z = u ? u.z : undefined; o.thr = u ? u.thr : undefined; return o; };
    syllables.forEach((s, k) => {
      const [i, f] = canon(s.i, s.f), o = h.heard[k], hi = INI[top(o.ini)], hf = FIN[top(o.fin)], t = (top(o.tone) + 1) % 5, u = v3 ? v3.syl[k] : null;
      if (i) units.push(put({ syl: k, kind: "i", name: i }, u ? u.ini.ok : null, hi === i, u && u.ini));
      // Sin consonante delante («wen»), la sílaba entera cuenta como vocal: además el juez anterior no debe oír una consonante.
      // Esa condición vale para las dos opiniones (sin ella la fusión acepta muchas sílabas con una consonante de más).
      const libre = i !== "" || hi === "";
      units.push(put({ syl: k, kind: "f", name: written(i, f) }, u ? u.fin.ok && libre : null, hf === f && libre, u && u.fin));
      tones.push(put({ expected: s.t }, u ? u.tone.ok : null, t === s.t, u && u.tone));
    });
    const estado = estadoPalabra([...units, ...tones].map((x) => x.estado));
    return { units, tones, estado, ok: estado === "bien", v3: !!v3, modo: v3 ? M : "v2" };
  }
  // redes.bin: todas las redes seguidas, en float32. redes.json: medidas.
  function readNets(meta, buffer) {
    let o = 0; const take = (n) => { const a = new Float32Array(buffer, o, n); o += n * 4; return a; };
    const out = {}; for (const { name, D, H, K } of meta) (out[name] ??= []).push({ D, H, K, mu: take(D), sd: take(D), A: take(D * H), a: take(H), B: take(H * K), b: take(K) });
    return out;
  }
  const api = { make, canon, written, readNets, verdict, estadoDe, estadoPalabra, count, voicedRuns, DE_MAS, INI, FIN, EXIGENCIA, VEREDICTO };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Juez = api;
})(typeof self !== "undefined" ? self : globalThis);
