// Sombra: repetir encima de la voz, a su ritmo, como una sombra que llega medio segundo tarde. Entrena ritmo, entonación y oído de corrido.
// Antes de repetir se entiende: cada palabra de un poema o una historia dice al tocarla qué significa ahí, y al final está lo que un chino sabe de ese texto.
// No usa el micrófono: la voz modelo se colaría en él y el veredicto no sería de fiar. Por eso no hay nota, no se graba nada y el calendario no se mueve.
// Piezas: poemas e historias de datos/sombra.json (ver CONTRATO.md) y frases de las palabras de la persona. Solo salen las que tienen toda su voz.
"use strict";
const Sombra = (() => {
  const N = Nucleo, PASOS = [["Escucha", "Solo oye y sigue el texto con la vista."], ["Con texto", "Habla encima de la voz, medio segundo detrás. No pares si te pierdes: engánchate en la línea siguiente."], ["Sin texto", "Lo mismo, sin mirar. Si te cuesta, toca una línea para verla."]];
  const RITMOS = { .7: "Lento", .85: "Un poco más lento", 1: "Natural" }, GUIA = { 1: "Normal", .3: "Bajita, para oírte más" };
  let piezas = null, op = { ritmo: "0.85", guia: "1", pinyin: true, trad: true, hechas: {} };
  try { op = { ...op, ...JSON.parse(localStorage.getItem("chino-sombra") || "{}") }; } catch (x) {}
  if (!op.hechas || typeof op.hechas !== "object") op.hechas = {};
  const guarda = () => { try { localStorage.setItem("chino-sombra", JSON.stringify(op)); } catch (x) {} };

  // ---------- Piezas ----------
  const linea = (f, p, es, t) => { const s = p && Pinyin.deFrase(f, p.split(" ")); return s ? { f, s, es, t, q: s.map((x) => x.s).join(" ") } : null; };
  const suena = (l) => l && Voz.tiene(l.f, l.q);
  const cargar = () => piezas ? Promise.resolve(piezas) : fetch("datos/sombra.json").then((r) => r.ok ? r.json() : []).catch(() => []).then((d) => Voz.listo.then(() => {
    const xs = d.map((x) => ({ ...x, lineas: x.lineas.map((l) => { const y = linea(l.f, l.p, l.es, l.t); if (y && l.w) y.w = l.w; return y; }) })).filter((x) => x.lineas.length && x.lineas.every(suena));
    if (d.length) piezas = xs; return xs;
  }));
  // Ocho frases cortas de palabras ya empezadas, primero las de pronunciación más floja. Si aún hay pocas, las de las próximas nuevas.
  function mias(ahora = Date.now()) {
    const ya = new Set(), out = [], pon = (w) => { for (const u of w.usos || []) { const f = u.f, l = f && !ya.has(f) && [...f].length <= 14 && linea(f, FRASES[f], u.t); if (suena(l)) { ya.add(f); out.push(l); return; } } };
    const ws = Object.values(N.e.palabras).filter((w) => !w.pausa && N.empezada(w)).map((w) => { const c = N.e.cartas["p~" + w.id] || N.e.cartas["e~" + w.id]; return [w, c ? N.interno.prob(c, ahora) : 1]; }).sort((a, b) => a[1] - b[1]);
    for (const [w] of ws) { if (out.length >= 8) break; pon(w); }
    for (const i of N.e.cola) { if (out.length >= 8) break; const w = N.e.palabras[i]; if (w) pon(w); }
    return out.length ? { id: "mias", tipo: "frases", h: "", es: "Frases de tus palabras", nota: "Las de tus palabras con la pronunciación más floja, o las próximas si apenas empiezas.", lineas: out } : null;
  }

  // Lo que más se le escapa al hablar: fallos que el juez, por sus propios errores, daría menos de una vez en cien. Tres como mucho; con más, todo quedaría marcado.
  const porAzar = (n, b, q) => { let t = (1 - q) ** n, p = 0; for (let i = 0; i <= n; i++) { if (i >= b) p += t; t *= (n - i) / (i + 1) * q / (1 - q); } return p; };
  function flojos() { return Object.entries(N.e.sonidos).map(([k, [a, b]]) => [k, b ? b / (a + b) - Causas.delJuez(k) : 0, b ? porAzar(a + b, b, Causas.delJuez(k)) : 1]).filter((x) => x[1] > 0 && x[2] < .01).sort((a, b) => a[2] - b[2]).slice(0, 3).map((x) => [x[0], x[1]]); }
  const deSilaba = (x) => { const y = Pinyin.partes(Pinyin.silaba(x.s).letras), [c, v] = Juez.canon(y.i, y.f); return ["i:" + c, "f:" + v, "t:" + x.suena]; };
  // El texto donde más suena eso, por sílaba (si no, ganaría siempre el más largo). Los de estos dos días dejan pasar a otro.
  function paraMi(xs, fl = flojos(), ahora = Date.now()) {
    let mejor = null; if (fl.length) for (const x of xs) {
      if (!x.son || ahora - (op.hechas[x.id] || 0) < 1728e5) continue; const total = Object.entries(x.son).reduce((n, [k, v]) => n + (k[0] === "t" ? v : 0), 0), p = fl.reduce((n, [k, d]) => n + (x.son[k] || 0) * d, 0) / total;
      if (p > 0 && (!mejor || p > mejor.p)) mejor = { x, p, son: fl.map((y) => y[0]).filter((k) => x.son[k]) };
    }
    return mejor;
  }
  const enLista = (ks) => ks.map(Causas.nombre).join(", ").replace(/, ([^,]*)$/, " y $1");

  // ---------- Sonar ----------
  // Una línea tras otra. La página está a la vista, así que aquí sí valen los relojes.
  const audio = new Audio(); audio.preservesPitch = true;
  let pieza = null, en = 0, paso = 0, sonando = false, bucle = false, entiende = false, sola = false, tocada = null, turno = 0, reloj = 0, cuadro = 0, url = null, desde = 0, pintarLinea = () => {}, pintarTodo = () => {};
  // Mientras suena, la pantalla no se apaga sola: hay que leer. Si la página se tapa, para: sin verla no hay nada que seguir.
  let luz = null;
  const alumbrar = async () => { if (luz || !navigator.wakeLock) return; try { const l = await navigator.wakeLock.request("screen"); if (!sonando || luz) return void l.release(); luz = l; l.addEventListener("release", () => { if (luz === l) luz = null; }); } catch (x) {} };
  const oscurecer = () => { if (luz) { luz.release().catch(() => {}); luz = null; } };
  document.addEventListener("visibilitychange", () => { if (document.hidden && sonando) { parar(); pintarTodo(); } });
  function parar() { oscurecer(); turno++; clearTimeout(reloj); cancelAnimationFrame(cuadro); audio.pause(); sonando = false; }
  async function tocar(i, una = false) {
    sola = una; turno++; clearTimeout(reloj); cancelAnimationFrame(cuadro); audio.pause(); const mio = turno; en = i; sonando = true; alumbrar(); pintarTodo();
    let b; try { const l = pieza.lineas[i]; b = await Voz.blob(l.f, l.q); const s = pieza.lineas[i + 1]; if (s) Voz.blob(s.f, s.q).catch(() => {}); } catch (x) { b = null; }
    if (mio !== turno) return; if (!b) { parar(); pintarTodo(); return avisar("No se pudo cargar la voz. Revisa la conexión y toca de nuevo."); }
    if (url) olvidar(url); audio.src = url = URL.createObjectURL(b); audio.playbackRate = +op.ritmo; audio.volume = paso && !entiende ? +op.guia : 1;
    try { await audio.play(); } catch (x) { if (mio === turno) { parar(); pintarTodo(); } return; }
    const sigue = () => { if (mio !== turno) return; pintarLinea(audio.currentTime * 1000); if (!audio.ended) cuadro = requestAnimationFrame(sigue); }; if (pieza.lineas[i].t) sigue();
  }
  audio.addEventListener("ended", () => {
    if (!sonando || !pieza) return; if (sola) { parar(); return pintarTodo(); } const mio = turno, fin = en + 1 >= pieza.lineas.length;
    if (fin && !bucle) { anotar(); parar(); en = 0; if (paso < 2) paso++; else { pieza.hecha = true; op.hechas[pieza.id] = Date.now(); guarda(); } return pintarTodo(); }
    reloj = setTimeout(() => mio === turno && tocar(bucle ? en : en + 1), paso ? 700 : 400); // al hablar, un respiro para acabar la línea
  });
  // Queda en el diario qué se practicó; el calendario no lee esa clave.
  function anotar() { Formas.hecha("sombra"); Diario.apuntar([Date.now(), "~sombra", null, Math.round((Date.now() - desde) / 1000), null, "~", null, null, null, { id: pieza.id, paso, ritmo: +op.ritmo }]); desde = Date.now(); }
  function cerrar() { parar(); if (url) olvidar(url); url = null; audio.removeAttribute("src"); pieza = null; }

  // ---------- Pantalla ----------
  function pagina({ ver, ficha }) {
    const lista = el("div", { clase: "bloque" }, el("p", { clase: "suave" }, "Abriendo…"));
    pintar(el("div", { clase: "cuerpo" }, boton("Volver a Hoy", () => ver("hoy"), "liga"), el("div", { clase: "bloque", estilo: "gap:6px" }, el("h1", {}, "Sombra"), el("p", { clase: "suave" }, "Primero entiendes el texto; después lo repites encima de la voz. No se usa el micrófono.")), lista));
    const abrir = (x) => { pieza = { ...x, hecha: false }; Voz.intento([...x.lineas.map((l) => ({ h: l.f, p: l.q })), ...[x, ...x.lineas].flatMap((l) => (l.w || []).map(([h, p]) => ({ h, p })))]); en = paso = 0; bucle = false; entiende = !!x.w; tocada = null; desde = Date.now(); practicar(ver, ficha); };
    const fila = (x) => el("li", {}, el("button", { type: "button", clase: "abrir", al: () => abrir(x) }, el("span", { clase: "d" }, x.h ? el("b", { lang: "zh", clase: "han titulo-h" }, x.h) : null, el("span", {}, x.es), el("span", { clase: "chico suave" }, [x.autor, x.curso ? "se estudia en " + x.curso : "", cuantos(x.lineas.length, "línea", "líneas")].filter(Boolean).join(" · ")))));
    cargar().then((xs) => {
      if (!lista.isConnected) return; const m = mias(), mio = paraMi(xs), grupo = (t, ys, q) => ys.length ? el("section", { clase: "bloque" }, el("h2", {}, t), q ? el("p", { clase: "suave" }, q) : null, el("ul", { clase: "lista" }, ys.map(fila))) : null;
      lista.replaceChildren(...[mio ? grupo("Para lo que más se te escapa", [mio.x], "Aquí suena mucho " + enLista(mio.son) + ".") : null, grupo("Poemas", xs.filter((x) => x.tipo === "poema"), "Los que se aprenden en las escuelas de China."), grupo("Historias", xs.filter((x) => x.tipo === "historia")), m ? grupo("Tus frases", [m]) : null,
        el("p", { clase: "chico suave" }, "Las historias que traes de una IA no salen aquí: la app no tiene voz para textos nuevos, y armarla juntando palabras sueltas enseñaría un ritmo falso.")].filter(Boolean));
    });
  }
  function practicar(ver, ficha) {
    const cab = el("div", { clase: "bloque", estilo: "gap:6px" }), texto = el("div", { clase: "sombra " + pieza.tipo }), mando = el("div", { clase: "bloque pie-sombra" }), extra = el("div", { clase: "bloque" }), saber = el("div", { clase: "bloque" }), fl = flojos().map((x) => x[0]); let vistas = new Set();
    const ajuste = (id, t, ops, k) => { const s = el("select", { id }, Object.entries(ops).sort((a, b) => a[0] - b[0]).map(([v, x]) => el("option", { value: v, selected: +op[k] === +v }, x))); s.addEventListener("change", () => { op[k] = s.value; guarda(); audio.playbackRate = +op.ritmo; audio.volume = paso && !entiende ? +op.guia : 1; }); return el("label", {}, t, s); };
    const casilla = (t, k) => { const c = el("input", { type: "checkbox", checked: !!op[k] }); c.addEventListener("change", () => { op[k] = c.checked; guarda(); pintarTodo(); }); return el("label", { clase: "marca" }, c, " " + t); };
    const sil = (c, x, marca) => el("ruby", { clase: marca && fl.length && deSilaba(x).some((k) => fl.includes(k)) ? "flojo" : "" }, c, op.pinyin || entiende ? el("rt", { lang: "zh-Latn", clase: claseTono(x.tono, x.suena) }, x.s) : null);
    // Entender: la línea partida en sus palabras. Tocar una dice qué significa ahí; la línea suena con su propio botón.
    const partida = (f, s, w, i) => {
      const out = [], cs = [...f]; let c = 0, k = 0; const suelto = () => { while (c < cs.length && !/\p{Script=Han}/u.test(cs[c])) out.push(cs[c++]); };
      w.forEach((x, n) => { suelto(); const abierta = tocada && tocada[0] === i && tocada[1] === n; out.push(el("button", { type: "button", clase: "pal-s" + (abierta ? " toca" : ""), "aria-expanded": String(!!abierta), al: () => { tocada = abierta ? null : [i, n]; pintarTodo(); } }, [...x[0]].map(() => sil(cs[c++], s[k++])))); }); suelto(); return out;
    };
    const delMazo = (h, p) => h && Object.values(N.e.palabras).find((w) => w.h === h && (!p || Pinyin.plano(w.p) === Pinyin.plano(p)));
    const significado = ([h, p, es, hoy, ahora]) => {
      const w = hoy ? delMazo(hoy) : delMazo(h, p), lista = w && !N.empezada(w);
      return el("div", { clase: "explica-s", role: "status" }, el("p", {}, el("b", { clase: "han", lang: "zh" }, h), " ", pin(h, p, "b"), ": " + es + "."), hoy ? el("p", {}, "Hoy se dice ", el("b", { clase: "han", lang: "zh" }, hoy), ahora ? "; " + h + " ahora significa «" + ahora + "»." : ".") : ahora ? el("p", {}, "Hoy significa «" + ahora + "».") : null,
        el("div", { clase: "fila" }, Voz.tiene(h, p) ? boton("Oír la palabra", () => { parar(); decir({ h, p }); }) : null, lista ? boton("Quiero aprender " + w.h, (ev) => { w.pausa = false; N.adelantar(w.id); N.guardar(); const b = ev.currentTarget; b.disabled = true; b.textContent = "Entra pronto"; }) : w ? boton("Ficha de " + w.h, () => ficha(w.id)) : null));
    };
    const frase = (l, i) => el("div", { clase: "frase-s" + (sonando && i === en ? " va" : "") }, el("div", {}, el("p", { clase: "han", lang: "zh" }, partida(l.f, l.s, l.w, i)), el("p", { clase: "suave" }, l.es)), boton(sonando && i === en ? "Parar" : "Oír", () => { if (sonando && i === en) { parar(); pintarTodo(); } else tocar(i, true); }, "", { "aria-label": (sonando && i === en ? "Parar la línea " : "Oír la línea ") + (i + 1) }), tocada && tocada[0] === i ? significado(l.w[tocada[1]]) : null);
    const verso = (l, i) => {
      const tapada = paso === 2 && !vistas.has(i) && !pieza.hecha; let k = 0;
      const p = el("span", { clase: "han", lang: "zh" }, [...l.f].map((c) => { if (!/\p{Script=Han}/u.test(c)) return c; return sil(c, l.s[k++], !pieza.hecha); }));
      return el("button", { type: "button", clase: "verso" + (i === en ? " va" : "") + (tapada ? " tapada" : ""), "aria-current": i === en ? "true" : null, "aria-label": tapada ? "Línea " + (i + 1) + ", tapada" : null, al: () => { if (tapada) { vistas.add(i); return pintarTodo(); } tocar(i); } }, tapada ? "Línea " + (i + 1) : [p, op.trad ? el("span", { clase: "chico suave" }, l.es) : null]);
    };
    pintarLinea = (ms) => { const l = pieza && pieza.lineas[en], n = texto.children[en]; if (!l || !l.t || !n) return; let k = -1; for (const t of l.t) if (t <= ms) k++; n.querySelectorAll("ruby").forEach((r, i) => r.classList.toggle("ya", i <= k)); };
    let antes = "", vista = null;
    pintarTodo = () => {
      if (!pieza || !texto.isConnected) return; const lleva = paso + "|" + pieza.hecha + entiende; if (lleva !== antes) { vistas = new Set(); antes = lleva; }
      const [t, q] = entiende ? ["Entiende", "Toca cualquier palabra para saber qué significa aquí."] : pieza.hecha ? ["Listo", "Hiciste los tres pasos. Repítela mañana a un ritmo más natural o elige otra."] : PASOS[paso], foco = [...mando.querySelectorAll("button")].indexOf(document.activeElement);
      const titulo = pieza.h && (entiende ? partida(pieza.h, Pinyin.deFrase(pieza.h, pieza.p.split(" ")), pieza.w, -1) : pieza.h), a = (n, x) => boton(n, () => { parar(); if (x < 0) entiende = true; else { entiende = false; paso = x; } en = 0; tocada = null; pieza.hecha = false; pintarTodo(); }, "", { "aria-pressed": String(!pieza.hecha && (entiende ? x < 0 : x === paso)) });
      cab.replaceChildren(...[pieza.h ? el("h1", { lang: "zh", clase: "han" }, titulo) : el("h1", {}, pieza.es), entiende && tocada && tocada[0] === -1 ? significado(pieza.w[tocada[1]]) : null, pieza.h ? el("p", {}, pieza.es, pieza.autor ? el("span", { clase: "suave" }, " · " + pieza.autor) : null) : null, entiende && pieza.nota ? el("p", {}, pieza.nota) : null,
        el("div", { clase: "fila pasos-s", role: "group", "aria-label": "Paso" }, pieza.w ? a("Entiende", -1) : null, PASOS.map(([x], i) => a(x, i))), el("p", { role: "status" }, el("b", {}, t + ". "), q), !entiende && !pieza.hecha && paso < 2 && fl.length ? el("p", { clase: "chico suave" }, "Subrayado, lo que más se te escapa al hablar: " + enLista(fl) + ".") : null].filter(Boolean));
      texto.className = entiende ? "entiende" : "sombra " + pieza.tipo; texto.replaceChildren(...pieza.lineas.map(entiende ? frase : verso)); extra.hidden = entiende; saber.hidden = !entiende && !pieza.hecha;
      mando.replaceChildren(...(entiende ? [el("div", { clase: "fila" }, boton("Ya lo entiendo: a escuchar", () => { parar(); entiende = false; tocada = null; paso = en = 0; tocar(0); }, "crece fuerte"))] : [el("div", { clase: "fila tres" }, boton("Repetir línea", () => { bucle = !bucle; pintarTodo(); }, "crece", { "aria-pressed": String(bucle) }), boton(sonando ? "Parar" : en ? "Seguir" : "Empezar", () => { if (sonando) { parar(); pintarTodo(); } else { if (pieza.hecha) { pieza.hecha = false; } tocar(en); } }, "crece fuerte")), pieza.hecha && !sonando ? el("div", { clase: "fila" }, Formas.seguir()) : ""]));
      const ex = document.querySelector(".explica-s"); if (ex && tocada !== vista) ex.scrollIntoView({ block: "nearest" }); vista = tocada;
      if (foco >= 0) mando.querySelectorAll("button")[foco]?.focus();
      const va = texto.children[en]; if (sonando && va) { const r = va.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 170) va.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    };
    extra.append(ajuste("s-ritmo", "Ritmo de la voz", RITMOS, "ritmo"), ajuste("s-guia", "Volumen de la voz al repetir", GUIA, "guia"), casilla("Mostrar pinyin", "pinyin"), casilla("Mostrar traducción", "trad"), pieza.nota && !pieza.w ? el("p", { clase: "suave" }, pieza.nota) : "");
    if (pieza.cultura) saber.append(el("section", { clase: "bloque cultura" }, el("h2", {}, "Lo que un chino sabe de este texto"), el("p", {}, pieza.cultura.texto), el("p", { clase: "chico suave" }, "Fuente: " + pieza.cultura.fuente + ".")));
    pintar(el("div", { clase: "cuerpo" }, boton("Elegir otra", () => { cerrar(); ver("sombra"); }, "liga"), cab, texto, saber, mando, extra)); pintarTodo(); scrollTo(0, 0);
  }
  return { pagina, cargar, mias, flojos, paraMi, cerrar, get activa() { return !!pieza; }, get estado() { return { en, paso, sonando, bucle, entiende, hecha: !!(pieza && pieza.hecha) }; }, audio };
})();
