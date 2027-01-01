// Pinyin, diccionario, voces y trazos. Todo se carga de archivos propios de la página.
"use strict";
const Pinyin = (() => {
  const MARCAS = "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ", BASE = "aeiouü";
  // "zhōng" → { letras: "zhong", tono: 1 }. Tono 0 es el neutro.
  const hechas = new Map(); // las mismas mil y pico sílabas se piden una y otra vez
  function silaba(s) {
    let r = hechas.get(s);
    if (!r) { if (hechas.size > 5000) hechas.clear(); hechas.set(s, r = separar(s)); }
    return r;
  }
  function separar(s) {
    let tono = 0;
    const letras = [...s.toLowerCase()].map((c) => {
      const m = MARCAS.indexOf(c);
      if (m < 0) return c;
      tono = (m % 4) + 1;
      return BASE[m >> 2];
    }).join("");
    return { letras, tono };
  }
  function conTono(letras, tono) {
    if (!tono) return letras;
    const i = /[ae]/.test(letras) ? letras.search(/[ae]/) : letras.includes("ou") ? letras.indexOf("o") : Math.max(...[..."iouü"].map((v) => letras.lastIndexOf(v)));
    return i < 0 ? letras : letras.slice(0, i) + MARCAS[BASE.indexOf(letras[i]) * 4 + tono - 1] + letras.slice(i + 1);
  }
  // Para buscar: sin tonos ni espacios. Acepta "ni3 hao3", "nǐhǎo", "nv".
  const plano = (p) => [...p.toLowerCase()].map((c) => silaba(c).letras).join("").replace(/v/g, "ü").replace(/[\s'’\d]/g, "");
  const conNumeros = (p) => p.split(/\s+/).map((s) => { const x = silaba(s); return x.letras + (x.tono || 5); }).join("");
  // Cambios de tono al hablar: 3+3 → 2+3; 不 y 一 según lo que sigue.
  // En cadenas de tres o más terceros tonos la agrupación real varía; aquí cambian todos menos el último.
  function hablado(hanzi, pinyin) {
    const t = pinyin.split(/\s+/).map((s) => silaba(s).tono), h = [...hanzi], r = [...t];
    for (let i = 0; i < t.length - 1; i++) {
      const sigue = t[i + 1];
      if (t[i] === 3 && sigue === 3) r[i] = 2;
      if (h[i] === "不" && t[i] === 4 && sigue === 4) r[i] = 2;
      if (h[i] === "一" && t[i] === 1 && !/[第十零]/.test(h[i - 1] || "") && !/[一二三四五六七八九十月号]/.test(h[i + 1] || "")) r[i] = sigue === 4 || h[i + 1] === "个" ? 2 : sigue ? 4 : r[i];
    }
    return r;
  }
  // Los tonos que valen al marcar cada sílaba dentro de la palabra: el del diccionario y el que se oye en esa combinación.
  // NEUTRO: palabras con 不 en medio cuyo audio en la app suena neutro (medido el 31 de diciembre: 70 a 90 ms, como en 对不起). 要不然 y 进一步 suenan con tono. Añadir una solo cuando su audio lo muestre.
  const NEUTRO = { 是不是: 1, 能不能: 1, 受不了: 1, 大不了: 1 };
  const valen = (hanzi, pinyin) => { const s = hablado(hanzi, pinyin); return pinyin.split(/\s+/).map((x, i) => [...new Set([silaba(x).tono, s[i], ...(NEUTRO[hanzi] === i ? [0] : [])])]); };
  // Pinyin de una frase, una entrada por carácter chino: { s: "nǐ", tono, suena, inicio }. null si no se puede.
  // palabras: ["nǐ-hǎo", "wǒ"]. Dentro de cada palabra cambian los terceros tonos; entre palabras depende de cómo se agrupe la frase y no se marca.
  function deFrase(texto, palabras) {
    const c = [...texto].filter((x) => /\p{Script=Han}/u.test(x)), partes = palabras.map((p) => p.split("-")), s = partes.flat();
    if (s.length !== c.length || !c.length) return null;
    const seguido = hablado(c.join(""), s.join(" ")), out = [];
    for (const p of partes) {
      const i = out.length, solo = hablado(c.slice(i, i + p.length).join(""), p.join(" "));
      p.forEach((x, k) => out.push({ s: x, tono: silaba(x).tono, suena: "不一".includes(c[i + k]) && !(c[i + k] === "一" && k && k === p.length - 1) ? seguido[i + k] : solo[k], inicio: !k }));
    }
    return out;
  }
  // Consonante (i) y vocal (f) como se escriben en pinyin. El juez (Juez.canon) sabe que la i de «shi» no es la de «xi» y que «qu» lleva ü.
  function partes(letras) {
    const i = letras.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?/)[0];
    return { i, f: letras.slice(i.length) };
  }
  // "ni3 hao3" → "nǐ hǎo". Deja igual lo que ya trae marcas.
  const escribir = (p) => p.trim().toLowerCase().replace(/v|u:/g, "ü").replace(/([a-zü]+)([0-5])\s*/g, (_, l, n) => conTono(l, n % 5) + " ").trim().replace(/\s+/g, " ");
  return { silaba, plano, conNumeros, hablado, valen, partes, escribir, deFrase };
})();

// Conserva solo los últimos paquetes bajados: voces y trazos completos pesan decenas de MB en la memoria del teléfono.
// El navegador guarda los archivos, así que volver a pedir uno no gasta datos.
function ultimos(max) {
  const m = new Map();
  return { tener(k, pedir) { let v = m.get(k); if (v) m.delete(k); else { v = pedir(); v.catch(() => m.delete(k)); } m.set(k, v); if (m.size > max) m.delete(m.keys().next().value); return v; } };
}

const Diccionario = (() => {
  const sinTilde = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let filas = [], porHanzi = new Map(), carga = null;
  function cargar() {
    return carga || (carga = fetch("datos/diccionario.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
      filas = d.map(([h, p, es, en, nivel, radical], orden) => ({ h, p, es, en, nivel, radical, orden, plano: Pinyin.plano(p) }));
      porHanzi = new Map();
      for (const f of filas) porHanzi.has(f.h) ? porHanzi.get(f.h).push(f) : porHanzi.set(f.h, [f]);
      // La fuente pone a veces delante una lectura rara (跑 páo, 重点 chóng diǎn): si el mazo enseña otra, esa va primero.
      const mazo = new Map(); for (const w of Object.values((typeof Nucleo !== "undefined" && Nucleo.e || {}).palabras || {})) if (w.tipo !== "gramatical" && !w.mia) mazo.has(w.h) ? mazo.get(w.h).push(w.p) : mazo.set(w.h, [w.p]);
      for (const [h, ps] of mazo) { const fs = porHanzi.get(h), i = fs && !ps.includes(fs[0].p) ? fs.findIndex((f) => ps.includes(f.p)) : 0; if (i > 0) fs.unshift(...fs.splice(i, 1)); }
    }).catch((e) => { carga = null; throw e; }));
  }
  // Los textos para buscar se preparan en la primera búsqueda, no al abrir la página.
  function indexar() {
    if (filas.length && filas[0].bes === undefined) for (const f of filas) { f.num = Pinyin.conNumeros(f.p); f.bes = " " + sinTilde(f.es).replace(/[^a-z0-9]+/g, " ") + " "; f.ben = " " + f.en.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " "; }
  }
  const lecturas = (h) => porHanzi.get(h) || [];
  function buscar(q, max = 40) {
    q = q.trim();
    if (!q) return [];
    indexar();
    const res = [];
    if (/\p{Script=Han}/u.test(q)) {
      for (const f of filas) { const n = f.h === q ? 0 : f.h.startsWith(q) ? 1 : f.h.includes(q) ? 2 : -1; if (n >= 0) res.push([n, f]); }
    } else {
      const num = /[a-zü]\d/i.test(q) ? Pinyin.conNumeros(Pinyin.escribir(q)) : /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(q) && q.includes(" ") ? Pinyin.conNumeros(q) : null;
      const pl = Pinyin.plano(q), es = sinTilde(q).replace(/[^a-z0-9]+/g, " ").trim(), en = q.toLowerCase();
      for (const f of filas) {
        let n = -1;
        if (num && f.num === num) n = 0;
        else if (!num && f.plano === pl) n = 1;
        else if (es && f.bes.startsWith(" " + es + " ")) n = 0.5;
        else if (es && f.bes.includes(" " + es + " ")) n = 2;
        else if (!num && pl.length > 1 && f.plano.startsWith(pl)) n = 4;
        else if (es.length > 2 && f.bes.includes(" " + es)) n = 3;
        else if (en.length > 2 && !f.es && f.ben.includes(" " + en + " ")) n = 5;
        if (n >= 0) res.push([n, f]);
      }
    }
    return res.sort((a, b) => a[0] - b[0] || a[1].orden - b[1].orden).slice(0, max).map((x) => x[1]);
  }
  // Separa un texto chino en palabras conocidas, tomando siempre la más larga.
  function separar(texto) {
    const out = [], c = [...texto];
    for (let i = 0; i < c.length;) {
      let n = 0;
      for (let k = Math.min(6, c.length - i); k > 0 && !n; k--) if (porHanzi.has(c.slice(i, i + k).join(""))) n = k;
      if (n) out.push(c.slice(i, i + n).join(""));
      i += n || 1;
    }
    return [...new Set(out)];
  }
  // Un carácter que no es palabra por sí solo se lee como en la primera palabra que lo contiene (馆, de 饭馆).
  function suelto(c) { const f = filas.find((x) => x.h.includes(c)); return f ? f.p.split(/\s+/)[[...f.h].indexOf(c)] || "?" : "?"; }
  // Caracteres sueltos que se leen distinto según lo que tienen al lado. Solo los comunes y sin duda.
  const CUENTAN = /[一二两三四五六七八九十百千几这那哪每半多0-9]/;
  const SEGUN = {
    只: (a) => (CUENTAN.test(a) ? "zhī" : "zhǐ"), 还: (a, s) => (/[钱书给]/.test(s) ? "huán" : "hái"), 长: (a, s) => (/[大高得满]/.test(s) ? "zhǎng" : "cháng"),
    种: (a, s) => (/[树花菜地田草]/.test(s) && !CUENTAN.test(a) ? "zhòng" : "zhǒng"), 干: (a, s) => (/[什吗嘛活得]/.test(s) ? "gàn" : "gān"), 教: (a, s) => (/[室师授育]/.test(s) ? "jiào" : "jiāo"),
  };
  // Lectura de una palabra de un carácter en su sitio: antes y después, los caracteres vecinos. null si no hay regla.
  const segun = (h, antes = "", despues = "") => (Object.hasOwn(SEGUN, h) ? SEGUN[h](antes, despues) : null);
  // Todas las sílabas que el diccionario conoce, sin tono, para avisar de un pinyin mal escrito.
  let silabas = null;
  const esSilaba = (s) => { if (!silabas && filas.length) silabas = new Set(filas.flatMap((f) => f.p.split(/\s+/).map((x) => Pinyin.silaba(x).letras))); return !silabas || silabas.has(Pinyin.silaba(s).letras); };
  // Pinyin automático de un texto: la palabra más larga y su primera lectura. Falla con caracteres de varias lecturas.
  function leer(texto, sabida) {
    const c = [...texto].filter((x) => /\p{Script=Han}/u.test(x)), out = [];
    for (let i = 0; i < c.length;) {
      let n = 0, p = "";
      for (let k = Math.min(6, c.length - i); k > 0 && !n; k--) {
        const h = c.slice(i, i + k).join("");
        if (sabida && h === sabida.h) { n = k; p = sabida.p; } else if (porHanzi.has(h)) { n = k; p = (k === 1 && segun(h, c[i - 1], c[i + 1])) || porHanzi.get(h)[0].p; }
      }
      if (!n) { n = 1; p = suelto(c[i]); }
      out.push(p.split(/\s+/).join("-")); i += n;
    }
    return out;
  }
  return { cargar, buscar, separar, leer, lecturas, segun, esSilaba, get filas() { return filas; } };
})();

