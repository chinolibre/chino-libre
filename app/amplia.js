// Ficha amplia: todo lo que ayuda cuando una palabra confunde. Explicación, casos de uso, más frases y con qué se confunde.
// Sale de dos partes. La escrita a mano, datos/fichas.json (ver CONTRATO.md), que puede no existir o no tener la palabra; y la que la app ya sabe:
// las frases de las demás palabras, moldes y duelos donde aparece esta misma, primero las que la persona puede leer entera.
// Se abre solo con la respuesta a la vista: antes la regalaría.
"use strict";
const Amplia = (() => {
  const N = Nucleo, MAX = 4; let hechas = null, pide = null, indice = null;
  const cargar = () => pide || (pide = fetch("datos/fichas.json").then((r) => r.ok ? r.json() : {}).catch(() => { pide = null; return {}; }).then((d) => (hechas = d)));

  // ---------- Frases por palabra ----------
  // Clave: hanzi y pinyin sin tonos, porque 还 (hái, huán) son dos palabras. El corte en palabras ya viene en el pinyin de cada frase.
  const clave = (h, p) => h + "|" + Pinyin.plano(p);
  function partir(f) {
    const s = FRASES[f] && Pinyin.deFrase(f, FRASES[f].split(" ")); if (!s) return null;
    const out = []; let k = 0, pos = 0;
    for (const c of f) { if (/\p{Script=Han}/u.test(c)) { const x = s[k++]; if (!x) return null; if (x.inicio || !out.length) out.push({ h: "", p: "", en: pos }); const u = out[out.length - 1]; u.h += c; u.p += (u.p ? " " : "") + x.s; } pos += c.length; }
    return out;
  }
  const sinSignos = (f) => (f || "").replace(/[^\p{Script=Han}]/gu, ""); // la misma frase con punto y sin punto es una sola
  function armar() {
    indice = new Map(); const ya = new Set();
    const pon = (f, t) => { if (!f || !t || ya.has(sinSignos(f))) return; ya.add(sinSignos(f)); const ws = partir(f); if (ws) for (const x of ws) { const k = clave(x.h, x.p), v = indice.get(k); if (v) v.push({ f, t, en: x.en, ws }); else indice.set(k, [{ f, t, en: x.en, ws }]); } };
    for (const w of Object.values(N.e.palabras)) for (const u of w.usos) { if (u.f) pon(u.f, u.t); for (const [f, t] of u.frases || []) pon(f.replace("□", w.h), t); }
    for (const x of PALABRAS) for (const u of x.slice(4)) pon(u[1], u[2]);
    for (const d of Object.values(DUELOS)) for (const [f, cabe, t] of d.frases) pon(f.replace("□", cabe), t);
    for (const m of MOLDES) for (const x of m.frases) { const f = x.fichas.replace(/ /g, ""); if (!FRASES[f]) FRASES[f] = x.p; pon(f, x.es); }
  }
  function frases(w, menos = []) {
    if (!indice) armar();
    const fuera = new Set(menos.map(sinSignos)), sabe = new Map();
    const conocida = (x) => { const k = clave(x.h, x.p); if (!sabe.has(k)) sabe.set(k, x.h === w.h || conocidas().has(k)); return sabe.get(k); };
    // El tono tiene que ser el mismo. Se acepta el neutro de la propia palabra (看 en 看看), salvo si esa lectura es otra palabra del mazo (过 guo).
    const tonos = (p) => p.split(" ").map((s) => Pinyin.silaba(s).tono), suyo = tonos(w.p), otras = new Set(Object.values(N.e.palabras).filter((v) => v.h === w.h && v.p !== w.p).map((v) => v.p));
    const misma = (x) => { const y = x.ws.find((z) => z.en === x.en), t = tonos(y.p); return !otras.has(y.p) && t.every((n, i) => n === suyo[i] || (!n && suyo[i])); };
    return (indice.get(clave(w.h, w.p)) || []).filter((x) => !fuera.has(sinSignos(x.f)) && misma(x)).map((x) => ({ ...x, faltan: x.ws.filter((y) => !conocida(y)).length })).sort((a, b) => a.faltan - b.faltan || a.f.length - b.f.length);
  }
  let vistas = null;
  function conocidas() { return vistas || (vistas = new Set(Object.values(N.e.palabras).filter((w) => N.empezada(w)).map((w) => clave(w.h, w.p)))); }

  // ---------- Pintar ----------
  const linea = (w, f, t, en) => el("div", { clase: "amplia-frase" }, ejemplo(f, w, "", en, true), el("p", { clase: "chico suave" }, t));
  // «✗ frase mala ✓ frase buena»: lo incorrecto se pinta distinto, para que no se aprenda por error.
  const juicio = (t) => el("p", {}, t.split(/(?=[✗✓])/).map((x) => /^[✗✓]/.test(x) ? el("span", { clase: x[0] === "✗" ? "mala" : "buena" }, x) : x));
  const seccion = (t, ...xs) => el("section", { clase: "bloque" }, el("h2", {}, t), ...xs);
  function nodo(w, { ir = null } = {}) {
    const caja = el("div", { clase: "bloque amplia" }); vistas = null;
    const dibujar = () => {
      const h = (hechas || {})[w.id] || {}, dichas = [], out = [];
      const tx = () => N.e.ajustes.pinyinFrase ? "Ocultar pinyin" : "Ver pinyin"; // uno para todas: el de cada frase va oculto aquí
      out.push(boton(tx(), (ev) => { N.ajustar("pinyinFrase", !N.e.ajustes.pinyinFrase); ev.currentTarget.textContent = tx(); document.querySelectorAll(".ejemplo").forEach((n) => n.dibujar()); }, "liga"));
      if (h.def) out.push(el("p", {}, h.def));
      const escrito = (u) => (u.frases || []).map(([f, p, t]) => { if (!FRASES[f]) FRASES[f] = p; dichas.push(f); return linea(w, f, t); });
      const propios = w.usos.map((u) => { const x = (h.usos || []).find((y) => y.n === u.n) || {}, fs = u.frases ? u.frases.map(([f, t]) => [f.replace("□", w.h), t, f.indexOf("□")]) : u.f ? [[u.f, u.t || "", undefined]] : []; fs.forEach(([f]) => dichas.push(f));
        return el("li", {}, el("p", {}, u.patron ? el("b", { lang: "zh" }, u.patron + " ") : null, u.patron ? u.es : el("b", {}, u.es)), x.cuando ? el("p", { clase: "suave" }, x.cuando) : null, fs.map(([f, t, en]) => linea(w, f, t, en)), escrito(x)); });
      const otros = (h.usos || []).filter((x) => !w.usos.some((u) => u.n === x.n)).map((x) => el("li", {}, el("p", {}, el("b", {}, x.cuando || "Otro uso")), escrito(x)));
      out.push(seccion(w.usos.length + otros.length > 1 ? "Cuándo se usa" : "Uso", el("ol", { clase: "amplia-usos" }, propios, otros)));
      if ((h.no || []).length) out.push(seccion("Cuándo no se usa", h.no.map(juicio)));
      const mas = frases(w, [...dichas, ...(h.contra || []).flatMap((c) => (c.frases || []).map((x) => x[0]))]); let n = MAX; const lista = el("div", { clase: "bloque" });
      const llenar = () => lista.replaceChildren(...mas.slice(0, n).map((x) => linea(w, x.f, x.t, x.en)), ...(mas.length > n ? [boton("Ver más frases", () => { n += 6; llenar(); }, "liga")] : []));
      if (mas.length) { llenar(); out.push(seccion("Más frases", lista)); }
      const duelos = Object.entries(DUELOS).filter(([k]) => k.split("|").includes(w.h)).map(([k, d]) => [k.split("|").join(" / "), d.idea]), vec = listaVecinos(w);
      const contra = (h.contra || []).map((c) => { const [ch, cp] = c.con.split("|"), otra = N.e.palabras[c.con] || (hechas[c.con] && { id: c.con, h: ch, p: cp, usos: [], tipo: "gramatical" }); // puede tener ficha sin estar en el mazo
        return el("div", { clase: "bloque" }, el("p", {}, el("b", { lang: "zh" }, ch), " ", pin(ch, cp), ". ", c.dif, otra && ir ? [" ", boton("Ver " + ch, () => ir(otra), "liga")] : null), escrito({ frases: c.frases })); });
      if (contra.length || (h.ojo || []).length || duelos.length || vec.length) out.push(seccion("Con qué se confunde", contra, (h.ojo || []).map(juicio), duelos.map(([k, t]) => el("p", {}, el("b", { lang: "zh" }, k), ". ", t)), vec.length ? el("p", { clase: "suave" }, "Parientes: ", vec, ".") : null));
      const dic = h.def ? [] : Diccionario.lecturas(w.h).filter((f) => Pinyin.plano(f.p) === Pinyin.plano(w.p) && f.en);
      if (dic.length) out.push(seccion("En el diccionario, en inglés", el("p", { lang: "en" }, dic.map((f) => f.en).join("; "))));
      caja.replaceChildren(...out);
    };
    dibujar(); const luego = () => caja.isConnected && dibujar();
    if (!hechas) cargar().then(luego); if (!Diccionario.filas.length) Diccionario.cargar().then(luego, () => {});
    return caja;
  }
  function abrir(w, antes = null) {
    const d = $("ficha"); Voz.callar(); Voz.aparte(true, [w]); if (Practica.consulto) Practica.consulto();
    d.replaceChildren(el("div", {}, el("div", { clase: "tarjeta" }, casillas(w.h, w.p), sonido(w)), nodo(w, { ir: (x) => abrir(x, w) }), el("div", { clase: "pie-fijo" }, boton(antes ? "Volver a " + antes.h : "Volver a la tarjeta", () => antes ? abrir(antes) : d.close(), "fuerte"))));
    d.onclose = () => { Voz.callar(); Voz.aparte(false); Empalme.desmontar(); }; if (!d.open) d.showModal(); d.scrollTop = 0;
  }
  const enlace = (w) => boton("Más frases y usos", () => abrir(w), "liga");
  return { nodo, abrir, enlace, frases, cargar, olvidar() { indice = null; } };
})();
