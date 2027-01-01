// Carteles: leer un letrero con su letra de calle, que no es la de las tarjetas. Reconocer 出口 en letra de libro no asegura reconocerlo en un panel o escrito con pincel.
// Dos preguntas: qué dice este letrero, y cuál de estos cuatro buscas. Los tres falsos son los que de verdad se confunden (datos/carteles.json, «con»).
// Lleva su propio calendario corto, por letrero, en e.carteles: { hanzi: [paso, cuándo vuelve, última vez, bien, mal] }. No toca los puntos ni las fechas de ninguna palabra.
"use strict";
const Carteles = (() => {
  const N = Nucleo, DIA = 86400000, DIAS = [0, 1, 3, 8, 21, 60], TANDA = 10, NUEVOS = 6, FIRME = 3;
  const PINTADOS = ["", "pincel", "rotulo"]; // las tiendas y los menús cambian de letra de una vez a otra: así se aprende el carácter y no el dibujo
  let datos = null, pide = null, tanda = null;
  const cargar = () => pide || (pide = fetch("datos/carteles.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => (datos = d.letreros)).catch((x) => { pide = null; throw x; }));
  const est = () => N.e.carteles || (N.e.carteles = {}), de = (h) => datos.find((x) => x.h === h);
  const mezcla = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sabida = (x) => { const w = N.e.palabras[x.h + "|" + x.p]; return !!w && N.empezada(w); };

  // Primero lo que ya toca, luego hasta seis nuevos, o diez el primer día (antes los de palabras que ya estudia: lo nuevo es solo la letra) y, si falta, lo que antes vuelve.
  function elegir(ahora = Date.now()) {
    const s = est(), vistos = datos.filter((x) => s[x.h]).sort((a, b) => s[a.h][1] - s[b.h][1]), toca = vistos.filter((x) => s[x.h][1] <= ahora).slice(0, TANDA);
    const sin = datos.filter((x) => !s[x.h]), nuevos = [...sin.filter(sabida), ...sin.filter((x) => !sabida(x))].slice(0, Math.min(vistos.length < TANDA ? TANDA : NUEVOS, TANDA - toca.length));
    const luego = vistos.filter((x) => s[x.h][1] > ahora).slice(0, TANDA - toca.length - nuevos.length);
    return mezcla([...toca, ...nuevos, ...luego]);
  }
  function anotar(x, bien, clase, segundos, repite, ahora = Date.now(), eligio = null) {
    const s = est(), v = s[x.h] || [0, 0, 0, 0, 0];
    // Practicado antes de tiempo o repetido en la misma tanda no lo aleja más: acertar algo recién visto prueba poco.
    const paso = !bien ? 0 : repite ? Math.max(1, v[0]) : v[1] > ahora ? v[0] : Math.min(DIAS.length - 1, v[0] + 1), vuelve = bien && v[1] > ahora && !repite ? v[1] : ahora + (paso ? DIAS[paso] * DIA - DIA / 4 : 0);
    s[x.h] = [paso, vuelve, ahora, v[3] + (bien ? 1 : 0), v[4] + (bien ? 0 : 1)]; N.guardar({});
    Diario.apuntar([ahora, "~cartel", null, segundos, null, "~", null, null, null, { id: x.h, bien: bien ? 1 : 0, c: clase, ...(eligio ? { x: eligio } : {}), ...(repite ? { re: 1 } : {}) }]);
  }

  // ---------- El letrero ----------
  const FLECHA = { guia: "→", salida: "→" };
  function letrero(x, { chico = false, letra, como = x.tipo } = {}) { // como: aspecto prestado, para que los cuatro de una pregunta sean iguales y decida el carácter
    const flecha = !chico && FLECHA[como];
    const cual = letra !== undefined ? letra : ["tienda", "menu", "rebaja"].includes(x.tipo) && como === x.tipo ? PINTADOS[((est()[x.h] || [0, 0, 0, 0, 0]).slice(3).reduce((a, b) => a + b, 0) + x.h.codePointAt(0)) % 3] : "";
    return el("span", { clase: "letrero " + como + (cual ? " " + cual : "") + (chico ? " chico-l" : ""), estilo: "--n:" + Math.max(2, [...x.h].length + (flecha ? 1.5 : 0)) }, el("span", { clase: "placa" }, el("span", { lang: "zh" }, x.h), flecha ? el("i", { "aria-hidden": "true" }, flecha) : null));
  }
  // Tres falsos: los que se confunden y, si alguno dice lo mismo que el bueno (洗手间 y 卫生间), otro cualquiera del mismo aspecto. «no»: los que serían otra respuesta cierta.
  function falsos(x) {
    const fuera = new Set([x.es]), out = [], pon = (y) => { if (y && y !== x && out.length < 3 && !fuera.has(y.es) && !(x.no || []).includes(y.h)) { fuera.add(y.es); out.push(y); } };
    x.con.map(de).forEach(pon); mezcla(datos.filter((y) => y.tipo === x.tipo)).forEach(pon); mezcla(datos).forEach(pon); return out;
  }
  const pinyin = (x) => { const s = x.p.split(" "), t = Pinyin.hablado(x.h, x.p); return el("p", { clase: "pinyin", lang: "zh-Latn" }, s.flatMap((y, i) => [i ? " " : "", el("span", { clase: claseTono(Pinyin.silaba(y).tono, t[i]) }, y)])); };

  // ---------- Pantallas ----------
  function pagina({ ver }) {
    tanda = null; const caja = el("div", { clase: "bloque" }, el("p", { clase: "suave" }, "Abriendo…"));
    pintar(el("div", { clase: "cuerpo" }, boton("Volver a Hoy", () => ver("hoy"), "liga"), el("div", { clase: "bloque", estilo: "gap:6px" }, el("h1", {}, "Carteles"), el("p", { clase: "suave" }, "Los caracteres con la letra de la calle: paneles, puertas y tiendas.")), caja));
    Promise.all([cargar(), Voz.listo]).then(() => {
      if (!caja.isConnected) return; const s = est(), ahora = Date.now(), vistos = datos.filter((x) => s[x.h]), firmes = vistos.filter((x) => s[x.h][0] >= FIRME), toca = vistos.filter((x) => s[x.h][1] <= ahora).length;
      const album = (t, xs) => xs.length ? el("section", { clase: "bloque" }, el("h2", {}, t), el("ul", { clase: "album" }, xs.map((x) => el("li", {}, letrero(x, { chico: true, letra: "" }), el("span", {}, x.es))))) : null;
      caja.replaceChildren(...[el("p", {}, vistos.length ? el("b", {}, firmes.length + " de " + datos.length) : el("b", {}, datos.length + " letreros"), vistos.length ? " letreros ya los lees sin dudar." + (toca ? " Hoy " + (toca === 1 ? "vuelve 1." : "vuelven " + toca + ".") : "") : ". Intenta leerlos aunque no los conozcas."),
        boton("Leer " + TANDA + " letreros", () => empezar(ver), "fuerte"),
        album("Los que se te resisten", vistos.filter((x) => !s[x.h][0])), album("En camino", vistos.filter((x) => s[x.h][0] && s[x.h][0] < FIRME)), album("Los que ya lees", firmes)].filter(Boolean));
    }).catch(() => { if (caja.isConnected) caja.replaceChildren(el("p", {}, "No pude abrir los letreros. Revisa la conexión y vuelve a entrar.")); });
  }
  function empezar(ver) { tanda = { cola: elegir().map((x) => ({ x })), van: 0, bien: 0, falladas: [], total: 0, ver }; tanda.total = tanda.cola.length; pregunta(); }
  function pregunta() {
    Voz.callar(); const t = tanda; if (!t) return; if (!t.cola.length) return cierre();
    const { x, repite } = t.cola.shift(), v = est()[x.h], busca = !!v && v[0] > 0 && !repite && v[3] % 2 === 1, ops = mezcla([x, ...falsos(x)]), desde = Date.now(); let lista = false;
    const cuerpo = el("div", { clase: "bloque cartel" }), pie = el("div", { clase: "abajo" });
    const responder = (y) => {
      if (lista) return; lista = true; const bien = y === x, seg = Math.min(60, Math.round((Date.now() - desde) / 1000));
      anotar(x, bien, busca ? "b" : "d", seg, !!repite, Date.now(), !bien && y ? y.h : null); if (!repite) { t.van++; if (bien) t.bien++; else { t.falladas.push(x); t.cola.push({ x, repite: true }); } }
      const oir = Voz.tiene(x.h, x.p) ? boton("Oír", () => Voz.decir(x.h, x.p).catch(() => avisar("No pude reproducir el audio."))) : null, sigue = boton("Seguir", pregunta, "fuerte");
      cuerpo.replaceChildren(...[el("p", { clase: "veredicto " + (bien ? "si" : "no"), role: "status" }, bien ? "Bien leído" : y ? "Ese no era" : v || repite ? "Este se te fue" : "Este es nuevo para ti"), letrero(x), el("p", { clase: "sentido" }, x.es),
        el("div", { clase: "libro" }, el("span", { clase: "han", lang: "zh" }, x.h), el("div", {}, pinyin(x), el("p", { clase: "chico suave" }, "Así se ve en tus tarjetas"))), x.nota ? el("p", {}, x.nota) : null,
        !bien && y ? el("div", { clase: "libro" }, letrero(y, { chico: true }), el("p", {}, "Elegiste «" + y.es + "».")) : null].filter(Boolean));
      pie.replaceChildren(...[oir, sigue].filter(Boolean)); sigue.focus({ preventScroll: true }); if (oir) Voz.decir(x.h, x.p).catch(() => {});
    };
    if (busca) cuerpo.append(el("p", { clase: "rotulo" }, "Buscas"), el("h1", { clase: "busca" }, x.es), el("div", { clase: "cuatro" }, ops.map((y, i) => el("button", { type: "button", clase: "placa-b", "data-n": i + 1, al: () => responder(y) }, letrero(y, { chico: true, como: x.tipo, letra: "" })))));
    else { cuerpo.append(el("p", { clase: "rotulo" }, "¿Qué dice?"), letrero(x)); pie.append(...ops.map((y, i) => boton(y.es, () => responder(y), "op-c", { "data-n": i + 1 }))); }
    pie.append(boton("No lo sé", () => responder(null), "liga"));
    const n = Math.min(t.total, t.van + (repite ? 0 : 1));
    pintar(el("div", { clase: "cuerpo tanda-c", tabindex: "-1" }, el("div", { clase: "fila" }, boton("Salir", () => { Voz.callar(); t.ver("carteles"); }, "liga"), el("span", { clase: "suave", estilo: "margin-inline-start:auto" }, repite ? "Otra vez, los que fallaste" : n + " de " + t.total)), cuerpo, pie)); scrollTo(0, 0);
  }
  function cierre() {
    const t = tanda, mal = t.falladas, sigue = Formas.seguir(); tanda = null; Formas.hecha("carteles");
    pintar(el("div", { clase: "cuerpo" }, el("h1", {}, "Leíste " + t.bien + " de " + t.total), mal.length ? el("section", { clase: "bloque" }, el("p", {}, "Estos vuelven pronto. Antes de seguir, cúbrelos y di qué significa cada uno:"), el("ul", { clase: "album" }, mal.map((x) => el("li", {}, letrero(x, { chico: true }), el("span", {}, x.es))))) : el("p", {}, "Todos a la primera."),
      el("div", { clase: "fila" }, sigue, boton("Otros " + TANDA, () => empezar(t.ver), "crece" + (sigue ? "" : " fuerte")), boton("Terminar", () => t.ver("carteles"), "crece")))); scrollTo(0, 0);
  }
  addEventListener("keydown", (ev) => { if (!tanda || ev.ctrlKey || ev.metaKey || ev.altKey || !/^[1-4]$/.test(ev.key)) return; const b = document.querySelector('#vista [data-n="' + ev.key + '"]'); if (b) { ev.preventDefault(); b.click(); } });
  const cerrar = () => { tanda = null; Voz.callar(); };
  return { pagina, cargar, cerrar, elegir, anotar, falsos, letrero, get activa() { return !!tanda; }, get lista() { return datos; } };
})();