// Un audio cortado al empezar puede seguir leyendo su dirección un instante: se suelta después, no en el acto.
const olvidar = (url) => setTimeout(() => URL.revokeObjectURL(url), 2000);
// Toda la página oye por aquí. Si el módulo de pronunciación trae voz propia (ver empalme.js), esa manda.
const Voz = (() => {
  let indice = null, actual = null, externa = null;
  const deModulo = (h, p) => !!externa && (!externa.puede || externa.puede(h, p));
  const paquetes = ultimos(8);
  const traer = () => fetch("datos/voces.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => { indice = d; });
  // La lista de voces dice qué palabras suenan. Si no carga se insiste, y mientras tanto «falta» avisa: sin ella nadie debe creer que una palabra no tiene audio.
  let falta = false; const llega = [], descanso = (ms) => new Promise((si) => setTimeout(si, ms));
  const insistir = async (ms = 5000) => { for (; falta; ms = Math.min(ms * 2, 60000)) { await descanso(ms); await traer().then(() => { falta = false; llega.forEach((f) => f()); }, () => {}); } };
  const listo = traer().catch(() => descanso(800).then(traer)).catch(() => { indice = {}; falta = true; insistir(); });
  // Las sílabas sueltas se graban por pinyin; así 还 suena hái o huán según la lectura.
  const clave = (h, p) => [...h].length === 1 ? Pinyin.conNumeros(p) : h + "|" + p;
  // Hombre ("h") o mujer ("m"). En un intento suena una sola voz, también al volver a oír, al comparar y al corregir; cambia de un intento a otro (decidido por el autor, 31 de diciembre).
  // Las sílabas sueltas y las frases están en las dos voces: «ma1» y «mujer:ma1». De las palabras largas, la mayoría solo en la de mujer; en voces.json, un 1 en el cuarto lugar dice que es de mujer.
  const MODULO = "~"; let va = null, turnoDe = Math.random() < .5 ? "h" : "m", guardada, sono = null, intentos = 0;
  function voces(h, p) {
    const k = clave(h, p), o = { h: null, m: null }; if (indice) for (const q of [k, "mujer:" + k]) { const v = indice[q]; if (v) o[v[3] ? "m" : "h"] = q; }
    if (deModulo(h, p)) o.h = MODULO; return o;
  }
  const quien = (h, p) => { const o = voces(h, p), s = va || "h", otra = s === "h" ? "m" : "h"; return o[s] ? s : o[otra] ? otra : null; };
  const cual = (h, p) => { const s = quien(h, p); return s && voces(h, p)[s]; };
  // Empieza un intento. ws: todo lo que puede sonar en él, [{ h, p }, …]. Si a algo le falta la voz que tocaba, va la otra en todo el intento. Sin lista, la de hombre.
  function intento(ws) { guardada = undefined; intentos++; va = ws ? elegir(ws) : null; }
  const pueden = (ws) => { const xs = ws.filter((w) => w && tiene(w.h, w.p)).map((w) => voces(w.h, w.p)); return ["h", "m"].filter((s) => xs.every((o) => o[s])); };
  const elegir = (ws) => { const s = pueden(ws); return s.length > 1 ? (turnoDe = turnoDe === "h" ? "m" : "h") : s[0] || "h"; };
  // La ficha de una palabra se abre encima de la tarjeta: es otra cosa que se oye, y al cerrarla sigue la voz del intento. ws: lo que suena en ella; va con la de hombre, salvo que algo solo lo diga la mujer.
  const aparte = (abre, ws = []) => { if (abre) { if (guardada === undefined) guardada = va; intentos++; va = pueden(ws)[0] || "h"; } else if (guardada !== undefined) { va = guardada; guardada = undefined; } };
  const tiene = (h, p) => { const o = voces(h, p); return !!(o.h || o.m); };
  const anotar = (h, p, voz = quien(h, p)) => { sono = { h, p, voz, intento: intentos }; };
  // s: la voz, para quien arma audio de fondo y no puede depender del intento que esté en pantalla.
  const blob = async (h, p, s) => { await listo; const o = voces(h, p); if (!o[s]) s = quien(h, p); const k = o[s]; anotar(h, p, s); return k === MODULO ? externa.blob(h, p) : k ? porClave(k) : null; };
  async function porClave(k) {
    await listo;
    const v = indice[k];
    if (!v) return null;
    const p1 = paquetes.tener(v[0], () => fetch("datos/voces/" + v[0] + ".bin").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
    return new Blob([(await p1).slice(v[1], v[1] + v[2])], { type: "audio/mpeg" });
  }
  function callar() { if (actual) { actual.pause(); olvidar(actual.src); actual = null; } }
  let turno = 0;
  async function decir(h, p, despacio = false) {
    const mio = ++turno; if (typeof Ruido !== "undefined") Ruido.callar(); if (externa && externa.suelta) externa.suelta(); // nada suena con el micrófono abierto
    if (cual(h, p) === MODULO) { anotar(h, p); callar(); await externa.decir(h, p, { despacio }); return true; }
    const b = await blob(h, p);
    if (!b || mio !== turno) return false;
    callar(); if (externa && externa.callar) externa.callar();
    actual = new Audio(URL.createObjectURL(b));
    actual.preservesPitch = true;
    actual.playbackRate = despacio ? 0.65 : 1;
    await actual.play();
    return true;
  }
  // Audios que no son de una palabra (explicaciones de camino, precios): se piden por su clave en voces.json. Se cumple cuando el audio termina o se corta.
  async function sonarClave(k, despacio, mio) {
    const b = await porClave(k); if (mio !== turno) return false; if (!b) throw new Error("sin audio " + k);
    callar(); const a = actual = new Audio(URL.createObjectURL(b)); a.preservesPitch = true; a.playbackRate = despacio ? 0.75 : 1;
    const fin = new Promise((si) => { a.onended = () => si(true); a.onpause = () => si(a.ended); }); await a.play(); return await fin && mio === turno;
  }
  const decirClave = (k, despacio = false) => sonarClave(k, despacio, ++turno);
  // Varios seguidos: [[clave, pausa en milisegundos después], …].
  async function serie(xs, despacio = false) {
    const mio = ++turno; xs.forEach(([k]) => porClave(k).catch(() => {}));
    for (const [k, pausa] of xs) { if (!await sonarClave(k, despacio, mio)) return false; if (pausa) await new Promise((si) => setTimeout(si, pausa)); if (mio !== turno) return false; }
    return true;
  }
  // Milisegundos que le faltan a lo que está sonando.
  const queda = () => actual && !actual.paused && actual.duration ? (actual.duration - actual.currentTime) / actual.playbackRate * 1000 : externa && externa.queda ? externa.queda() : 0;
  return { listo, tiene, intento, elegir, aparte, quien, get sono() { return sono; }, blob, porClave, decir, decirClave, serie, queda, get indice() { return indice; }, get falta() { return falta; }, alLlegar: (f) => llega.push(f), callar() { turno++; callar(); if (typeof Ruido !== "undefined") Ruido.callar(); if (externa && externa.callar) externa.callar(); }, usar(v) { externa = v; } };
})();

const Trazos = (() => {
  let indice = null;
  const paquetes = ultimos(4), listo = fetch("datos/trazos.json").then((r) => r.json()).then((d) => { indice = d; }).catch(() => { indice = []; });
  const tiene = (c) => !!(indice && indice.some((g) => g.includes(c)));
  async function datos(c) {
    await listo;
    const n = indice.findIndex((g) => g.includes(c));
    if (n < 0) throw new Error("sin trazos");
    return (await paquetes.tener(n, () => fetch("datos/trazos/" + n + ".gz.bin").then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json(); })))[c];
  }
  // La librería deja dos oyentes en el documento por cada carácter y nunca los quita: cada tarjeta escrita quedaba viva en memoria.
  let sueltos = [];
  function sinRestos(nodo, hacer) {
    sueltos = sueltos.filter(([n, t, f]) => n.isConnected || document.removeEventListener(t, f));
    const pone = document.addEventListener; document.addEventListener = (t, f, o) => { sueltos.push([nodo, t, f]); pone.call(document, t, f, o); };
    try { return hacer(); } finally { delete document.addEventListener; }
  }
  // HanziWriter solo entiende colores fijos: estas variables no pueden llevar light-dark().
  const color = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  // Crea un carácter animable o escribible dentro de un nodo.
  function crear(nodo, c, opciones = {}) {
    const v = color;
    const lado = nodo.clientWidth || 260;
    return sinRestos(nodo, () => HanziWriter.create(nodo, c, { width: lado, height: lado, padding: lado * 0.06, strokeColor: v("--trazo"), outlineColor: v("--guia"), drawingColor: v("--trazo"), highlightColor: v("--pista"), drawingWidth: Math.max(14, lado / 15), strokeAnimationSpeed: 1.4, delayBetweenStrokes: 120, charDataLoader: (x, ok, mal) => datos(x).then(ok, mal), ...opciones }));
  }
  // Computador: el puntero principal es un ratón o un panel táctil. Cuenta el puntero y no el tamaño: un portátil con pantalla táctil es computador, y una tableta no.
  const conRaton = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
  return { listo, tiene, datos, crear, color, conRaton };
})();
