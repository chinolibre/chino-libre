// Sesión de práctica: una tarjeta por dimensión.
"use strict";
function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "clase") n.className = v; else if (k === "al") n.addEventListener("click", v); else if (k === "estilo") n.style.cssText = v; else if (k in n && k !== "list") n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
}
const boton = (texto, al, clase = "", extra = {}) => el("button", { type: "button", clase, al, ...extra }, texto);
const $ = (x) => document.getElementById(x);
const pintar = (...n) => $("vista").replaceChildren(...n.flat().filter(Boolean));
function avisar(t) { $("aviso").textContent = t || ""; $("aviso").hidden = !t; }
const cuantos = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
const enDias = (d) => d <= 1 ? "mañana" : d < 30 ? d + " días" : d < 365 ? cuantos(Math.round(d / 30), "mes", "meses") : (d / 365).toFixed(1).replace(".", ",").replace(",0", "") + (d < 545 ? " año" : " años");
const SONIDO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/></svg>';

const MICRO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>';
// Botón de solo dibujo: el nombre va dentro, fuera de la vista, para quien usa lector de pantalla.
const icono = (dibujo, nombre, al, clase = "") => { const b = boton(el("span", { clase: "solo" }, nombre), al, "ico " + clase, { title: nombre }); b.insertAdjacentHTML("afterbegin", dibujo); return b; };

function decir(w, despacio) {
  if (Practica.oida) Practica.oida();
  if (!Voz.tiene(w.h, w.p)) return;
  Voz.decir(w.h, w.p, despacio).catch((x) => { if (x.name !== "NotAllowedError" && x.name !== "AbortError") avisar("No se pudo cargar la voz. Revisa la conexión y toca de nuevo."); });
}
// «Decirla»: práctica libre con el juez, sin tocar el calendario. Más de dos sílabas se juzgan como frase: solo orienta.
function paraDecir(w) {
  if (!Empalme.dice || !Practica.habla) return null;
  const n = w.p.split(/\s+/).length, o = n > 2 ? Empalme.frase(w.h, [w.p.split(/\s+/).join("-")], "") : Empalme.objetivo(w.h, w.p);
  return Empalme.puedeDecir(o) ? { o, frase: n > 2 } : null;
}
// El pinyin con su voz al lado: oírla, oírla lento y decirla. Lo que abre «Decirla» sale debajo.
function sonido(w) {
  const suena = Voz.tiene(w.h, w.p), d = paraDecir(w), zona = el("div", { clase: "zona-decir menor", hidden: true });
  const abre = d && icono(MICRO, "Decirla", () => { abre.hidden = true; zona.hidden = false; Voz.callar(); Empalme.decir(zona, d.o, { frase: d.frase, libre: true }); });
  return [el("div", { clase: "con-voz" }, suena ? icono(SONIDO, "Oír", () => decir(w, false)) : null, pin(w.h, w.p, "p", "pinyin"), abre), suena ? boton("Oír más lento", () => decir(w, true), "liga lento") : null, d ? zona : null];
}
// p: con el pinyin, cada carácter toma el color de su tono. Va solo cuando la respuesta ya está a la vista.
const casillas = (h, p) => { const s = p ? p.split(/\s+/) : [], cs = [...h]; return el("div", { clase: "casillas", lang: "zh", estilo: "--n:" + Math.min(4, cs.length) }, cs.map((c, i) => el("span", { clase: s.length === cs.length ? "t" + Pinyin.silaba(s[i]).tono : "" }, c))); };
function frase(f, h, clase = "", i = f.indexOf(h)) {
  const p = el("p", { clase: "frase " + clase, lang: "zh" });
  if (i < 0) p.append(f); else p.append(f.slice(0, i), el("mark", {}, h), f.slice(i + h.length));
  return p;
}
// Pinyin con el color de cada tono. Si al hablar el tono cambia, el subrayado punteado lleva el color del que se oye.
const NOMBRE_TONO = ["neutro", "primer tono", "segundo tono", "tercer tono", "cuarto tono"];
const claseTono = (tono, suena) => "t" + tono + (suena !== tono ? " suena" + suena : "");
const avisoTono = (tono, suena) => suena !== tono ? "Aquí suena como " + NOMBRE_TONO[suena] : null;
function pin(h, p, tag = "span", clase = "") {
  const s = p.split(/\s+/), suena = Pinyin.hablado(h, p);
  return el(tag, { clase }, s.flatMap((x, k) => { const t = Pinyin.silaba(x).tono; return [k ? " " : null, el("span", { clase: claseTono(t, suena[k]), title: avisoTono(t, suena[k]) }, x)]; }));
}
// Frase de ejemplo con botón de pinyin. «en» es el lugar de la palabra, por si aparece más de una vez.
function ejemplo(f, w, clase = "", en = f.indexOf(w.h), sinDecir = false) {
  const caja = el("div", { clase: "ejemplo" }), zona = el("div", { clase: "zona-decir menor", hidden: true });
  const leida = FRASES[f], palabras = () => leida ? leida.split(" ") : Diccionario.filas.length ? Diccionario.leer(f, w) : null;
  caja.dibujar = () => {
    const ver = Nucleo.e.ajustes.pinyinFrase, lista = palabras(), s = lista && Pinyin.deFrase(f, lista);
    let linea;
    if (ver && s) {
      linea = el("p", { clase: "frase con-pinyin " + clase, lang: "zh" });
      let k = 0, grupo = null, pos = 0;
      for (const c of f) {
        const x = /\p{Script=Han}/u.test(c) ? s[k++] : null, propia = en >= 0 && pos >= en && pos < en + w.h.length;
        if (x && x.inicio) linea.append(grupo = el("span", { clase: "voz" }));
        const n = x ? el("ruby", {}, propia ? el("mark", {}, c) : c, el("rt", { lang: "zh-Latn", clase: claseTono(x.tono, x.suena), title: avisoTono(x.tono, x.suena) }, x.s)) : c;
        (grupo || linea).append(n); pos += c.length;
      }
    } else linea = frase(f, w.h, clase, en);
    const dicha = s && { h: f, p: s.map((x) => x.s).join(" ") };
    const o = !sinDecir && zona.hidden && s && Empalme.dice && Practica.habla ? Empalme.frase(f, lista) : null;
    caja.replaceChildren(...[linea,
      ver && !lista ? el("p", { clase: "chico suave" }, "Abriendo el diccionario…") : null,
      ver && s && !leida ? el("p", { clase: "chico suave" }, "Pinyin automático: puede fallar" + (s.some((x) => x.s === "?") ? "; el signo ? marca los que no conozco." : ".")) : null,
      el("div", { clase: "de-frase" },
        dicha && Voz.tiene(dicha.h, dicha.p) ? icono(SONIDO, "Oír la frase", () => decir(dicha, false)) : null,
        icono('<span aria-hidden="true" lang="zh-Latn">pīn</span>', ver ? "Ocultar pinyin de la frase" : "Ver pinyin de la frase", () => { Nucleo.ajustar("pinyinFrase", !ver); document.querySelectorAll(".ejemplo").forEach((n) => n.dibujar()); }, "ver-pinyin" + (ver ? " puesto" : "")),
        Empalme.puedeDecir(o) ? icono(MICRO, "Decir la frase", () => { zona.hidden = false; caja.dibujar(); Voz.callar(); Empalme.decir(zona, o, { frase: true, libre: true }); }) : null), zona].filter(Boolean));
  };
  caja.dibujar();
  if (!leida && !Diccionario.filas.length) Diccionario.cargar().then(caja.dibujar).catch(() => {});
  return caja;
}
// Parientes como nodos: el color deja ver de un vistazo qué tono los separa.
function listaVecinos(w, soloConfusos) {
  const v = Nucleo.vecinos(w).slice(0, 4).filter((x) => !soloConfusos || x.por !== "comparte carácter");
  return v.flatMap((x, i) => [i ? "; " : null, el("span", { clase: "han", lang: "zh" }, x.w.h), " ", pin(x.w.h, x.w.p), " (" + x.w.usos[0].es + ")" + (x.por === "se confunde por el significado" ? "" : ": " + x.por)]);
}
// 长 es cháng, «largo», y también zhǎng, «crecer». Si las dos lecturas son palabras del mazo, vale igual: cada una tiene su frase.
const otraLectura = (w) => { const o = typeof OTRA_LECTURA === "undefined" || !Object.hasOwn(OTRA_LECTURA, w.h) ? null : OTRA_LECTURA[w.h]; return o || Object.values(Nucleo.e.palabras).filter((v) => v.h === w.h && v.p !== w.p).map((v) => [v.p, v.usos[0].es])[0] || null; };
function notaLectura(w) { const o = otraLectura(w); return o && o[0] !== w.p ? el("p", { clase: "chico suave" }, "En otras palabras se lee ", pin(w.h, o[0]), ": " + o[1] + ".") : null; }
// Avisar de un error: el botón lo pone quien aloja la app, si tiene dónde guardarlo (en la web, web/reportar.js). En lo que escribió la persona no sale: es suyo. uso: el que está a la vista; sin él, todos.
function reporte(w, { uso = null, al = null } = {}) {
  if (!self.ReportarWeb || !w || !w.usos || w.mia || !Nucleo.preparada(w.h, w.p)) return null;
  const us = (uso ? [uso] : w.usos).filter((u) => !u.mio); if (!us.length) return null;
  return self.ReportarWeb.boton({ palabra: w.h, pinyin: w.p, al, frases: [...new Set(us.flatMap((u) => u.frases ? u.frases.map(([f]) => f.replace("□", w.h)) : [u.f]))] });
}
function notaVecinos(w) { const t = listaVecinos(w, true); return t.length ? el("p", { clase: "chico suave" }, "Ojo con: ", t, ".") : null; }

