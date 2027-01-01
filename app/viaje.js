// El viaje: entender números, precios y horas (n), entender cómo llegar (o), sus exámenes y la línea de metro con las banderas.
// Son habilidades, no palabras: la frase casi nunca se repite, así que no hay calendario por tarjeta. Qué nivel toca y cuándo lo decide nucleo.js.
"use strict";
const Viaje = (() => {
  const N = Nucleo, U = Practica.util, T = U.teclas;
  const seg = () => (Date.now() - U.desde()) / 1000;
  const zh = (t) => el("span", { clase: "han", lang: "zh" }, t);
  const sinSignos = (p) => p.replace(/èr(?=[\s.]|$)/g, (m, i) => p.slice(0, i).endsWith("zh") ? "è-r" : m).replace(/[.,;:!?。，？！]/g, "").trim().split(/\s+/);
  const veredicto = (ok, t) => el("p", { clase: "veredicto " + (ok ? "si" : "no"), role: "status" }, t);
  // Frase con el pinyin encima. p viene por palabras, con guion entre sílabas.
  function conPinyin(texto, p) {
    const s = Pinyin.deFrase(texto, sinSignos(p)), linea = el("p", { clase: "frase con-pinyin", lang: "zh" }); let k = 0, grupo = null;
    if (!s) return el("div", {}, el("p", { clase: "frase", lang: "zh" }, texto), el("p", { clase: "suave" }, p));
    for (const c of texto) {
      const x = /\p{Script=Han}/u.test(c) ? s[k++] : null; if (x && x.inicio) linea.append(grupo = el("span", { clase: "voz" }));
      (x ? grupo || linea : linea).append(x ? el("ruby", {}, c, el("rt", { lang: "zh-Latn", clase: claseTono(x.tono, x.suena), title: avisoTono(x.tono, x.suena) }, x.s)) : c);
    }
    return linea;
  }
  const noSuena = (x) => { if (x && x.name !== "NotAllowedError" && x.name !== "AbortError") avisar("No se pudo cargar la voz. Revisa la conexión y toca de nuevo."); };
  // Botón grande de oír que cuenta las escuchas hasta responder. La cuenta importa: en la calle se oye una vez.
  function oidor(tocar, rotulo) {
    const o = { veces: 0, sonar(lento) { o.veces++; Practica.oida(); return tocar(lento).catch(noSuena); } };
    const b = boton("", () => o.sonar(false), "oir media", { "aria-label": rotulo }); b.innerHTML = SONIDO;
    o.nodo = el("div", { clase: "fila", estilo: "justify-content:center;gap:16px" }, b, boton("Más lento", () => o.sonar(true))); return o;
  }

  // ---------- Números, precios y horas ----------
  // La primera vez en cada nivel: tres frases de muestra, con lo que significan, antes de preguntar. No salen de lo que falta por oír en el examen.
  const estrena = (x, est) => x.examen === undefined && !x.vista && !((est || {}).u || {})[x.u.nivel];
  function presentar(x, rotulo, texto, filas, sigue) {
    x.vista = true; const va = () => { Voz.callar(); U.presentado(); sigue(); };
    U.poner([el("p", { clase: "rotulo" }, rotulo), el("p", {}, texto), el("ul", { clase: "trechos" }, filas.map((f) => el("li", {}, el("div", {}, conPinyin(f.hanzi, f.pinyin), el("p", { clase: "suave" }, f.es)), boton("Oír", () => Voz.decirClave(f.audio).catch(noSuena)))))], [boton("Ya las vi: pregúntame", va, "fuerte")]);
    U.soltar({ Enter: va, " ": va });
  }
  const NIVEL_N = { 1: ["Precios redondos, horas en punto y números de habitación.", "precio hora cifras"], 2: ["Subiste: ahora llegan precios con decimales, horas con minutos y fechas.", "precio hora fecha"], 3: ["Último nivel: miles, teléfonos y descuentos, que en chino dicen lo que pagas y no lo que ahorras.", "precio cifras descuento"] };
  const MUESTRA = { precio: ",", hora: ":", fecha: "/" }, EJEMPLO = { precio: "", hora: "horas : minutos", fecha: "día / mes" };
  function verNumero(x) {
    const q = x.examen === undefined ? N.numero(x.u.nivel) : Numeros.examen(x.examen); if (!q) return U.pasar(x, null);
    if (estrena(x, N.e.numeros)) {
      const [que, tipos] = NIVEL_N[x.u.nivel], tres = tipos.split(" ").map((t) => { const i = NUMEROS.practica.findIndex((y, i) => y.nivel === x.u.nivel && y.tipo === t && "n~" + i !== q.id); return i < 0 ? null : Numeros.repetir("n~" + i); }).filter(Boolean);
      return presentar(x, "Números, nivel " + x.u.nivel, que + " Así suenan:", tres, () => verNumero(x));
    }
    const o = oidor((lento) => Voz.decirClave(q.audio, lento), "Oír otra vez"), clase = q.pide.clase, signo = MUESTRA[clase], pantalla = el("output", { clase: "cifra-escrita", "aria-live": "polite" });
    let escrito = "", listo = false, reloj = 0;
    // Se califica sola al completar la cifra, con un respiro para corregir una tecla. Lo escrito a medias espera: oír el resto toma tiempo.
    // En el examen no: ahí decide quien responde, sin la pista de que ya está completa.
    const sola = () => { clearTimeout(reloj); if (x.examen !== undefined || listo) return; const b = Numeros.basta(q.id, escrito); if (b !== "falta") reloj = setTimeout(() => { if (U.actual() === x && pantalla.isConnected) responder(); }, b === "si" ? 550 : 1100); };
    const pinta = () => { pantalla.textContent = escrito || "·"; pantalla.classList.toggle("vacia", !escrito); comprobar.disabled = !/\d/.test(escrito); };
    const pon = (c) => { if (listo || escrito.length >= 12 || (c === signo && (!escrito || escrito.includes(signo)))) return; escrito += c; pinta(); sola(); };
    const quita = () => { escrito = escrito.slice(0, -1); pinta(); sola(); };
    // «No lo sé»: cuenta como fallo, sin inventar una cifra que luego parezca una confusión.
    const responder = (nose = false) => {
      if (listo || (!nose && !/\d/.test(escrito))) return; listo = true; clearTimeout(reloj);
      const t = seg(), r = nose ? { bien: false, falla: null } : Numeros.corrige(q.id, escrito), veces = Math.max(1, o.veces); Voz.callar();
      const sigue = () => { N.numeroHecho(q, { bien: r.bien, escuchas: veces, falla: r.falla, nose }, seg()); U.pasar(x, r.bien); };
      U.senalar({ r: +t.toFixed(1) }); U.soltar({ Enter: sigue, " ": sigue, r: () => Voz.decirClave(q.audio).catch(noSuena) }); U.pendiente(sigue);
      U.poner([veredicto(r.bien, r.bien ? (veces > 1 ? "Bien, a la " + (veces === 2 ? "segunda" : veces === 3 ? "tercera" : veces + ".ª") + " escucha" : "Bien, a la primera") : "Era " + mostrar(clase, q.respuesta)), r.bien || nose ? null : el("p", { clase: "suave" }, "Escribiste " + escrito + "."),
        r.falla ? el("p", { clase: "idea" }, r.falla.es) : null, conPinyin(q.hanzi, q.pinyin), el("p", { clase: "sentido" }, q.es), el("div", { clase: "fila", estilo: "justify-content:center" }, boton("Oír", () => Voz.decirClave(q.audio).catch(noSuena)), boton("Más lento", () => Voz.decirClave(q.audio, true).catch(noSuena)))], [boton("Seguir", sigue, "fuerte")]);
    };
    const comprobar = boton("Comprobar", () => responder(), "fuerte"), teclas = [..."123456789"].map((c) => boton(c, (ev) => { if (ev.detail) ev.currentTarget.blur(); pon(c); }));
    teclas.push(signo ? boton(signo, () => pon(signo), "", { "aria-label": clase === "precio" ? "coma" : clase === "hora" ? "dos puntos" : "barra" }) : el("span"), boton("0", (ev) => { if (ev.detail) ev.currentTarget.blur(); pon("0"); }), boton("⌫", quita, "", { "aria-label": "Borrar" }));
    U.poner([x.examen === undefined ? null : el("p", { clase: "rotulo" }, "Examen: se responde una sola vez"), el("p", { clase: "suave" }, q.situacion), o.nodo, el("p", { clase: "sentido" }, q.pide.etiqueta), pantalla, EJEMPLO[clase] ? el("p", { clase: "chico suave" }, EJEMPLO[clase]) : null, el("div", { clase: "teclado" }, teclas)], [comprobar, boton("No lo sé", () => responder(true))]);
    U.soltar({ Enter: () => responder(), Backspace: quita, r: () => o.sonar(false) }); for (const c of "0123456789") T[c] = () => pon(c); if (signo) for (const c of clase === "precio" ? ",." : signo) T[c] = () => pon(signo);
    pinta(); o.sonar(false);
  }
  const mostrar = (clase, r) => clase === "precio" ? r.replace(".", ",") + " yuanes" : r;

  // ---------- Entender cómo llegar ----------
  const SVG = "http://www.w3.org/2000/svg", s = (t, a = {}, ...h) => { const n = document.createElementNS(SVG, t); for (const k in a) n.setAttribute(k, a[k]); n.append(...h); return n; };
  function mapa(q, alTocar) {
    const { ancho, alto, callesX, callesY, sale, semaforos, lugares } = q.mapa, E = 100, C = 9; // E: una cuadra; C: media calle
    const dib = s("svg", { viewBox: `0 0 ${ancho * E} ${alto * E}`, "aria-hidden": "true" }), xs = [0, ...callesX, ancho], ys = [0, ...callesY, alto];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) dib.append(s("rect", { class: "cuadra", x: xs[i] * E + (i ? C : 0), y: ys[j] * E + (j ? C : 0), width: (xs[i + 1] - xs[i]) * E - (i ? C : 0) - (i + 2 < xs.length ? C : 0), height: (ys[j + 1] - ys[j]) * E - (j ? C : 0) - (j + 2 < ys.length ? C : 0), rx: 5 }));
    for (const l of semaforos) dib.append(s("g", { transform: `translate(${l.x * E} ${l.y * E})` }, s("rect", { class: "poste", x: -5.5, y: -14, width: 11, height: 28, rx: 4 }), ...[["#ff5a4a", -8.5], ["#ffc93c", 0], ["#4cd07d", 8.5]].map(([f, y]) => s("circle", { fill: f, cx: 0, cy: y, r: 3.3 }))));
    const camino = s("polyline", { class: "camino", points: q.camino.map((p) => p.x * E + "," + p.y * E).join(" ") }); dib.append(camino);
    const desvio = s("circle", { class: "desvio", r: 19, visibility: "hidden" }); dib.append(desvio);
    dib.append(s("g", { transform: `translate(${sale.x * E} ${sale.y * E}) rotate(${sale.rumbo})` }, s("circle", { class: "salida", r: 15 }), s("path", { class: "flecha", d: "M0 -10 L7.500 7 L0 3 L-7.500 7 Z" })));
    const caja = el("div", { clase: "mapa", estilo: `--a:${ancho};--b:${alto}` }), pos = (p) => `left:${p.x / ancho * 100}%;top:${p.y / alto * 100}%`; caja.append(dib);
    lugares.forEach((l) => caja.append(el("span", { clase: "lugar", estilo: pos(l), role: "img", "aria-label": l.es }, l.emoji)));
    const sitios = q.opciones.map((op) => { const b = boton(el("i"), () => alTocar(op), "sitio", { "aria-label": "Es aquí: " + op.es, estilo: pos(op) }); caja.append(b); return [op, b]; });
    // dicha: el sitio que tocó, o null si dijo «No lo sé».
    caja.resolver = (dicha) => { caja.classList.add("resuelto"); if (dicha && dicha.desvio) { desvio.setAttribute("cx", dicha.desvio.x * E); desvio.setAttribute("cy", dicha.desvio.y * E); desvio.setAttribute("visibility", "visible"); } for (const [op, b] of sitios) { b.disabled = true; b.classList.add(op.bien ? "si" : op === dicha ? "no" : "otro"); b.firstChild.textContent = op.bien ? "✓" : op === dicha ? "✗" : ""; } };
    return caja;
  }
  const leyenda = (q) => el("p", { clase: "chico suave leyenda" }, q.mapa.lugares.filter((l, i, a) => a.findIndex((x) => x.hanzi === l.hanzi) === i).map((l) => el("span", {}, l.emoji + " " + l.es + (q.mapa.lugares.filter((x) => x.hanzi === l.hanzi).length > 1 ? " (hay dos)" : ""))));
  function verRuta(x) {
    const q = x.examen === undefined ? N.ruta(x.u.nivel) : Rutas.examen(x.examen); if (!q) return U.pasar(x, null);
    if (estrena(x, N.e.rutas)) return presentar(x, "Cómo llegar, nivel " + x.u.nivel, "Oirás un camino con frases como estas y tocarás en el mapa a dónde lleva.", (N.ruta(x.u.nivel) || q).piezas.slice(0, 4), () => verRuta(x));
    const o = oidor((lento) => Voz.serie(q.piezas.map((p) => [p.audio, p.pausa]), lento), "Oír otra vez la explicación"); let listo = false;
    const responder = (op) => {
      if (listo) return; listo = true;
      const t = seg(), veces = Math.max(1, o.veces); Voz.callar(); plano.resolver(op); const bien = !!(op && op.bien), falla = op && op.falla;
      const sigue = () => { N.rutaHecha(q, { bien, escuchas: veces, falla, nose: !op }, seg()); U.pasar(x, bien); };
      U.senalar({ r: +t.toFixed(1) }); U.soltar({ Enter: sigue, " ": sigue }); U.pendiente(sigue);
      const mala = falla && falla.pieza, repetido = op && op.doble;
      U.poner([veredicto(bien, bien ? (veces > 1 ? "Llegaste, tras " + veces + " escuchas" : "Llegaste a la primera") : op ? "No era ahí" : "Queda donde está la marca verde"), plano,
        repetido ? el("p", { clase: "idea" }, "Hay dos lugares iguales y la ruta termina junto al otro. " + (mala ? "Te separaste en el círculo rojo: vuelve a oír la parte marcada." : "Oye cada parte y síguela con el dedo sobre la línea.")) : mala ? el("p", { clase: "idea" }, "Tu punto encaja con todo menos con la parte marcada." + (op.desvio ? " Te separaste en el círculo rojo." : "")) : bien ? null : el("p", { clase: "idea" }, "Oye cada parte y síguela con el dedo sobre la línea."),
        el("ul", { clase: "trechos" }, q.piezas.map((p) => el("li", { clase: p.id === mala ? "mal" : "" }, el("div", {}, conPinyin(p.hanzi, p.pinyin), el("p", { clase: "suave" }, p.es)), boton("Oír", () => Voz.decirClave(p.audio).catch(noSuena)))))], [boton("Seguir", sigue, "fuerte")]);
    }, plano = mapa(q, responder);
    U.poner([el("p", { clase: "rotulo" }, x.examen === undefined ? "¿Dónde queda? Toca un punto" : "Examen: se responde una sola vez. Toca un punto"), o.nodo, plano, leyenda(q)], [boton("No lo sé", () => responder(null))]);
    U.soltar({ r: () => o.sonar(false) }); o.sonar(false);
  }
  Practica.registrar("n", verNumero, () => "números y precios"); Practica.registrar("o", verRuta, () => "cómo llegar");

  // ---------- Tandas aparte: practicar lo que se quiera y los exámenes ----------
  const hayNumeros = () => typeof Numeros !== "undefined" && !!N.numero && Numeros.tieneVoz(Voz.indice || {}), hayRutas = () => typeof Rutas !== "undefined" && !!N.ruta && Rutas.tieneVoz(Voz.indice || {});
  const TANDA = 10;
  function tandaNumeros() { const n = Math.max(1, N.nivelNumero()); Practica.empezar({ suelta: Array.from({ length: TANDA }, (_, i) => { const v = n > 1 && i % 4 === 3 ? 1 + i % (n - 1) : n; return { k: "n~" + v, dim: "n", u: { nivel: v } }; }) }); }
  function tandaRutas() { const n = N.nivelRuta(); Practica.empezar({ suelta: Array.from({ length: 6 }, () => ({ k: "o~" + n, dim: "o", u: { nivel: n } })) }); }
  function examenes() {
    const filas = [[hayNumeros, () => N.examenNumeros(), "n", "Números, precios y horas"], [hayRutas, () => N.examenRutas(), "o", "Entender cómo llegar"]].filter((f) => f[0]()).map(([, dame, dim, t]) => {
      const x = dame(); return el("div", { clase: "fila" }, el("p", { estilo: "flex:1 1 220px" }, el("b", {}, t), ": " + (x.hechas ? x.bien + " de " + x.hechas + " bien." : x.toca.length ? "listo para hacer." : "se abre cuando llegues al último nivel.") + (x.otra && !x.toca.length && x.hechas ? " La otra mitad, el " + new Date(x.otra).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }) + "." : "")),
        x.toca.length ? boton("Hacer " + x.toca.length, () => Practica.empezar({ suelta: x.toca.map((n) => ({ k: (dim === "n" ? "ne~" : "oe~") + n, dim, examen: n })) })) : null);
    });
    return filas.length ? el("section", { clase: "bloque" }, el("h2", {}, "Exámenes del viaje"), el("p", { clase: "suave" }, "Frases que nunca salen en la práctica."), filas) : null;
  }

  // ---------- La línea de metro ----------
  const EST = typeof ESTACIONES === "undefined" ? [] : ESTACIONES, TODAS = typeof BANDERAS === "undefined" ? [] : BANDERAS;
  // La bandera del oficio es de quien aprende para eso, o de quien no dijo para qué. Ya ganada, se queda.
  const banderas = () => { const m = (N.e.metas || {}).metas || [], van = N.e.linea || {}; return TODAS.filter((b) => !b.meta || !m.length || m.includes(b.meta) || van[b.hanzi]); };
  // Conocida: dejó de ser nueva, o la declaró. Una estación completa queda encendida aunque después olvide una palabra: e.linea guarda cuándo se encendió.
  function linea(ahora = Date.now()) {
    return N.foto(() => {
      const van = N.e.linea || {}, nuevas = [], sabe = (i) => { const w = N.e.palabras[i]; return !!w && N.empezada(w) && N.paso(w, ahora).pasada; };
      const mias = banderas(), est = EST.filter((x) => mias.some((b) => b.hanzi === x.bandera)).map((x) => { const ids = x.palabras.filter((i) => N.e.palabras[i]), si = ids.filter(sabe).length, ya = !!van[x.id] || (ids.length > 0 && si === ids.length); if (ya && !van[x.id]) nuevas.push([x.id, x]); return { x, ids, si, total: ids.length, ya, sabe }; });
      let suma = 0, total = 0;
      const ban = mias.map((b) => { const xs = est.filter((s) => s.x.bandera === b.hanzi); suma += xs.reduce((a, s) => a + (s.ya ? s.total : s.si), 0); total += xs.reduce((a, s) => a + s.total, 0); const ya = !!van[b.hanzi] || (total > 0 && suma >= total); if (ya && !van[b.hanzi]) nuevas.push([b.hanzi, b]); return { b, xs, si: suma, total, ya }; });
      const meta = ban.find((b) => !b.ya) || null, faltan = est.filter((s) => !s.ya && meta && s.x.bandera === meta.b.hanzi).sort((a, b) => (a.total - a.si) - (b.total - b.si) || a.x.hasta - b.x.hasta);
      return { est, ban, meta, proxima: faltan[0] || null, nuevas };
    });
  }
  // Se apunta al mirar: con la línea a la vista, encender es ganar.
  function encender(l) { if (!l.nuevas.length) return null; const v = N.e.linea || (N.e.linea = {}); for (const [k] of l.nuevas) v[k] = Date.now(); N.guardar({}); return l.nuevas.map((x) => x[1]); }
  const barra = (si, total, nombre) => el("div", { clase: "barra", role: "progressbar", "aria-label": nombre, "aria-valuenow": si, "aria-valuemax": total }, el("i", { estilo: "width:" + Math.round(si / Math.max(1, total) * 100) + "%" }));
  const fiesta = (xs) => xs && xs.length ? el("p", { clase: "nota fiesta", role: "status" }, xs.map((x) => x.es ? x.emoji + " Llegaste a " + x.hanzi + ", «" + x.es + "»." : x.emoji + " Se encendió «" + x.nombre + "».").join(" ")) : null;
  function enHoy(ver) {
    if (!EST.length) return null;
    const l = linea(), nuevas = encender(l), m = l.meta, p = l.proxima;
    return el("section", { clase: "bloque" }, el("h2", {}, m ? [m.b.emoji + " ", zh(m.b.hanzi), ": " + m.si + " de " + m.total] : [l.ban[l.ban.length - 1].b.emoji + " ", zh(l.ban[l.ban.length - 1].b.hanzi), ": línea completa"]), fiesta(nuevas), m ? barra(m.si, m.total, "Palabras conocidas para " + m.b.es) : null,
      p ? el("p", { clase: "suave" }, "Próxima parada: " + p.x.emoji + " " + p.x.nombre + ". Te " + (p.total - p.si === 1 ? "falta 1 palabra." : "faltan " + (p.total - p.si) + " palabras.")) : null, boton("Ver la línea del viaje", () => ver("linea")));
  }
  let abierta = "";
  function pagina({ ver, filaPalabra }) {
    const l = linea(), nuevas = encender(l);
    const parada = (s) => {
      const cuerpo = el("div", { clase: "bloque", hidden: abierta !== s.x.id }), llenar = () => {
        const ws = s.ids.map((i) => N.e.palabras[i]), faltan = ws.filter((w) => !s.sabe(w.id)), nuevasW = faltan.filter((w) => !N.empezada(w) && !w.pausa);
        cuerpo.replaceChildren(...[nuevasW.length ? boton(nuevasW.length === 1 ? "Que entre primero la que falta por empezar" : "Que entren primero las " + nuevasW.length + " que faltan por empezar", (ev) => { N.adelantarVarias(nuevasW.map((w) => w.id)); ev.currentTarget.disabled = true; ev.currentTarget.textContent = "Pasaron al frente de la fila"; }) : null,
          faltan.length ? el("ul", { clase: "lista" }, faltan.map(filaPalabra)) : null, faltan.length < ws.length ? el("p", { clase: "suave" }, "Ya conoces: ", zh(ws.filter((w) => s.sabe(w.id)).map((w) => w.h).join("、"))) : null].filter(Boolean));
      };
      if (!cuerpo.hidden) llenar();
      const b = el("button", { type: "button", clase: "abrir", "aria-expanded": String(!cuerpo.hidden), al: () => { cuerpo.hidden = !cuerpo.hidden; abierta = cuerpo.hidden ? "" : s.x.id; b.setAttribute("aria-expanded", String(!cuerpo.hidden)); if (!cuerpo.hidden) llenar(); } },
        el("span", { clase: "d" }, el("b", {}, s.x.emoji + " " + s.x.nombre), el("span", {}, pin(s.x.hanzi, s.x.pinyin), " ", zh(s.x.hanzi)), s.ya ? el("small", {}, "Encendida") : el("small", { clase: "suave" }, s.si + " de " + s.total)), s.ya ? null : barra(s.si, s.total, s.x.nombre));
      return el("li", { clase: s.ya ? "ya" : s === l.proxima ? "sigue" : "" }, b, cuerpo);
    };
    pintar(el("div", { clase: "cuerpo" }, boton("Volver a Hoy", () => ver("hoy"), "liga"), el("div", { clase: "bloque", estilo: "gap:6px" }, el("h1", {}, "La línea de tu viaje"), el("p", { clase: "suave" }, "Cada parada se enciende cuando conoces todas sus palabras.")), fiesta(nuevas),
      l.ban.map((b) => el("section", { clase: "bloque" }, el("ul", { clase: "linea" }, b.xs.map(parada)), el("div", { clase: "bandera" + (b.ya ? " ya" : "") }, el("span", { clase: "emoji", "aria-hidden": "true" }, b.b.emoji), el("div", {}, el("h2", {}, pin(b.b.hanzi, b.b.pinyin), " ", zh(b.b.hanzi)), el("p", {}, "«" + b.b.es + "», " + b.si + " de " + b.total + " palabras")), b.ya ? null : barra(b.si, b.total, b.b.es))))));
  }
  return { hayNumeros, hayRutas, tandaNumeros, tandaRutas, examenes, linea, encender, enHoy, pagina, mapa };
})();