const Practica = (() => {
  let cola = [], total = 0, hechas = 0, fallos = [], aciertos = 0, vistas = 0, desde = 0, inicio = 0, activa = false, actual = null;
  let habla = null, cierre = null, segPlan = 0, anotada = true, seguido = false, sentada = 0, respiro = 0, nuevasAntes = [], tanda = null, ampliando = false, suelta = false, vueltas = new Map(); // vueltas: lo que había fallado la última vez y ahora salió; ampliando: eligió seguir con palabras nuevas sabiendo lo que cuestan
  const RESPIRO = 25 * 60000; // habla: respuesta a «¿puedes hablar?» mientras dure la sentada; cierre: la tarjeta fácil que termina el bloque
  const teclas = {}, dibujos = {}, nombres = {};
  const tarjeta = el("div", { clase: "tarjeta" }), abajo = el("div", { clase: "abajo" });
  // Señales del intento en curso, para el diario (ver diario.js). «fuera»: tiempo con la página tapada, que ensucia el de respuesta.
  let senal = {}, oidas = [], fuera = 0, tapada = 0, ausente = 0; // ausente: lo tapado en todo el bloque
  // El segundo toque de un doble toque caía en lo que se acaba de dibujar: calificaba sin haber leído la respuesta.
  const calma = (nodo, desde) => { nodo.addEventListener("click", (ev) => { if (ev.isTrusted && ev.detail && performance.now() - desde() < 300) { ev.stopPropagation(); ev.preventDefault(); } }, true); return nodo; };
  let cambio = 0; new MutationObserver(() => { cambio = performance.now(); }).observe(abajo, { childList: true }); calma(abajo, () => cambio);
  const senalar = (o) => { Object.assign(senal, o); };
  const destapar = () => { if (tapada) { fuera += Date.now() - tapada; ausente += Date.now() - tapada; tapada = 0; } };
  document.addEventListener("visibilitychange", () => { if (document.hidden) tapada = Date.now(); else destapar(); });
  // Segundos de esta tarjeta, sin los que la página estuvo tapada.
  const segundos = () => { destapar(); return Math.max(0, (Date.now() - desde - fuera) / 1000); };
  function senales(r, intentos) {
    destapar(); const o = oidas.filter((t) => t < desde + r * 1000 - 50).length, s = { r: +r.toFixed(1), ...senal };
    if (intentos > 1) s.i = intentos; if (o) s.o = o; if (fuera > 1000) s.f = Math.round(fuera / 1000);
    return s;
  }
  const soltar = (o) => { for (const k in teclas) delete teclas[k]; if (o) Object.assign(teclas, o); };
  const ident = (x) => x.w ? x.w.id : x.k;
  const compon = (h) => typeof Componentes === "undefined" ? null : Componentes.nodo(h);

  // Sin elegir duración: el bloque dura el piso. La única pregunta posible es si se puede hablar, y solo cuando hay tarjetas de voz.
  function empezar(o = {}) {
    if (!o.plan && !o.sigue && !o.otra) habla = null; // desde Hoy se pregunta otra vez: también se sale por el menú
    const p = o.plan || Sesion.plan(Date.now(), habla === null ? undefined : habla);
    if (!o.plan && !o.sigue) { seguido = !!o.seguido; sentada = respiro = Date.now(); nuevasAntes = null; tanda = { aciertos: 0, vistas: 0, fallos: [] }; vueltas.clear(); ampliando = !!o.ampliar; }
    if (o && typeof o.hablar === "boolean") habla = o.hablar;
    // Una tanda aparte (números, rutas, exámenes): trae sus tarjetas y no arma bloque.
    suelta = !!o.suelta;
    if (o.suelta) { habla = habla === true; cola = o.suelta.slice(); total = cola.length; hechas = 0; aciertos = 0; vistas = 0; fallos = []; deshacible = null; inicio = Date.now(); ausente = 0; activa = true; nuevasAntes = []; anotada = false; segPlan = p.piso; cierre = null; $("marco").hidden = true; return siguiente(); }
    if (p.hayHabla && habla === null) return preguntar();
    cola = Sesion.armar({ segundos: p.piso, hablar: habla !== false, ampliar: ampliando }, Date.now());
    if (Voz.falta) cola = cola.filter((x) => !"emno".includes(x.dim) && x.modo !== "oir"); // sin voces, una tarjeta de oído se calificaría sin haber oído nada
    if (!cola.length && o.plan) return; // venía encadenado: la pantalla final explica qué queda
    if (!cola.length) { const callado = habla === false && p.queda; habla = null; $("marco").hidden = false; Paginas.ver("hoy"); if (callado) avisar("Lo que queda ahora son tarjetas de pronunciación: vuelve cuando puedas hablar."); return; }
    total = cola.length + cola.filter((x) => x.dim === "nueva").length; hechas = 0; aciertos = 0; vistas = 0; fallos = []; deshacible = null;
    inicio = Date.now(); ausente = 0; activa = true; const van = Nucleo.enPaso().filter((x) => !x.pasada).map((x) => x.w); nuevasAntes = nuevasAntes ? [...new Set([...nuevasAntes, ...van])] : van; anotada = false; segPlan = p.piso;
    const u = cola[cola.length - 1]; cierre = u.carta ? u : null;
    if (habla !== false && cola.some(Sesion.habla)) Empalme.preparar();
    if (Nucleo.e.ajustes.caracter === "escribir" && Nucleo.escribe()) Partes.cargar().catch(() => {}); // sin sus datos se escribe sin preguntar
    $("marco").hidden = true; siguiente();
  }
  function preguntar() {
    const antes = Nucleo.e.ajustes.hablar !== false, nota = el("p", { clase: "suave", role: "status" });
    // El micrófono se pide aquí, antes del bloque: al permitirlo, la página puede recargarse y a mitad de un bloque se perdería el hilo.
    const si = async (v, ev) => {
      Nucleo.ajustar("hablar", v);
      if (!v) return empezar({ hablar: false, sigue: true });
      const b = ev.currentTarget; b.disabled = true; nota.textContent = "Abriendo el micrófono… Si la página se recarga al dar el permiso, toca «Empezar» otra vez.";
      try { await Empalme.permiso(); } catch (x) { if (b.isConnected) { b.disabled = false; nota.textContent = x.message; } return; }
      Empalme.preparar(); // dijo que puede hablar: el juez carga mientras ve las primeras palabras, no cuando ya le toca decirlas
      if (b.isConnected) empezar({ hablar: true, sigue: true });
    };
    $("marco").hidden = true;
    pintar(el("section", { clase: "sesion" }, el("div", { clase: "avance" }, boton("Salir", () => { $("marco").hidden = false; Paginas.ver("hoy"); }, "sale")),
      el("div", { clase: "tarjeta" }, el("h1", {}, "¿Puedes hablar ahora?"),
        Empalme.cerro ? el("p", { clase: "chico suave" }, "La última vez la página se cerró al encender el juez de pronunciación. Si vuelve a pasar, seguirás sin la parte hablada.") : null,
        Empalme.porBajar() ? el("p", { clase: "chico suave" }, "Esta vez se descargan unos " + Empalme.porBajar() + " MB. Mejor con wifi.") : null, nota),
      el("div", { clase: "abajo" }, boton("Sí", (ev) => si(true, ev), antes ? "fuerte" : ""), boton("Ahora no", (ev) => si(false, ev), antes ? "" : "fuerte"))));
  }
  // Cada bloque queda en el registro de sesiones, también si se abandona a medias.
  function cerrar() { if (anotada) return; anotada = true; destapar(); Sesion.anotar({ inicio, fin: Date.now() - ausente, tarjetas: hechas, aciertos, segundos: segPlan }); }
  function salir() {
    // Ya respondida y corregida, solo faltaba «Seguir»: se anota. Si no, el fallo se perdía y la próxima vez salía sabiendo la solución.
    if (pendiente && actual) { const f = pendiente; pendiente = null; saliendo = true; try { f(); } finally { saliendo = false; } }
    cerrar(); activa = false; habla = null; limpiar(); $("marco").hidden = false; Paginas.ver("hoy"); }
  // Otra pestaña guardó algo más nuevo: el bloque se cierra sin anotarlo encima.
  function soltarBloque() { anotada = true; activa = false; habla = null; limpiar(); $("marco").hidden = false; }
  function limpiar() { Voz.callar(); Empalme.desmontar(); soltar(); Nucleo.abandonar(); actual = pendiente = null; }
  function marco() {
    const b = el("i", { clase: deshacible && deshacible.vuelve ? "gana vuelve" : deshacible && deshacible.bien ? "gana" : "", estilo: "width:" + Math.round(hechas / total * 100) + "%" });
    pintar(el("section", { clase: "sesion" },
      el("div", { clase: "avance" }, boton("Salir", salir, "sale"), el("div", { clase: "barra", role: "progressbar", "aria-label": "Avance del bloque", "aria-valuenow": hechas, "aria-valuemax": total }, b),
        seguido ? el("span", { clase: "chico suave" }, cuantos(Math.round((Date.now() - sentada) / 60000), "minuto", "minutos")) : null,
        deshacible ? boton("Deshacer", deshacer) : null),
      deshacible && deshacible.vuelve ? el("p", { clase: "recupera", role: "status" }, letra(deshacible.item) ? [el("span", { clase: "han", lang: "zh" }, letra(deshacible.item)), " recuperada"] : "Recuperada") :
      actual.carta && actual.carta.v && !actual.repaso ? el("p", { clase: "rotulo", estilo: "text-align:center" }, "Confirmación " + (Nucleo.CONFIRMAR - actual.carta.v + 1) + " de " + Nucleo.CONFIRMAR) : null,
      actual.cierre ? el("p", { clase: "rotulo", estilo: "text-align:center" }, "Cierre de hoy") : actual.carta && actual.carta.q ? el("p", { clase: "rotulo", estilo: "text-align:center" }, "Falló la última vez") : actual.adelanto ? el("p", { clase: "rotulo", estilo: "text-align:center" }, "Repaso adelantado") : null,
      typeof Primeros === "undefined" ? null : Primeros.guia(actual), tarjeta, abajo));
  }
  // Lo que vuelve dentro del bloque entra antes de la tarjeta de cierre, para que el bloque siga terminando con una fácil.
  function alFinal(x) { const i = cierre ? cola.indexOf(cierre) : -1; if (i >= 0) cola.splice(i, 0, x); else cola.push(x); }
  const letra = (x) => x.w ? x.w.h : x.k.startsWith("c~") ? x.k.slice(2) : "";
  let deshacible = null, pendiente = null, saliendo = false;
  function deshacer() {
    if (!deshacible || !Nucleo.deshacer()) return false;
    const x = deshacible; deshacible = null;
    if (actual) cola.unshift(actual);
    const n = cola.length; cola = cola.filter((y) => !(y.repaso && y.k === x.item.k)); total -= n - cola.length;
    fallos = fallos.filter((y) => y !== x.item); if (x.bien) aciertos--; vueltas.delete(x.item.k); hechas--; if (x.menos) total += x.menos; cola.unshift(x.item); siguiente(); return true;
  }
  // Todo lo que puede sonar en una tarjeta: con eso se elige si la dice un hombre o una mujer. Las de oído (m) lo hacen en cada ensayo. En las de frases (f, x, r) todo está en las dos voces.
  function suenaEn(x) {
    if (x.dim === "d") return [x.u.a, x.u.b];
    if (x.dim === "q") return [x.u.cl];
    if (["f", "x", "r"].includes(x.dim)) return [];
    const w = x.w; if (!w || w.tipo === "gramatical") return null;
    const f = ["c", "p", "t", "k"].includes(x.dim) ? null : (x.uso || w.usos[0]).f, s = f && FRASES[f] && Pinyin.deFrase(f, FRASES[f].split(" "));
    return [w, s ? { h: f, p: s.map((y) => y.s).join(" ") } : null];
  }
  function siguiente() {
    if (saliendo) return;
    const antes = actual; limpiar(); avisar(Nucleo.guardaOk ? "" : "Este dispositivo no está dejando guardar. Exporta una copia en Ajustes antes de cerrar.");
    if (!cola.length) return final();
    actual = cola.shift(); desde = Date.now(); senal = {}; oidas = []; fuera = 0; tapada = 0; Voz.intento(suenaEn(actual));
    const ver = dibujos[actual.dim]; revelada = false;
    if (!ver) { hechas++; return siguiente(); } // un tipo de tarjeta que esta página no sabe dibujar no detiene el bloque
    marco(); $("vista").scrollTop = 0; scrollTo(0, 0);
    try { ver(actual, antes); }
    catch (x) { console.error(x); poner([el("p", { clase: "suave" }, "Esta tarjeta no se pudo mostrar. No cuenta como fallo.")], [boton("Seguir", () => { hechas++; siguiente(); }, "fuerte")]); }
  }
  // «Avisar de un error» va al final de la tarjeta, y solo con la respuesta a la vista. El rato de escribirlo no cuenta.
  let revelada = false;
  const aLaVistaYa = () => { revelada = true; queueMicrotask(ponReporte); };
  function ponReporte() {
    const x = actual; if (!revelada || !x || !self.ReportarWeb || tarjeta.querySelector(".avisa-error")) return;
    const al = (abierta) => { if (abierta) tapada = tapada || Date.now(); else destapar(); }, entera = (h, p) => self.ReportarWeb.boton({ palabra: h, pinyin: p, frases: [h], entera: true, al }), de = (t) => t.replace(/ /g, "");
    const f = x.fr != null && x.u && x.u.frases && x.u.frases[x.fr];
    const b = x.w ? reporte(x.w, { uso: x.uso || x.w.usos[0], al }) : x.dim === "q" ? entera("一" + x.u.cl.h + x.u.par.h, "yī " + x.u.cl.p + " " + x.u.par.p) : x.dim === "f" && f ? entera(de(f.fichas), f.p) : x.dim === "r" && f ? entera(de(f.bien), f.p) : null;
    if (b) tarjeta.append(b);
  }
  function poner(arriba, pie) { tarjeta.replaceChildren(...arriba.flat(9).filter(Boolean)); abajo.replaceChildren(...pie.flat(9).filter(Boolean)); }
  // Registra la nota. Lo que falla ya no se repite al final del mismo bloque: repetir enseguida casi no deja memoria.
  // Vuelve como «cierre» en un bloque posterior, cuando pasó la separación; el cierre no mueve los puntos, solo dice si quedó por hoy.
  // Se anota el tiempo entero, con la lectura de la corrección y la presentación de una palabra nueva: es lo que el intento le quita a la sesión.
  // r: segundos hasta responder. sug: la nota que propuso la página.
  function nota(x, n, r, { olvido = false, sug } = {}) {
    const seg = segundos() + (x.previo || 0);
    hechas++;
    if (x.cierre) n = n > 1 ? 3 : 1;
    if (sug && sug !== n) senalar({ su: sug });
    if (x.dim === "e" && !(senal.ru && senal.ru[1])) Ruido.enSilencio(x.k);
    // Recuperar lo que se había fallado es el acierto que más cuesta: el único que se nombra (decidido por el autor, 31 de diciembre).
    const era = Nucleo.e.cartas[x.k], vuelve = n > 1 && !!(era && era.q);
    Nucleo.calificar(x.k, n, seg, Date.now(), { olvido, senales: senales(r === undefined ? seg : r, olvido ? 2 : 1) }); deshacible = { item: x, bien: n > 1, vuelve }; if (vuelve) vueltas.set(x.k, letra(x));
    if (n > 1) aciertos++; else fallos.push(x);
    siguiente();
  }
  // Tarjetas que ya se registraron por su cuenta (rutas, números). bien null: no se pudo mostrar, no cuenta.
  function pasar(x, bien) { hechas++; if (bien !== null) { deshacible = x.examen === undefined ? { item: x, bien } : null; if (bien) aciertos++; } siguiente(); }
  // Segundo intento, antes de ver la respuesta: separa el despiste del olvido. Solo en repasos: lo nuevo y los cierres se contestan una vez.
  // Acertar a la segunda vale «Costó»; fallar las dos ya no es despiste (olvido).
  const otraVez = (x) => !!(x.carta || Nucleo.e.cartas[x.k]) && !x.cierre && !x.repaso && !x.abre;
  const pideOtra = () => el("p", { clase: "otra", role: "status" }, "Esa no. Tienes otro intento.");
  // Cuatro notas con el intervalo que produce cada una.
  function notas(x, sugerida, opc) {
    aLaVistaYa();
    const d = Nucleo.intervalos(x.k, Date.now(), !!(opc && opc.olvido), opc && opc.pistas || 0), nombres = ["Fallé", "Costó", "Bien", "Fácil"], seg = segundos(); opc = { ...opc, sug: sugerida };
    nombres.forEach((_, i) => { teclas[i + 1] = () => nota(x, i + 1, seg, opc); });
    teclas.Enter = teclas[" "] = () => nota(x, sugerida || 3, seg, opc);
    if (x.repaso) return el("div", { clase: "fila" }, boton("Otra vez", () => nota(x, 1, seg), "crece"), boton("Ya salió", () => nota(x, 3, seg), "crece fuerte"));
    return el("div", { clase: "notas" }, nombres.map((t, i) => boton([t, el("small", {}, enDias(d[i]))], () => nota(x, i + 1, seg, opc), (i === 0 ? "fallo " : i > 1 ? "logro " : "") + (sugerida === i + 1 ? "sugerida" : ""))));
  }
  // La persona ya no puede hablar: las tarjetas de voz salen de la sesión, sin marcarlas, y las demás siguen sin parte hablada.
  function dejarDeHablar() {
    habla = false; const n = cola.length; cola = cola.filter((x) => x.dim !== "p"); total -= n - cola.length;
    if (cierre && !cola.includes(cierre)) cierre = null;
  }
  const revelar = (al) => { teclas[" "] = teclas.Enter = al; return boton("Mostrar respuesta", al, "fuerte"); };
  // Primero cómo suena y qué quiere decir; después, la frase. En la palabra nueva el sentido va arriba de todo (decidido por el autor, 31 de diciembre).
  const respuesta = (w, uso, nueva) => [sonido(w), nueva ? null : el("p", { clase: "sentido" }, uso.es), uso.f ? el("div", { clase: "en-frase" }, ejemplo(uso.f, w), uso.t ? el("p", { clase: "suave" }, uso.t) : null) : null, Amplia.enlace(w)];

  // ---------- Palabra nueva ----------
  function verNueva(x) {
    aLaVistaYa();
    const w = x.w, uso = w.usos[0], gram = w.tipo === "gramatical", leen = gram ? Nucleo.frasesDe(w, uso) : null, muestra = gram && leen[leen.length - 1]; // se presenta con una y se pregunta con otra: verPatron empieza por la primera
    const primera = { ...Nucleo.claves(w)[0], w };
    const seguir = () => { primera.previo = Math.min(60, segundos()); alFinal(primera); hechas++; vistas++; siguiente(); };
    // Sin preguntar cuánto la conoce: «conocerla» era reconocerla, y la app entendía también decirla y escribirla. Esto solo le cree el significado.
    const ya = () => { if (!Sabidas.yaSabia(w, segundos())) return seguir(); total--; hechas++; deshacible = { item: x, bien: false, menos: 1 }; siguiente(); };
    if (!gram) teclas[2] = ya; teclas.r = () => decir(w);
    const c = casillas(w.h, w.p);
    // Calcarla no crea tarjeta ni mueve el calendario: escribirla de memoria sigue viniendo después de decirla.
    // Con el dedo o el lápiz es obligatorio la primera vez: «Seguir» aparece al terminar. En computador molesta, y queda como opción (decidido por el autor, 30 de diciembre).
    // Ahí, mientras no haya salido ninguna tarjeta de escritura, el botón va a la vista: así se escribe desde la primera palabra.
    const calca = Nucleo.e.ajustes.caracter === "escribir" && [...w.h].some((y) => Trazos.tiene(y)); let debe = calca && Nucleo.escribe() && !Trazos.conRaton();
    const opcional = calca && !debe, aLaVista = opcional && Nucleo.escribe() && (Nucleo.novato() || !Object.keys(Nucleo.e.cartas).some((k) => k.startsWith("c~")));
    const calcarla = (clase) => boton("Calcarla", (ev) => { ev.currentTarget.hidden = true; calcarEn(c, w.h, x); }, clase);
    const libre = () => { teclas.Enter = teclas[" "] = teclas[1] = seguir; }, principal = boton(debe ? "Calcarla con el dedo" : "Seguir", async () => {
      if (!debe) return seguir();
      principal.hidden = trazos.hidden = true; await calcarEn(c, w.h, x); if (actual !== x) return;
      debe = false; principal.textContent = "Seguir"; principal.hidden = trazos.hidden = false; libre();
    }, "fuerte"), trazos = boton("Ver trazos", () => animar(c, w.h), "liga");
    if (debe) teclas.Enter = teclas[" "] = teclas[1] = () => principal.hidden || principal.click(); else libre();
    poner([el("p", { clase: x.fallo || gram ? "rotulo" : "solo" }, x.fallo ? "No era esa" : gram ? "Nuevo patrón gramatical" : "Palabra nueva"), gram ? null : el("p", { clase: "sentido grande" }, uso.es), c, aLaVista ? calcarla("") : null,
      ...(gram ? [sonido(w), el("p", { clase: "sentido", lang: "zh" }, uso.patron), el("p", { clase: "suave" }, uso.es), ejemplo(muestra[0].replace("□", w.h), w, "", muestra[0].indexOf("□")), el("p", { clase: "suave" }, muestra[1]), Amplia.enlace(w)]
        : respuesta(w, uso, true)),
      gram ? null : compon(w.h), gram || Nucleo.novato() ? null : notaVecinos(w)],
    [principal,
      el("div", { clase: "fila", estilo: "justify-content:center;gap:0 24px" }, gram || x.fallo ? null : boton("Ya la sabía", ya, "liga"), trazos, opcional && !aLaVista ? calcarla("liga") : null, boton("Más adelante", () => { Nucleo.posponer(w.id); total--; hechas++; siguiente(); }, "liga"))]);
    decir(w);
  }
  // Un carácter a la vez y en grande: se ve el orden y se calca encima. Al acabar vuelven las casillas.
  async function calcarEn(nodo, h, x) {
    const cs = [...h].filter((y) => Trazos.tiene(y)), estado = el("p", { clase: "rotulo", role: "status" }), caja = el("div", { clase: "calco" }), sigue = () => actual === x && caja.isConnected;
    nodo.replaceWith(caja); Voz.callar();
    try {
      for (const [i, y] of cs.entries()) {
        const lienzo = el("div", { clase: "lienzo" }), van = cs.length > 1 ? " (" + (i + 1) + " de " + cs.length + ")" : ""; caja.replaceChildren(lienzo, estado); estado.textContent = "Mira el orden de los trazos" + van; if (!i) caja.scrollIntoView({ block: "nearest" });
        await Trazos.datos(y); if (!sigue()) return;
        const hz = Trazos.crear(lienzo, y, { showCharacter: false, showOutline: true });
        // El que ya escribió en otra palabra no se le vuelve a mostrar. A los cinco intentos el trazo se da por bueno: nadie queda atascado.
        if (!Nucleo.e.cartas["c~" + y]) { await hz.animateCharacter(); if (!sigue()) return; await hz.hideCharacter(); if (!sigue()) return; }
        estado.textContent = "Ahora cálcalo" + van; await new Promise((si) => hz.quiz({ leniency: 1.3, showHintAfterMisses: 2, markStrokeCorrectAfterMisses: 5, onComplete: si })); if (!sigue()) return;
        await new Promise((si) => setTimeout(si, 500)); if (!sigue()) return;
      }
    } catch (e) {}
    if (sigue()) { caja.replaceWith(nodo); decir(x.w); }
  }
  async function animar(nodo, h) {
    const cs = [...h], cajas = [...nodo.children];
    for (let i = 0; i < cs.length; i++) {
      if (!Trazos.tiene(cs[i]) || !cajas[i].isConnected) continue;
      cajas[i].replaceChildren();
      await Trazos.crear(cajas[i], cs[i], { showCharacter: false, showOutline: true }).animateCharacter();
    }
  }

  // ---------- Significado ----------
  // Una fila por sílaba para decir qué tono lleva antes de ver la respuesta: recordar el tono es un saber distinto de poder pronunciarlo. Tocarla es optativo.
  // Cada sílaba se corrige al tocarla (decidido por el autor, 30 de diciembre). Cuenta solo la primera respuesta: después de un «no» se puede seguir probando, y eso enseña
  // pero no puntúa, porque con cinco opciones se acierta descartando. Lo acertado queda fijo. Qué se guarda y qué vuelve lo decide Nucleo.tono: la nota del significado no baja por un tono.
  const MARCAS_TONO = [["ā", 1], ["á", 2], ["ǎ", 3], ["à", 4], ["a", 0]];
  // juzga(i, tono): "bien", "mal" o "suena" (el que se oye en esa combinación: también es acierto, y se dice cuál lleva suelta). solo: la única sílaba que se pregunta. alAcabar(bien): cómo fue la primera respuesta, al quedar resuelta.
  function filaTonos(w, { juzga = (i, t) => Nucleo.tono(w, i, t), solo = null, alAcabar = null } = {}) {
    const cs = [...w.h], ps = w.p.split(/\s+/), valen = Pinyin.valen(w.h, w.p);
    if (w.tipo === "gramatical" || cs.length !== ps.length || cs.some((c) => !/\p{Script=Han}/u.test(c))) return null;
    const dice = el("p", { clase: "chico dice-tono", role: "status" }), hubo = new Set();
    const fila = (i) => {
      const real = Pinyin.silaba(ps[i]).tono; let primera = null, hecha = false;
      const bs = MARCAS_TONO.map(([m, t]) => boton(m, () => tocar(t), "", { "aria-label": cs[i] + ": " + NOMBRE_TONO[t], lang: "zh-Latn" }));
      const fijar = () => { hecha = true; n.classList.add("fija"); bs.forEach((b, j) => { b.disabled = true; if (MARCAS_TONO[j][1] === real) b.className = "si t" + real; }); };
      const tocar = (t) => {
        if (hecha) return; const b = bs[MARCAS_TONO.findIndex((m) => m[1] === t)], zh = el("span", { clase: "han", lang: "zh" }, cs[i]);
        if (primera === null) { primera = juzga(i, t) !== "mal"; hubo.add(i); }
        if (!valen[i].includes(t)) { b.disabled = true; b.className = "no t" + t; return void dice.replaceChildren("No. ", zh, " lleva otro."); }
        fijar(); b.className = "si t" + t;
        dice.replaceChildren(...(t === real ? [primera ? "Sí: " : "Ese es: ", zh, ", " + NOMBRE_TONO[real] + "."] : [primera ? "Sí: aquí suena así. Suelta, " : "Ese es: aquí suena así. Suelta, ", zh, " lleva " + (real ? "el " : "tono ") + NOMBRE_TONO[real] + "."])); if (alAcabar) alAcabar(primera);
      };
      const n = el("div", {}, el("span", { clase: "han", lang: "zh" }, cs[i]), bs); if (solo === i) MARCAS_TONO.forEach(([, t]) => { teclas[t] = () => tocar(t); });
      return { n, fijar };
    };
    const filas = ps.map((_, i) => solo === null || solo === i ? fila(i) : null).filter(Boolean);
    const caja = el("div", { clase: "tonos", role: "group", "aria-label": "Tono de cada sílaba" }, filas.map((f) => f.n), dice);
    // Al ver la respuesta: se enseña lo que faltaba. true si la persona marcó alguno.
    caja.cerrar = () => { filas.forEach((f) => f.fijar()); dice.remove(); return hubo.size > 0; };
    return caja;
  }
  function verSignificado(x) {
    const w = x.w, uso = x.uso;
    if (w.tipo === "gramatical") return verPatron(x);
    const enFrase = (w.usos.length > 1 || otraLectura(w)) && uso.f; // con varios usos o dos lecturas, la frase dice cuál se pregunta
    const tonos = x.repaso ? null : filaTonos(w);
    const pregunta = [el("p", { clase: "rotulo" }, (enFrase ? "¿Qué significa aquí" : "¿Qué significa") + (tonos ? " y qué tonos lleva?" : "?")), casillas(w.h), enFrase ? frase(uso.f, w.h) : null, tonos];
    poner(pregunta, [revelar(() => {
      const marco = !!tonos && tonos.cerrar();
      decir(w); soltar({ r: () => decir(w) });
      poner([casillas(w.h, w.p), marco ? tonos : null, respuesta(w, uso), notaLectura(w), notaVecinos(w)], [notas(x)]);
    })]);
  }
  // Solo el tono de una sílaba que se falló: la unidad la abre y la agenda Nucleo.tono, y aquí se pregunta con la palabra entera a la vista. x.u = { w, i, tono, suena }.
  function verTono(x) {
    const { w, i } = x.u, zh = el("span", { clase: "han", lang: "zh" }, [...w.h][i]), detalle = el("div", { clase: "bloque detalle" }), sin = casillas(w.h); [...sin.children].forEach((n, j) => { n.className = j === i ? "" : "aparte"; });
    const juzga = (_, t) => { const r = t === x.u.tono ? "bien" : x.u.valen.includes(t) ? "suena" : "mal"; Nucleo.pieza("tono:" + (r === "mal" ? x.u.tono : t) + ">" + t, r !== "mal"); return r; };
    const caja = filaTonos(w, { juzga, solo: i, alAcabar: (bien) => {
      const seg = (Date.now() - desde) / 1000, sigue = () => nota(x, bien ? 3 : 1, seg); decir(w); soltar({ r: () => decir(w), Enter: sigue, " ": sigue }); pendiente = sigue; aLaVistaYa();
      detalle.replaceChildren(pin(w.h, w.p, "p", "pinyin"), el("p", { clase: "suave" }, w.usos[0].es)); abajo.replaceChildren(boton("Seguir", sigue, "fuerte"));
    } });
    poner([el("p", { clase: "rotulo" }, "¿Qué tono lleva ", zh, "?"), sin, caja, detalle], []);
  }
  function verPatron(x) {
    const w = x.w, uso = x.uso, c = Nucleo.e.cartas[x.k], de = Nucleo.frasesDe(w, uso), [f, t] = de[((c ? c.r : 0) + (x.repaso || 0)) % de.length];
    const op = [...uso.opciones].map((o) => [Math.random(), o]).sort((a, b) => a[0] - b[0]).map((o) => o[1]);
    const caja = el("div", { clase: "opciones", lang: "zh" }), hueco = el("div", {}, frase(f, "□", "gr"));
    let primera = null;
    const elegir = (o) => {
      const ok = o === w.h, seg = (Date.now() - desde) / 1000;
      if (!ok && !primera && op.length > 2 && otraVez(x)) { primera = o; [...caja.children].forEach((b) => { if (b.textContent === o) { b.disabled = true; b.className = "no"; } }); delete teclas[op.indexOf(o) + 1]; return void detalle.replaceChildren(pideOtra()); }
      const n = ok ? (primera ? 2 : 3) : 1, sigue = () => nota(x, n, seg, { olvido: !!primera });
      if (!ok || primera) senalar({ x: [primera, ok ? null : o].filter(Boolean) });
      [...caja.children].forEach((b) => { b.disabled = true; if (b.textContent === w.h) b.className = "si"; else if (b.textContent === o || b.textContent === primera) b.className = "no"; });
      hueco.replaceChildren(ejemplo(f.replace("□", w.h), w, "gr", f.indexOf("□")));
      soltar(); teclas.Enter = teclas[" "] = pendiente = sigue; aLaVistaYa();
      detalle.replaceChildren(el("p", { clase: "veredicto " + (ok ? "si" : "no") }, ok ? "Bien" : "Era " + w.h), el("p", { clase: "sentido", lang: "zh" }, uso.patron), el("p", { clase: "suave" }, uso.es), Amplia.enlace(w));
      abajo.replaceChildren(boton("Seguir", sigue, "fuerte"));
    };
    op.forEach((o, i) => { caja.append(boton(o, () => elegir(o))); teclas[i + 1] = () => elegir(o); });
    const detalle = el("div", { clase: "bloque", estilo: "gap:6px;min-height:104px" });
    poner([el("p", { clase: "rotulo" }, "¿Qué va en el hueco?"), hueco, el("p", { clase: "sentido" }, t), caja, detalle], []);
  }

  // ---------- Escucha ----------
  // Con ruido: si no la distingue antes de ver la respuesta, la oye en silencio y vale lo que responda ahí. Si creyó entenderla y era otra, no se sabe si fue el ruido:
  // queda en duda y mañana se pregunta en silencio.
  function verEscucha(x, _antes, ruido = Ruido.toca(x)) {
    const w = x.w, suena = (lento) => {
      if (!ruido) return decir(w, lento);
      oidas.push(Date.now()); return Ruido.decir(w, ruido, lento).catch(() => { if (actual === x && ruido) verEscucha(x, null, null); }); // sin ruido posible, la tarjeta de siempre
    };
    const b = boton("", () => suena(false), "oir", { "aria-label": "Oír la palabra" });
    b.innerHTML = SONIDO; teclas.r = () => suena(false);
    const seg = () => (Date.now() - desde) / 1000;
    const limpia = () => { senalar({ ru: [ruido.nivel, 0] }); Ruido.anotar(x.k, false); ruido = null; verEscucha(x, null, null); };
    const arriba = ruido ? [el("p", { clase: "rotulo" }, "¿Qué palabra es y qué significa?"), b, el("p", { clase: "chico suave" }, "Con ruido, " + Ruido.SITIOS[ruido.sitio] + ".")]
      : [el("p", { clase: "rotulo" }, "¿Qué palabra es y qué significa?"), b, boton("Oír más lento", () => suena(true))];
    poner(arriba, [ruido ? boton("Quitar el ruido", limpia) : null, revelar(() => {
      const con = ruido, tardo = seg(); ruido = null; Voz.callar();
      soltar({ r: () => decir(w) });
      // Los del mazo primero, y los ya empezados delante. Del diccionario, solo la lectura usual: 离 no se lee chī aunque la fuente lo traiga.
      const iguales = [...new Set([...Object.values(Nucleo.e.palabras).filter((v) => v.p === w.p && v.h !== w.h).sort((a, b) => Nucleo.empezada(b) - Nucleo.empezada(a)).map((v) => v.h), ...Diccionario.filas.filter((f) => f.p === w.p && f.h !== w.h && f.nivel <= 3 && Diccionario.lecturas(f.h)[0] === f).map((f) => f.h)])].slice(0, 5);
      poner([casillas(w.h, w.p), respuesta(w, w.usos[0]), iguales.length ? el("p", { clase: "chico suave" }, "Suena igual que " + iguales.join(", ") + ". Si pensaste en una de esas, cuenta como acierto.") : null, notaVecinos(w)], [con ? conRuido(x, con, tardo) : notas(x)]);
    })]);
    suena(false);
  }

  function conRuido(x, { nivel }, tardo) {
    const caja = notas(x), bien = (n) => () => { senalar({ ru: [nivel, 1] }); Ruido.anotar(x.k, true); nota(x, n, tardo); };
    const era = () => { Ruido.anotar(x.k, false); senalar({ ru: [nivel, 0], era: 1 }); Nucleo.dudar(x.k, segundos(), Date.now(), senales(tardo, 1)); deshacible = null; hechas++; siguiente(); };
    soltar({ r: () => decir(x.w), 1: era, 2: bien(2), 3: bien(3), 4: bien(4), Enter: bien(3), " ": bien(3) });
    [...caja.children].forEach((b, i) => { const n = b.cloneNode(true); n.addEventListener("click", i ? bien(i + 1) : era); if (!i) n.replaceChildren("Era otra", el("small", {}, "mañana, sin ruido")); b.replaceWith(n); });
    return caja;
  }

  // ---------- Carácter ----------
  function verCaracter(x) {
    const w = x.w, c = x.c, uso = w.usos[0];
    const pista = [el("p", { clase: "sentido" }, uso.es), pin(w.h, w.p, "p", "pinyin"), [...w.h].some((y) => y !== c) ? el("p", { clase: "frase", lang: "zh" }, [...w.h].map((y) => y === c ? "□" : y).join("")) : null];
    if (Nucleo.e.ajustes.caracter !== "escribir" || !Trazos.tiene(c)) return elegirCaracter(x, pista);
    if (x.calcado === undefined) x.calcado = !!x.repaso || !!Nucleo.e.cartas[x.k];
    if (x.lleva === undefined) x.lleva = !x.repaso && Partes.toca(x) ? Partes.pregunta(c) : null; // se mira una vez, antes de calificar
    if (!x.calcado) return calcar(x, pista);
    if (x.lleva) return preguntarPartes(x, pista);
    const lienzo = el("div", { clase: "lienzo" }), estado = el("p", { clase: "rotulo" }, "Escríbelo trazo a trazo");
    // Pistas: cuánto valen y qué enseña cada una lo decide partes.js; aquí se piden, se pintan y se cuentan a la vista.
    let hz, fin = false, ayuda = null, va = 0, muestra = 0; const vistos = new Set(), nombreNota = ["", "Fallé", "Costó"];
    const precio = el("small"), pedir = el("button", { type: "button", clase: "crece", disabled: true, al: () => darPista(va, true) }, "Pista", precio);
    poner([...pista, lienzo, estado], [el("div", { clase: "fila pide-pista" }, pedir, boton("No me acuerdo", () => terminar(null), "crece"))]);
    const vale = (n) => n >= 2 || n >= ayuda.total ? 1 : 2, llevo = () => cuantos(ayuda.gastadas, "pista", "pistas");
    // Lo ya enseñado se vuelve a mirar sin gastar otra; tras el segundo gasto, pedir más ya no cambia la nota.
    const precios = () => { precio.textContent = vistos.has(va) ? "verla otra vez" : ayuda.gastadas && vale(ayuda.gastadas) === 1 ? "ya cuenta como «Fallé»" : "contará como «" + nombreNota[vale(ayuda.gastadas + 1)] + "»"; };
    async function darPista(trazo, pedida) {
      if (fin || !hz || actual !== x) return;
      const ver = ayuda.dar(trazo, pedida), yo = ++muestra; ver.forEach((i) => vistos.add(i)); precios();
      estado.textContent = llevo() + ": contará como «" + nombreNota[vale(ayuda.gastadas)] + "»";
      for (const i of ver) { if (yo !== muestra || fin || actual !== x) return; if (i >= va) await hz.highlightStroke(i); }
    }
    function terminar(r) {
      if (fin || actual !== x) return; fin = true;
      let sug = 1, texto = "Mira cómo se traza";
      senalar({ tr: r ? [r.trazos, r.errores, vistos.size, r.por] : [0], ...(ayuda && ayuda.senal()) }); // [0]: no se acordó
      if (r) {
        sug = ayuda.nota(r.errores); const con = ayuda.gastadas ? "Con " + llevo() : "";
        texto = r.errores === 0 ? con || "Sin errores" : (con ? con + ", " : "") + cuantos(r.errores, "intento fallido", "intentos fallidos") + " en " + cuantos(r.trazos, "trazo", "trazos");
        if (sug > 1) hz.updateColor("strokeColor", Trazos.color("--logro"), { duration: 300 }); // lo que salió queda en verde
      } else if (hz) { hz.cancelQuiz(); hz.showOutline(); hz.animateCharacter(); }
      estado.className = "veredicto " + (sug > 1 ? "si" : "no"); estado.textContent = texto; decir(w);
      if (tarjeta.querySelector(":scope > .pinyin")) tarjeta.querySelector(":scope > .pinyin").replaceWith(...sonido(w).filter(Boolean)); tarjeta.append(...[compon(c), Amplia.enlace(w)].filter(Boolean));
      // Escrituras seguidas sin pistas que pide «dominada». La del mismo día no cuenta, y a las tres ya no se dice nada.
      const antes = Nucleo.e.cartas[x.k], van = antes ? Nucleo.limpias(x.k) : 3; if (r && !ayuda.gastadas && van < 3 && !Nucleo.interno.recien(antes, Date.now())) estado.after(el("p", { clase: "chico suave", id: "sin-pistas" }, "Sin pistas: " + (van + 1) + " de 3 para dominarlo."));
      soltar({ r: () => decir(w) }); abajo.replaceChildren(notas(x, sug, { pistas: r ? ayuda.gastadas : 1 }));
    }
    const por = {};
    Trazos.datos(c).then((d) => {
      if (actual !== x) return;
      hz = Trazos.crear(lienzo, c, { showCharacter: false, showOutline: fin }); if (fin) return void hz.animateCharacter();
      ayuda = Partes.pistas(x, d.strokes.length); pedir.disabled = false; precios(); teclas.a = () => pedir.click();
      hz.quiz({ leniency: 1.1, showHintAfterMisses: false, highlightOnComplete: false, onCorrectStroke: (s) => { va = s.strokeNum + 1; if (s.strokesRemaining) precios(); },
        onMistake: (s) => { por[s.strokeNum] = s.mistakesOnStroke; if (ayuda.tras && s.mistakesOnStroke % ayuda.tras === 0) darPista(s.strokeNum); }, onComplete: (s) => terminar({ errores: s.totalMistakes, trazos: d.strokes.length, por }) });
    }).catch(() => { if (actual === x) elegirCaracter(x, pista); });
  }
  // La primera vez se enseña a trazarlo: lo ve, lo calca y solo entonces lo escribe de memoria. También el de una palabra que ya reconocía: leerla no es saber escribirla. La nota sale de esto último.
  function calcar(x, pista) {
    const lienzo = el("div", { clase: "lienzo" }), estado = el("p", { clase: "rotulo", role: "status" }, "Mira el orden de los trazos"), sigue = () => { if (actual !== x || x.calcado) return; x.calcado = true; verCaracter(x); };
    poner([...pista, lienzo, estado], [boton("Ya sé trazarlo", () => { if (hz) hz.cancelQuiz(); x.lleva = null; sigue(); })]); decir(x.w);
    let hz; const viva = () => actual === x && !x.calcado;
    Trazos.datos(x.c).then(async () => {
      if (!viva()) return;
      hz = Trazos.crear(lienzo, x.c, { showCharacter: false, showOutline: true }); await hz.animateCharacter(); if (!viva()) return;
      await hz.hideCharacter(); if (!viva()) return;
      estado.textContent = "Ahora cálcalo, trazo a trazo";
      hz.quiz({ leniency: 1.3, showHintAfterMisses: 2, onComplete: () => { estado.textContent = x.lleva ? "Bien" : "Bien. Ahora, de memoria"; setTimeout(sigue, 900); } });
    }).catch(() => { if (actual === x) { x.calcado = true; elegirCaracter(x, pista); } });
  }
  // «¿Qué partes lleva?»: se arma la idea del carácter antes de trazarlo. Cuándo sale y con qué opciones lo decide partes.js. Los nombres y el papel de cada
  // parte se dicen solo al corregir, porque «mujer» regala 女. No da nota: esa sale de escribirlo.
  function preguntarPartes(x, pista) {
    const q = x.lleva, t0 = segundos(), van = new Set(), caja = el("div", { clase: "opciones de-partes", lang: "zh" }), estado = el("p", { clase: "rotulo", role: "status" });
    const lista = (xs) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1], sigue = () => { if (actual !== x) return; x.lleva = null; presentado(); verCaracter(x); };
    const cuenta = () => { estado.textContent = van.size ? "Llevas " + van.size + " de " + q.n : "Toca sus " + q.n + " partes"; };
    const corregir = () => {
      const r = Partes.juzgar(q, [...van]); senalar(Partes.senal(q, [...van], segundos() - t0));
      [...caja.children].forEach((b, i) => { const o = q.opciones[i]; b.disabled = true; b.removeAttribute("aria-pressed"); b.className = o.va ? "si" : van.has(o.h) ? "no" : ""; });
      estado.className = "veredicto " + (r.ok ? "si" : "no"); estado.textContent = r.ok ? "Bien" : "Lleva " + lista(q.partes.map((p) => p.h));
      const sobran = q.opciones.filter((o) => r.sobran.includes(o.h)).map((o) => o.h + ", «" + o.nombre + "»");
      estado.after(el("ul", { clase: "lleva" }, q.partes.map((p) => el("li", {}, el("span", { clase: "han", lang: "zh" }, p.h), el("span", {}, p.nombre, p.papel ? el("small", {}, p.papel === "sentido" ? "da el sentido" : "da el sonido") : null)))), sobran.length ? el("p", { clase: "chico suave" }, (sobran.length > 1 ? "No van " : "No va ") + lista(sobran) + ".") : "");
      soltar({ Enter: sigue, " ": sigue }); abajo.replaceChildren(boton("Ahora, de memoria", sigue, "fuerte"));
    };
    q.opciones.forEach((o, i) => { const b = boton(o.h, () => { if (b.disabled) return; van.has(o.h) ? van.delete(o.h) : van.add(o.h); b.setAttribute("aria-pressed", van.has(o.h)); cuenta(); if (van.size === q.n) corregir(); }, "", { "aria-pressed": "false" }); caja.append(b); });
    poner([...pista, el("h2", {}, "¿Qué partes lleva?"), caja, estado], [boton("No las sé", corregir)]); cuenta();
    q.opciones.forEach((o, i) => { teclas[i + 1] = () => caja.children[i].click(); });
  }
  function elegirCaracter(x, pista) {
    // Sin el diccionario abierto casi no hay parecidos que ofrecer, y con dos opciones se acierta al azar.
    if (!Diccionario.filas.length && !x.sinDicc) { poner(pista, []); Diccionario.cargar().catch(() => { x.sinDicc = true; }).then(() => { if (actual === x) elegirCaracter(x, pista); }); return; }
    const c = x.c, w = x.w, bolsa = new Set(PARECIDOS.filter((g) => g.includes(c)).flatMap((g) => [...g]));
    const solos = Diccionario.filas.filter((f) => [...f.h].length === 1 && f.nivel <= 4), yo = solos.find((f) => f.h === c);
    if (yo) solos.filter((f) => f.radical === yo.radical || f.plano === yo.plano).slice(0, 12).forEach((f) => bolsa.add(f.h));
    bolsa.delete(c); const otros = [...bolsa].slice(0, 8).sort(() => Math.random() - .5);
    for (const f of solos) { if (otros.length >= 3) break; if (f.h !== c && !otros.includes(f.h)) otros.push(f.h); }
    const op = [c, ...otros.slice(0, 3)].sort(() => Math.random() - .5), caja = el("div", { clase: "opciones", lang: "zh" }), estado = el("p", { clase: "rotulo" }, "¿Cuál es?");
    let primera = null;
    senalar({ fo: "elegir" });
    const elegir = (o) => { const ok = o === c;
      if (!ok && !primera && op.length > 2 && otraVez(x)) { primera = o; [...caja.children].forEach((b) => { if (b.textContent === o) { b.disabled = true; b.className = "no"; } }); delete teclas[op.indexOf(o) + 1]; return void estado.replaceChildren("Ese no. Tienes otro intento."); }
      [...caja.children].forEach((b) => { b.disabled = true; if (b.textContent === c) b.className = "si"; else if (b.textContent === o || b.textContent === primera) b.className = "no"; });
      estado.className = "veredicto " + (ok ? "si" : "no"); estado.textContent = ok ? "Bien" : "Era " + c; if (!ok || primera) senalar({ x: [primera, ok ? null : o].filter(Boolean) }); decir(w);
      if (tarjeta.querySelector(":scope > .pinyin")) tarjeta.querySelector(":scope > .pinyin").replaceWith(...sonido(w).filter(Boolean)); tarjeta.append(...[compon(c), Amplia.enlace(w)].filter(Boolean));
      soltar({ r: () => decir(w) }); abajo.replaceChildren(notas(x, ok ? (primera ? 2 : 3) : 1, { olvido: !!primera })); };
    op.forEach((o, i) => { caja.append(boton(o, () => elegir(o))); teclas[i + 1] = () => elegir(o); });
    poner([...pista, caja, estado], []);
  }

  // ---------- Pronunciación (la pone el módulo) ----------
  function verPronunciacion(x) {
    const nodo = el("div", { estilo: "width:100%" }), espera = Nucleo.esperaVoz(x.k);
    poner([nodo], []);
    try {
      Empalme.montar(nodo, x.w, (r) => {
        if (actual !== x) return;
        if (r.motivo === "no-puedo" || r.motivo === "sin-juez") { total--; dejarDeHablar(); siguiente(); if (r.motivo === "sin-juez") avisar("El juez de pronunciación no pudo cargar. Sigues con lo demás; decir estas palabras queda pendiente."); return; }
        desde += r.carga * 1000; if (r.juicio) senalar({ j: r.juicio }); if (r.dudosas) senalar({ ds: r.dudosas }); // lo que tardó en cargar el juez no es estudio
        const v1 = r.antes && r.antes.length ? { v1: Object.fromEntries(r.antes.map((u) => [u.clase + ":" + u.nombre, u.ok ? 1 : 0])) } : null; if (v1) senalar(v1);
        if (r.resultado === "sin-juicio") { const ay = r.motivo === "ayudada"; Nucleo.aparcar(x.k, Date.now(), segundos(), !ay, { ...(r.juicio && { j: r.juicio }), ...(r.dudosas && { ds: r.dudosas }), ...v1, ...(ay && { ay: 1 }) }); hechas++; deshacible = null; return siguiente(); }
        const tardo = r.contesto ? Math.max(0, (r.contesto - desde) / 1000) : segundos(); // hasta la primera vez que la dijo
        if (x.repaso) { if (r.resultado !== "memoria") Nucleo.sonar(r.unidades); return nota(x, r.resultado === "bien" ? 3 : 1, tardo); }
        const seg = segundos(); Nucleo.pronunciada(x.k, r, seg, Date.now(), senales(tardo, 1)); hechas++;
        deshacible = { item: x, bien: r.resultado === "bien" };
        if (r.resultado === "bien") aciertos++; else fallos.push(x);
        siguiente();
      }, { vuelve: espera > 1 ? "en " + enDias(espera) : "mañana" });
    } catch (e) { poner([el("p", {}, "La tarjeta de pronunciación no abrió: " + e.message)], [boton("Seguir", () => { hechas++; siguiente(); }, "fuerte")]); }
  }

  // ---------- Final del bloque ----------
  // Se puede seguir sin volver a Hoy mientras quede algo que sume memoria. Cuando no queda, se dice sin adornos.
  function final() {
    const ultima = deshacible, pintado = performance.now(), antes = { tanda: { aciertos: tanda.aciertos, vistas: tanda.vistas, fallos: [...tanda.fallos] }, seguido, t: Date.now() }, habia = Nucleo.e.sesiones.length;
    activa = false; $("marco").hidden = false; deshacible = null; cerrar(); if (Nucleo.e.sesiones.length > habia) antes.sesion = Nucleo.e.sesiones[habia]; tanda.aciertos += aciertos; tanda.vistas += vistas; tanda.fallos.push(...fallos); setTimeout(() => { Almacen.asegurar(true); Nube.pronto(); Formas.mira(); }, 400);
    const p = Sesion.plan(Date.now(), habla !== false), f = [...new Map(tanda.fallos.map((x) => [ident(x), x])).values()], hoy = Math.max(1, Math.round(p.hecho / 60)), min = (s) => Math.max(1, Math.round(s / 60));
    // «Sin parar»: mientras quede algo que rinda, el siguiente bloque empieza sin pasar por esta pantalla.
    // Cada 25 minutos hay una parada con lo logrado: seguir cuesta un toque, y saturarse sin notarlo sale más caro que parar.
    const sigue = p.queda || (ampliando && p.fase === "ampliar"); if (seguido && sigue && Date.now() - respiro < RESPIRO) { empezar({ plan: p }); if (activa) return; }
    const parada = seguido && p.queda; if (!parada && p.fase !== "ampliar") seguido = false;
    const dejaron = nuevasAntes.filter((w) => Nucleo.paso(w).pasada);
    const linea = (x) => x.w ? el("p", {}, el("span", { clase: "han", lang: "zh", estilo: "font-size:28px" }, x.w.h), " ", pin(x.w.h, x.w.p), ", " + x.w.usos[0].es) : el("p", {}, nombres[x.dim] ? nombres[x.dim](x) : x.k);
    const otra = () => { if (suelta) habla = null; if (!parada) return empezar({ otra: true }); respiro = Date.now(); nuevasAntes = null; tanda = { aciertos: 0, vistas: 0, fallos: [] }; vueltas.clear(); empezar({ sigue: true }); }, esp = p.espera.n ? cuantos(p.espera.n, "tarjeta de hoy espera", "tarjetas de hoy esperan") + " su cierre" + (p.espera.min ? " (en unos " + cuantos(p.espera.min, "minuto", "minutos") + ")" : "") + ". " : "";
    const enDuda = (x) => !!(Nucleo.e.cartas[x.k] || {}).q, duda = f.filter(enDuda).length, cierran = f.length - duda;
    const costo = p.ampliar ? "Cada palabra nueva pide unos " + cuantos(min(p.ampliar.segundos), "minuto", "minutos") + " en su primera semana. Para mañana ya hay unos " + cuantos(min(p.ampliar.manana), "minuto", "minutos") + " de repaso; tu promedio es de " + cuantos(min(p.ampliar.suele), "minuto", "minutos") + " al día." : "";
    let titulo = p.rendido ? "Meta de hoy cumplida" : "Bloque terminado", texto, botones;
    if (p.queda && habla === false && !Sesion.armar({ segundos: p.piso, hablar: false }).length) {
      titulo = "Lo que se hace en silencio está hecho";
      texto = "Quedan tarjetas de pronunciación, para cuando puedas hablar.";
      botones = [boton("Terminar", salir, "fuerte"), boton("Ya puedo hablar", () => { habla = null; otra(); })];
    } else if (p.queda) {
      texto = (p.fase === "cola" && p.atraso > p.piso * 2 ? "Quedan unos " + cuantos(min(p.atraso), "minuto", "minutos") + " de repasos en cola; las palabras nuevas entran cuando la cola se vacía. " : "") + (p.rendido ? "" : "El día ya cuenta.") + (p.fase === "adelanto" ? " Lo que sigue son repasos adelantados: rinden menos." : "");
      if (parada) { titulo = "Van " + cuantos(Math.round((Date.now() - sentada) / 60000), "minuto seguido", "minutos seguidos"); texto = "Levántate un momento si lo necesitas."; }
      botones = [boton("Seguir", otra, "fuerte"), boton("Terminar", salir)];
    } else if (p.fase === "ampliar") {
      titulo = "Lo que cabe en tu ritmo ya está";
      texto = esp + costo;
      botones = [boton("Terminar", salir, "fuerte"), boton("Seguir con nuevas", () => { if (seguido) { ampliando = true; respiro = Date.now(); empezar({ sigue: true }); } else empezar({ ampliar: true, otra: true }); })];
    } else if (p.fase === "adelanto") {
      titulo = "Lo de hoy está hecho";
      texto = esp + "Lo que queda son " + cuantos(p.adelantos, "repaso que se puede adelantar", "repasos que se pueden adelantar") + ": rinden menos que a su tiempo.";
      botones = [boton("Terminar", salir, "fuerte"), boton("Adelantar repasos", otra)];
    } else {
      titulo = "Lo de hoy está hecho";
      texto = (esp || "") + (p.fase === "espera" ? "Vuelve en un rato para cerrarlas, o mañana: también cuentan." : "Vuelve mañana: repetir más hoy casi no ayuda.");
      botones = [boton("Terminar", salir, "fuerte")];
    }
    if (suelta && ultima) { const f = { n: "numeros", o: "rutas" }[ultima.item.dim]; if (f) Formas.hecha(f); }
    pintar(el("section", { clase: "sesion fin-p" }, el("div", { clase: "tarjeta" }, el("h1", {}, titulo),
      el("p", { clase: "sentido" }, [cuantos(tanda.aciertos, "acierto", "aciertos"), tanda.vistas ? cuantos(tanda.vistas, "palabra nueva", "palabras nuevas") : null, cierran ? cuantos(cierran, "por cerrar", "por cerrar") : null, duda ? cuantos(duda, "en duda", "en duda") : null].filter(Boolean).join(", ")),
      el("p", { clase: "suave" }, "Hoy llevas " + cuantos(hoy, "minuto", "minutos") + ". " + texto),
      vueltas.size ? el("p", { clase: "recupera queda" }, vueltas.size === 1 ? "Recuperaste " : "Recuperaste " + vueltas.size + ": ", el("span", { clase: "han", lang: "zh" }, [...new Set(vueltas.values())].filter(Boolean).slice(0, 8).join("  "))) : null,
      dejaron.length ? el("p", { clase: "dejaron" }, (dejaron.length === 1 ? "Ya no es nueva: " : "Ya no son nuevas: "), el("span", { clase: "han", lang: "zh" }, dejaron.map((w) => w.h).join("  "))) : null,
      p.nuevasHoy ? el("p", { clase: "chico suave" }, (p.nuevasHoy === 1 ? "Hoy entró " : "Hoy entraron ") + cuantos(p.nuevasHoy, "palabra nueva", "palabras nuevas") + ".") : null,
      Nombre.alTerminar(),
      p.fila ? null : el("p", { clase: "chico suave" }, "Ya no quedan palabras nuevas. Añade más en «Palabras»."),
      f.length ? el("div", { clase: "bloque reforzar" }, duda ? el("p", { clase: "chico suave" }, duda === 1 ? "La que está en duda se confirma mañana." : "Las que están en duda se confirman mañana.") : null, f.slice(0, 12).map(linea), f.length > 12 ? el("p", { clase: "suave" }, "y " + (f.length - 12) + " más") : null) : null,
      // El muñequito presenta aquí las otras formas de estudiar (decidido por el autor, 31-12-2026). Viniendo de una de ellas, no.
      Amigo.alTerminar({ aciertos: tanda.aciertos, fallos: f.length, dejaron, cumplida: p.rendido, ...(suelta || parada ? {} : Examen.faltaMeta() ? { otras: boton("Responder", () => Paginas.ver("nivel")), invita: "Ya viste las básicas. ¿Para qué aprendes chino? Así elijo las que siguen." } : { otras: Formas.alTerminar() }) })),
      calma(el("div", { clase: "abajo" }, botones, ultima ? boton("Deshacer la última", () => reabrir(ultima, antes), "liga") : null), () => pintado)));
  }
  // Deshacer desde el resumen: el bloque se abre otra vez en su última tarjeta, sin la fila que dejó en el registro de sesiones.
  function reabrir(ultima, antes) {
    deshacible = ultima; anotada = false; activa = true; $("marco").hidden = true; const van = { ...tanda }; tanda = antes.tanda; seguido = antes.seguido; ausente += Date.now() - antes.t;
    if (!deshacer()) { tanda = van; anotada = true; activa = false; $("marco").hidden = false; Paginas.ver("hoy"); return avisar("Ya no se puede deshacer: llegó algo más nuevo de otro dispositivo."); }
    if (antes.sesion && Nucleo.e.sesiones[Nucleo.e.sesiones.length - 1] === antes.sesion) { Nucleo.e.sesiones.pop(); Nucleo.guardar({ sesiones: true }); }
  }
  addEventListener("keydown", (ev) => {
    if (!activa || document.querySelector("dialog[open]") || ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.tagName === "BUTTON") { if (ev.repeat) ev.preventDefault(); return; }
    if (ev.repeat) return void ev.preventDefault();
    const f = teclas[ev.key] || (ev.key === "p" && (() => { const b = tarjeta.querySelector(".ver-pinyin"); if (b) b.click(); })); if (f) { ev.preventDefault(); f(); }
  });

  // Las tarjetas que no son de palabra (tarjetas.js) se registran aquí. nombre(x) dice cómo citarla en la lista «por reforzar».
  function registrar(dim, ver, nombre) { dibujos[dim] = ver; if (nombre) nombres[dim] = nombre; }
  Object.entries({ nueva: verNueva, s: verSignificado, e: verEscucha, c: verCaracter, p: verPronunciacion, t: verTono }).forEach(([d, f]) => registrar(d, f));
  // Lo que se mostró antes de preguntar cuenta como tiempo de la tarjeta, pero no como tiempo de respuesta.
  const presentado = () => { if (actual) actual.previo = Math.min(60, segundos()); desde = Date.now(); fuera = 0; };
  // Lo que se responde «no la sé» se enseña enseguida, sin esperar a que le toque entrar.
  const ensenar = (w, fallo) => { cola.unshift({ dim: "nueva", w, fallo }); total += 2; };
  const util = { suenaEn, presentado, ensenar, pendiente: (f) => { pendiente = f; aLaVistaYa(); }, senalar, poner, nota, pasar, notas, otraVez, pideOtra, revelar, teclas, soltar, alFinal, tarjeta, abajo, dejarDeHablar, desde: () => desde, actual: () => actual };
  return { oida: () => { oidas.push(Date.now()); }, consulto: () => { if (activa) senalar({ fi: 1 }); }, empezar, salir, soltar: soltarBloque, registrar, util, get activa() { return activa; }, get habla() { return habla !== false && !Empalme.impide; } };
})();
