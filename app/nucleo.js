// Estado, calendario y unidades de repaso. No toca la pantalla. Los bloques de práctica se arman en sesion.js.
"use strict";
const DIA = 86400000, HORA_DIA = 4; // el día de estudio cambia a las 4 a. m.: lo que se repasa pasada la medianoche todavía es «hoy»
const DIMENSIONES = [
  { id: "p", nombre: "Pronunciación", signo: "说" },
  { id: "e", nombre: "Escucha", signo: "听" },
  { id: "c", nombre: "Carácter", signo: "写" },
  { id: "s", nombre: "Significado", signo: "意" },
];
const diaLocal = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// Las fechas se piden decenas de miles de veces al recorrer el registro. Dentro de un mismo cuarto de hora la respuesta no cambia en ningún huso, así que se guarda.
const CUARTO = 900000;
const porCuarto = (f) => { const m = new Map(); return (t) => { const c = Math.floor(+t / CUARTO); let v = m.get(c); if (v === undefined) { if (m.size > 50000) m.clear(); m.set(c, v = f(c * CUARTO)); } return v; }; };
const diaEstudio = porCuarto((t) => diaLocal(t - HORA_DIA * 3600000));
// El pinyin de las frases de las escenas se dibuja igual que el del mazo.
if (typeof FRASES !== "undefined" && typeof FRASES_ESCENAS !== "undefined") Object.assign(FRASES, FRASES_ESCENAS);

const Nucleo = (() => {
  const CLAVE = "chino-cuatro-dimensiones-v1";
  // No hay tope diario de palabras nuevas. nivel: «fondo» (sin freno), «suave» (entran si la carga de la semana cabe) o «mantener» (ninguna).
  // pila: palabras nuevas abiertas a la vez; es organización para separar las repeticiones, no un tope del día.
  const AJUSTES = { presupuesto: 10, piso: 2, auto: true, hablar: true, nivel: "fondo", pila: 12, retencion: 0.84, dominio: 60, caracter: "escribir", escribeRaton: true, escribeDedo: true, retirar: false, pinyinFrase: false, colores: true, ruido: true, muneco: true };
  const USO_ESTABLE = 21;       // días de memoria para abrir el siguiente uso de una palabra
  const FIRME = 21, ESTABLE = 7; // días de memoria: «firme» para contar aprendizaje; «estable» para pasar a la prueba de un cuantificador
  // Lo que la persona declara al cargar una palabra: es un punto de partida, no una prueba. Cada dimensión se confirma dos veces.
  const PARTIDA = { conocida: 7, dominada: 30 }; // días de memoria que se le suponen
  const CONFIRMAR = 2, ENTRE = 7;                // confirmaciones, y días como mucho entre la primera y la segunda
  const SIEMBRA = 16;                            // versión de la siembra: 1, las escenas; 2, viaje, HSK, economía y tecnología, con la fila en su orden; 3, 才 y 又; 4, el resto de HSK 3 y la primera parte de HSK 4; 5, el resto de HSK 4; 6 a 8, tres partes de HSK 5; 9, la primera parte de HSK 6 y la jerga de economía; 10, la segunda parte de HSK 6; 11, 第三 y los números delante, con el viaje; 14 y 15, revisión de los textos ya guardados; 16, las frases fáciles de gramática
  const ABRE = { m: 1, q: 2, f: 1, d: 1, r: 1 }; // contrastes, pares, moldes, duelos y reglas nuevos por cada diez minutos de práctica del día
  // Cierre del día: lo nuevo o fallado pide un acierto separado; repetir enseguida casi no deja memoria.
  const SEP_TARJETAS = 20, SEP_MIN = 5, FALLOS_DIA = 3;
  const ADELANTO = 0.95;                         // solo se adelanta lo que ya bajó de aquí: cerca del 40 % de su plazo. Antes, el repaso rinde menos de la mitad que esperando
  const MAX_FILAS = 30000;                       // respuestas que se conservan: a cuatro horas diarias, unas seis semanas; el diario de intentos las guarda todas
  const DUDA = 21;                               // días de memoria a partir de los cuales un fallo se confirma al día siguiente antes de bajar la tarjeta
  // Una palabra espera a que su parecida se consolide, sin plazo. Dos salidas: las esenciales del viaje entran a los 21 días,
  // y una parecida que ya falló ocho veces deja de cerrar el paso, porque quizá no se afirme nunca.
  const VALVULA = 21, SALIDA = 8, ESENCIAL = ["cuando no entiendo", "direcciones", "calle", "emergencia"];
  // Los datos nuevos pueden faltar (pruebas, copia vieja de la página): entonces no hay unidades de ese tipo.
  const dato = (f) => { try { return f() || []; } catch (x) { return []; } };
  const GRUPOS = dato(() => CONFUSIONES).map((g) => g.slice(1)), FORMAS = [...dato(() => PARECIDOS), ...dato(() => PARECIDOS_MAS)], NUEVAS = dato(() => PALABRAS), ESC = [...dato(() => ESCENAS), ...NUEVAS], FILA = dato(() => ORDEN_FILA), CLA = dato(() => CLASIFICADORES), MOL = dato(() => MOLDES), ERR = dato(() => ERRORES), OID = dato(() => OIDO), BAS = dato(() => BASICAS);
  const porOID = new Map(OID.map((x) => [x.id, x])), porMOL = new Map(MOL.map((x) => [x.id, x])), porERR = new Map(ERR.map((x) => [x.id, x])), porCLA = new Map(CLA.map((x) => [x.h, x]));
  let e = null, planDe = null, planes = {}, W = [], DEC = 0.1542, FAC = 0.98, sabidas = null, danos = "", perdido = false;

  // ---------- Palabras ----------
  const id = (h, p) => h + "|" + p;
  function hacer(h, p, emoji, usos, tipo = "normal") {
    return { id: id(h, p), h, p, emoji: emoji || "", tipo, usos: usos.map((u, n) => ({ n, ...u })), pausa: false };
  }
  const deMazo = ([h, p, emoji, ...usos]) => hacer(h, p, emoji, usos.map(([es, f, t, n], i) => ({ n: n === undefined ? i : n, es, f, t })));
  const deGramatica = ([h, p, usos]) => hacer(h, p, "", usos.map((u) => ({ ...u, opciones: u.opciones.split(" ") })), "gramatical");
  const deEscena = ([h, p, emoji, escena, ...usos]) => ({ ...hacer(h, p, emoji, usos.map(([es, f, t]) => ({ es, f, t }))), escena });
  function preparada(h, p) {
    const m = MAZO.find((x) => x[0] === h && x[1] === p), g = GRAMATICA.find((x) => x[0] === h && x[1] === p), s = ESC.find((x) => x[0] === h && x[1] === p);
    return m ? deMazo(m) : g ? deGramatica(g) : s ? deEscena(s) : null;
  }
  // Las palabras de base: mazo y gramaticales, una de estas cada cuatro. Las doce primeras (你好, 我, 你, 是…) sostienen todo lo demás: van delante.
  function base() {
    const g = GRAMATICA.map(deGramatica), out = [];
    MAZO.map(deMazo).forEach((w, i) => { out.push(w); if (i % 4 === 3 && g.length) out.push(g.shift()); });
    return [...out, ...g];
  }
  // Frases de ejemplo corregidas: la palabra guardada lleva copia de la suya.
  const CORREGIDAS = { "能不能便宜一点儿？": ["能不能便宜一点儿？", "¿Me puede bajar un poco el precio?"], "这间房间很大。": ["这个房间很大。", "Esta habitación es muy grande."], "太阳很大，带帽子吧。": ["太阳很大，戴帽子吧。", "Hay mucho sol, ponte la gorra."], "她的工作能力很高。": ["她的学习能力很强。", "Tiene gran capacidad de aprendizaje."], "你猜他是谁？": ["你猜他是谁？", "¿Adivinas quién es?"] };
  // Vocabulario que se añade al mazo, una sola vez por versión. Solo entra lo nuevo y se reordena la espera: tarjetas, registro y lo declarado no se tocan.
  function sembrarMazo(s) {
    if ((s.sembrado || 0) >= SIEMBRA) return;
    for (const x of s.sembrado ? NUEVAS : ESC) { const w = s.palabras[id(x[0], x[1])]; if (w) w.escena = w.escena || x[3]; else if (!(s.quitadas || {})[id(x[0], x[1])]) { const v = deEscena(x); s.palabras[v.id] = v; s.cola.push(v.id); } }
    for (const w of GRAMATICA.map(deGramatica)) if (!s.palabras[w.id] && !(s.quitadas || {})[w.id]) { s.palabras[w.id] = w; s.cola.push(w.id); }
    for (const w of Object.values(s.palabras)) for (const u of w.usos) if (!w.mia && !u.mio && CORREGIDAS[u.f]) [u.f, u.t] = CORREGIDAS[u.f];
    // La palabra guardada lleva copia de su texto: aquí toma el significado, la frase y la traducción de hoy. No toca tarjetas, registro ni lo que la persona escribió.
    const hoy = new Map([...ESC.map(deEscena), ...base()].map((w) => [w.id, w]));
    for (const w of Object.values(s.palabras)) { const h = hoy.get(w.id); if (h && !w.mia && h.usos.length === w.usos.length) w.usos.forEach((u) => { const x = h.usos.find((y) => y.n === u.n); if (x && !u.mio) Object.assign(u, x); }); } // mio: lo corrigió la persona en la ficha
    s.sembrado = SIEMBRA;
  }
  // La fila entra sola, de la palabra más necesaria a la menos. El puesto lo da ORDEN_FILA (palabras.js) o, si la persona dijo para qué aprende, metas.js; se rehace al abrir y al unir dispositivos,
  // así que una palabra prioritaria añadida más tarde pasa delante de las que aún no han entrado. Lo ya empezado no depende de la fila.
  // Antes van solo las que la persona adelantó (antes) y las que añadió (mia). A quien llega nuevo le sigue el mazo básico (Metas.BASICO).
  const PUESTO = new Map(FILA.map((i, n) => [i, n]));
  // Los usos de una palabra entran del más común al menos común (decidido por el autor, 30-12-2026). El orden es el de MAZO; el número de cada uso, que lleva su tarjeta, no cambia.
  // Se rehace al abrir y al unir, como la fila. Lo abierto va delante: quien ya empezó por otro uso sigue por ahí.
  const USOS = new Map(MAZO.map(deMazo).filter((w) => w.usos.some((u, i) => u.n !== i)).map((w) => [w.id, w.usos.map((u) => u.n)]));
  function ordenarUsos(s) {
    for (const [i, orden] of USOS) {
      const w = s.palabras[i]; if (!w || w.mia || w.usos.length < 2) continue;
      const puesto = (u) => { const p = orden.indexOf(u.n); return p < 0 ? orden.length + u.n : p; }, xs = w.usos.slice().sort((a, b) => puesto(a) - puesto(b)), abierto = (u) => !!s.cartas["s~" + i + "~" + u.n];
      if (!abierto(xs[0])) xs.sort((a, b) => abierto(b) - abierto(a));
      if (xs.some((u, k) => u !== w.usos[k])) w.usos = xs;
    }
  }
  function ordenarFila(s) {
    ordenarUsos(s);
    if (!s.fila) { // hasta aquí, lo adelantado solo se conocía por estar delante de la base
      const doce = new Set(base().slice(0, 12).map((w) => w.id)), uno = s.cola.findIndex((i) => doce.has(i));
      s.cola.slice(0, Math.max(0, uno)).forEach((i, n) => { if (!s.palabras[i].mia) s.palabras[i].antes = uno - n; }); s.fila = 1;
    }
    const nuevo = Metas.nuevo(s), segun = Metas.puesto(s.metas, Date.now(), nuevo) || PUESTO, puesto = s.cola.map((i, n) => { const w = s.palabras[i], p = segun.get(i), b = nuevo ? Metas.BASICO.get(i) : undefined; return [i, w.antes ? 0 : w.mia ? 1 : b !== undefined ? 2 : p === undefined ? 4 : 3, w.antes ? -w.antes : w.mia ? n : b !== undefined ? b : p === undefined ? n : p]; });
    s.cola = puesto.sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
  }
  function inicial() {
    const s = { v: 1, palabras: {}, cola: [], cartas: {}, registro: [], sonidos: {}, ajustes: { ...AJUSTES }, respaldo: 0, niveles: 2, sesiones: [], historias: [], piezas: {}, propias: [], clas: {}, traer: {}, quitadas: {}, cuando: {}, sembrado: 0 };
    for (const w of base()) { s.palabras[w.id] = w; s.cola.push(w.id); }
    sembrarMazo(s); ordenarFila(s);
    return s;
  }

  // ---------- Guardar ----------
  // Al restaurar una copia, un dato ilegible la rechaza entera. Al abrir la página se quita solo lo ilegible: una tarjeta rota no puede costar todo el progreso.
  const FALTA = { d: 5, i: 1, r: 1, l: 0, e: 2 };
  function revisar(s, quitados) {
    if (!s || s.v !== 1 || !s.palabras || typeof s.palabras !== "object" || !s.cartas || typeof s.cartas !== "object" || !Array.isArray(s.cola) || !Array.isArray(s.registro)) throw new Error("formato");
    const malo = (donde, k, que) => { if (!quitados) throw new Error(que); delete donde[k]; quitados.push(k); };
    for (const [k, w] of Object.entries(s.palabras)) if (!w || k !== w.id || typeof w.h !== "string" || typeof w.p !== "string" || !Array.isArray(w.usos) || !w.usos.length || w.usos.some((u) => !u || typeof u.es !== "string")) malo(s.palabras, k, "palabra");
    for (const [k, c] of Object.entries(s.cartas)) if (!c || !Number.isFinite(c.due) || !(c.s > 0) || !Number.isFinite(c.u)) malo(s.cartas, k, "tarjeta");
      else { if (c.z !== undefined && !(Number.isInteger(c.z) && c.z >= 0)) delete c.z; for (const x in FALTA) if (!Number.isFinite(c[x])) c[x] = x === "i" ? Math.max(1, Math.round(c.s)) : FALTA[x]; } // sin uno de estos números, la primera respuesta la dejaba ilegible
    const filas = s.registro.filter((r) => Array.isArray(r) && Number.isFinite(r[0]) && typeof r[1] === "string");
    if (filas.length !== s.registro.length) { if (!quitados) throw new Error("registro"); quitados.push("registro"); s.registro = filas; }
    s.ajustes = { ...AJUSTES, ...s.ajustes };
    // El umbral de fábrica bajó de 90 a 84 % (26 de diciembre de 2026). Si la persona lo eligió después en Ajustes, manda su elección.
    if ([0.85, 0.9].includes(s.ajustes.retencion) && !(s.cuando && s.cuando.retencion)) s.ajustes.retencion = AJUSTES.retencion;
    for (const k of ["retencion", "dominio"]) if (!(s.ajustes[k] > 0)) s.ajustes[k] = AJUSTES[k];
    for (const k of ["rutas", "numeros"]) if (s[k]) { if (typeof s[k] !== "object" || Array.isArray(s[k])) delete s[k]; else s[k] = { u: {}, pasado: {}, n: 0, ids: [], examen: {}, ...s[k] }; }
    // Contadores y listas que se recorren al dibujar: una fila ilegible en la copia dejaba la página en blanco. Se quita la fila.
    const mapa = (k, sirve) => { if (s[k] === undefined) return; if (!s[k] || typeof s[k] !== "object" || Array.isArray(s[k])) return void delete s[k]; for (const [i, x] of Object.entries(s[k])) if (!sirve(x)) delete s[k][i]; }, par = (x) => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite), numeros = (x) => Array.isArray(x) && x.every(Number.isFinite);
    mapa("sonidos", par); mapa("piezas", par); mapa("dudas", par); mapa("cruces", (c) => c && numeros(c.ok) && Array.isArray(c.d) && Number.isFinite(c.v));
    const pm = s.primeros; if (pm && !(Number.isFinite(pm.t) && [pm.n, pm.hecho, pm.salto].every((x) => x === undefined || Number.isFinite(x)))) delete s.primeros;
    const mu = s.muneco; if (mu && !(Number.isFinite(mu.t) && mu.o && typeof mu.o === "object" && ["h", "p"].every((k) => typeof mu[k] === "string" && mu[k].length <= 40))) delete s.muneco;
    const no = s.nombre; if (no && !(Number.isFinite(no.t) && ["h", "p"].every((k) => typeof no[k] === "string" && no[k].length <= 40))) delete s.nombre;
    if (s.optimo && !(numeros(s.optimo) && s.optimo.length === 3)) delete s.optimo;
    const sa = s.sabidas; if (sa && !(Number.isFinite(sa.t) && Array.isArray(sa.tr) && sa.tr.every((x) => numeros(x) && x.length === 3) && ["p", "h"].every((k) => sa[k] && typeof sa[k] === "object") && Object.values(sa.p).every((x) => par(x) && sa.tr[x[1]]) && Object.values(sa.h).every(Array.isArray) && (!sa.n || typeof sa.n === "object"))) delete s.sabidas;
    s.sonidos = s.sonidos || {};
    // Lo que no existía antes de las sesiones por bloques, las frases y los cuantificadores.
    for (const k of ["sesiones", "propias", "historias"]) if (!Array.isArray(s[k])) s[k] = [];
    s.sesiones = s.sesiones.filter((x) => Array.isArray(x) && x.length > 2 && x.every(Number.isFinite));
    if (s.ruido && !(Number.isInteger(s.ruido.n) && s.ruido.n >= 0 && s.ruido.n < 8 && Array.isArray(s.ruido.lista))) delete s.ruido;
    if (s.carteles) { if (typeof s.carteles !== "object" || Array.isArray(s.carteles)) delete s.carteles; else for (const [h, x] of Object.entries(s.carteles)) if (!Array.isArray(x) || x.length !== 5 || !x.every(Number.isFinite) || x[0] < 0 || x[0] > 5) delete s.carteles[h]; }
    // Una causa ilegible se quita y ya: se vuelve a buscar con el diario al día siguiente.
    const ca = s.causas, buenas = (p) => p && typeof p.causa === "string" && Number.isFinite(p.desde);
    if (ca && !(Array.isArray(ca.pasadas) && ca.pasadas.every((p) => buenas(p) && Number.isFinite(p.hasta)) && (!ca.abierta || (buenas(ca.abierta) && Array.isArray(ca.abierta.palabras) && Number.isFinite(ca.abierta.mal) && Number.isFinite(ca.abierta.esperado))))) delete s.causas;
    s.historias = s.historias.filter((h) => h && typeof h.id === "string" && typeof h.titulo === "string" && Array.isArray(h.lineas) && h.lineas.every((l) => l === 0 || (Array.isArray(l) && typeof l[0] === "string")) && ["nombres", "voces", "preguntas"].every((k) => Array.isArray(h[k]) && h[k].every((x) => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string")));
    for (const k of ["piezas", "clas", "traer", "quitadas", "cuando"]) if (!s[k] || typeof s[k] !== "object" || Array.isArray(s[k])) s[k] = {};
    // El examen de nivel a medias: si no se puede leer, se empieza otro.
    const ex = s.examen, reja = (x) => x && Array.isArray(x.hechas) && Array.isArray(x.peso) && x.peso.length === Nivel.TAMANO && x.peso.every(Number.isFinite), lista = (x) => x === undefined || Array.isArray(x);
    if (ex && !(typeof ex.paso === "string" && Number.isFinite(ex.t) && (!["preguntas", "voz", "resultado"].includes(ex.paso) || ex.soloVoz || reja(ex.e)) && (!ex.q || (typeof ex.q.h === "string" && Array.isArray(ex.q.opciones))) && lista(ex.senales) && (!ex.voz || ["ks", "leidas", "otra", "dichas"].every((k) => Array.isArray(ex.voz[k]))))) delete s.examen;
    if (!s.hoy || typeof s.hoy !== "object" || typeof s.hoy.c !== "object" || !s.hoy.c) delete s.hoy;
    s.propias = s.propias.filter((p) => p && typeof p.id === "string" && typeof p.zh === "string");
    s.cola = s.cola.filter((x) => s.palabras[x]);
    if (!s.niveles) { // las marcadas antes con «Ya la sé» pasan a «la conozco», también por confirmar
      for (const [t, k, n, seg] of s.registro) {
        const w = k[0] === "s" && n === 4 && !seg && s.palabras[k.split("~")[1]], c = s.cartas[k];
        if (!w || !c || c.r > 1) continue;
        w.nivel = "conocida";
        for (const x of [k, "e~" + w.id, ...han(w.h).map((y) => "c~" + y)]) if (s.cartas[x] && s.cartas[x].r <= 1 && s.registro.some((r) => r[1] === x && r[2] === 4 && !r[3])) s.cartas[x] = supuesta("conocida", t);
      }
      s.niveles = 1;
    }
    if (s.niveles === 1) { // lo declarado suponía también decir y escribir: lo que de eso no se ha respondido nunca se suelta, y se abre a su turno
      for (const k in s.cartas) if ((k[0] === "p" || k[0] === "c") && k[1] === "~" && s.cartas[k].v === CONFIRMAR) delete s.cartas[k];
      for (const w of Object.values(s.palabras)) if (PARTIDA[w.nivel]) w.completa = true; // si no, volverían todas a la pila y no entrarían nuevas
      s.niveles = 2;
    }
    sembrarMazo(s); ordenarFila(s);
    return s;
  }
  // Deja listo un estado leído. texto: la copia de la que sale, para apartarla si algo no se pudo leer.
  function usar(s, texto) {
    danos = "";
    if (!s && !texto) e = inicial();
    else {
      const quitados = [];
      try {
        e = revisar(s || JSON.parse(texto), quitados);
        if (quitados.length) { danos = "Al abrir encontré " + quitados.length + (quitados.length === 1 ? " dato ilegible y lo aparté" : " datos ilegibles y los aparté") + "; el resto de tu progreso está intacto."; Almacen.apartar("dañado", texto || JSON.stringify(s)); }
      } catch (x) { Almacen.apartar("dañado", texto || JSON.stringify(s)); danos = "No pude leer el progreso guardado. Lo aparté sin borrarlo y empecé de cero: antes de seguir, restaura tu última copia en Ajustes."; perdido = true; e = inicial(); }
    }
    previo = null; sueltos = []; tocadas.clear(); afinar(); empalmar();
  }
  function cargar() { let t = null; try { t = localStorage.getItem(CLAVE); } catch (x) {} usar(null, t); }
  // La entrada normal: lee la base por partes. La primera vez toma el progreso que estaba en localStorage y lo deja también allí.
  async function abrir() {
    const { s, texto, perdida, danada, otra } = await Almacen.abrir();
    let unida = null; if (otra) try { unida = Nube.unir(revisar(s || JSON.parse(texto), []), revisar(otra, [])); } catch (x) {} // sin poder unirlas, manda la de siempre
    usar(unida || s, s || unida ? null : texto); if (!perdida) guardar(); // el espejo puede ser viejo: guardarlo ahora lo haría pasar por lo más nuevo
    if (perdida || danada) perdido = true;
    if (danada && !danos) danos = "Una parte de tu progreso guardado no se pudo leer. " + (unida ? "La completé con la otra copia de este dispositivo." : "Cargué lo demás y aparté lo dañado.");
    if (!danos && relojAtrasado()) danos = "La fecha de este dispositivo parece atrasada: hay respuestas tuyas de días que aún no llegan. Corrígela antes de practicar.";
    if (perdida && !danos) danos = "El navegador no abrió la base donde está tu progreso más reciente y cargué la copia anterior. Cierra la página y vuelve a abrirla antes de practicar.";
  }
  // que: { cartas, palabras } cambiadas, para no recorrer todo en cada respuesta. Sin él, se compara el progreso entero.
  const tocadas = new Set(); // palabras marcadas al calcular (completa, aplazada): van en el siguiente guardado
  function guardar(que) {
    sabidas = null; if (quieta) quieta = {};
    if (que && tocadas.size) que = { ...que, palabras: [...(que.palabras || []), ...tocadas] };
    tocadas.clear(); Almacen.guardar(e, que);
  }
  // De la librería solo se toma cómo cambia la memoria (estabilidad y dificultad). Cuándo vuelve una tarjeta se calcula aquí.
  function afinar() {
    sabidas = null; const motor = (w) => FSRS.fsrs({ request_retention: 0.9, enable_fuzz: false, enable_short_term: false, maximum_interval: 3650, ...(w ? { w } : {}) });
    W = motor().parameters.w; DEC = W[20]; FAC = Math.pow(0.9, -1 / DEC) - 1; planes = {};
    planDe = (dim) => { const v = e.memoria && e.memoria.dims, d = v ? (v[dim] ? dim : "todo") : "de"; return planes[d] || (planes[d] = motor(v ? Memoria.pesos(W, v[d]) : null)); };
    replazar(e);
  }
  // ¿Falta mirar el diario hoy? Las causas se buscan una vez al día; la memoria que llegó unida de otro dispositivo se aplica enseguida.
  const porAnalizar = (ahora = Date.now()) => !e.causas || e.causas.dia !== diaEstudio(ahora) || !!(e.memoria && e.memoria.unida);
  // Ajusta la memoria a la de la persona con las filas del diario, y rehace la duración y la fecha de cada tarjeta. Una vez por día de estudio y solo si hay bastante nuevo.
  // Las tarjetas cuya historia no está completa en el diario (declaradas, traídas de otra copia: no coinciden sus repasos o la hora del último) no se tocan.
  const puntuan = (diario) => diario.reduce((n, f) => n + (f[5] === "r" || f[5] === "a"), 0);
  const tocaAjustar = (n, ahora) => { const m = e.memoria || {}; return m.dia !== diaEstudio(ahora) && n >= Memoria.MINIMO && n >= (m.vistas || 0) * 1.2; };
  // Lo que Memoria.ajustar necesita, para que la página lo calcule en otro hilo; null si hoy no toca. Con el resultado se llama a aprender(diario, ahora, hecho).
  const paraAjustar = (diario, ahora = Date.now()) => !tocaAjustar(puntuan(diario), ahora) ? null : { diario, w: [...W], activa: !!(e.memoria || {}).dims, dias: new Map(diario.map((f) => [f[0], numDia(f[0])])), cartas: Object.fromEntries(Object.entries(e.cartas).map(([k, c]) => [k, { q: c.q }])) };
  function aprender(diario, ahora = Date.now(), hecho = null) {
    const m = e.memoria || {}, d = diaEstudio(ahora), puntuadas = puntuan(diario), toca = tocaAjustar(puntuadas, ahora);
    if (!toca && !m.unida) return false; // unida: llegó de otro dispositivo; los valores ya están, falta pasarlos a las tarjetas que se repasaron sin ellos
    const r = toca ? hecho || Memoria.ajustar(diario, e.cartas, numDia, W, !!m.dims) : m, antes = m.dims || null;
    e.memoria = { dia: d, vistas: toca ? puntuadas : m.vistas, n: r.n, gana: r.gana, dims: r.dims };
    if (antes || r.dims) {
      const pasadas = [];
      for (const [k, [s, veces, ultima]] of Memoria.duraciones(diario, e.cartas, numDia, W, r.dims)) {
        const c = e.cartas[k]; if (c.v || c.r !== veces || c.u !== ultima || Math.abs(s - c.s) <= 0.001 * c.s + 0.002) continue;
        const estaba = c.due > ahora; c.s = +s.toFixed(3); if (c.q) continue;
        plazo(c); if (estaba && c.due <= ahora) pasadas.push(c);
      }
      // Lo que con la cuenta nueva ya debía haberse repasado se reparte en una semana, lo más débil primero: un ajuste no puede crear una pila.
      pasadas.sort((x, y) => prob(x, ahora) - prob(y, ahora)).forEach((c, i) => { c.due = inicioDia(ahora, Math.floor(i / pasadas.length * 7)); });
    }
    afinar(); guardar(); return true;
  }
  // Causas: cuando fallan varias palabras que comparten un sonido o un tono, se trabaja el sonido. Se busca una vez al día, con el diario; la cuenta está en causas.js.
  // Una sola a la vez, con rondas de oído de sus contrastes. Las palabras siguen su calendario: aquí nada sube ni baja.
  // La dosis sale de Wang y otros (1999): 720 ensayos con corrección bajaron los fallos de tono de 31 a 10 %, y duró seis meses. Son 144 rondas de cinco, unas tres semanas a ocho por día.
  // e.causas = { dia, abierta: { causa, desde, palabras, mal, esperado, n, van, terca }, pasadas: [{ causa, desde, hasta }] }
  const RONDA = { cada: 420, tope: 8, curso: 144, minimo: 48, pruebas: 20, sin: 28 };
  function causas(diario, ahora = Date.now()) {
    if (typeof Causas === "undefined") return false;
    const x = e.causas || (e.causas = { dia: null, abierta: null, pasadas: [] }), d = diaEstudio(ahora);
    if (x.dia === d) return false;
    x.dia = d;
    const abre = (c) => ({ causa: c.causa, desde: ahora, hechas: 0, palabras: c.palabras.slice(0, 8), mal: c.mal, esperado: c.esperado, n: c.n });
    const cortes = {}; for (const p of x.pasadas) cortes[p.causa] = p.hasta;
    if (x.abierta) {
      const a = x.abierta, v = Causas.desde(Causas.pruebas(diario, e.palabras, numDia, ahora, cortes), a.causa, a.desde); a.van = { mal: v.mal, esperado: v.esp, n: v.n };
      // No se cierra por una buena racha: hace falta un tercio del curso y veinte pruebas nuevas.
      if (v.superada && v.n >= RONDA.pruebas && (a.hechas >= RONDA.minimo || !contrastes(a).length)) { x.pasadas.push({ causa: a.causa, desde: a.desde, hasta: ahora }); cortes[a.causa] = ahora; x.abierta = null; }
      // Sin rondas que hacer no hay curso que terminar: a las cuatro semanas deja sitio a otra. Si el sonido sigue fallando, vuelve a salir con pruebas nuevas.
      else if (!contrastes(a).length && ahora - a.desde > RONDA.sin * DIA) { x.pasadas.push({ causa: a.causa, desde: a.desde, hasta: ahora }); cortes[a.causa] = ahora; x.abierta = null; }
      else a.terca = a.hechas >= RONDA.curso && v.n >= RONDA.pruebas;
      // Terminó el curso y no cede: si hay otra causa, que no dependa de esta, le deja el sitio. Más rondas de lo mismo no la van a arreglar y tapaban a las demás.
      if (x.abierta && a.terca) {
        const [c] = Causas.deP(Causas.pruebas(diario, e.palabras, numDia, ahora, cortes).filter((p) => !p.xs.includes(a.causa)));
        if (c) { x.pasadas.push({ causa: a.causa, desde: a.desde, hasta: ahora, terca: true }); x.abierta = abre(c); }
      }
    }
    if (!x.abierta) { const [c] = Causas.buscar(diario, e.palabras, numDia, ahora, cortes); if (c) x.abierta = abre(c); }
    // Un sonido sin contraste para oír: vuelven hoy hasta tres de las palabras que lo delatan, las que llevan más sin oírse y solo si ya bajaron algo: repetir lo fresco no enseña.
    // No es parte de ninguna tarjeta: «Deshacer» no lo toca.
    if (x.abierta && !contrastes(x.abierta).length) { x.abierta.palabras.map((i) => "e~" + i).filter((k) => e.cartas[k] && !recien(e.cartas[k], ahora) && prob(e.cartas[k], ahora) <= ADELANTO).sort((p, q) => e.cartas[p].u - e.cartas[q].u).slice(0, 3).forEach((k) => culpar(k, ahora)); sueltos = []; }
    guardar({}); return true;
  }
  // Qué otra forma de estudiar proponer hoy, y por qué. Ver Causas.propone. Quien la muestra decide cada cuánto y qué se calló.
  const propone = (diario, { usos, hay } = {}, ahora = Date.now()) => typeof Causas === "undefined" ? null : Causas.propone({ diario, palabras: e.palabras, numDia, usos, hay, cortes: Object.fromEntries(((e.causas || {}).pasadas || []).map((p) => [p.causa, p.hasta])) }, ahora);
  const contrastes = (a) => { const suyos = Causas.miembros(a.causa); return OID.filter((c) => (c.sonidos || []).some((s) => suyos.includes(s))); };
  // La ronda que toca ahora: una cada siete minutos de práctica del día, hasta ocho. Primero el contraste que menos salió hoy y, a igualdad, el menos firme. Terminado el curso, una al día.
  function rondaDe(ahora) {
    const a = typeof Causas !== "undefined" && e.causas && e.causas.abierta, xs = a ? contrastes(a) : []; if (!xs.length) return null;
    const d = diaEstudio(ahora), reg = e.registro, van = new Map(xs.map((c) => ["m~" + c.id, 0])); let n = 0;
    for (let i = reg.length - 1; i >= 0 && diaEstudio(reg[i][0]) === d; i--) if (van.has(reg[i][1])) { van.set(reg[i][1], van.get(reg[i][1]) + 1); n++; }
    if (n >= (a.terca ? 1 : Math.min(RONDA.tope, 1 + Math.floor(segHoy(ahora) / RONDA.cada)))) return null;
    const s = (c) => (e.cartas["m~" + c.id] || {}).s || 0, c = xs.reduce((p, q) => (van.get("m~" + q.id) - van.get("m~" + p.id) || s(q) - s(p)) < 0 ? q : p);
    return { k: "m~" + c.id, dim: "m", u: c, habilidad: true };
  }
  // Para la página: la causa abierta con sus palabras y contrastes, y las ya superadas.
  function causa() {
    const x = e.causas, a = x && x.abierta; if (typeof Causas === "undefined" || !x) return null;
    return { abierta: a ? { ...a, nombre: Causas.nombre(a.causa), palabras: a.palabras.map((i) => e.palabras[i]).filter(Boolean), contrastes: contrastes(a).map((c) => c.nombre), curso: RONDA.curso } : null, pasadas: x.pasadas.map((p) => ({ ...p, nombre: Causas.nombre(p.causa) })) };
  }
  // Al cambiar la meta se apunta cuándo: los días anteriores ya no dicen cuánto se va a estudiar.
  // cuando: a qué hora se cambió cada ajuste. Al unir dos dispositivos manda el cambio más reciente, no el dispositivo que practicó de último.
  function ajustar(k, v) { e.ajustes[k] = v; (e.cuando || (e.cuando = {}))[k] = Date.now(); if (k === "retencion" || k === "dominio") { afinar(); return guardar(); } guardar({}); }
  // Fecha y plazo con la cuenta de ahora. Lo que estaba citado antes de su plazo (pieza que falló, habilidad de pronunciar) conserva esa cita.
  // Un día y medio de margen: al volver de otro huso, la misma fecha queda hasta trece horas corrida y no es una cita.
  const plazo = (c) => { if (c.h) return; const cita = c.due < inicioDia(c.u, c.i) - 1.5 * DIA ? c.due : Infinity; c.i = intervalo(c.s); c.due = Math.min(cita, inicioDia(c.u, c.i)); };
  // Al cambiar el umbral, las tarjetas que ya existían reciben el plazo que les toca. Lo que con él ya estaría vencido se reparte en una semana. s.plazos: el umbral con que se pusieron las fechas.
  function replazar(s, ahora = Date.now()) {
    const cual = s.ajustes.retencion + "/" + s.ajustes.dominio; if (s.plazos === cual) return;
    s.plazos = cual; const pasadas = [];
    for (const k in s.cartas) {
      const c = s.cartas[k]; if (c.v || c.q) continue;
      const estaba = c.due > ahora; plazo(c); if (estaba && c.due <= ahora) pasadas.push(c);
    }
    pasadas.sort((x, y) => prob(x, ahora) - prob(y, ahora)).forEach((c, i) => { c.due = inicioDia(ahora, Math.floor(i / pasadas.length * 7)); });
  }

  // ---------- Memoria (FSRS) y puntos ----------
  // La librería cuenta días en hora universal: se le pasan las fechas corridas para que su día sea el de estudio de aquí.
  const corrida = (t) => new Date(t - new Date(t).getTimezoneOffset() * 60000 - HORA_DIA * 3600000);
  const numDia = porCuarto((t) => Math.floor(+corrida(t) / DIA));
  const diasEntre = (a, b) => numDia(b) - numDia(a);
  // Vence por día, no por hora: lo programado antes de un viaje para hoy toca hoy también en otro huso horario. Lo visto hace menos de cinco horas no toca aunque haya cambiado el día
  // (medianoche larga, 4 a. m., otra zona horaria): sin separación no hay repaso.
  const SEPARA = 5 * 3600000;
  const recien = (c, ahora) => diasEntre(c.u, ahora) < 1 || ahora - c.u < SEPARA;
  const vence = (c, ahora) => diasEntre(ahora, c.due) <= 0 && !recien(c, ahora);
  const inicioDia = (t, mas = 0) => { const d = new Date(t - HORA_DIA * 3600000); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + mas, HORA_DIA); };
  const aFsrs = (c) => c ? { due: corrida(c.due), stability: c.s, difficulty: c.d, elapsed_days: 0, scheduled_days: c.i, learning_steps: 0, reps: c.r, lapses: c.l, state: c.e, last_review: corrida(c.u) } : FSRS.createEmptyCard(corrida(Date.now()));
  // Una tarjeta entra a la cola cuando su probabilidad de recuerdo baja al umbral: 84 % (lo que diga Ajustes), cinco puntos menos si ya está aprendida.
  const umbral = (s) => Math.min(0.97, Math.max(0.7, e.ajustes.retencion - (s >= e.ajustes.dominio ? 0.05 : 0)));
  const intervalo = (s) => Math.min(3650, Math.max(1, Math.round(s / FAC * (Math.pow(umbral(s), -1 / DEC) - 1))));
  const deFsrs = (c, ahora) => { const s = +c.stability.toFixed(3), i = intervalo(s); return { due: inicioDia(ahora, i), s, d: +c.difficulty.toFixed(3), i, r: c.reps, l: c.lapses, e: c.state, u: ahora }; };
  // Probabilidad de acertar una tarjeta ahora. Cuenta días de estudio enteros: lo repasado hoy no se ha degradado.
  const prob = (c, ahora = Date.now()) => { const t = diasEntre(c.u, ahora); return t < 1 ? 1 : Math.pow(1 + FAC * t / Math.max(0.01, c.s), -DEC); };
  // Puntos: 0 a 100. Suben con la memoria (100 = aguanta «dominio» días) y se degradan con el tiempo sin repasar. Lo declarado y sin confirmar cuenta a medias.
  const lleno = (s) => 100 * Math.log(1 + s) / Math.log(1 + e.ajustes.dominio);
  // En duda (q: cuánto se recordaba al fallar): baja un poco desde donde estaba, para que un fallo nunca sume.
  const EN_DUDA = 0.9;
  const puntos = (c, ahora = Date.now()) => c ? Math.min(100, lleno(c.s)) * prob(c, ahora) * probado01(c) * (c.q ? Math.min(1, c.q) * EN_DUDA : 1) : 0;
  // Prioridad: puntos esperados que suma repasar ahora, por segundo. Cuenta el acierto, el fallo (que además tarda más) y la duración de la tarjeta.
  // Una tarjeta vista hoy vale 0: repetirla el mismo día no cambia su memoria de largo plazo.
  function prioridad(c, ahora, seg, dim) {
    const W = planDe(dim).parameters.w;
    if (diasEntre(c.u, ahora) < 1) return 0;
    const r = prob(c, ahora), s = Math.max(0.01, c.s), d = c.d || 5;
    const ok = s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1));
    const mal = Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]));
    return (r * (lleno(ok) - lleno(s)) + (1 - r) * lleno(mal)) / (Math.max(3, seg) * (1 + 1.25 * (1 - r)));
  }
  // Calibración: con registro suficiente, cada dimensión compara lo que el calendario predijo con lo que se acertó.
  // Solo se muestra. No mueve el calendario: un total de fallos no dice si fueron olvidos o despistes, y repasar más por despistes quita tiempo a lo nuevo.
  function calibracion(ahora = Date.now()) {
    const desde = ahora - 120 * DIA, por = {};
    for (const [t, k, n, , r, , , segunda] of e.registro) { if (t < desde || r == null || !n) continue; const d = por[k[0]] || (por[k[0]] = [0, 0, 0]); d[0]++; d[1] += r / 100; d[2] += n > 1 && !segunda ? 1 : 0; }
    return Object.entries(por).map(([dim, [n, p, a]]) => ({ dim, n, predicho: p / n, real: a / n, ajuste: 0 }));
  }
  // ¿Se queda lo que entra? El primer repaso de otro día de cada tarjeta, según cuántas palabras nuevas entraron el día en que se abrió.
  // Es lo que diría si abrir muchas a la vez enseña menos: el calendario supone que no. Solo se muestra.
  const TANDAS = [30, 80, Infinity];
  function primerRepaso() {
    const nuevas = new Map(), abierta = new Map(), hechas = new Set(), out = TANDAS.map((hasta) => ({ hasta, n: 0, previsto: 0, real: 0 })), por = [];
    for (const [t, k, n, , r, hoyOtra, vista, segunda] of e.registro) {
      if (hoyOtra || vista || !n || !"secp".includes(k[0]) || k[1] !== "~") continue;
      const d = diaEstudio(t);
      if (!abierta.has(k)) { abierta.set(k, r == null ? d : null); if (r == null && k[0] === "s") nuevas.set(d, (nuevas.get(d) || 0) + 1); }
      else if (r != null && !hechas.has(k)) { hechas.add(k); if (abierta.get(k) !== null) por.push([abierta.get(k), r / 100, n > 1 && !segunda]); }
    }
    for (const [d, p, bien] of por) { const o = out.find((x) => (nuevas.get(d) || 0) <= x.hasta); o.n++; o.previsto += p; o.real += bien; }
    return out.filter((o) => o.n).map((o) => ({ ...o, previsto: o.previsto / o.n, real: o.real / o.n }));
  }
  // Lo que muestra cada botón de nota: tiene que coincidir con lo que hará calificar, también con el fallo en duda.
  // pistas: las gastadas al escribir este carácter; de ellas depende si le faltarán limpias.
  const intervalos = (k, ahora = Date.now(), olvido = false, pistas = 0) => {
    const c = e.cartas[k], r = planDe(k[0]).repeat(aFsrs(c), corrida(ahora)), z = c && k.startsWith("c~") ? (pistas ? 0 : Math.min(LIMPIAS, limpias(k, c) + 1)) : LIMPIAS, cita = (s, d) => pideLimpias(s, z) ? Math.min(d, CITA_LIMPIA) : d;
    return [1, 2, 3, 4].map((g) => { if (c && c.q && g > 1) return cita(c.s, intervalo(c.s)); if (g === 1 && !olvido && dudosa(c)) return 1; const s = r[g].card.stability, d = g > 1 ? cita(s, intervalo(s)) : intervalo(s); return g > 1 && c && c.v === CONFIRMAR ? Math.min(d, ENTRE) : d; });
  };
  // Si el teléfono tuvo la fecha adelantada, hay tarjetas «vistas» en el futuro y nada las movería hasta que ese día llegue: se traen a ayer, con el mismo plazo.
  // Al revés no: si el reloj de ahora está atrasado, todo lo repasado parece futuro, y traerlo a ayer correría la fecha de todas las tarjetas.
  // Se nota en el registro: tres o más días de práctica «por venir», seguidos de los ya pasados. Entonces no se toca nada y se avisa.
  function relojAtrasado(ahora = Date.now()) {
    let antes = -Infinity, primera = Infinity, ultima = -Infinity; const dias = new Set();
    for (const [t] of e.registro) if (t > ahora + DIA / 2) { dias.add(numDia(t)); primera = Math.min(primera, t); ultima = Math.max(ultima, t); } else antes = Math.max(antes, t);
    return dias.size >= 3 && (antes === -Infinity || primera - antes <= ultima - primera);
  }
  function sanar(ahora = Date.now()) { let mira = false; for (const k in e.cartas) if (e.cartas[k].u - ahora > DIA / 2) { mira = true; break; } if (!mira || relojAtrasado(ahora)) return; for (const k in e.cartas) { const c = e.cartas[k], de = c.u - ahora; if (de > DIA / 2) { c.u -= de + DIA; c.due = inicioDia(c.u, c.i); } } }
  // Lo de hoy: cuántas tarjetas van y cuáles esperan su cierre. c[k] = [estado, cuándo, tarjetas que iban, fallos]; estado 0 pendiente, 1 cerrada, 2 queda para mañana.
  function hoy(ahora = Date.now()) { const d = diaEstudio(ahora); if (!e.hoy || e.hoy.dia !== d) e.hoy = { dia: d, n: 0, c: {} }; return e.hoy; }
  // Deshacer: previo guarda cómo revertir la última nota; sueltos, lo anotado durante la tarjeta en curso (piezas, culpas), que se deshace con ella.
  let previo = null, sueltos = [];
  const deshacible = (pasos) => { previo = { fila: null, pasos }; sueltos = []; }; // para lo que se responde fuera del calendario (Sabidas.yaSabia)
  const alDeshacer = (f) => { if (sueltos.length < 60) sueltos.push(f); }; // para lo que otros módulos anotan durante la tarjeta
  const tomarSueltos = () => { const p = sueltos; sueltos = []; return p; };
  const enDuda = (c, ahora) => Math.max(0.01, +prob(c, ahora).toFixed(2));
  const dudosa = (c) => !!c && !c.v && !c.q && c.s >= DUDA;
  // Un fallo en una tarjeta firme puede ser despiste. No baja todavía: queda en duda (q) y se pregunta al día siguiente. Si acierta, conserva su nivel; si falla, fue olvido.
  // olvido: true cuando ya se le dio un segundo intento sin ver la respuesta y tampoco salió; entonces no hay nada que confirmar.
  // Escrituras seguidas sin pistas, cada una en un repaso de otro día: carta.z, hasta LIMPIAS. Las pide «dominada», además de la memoria.
  // La primera vez no cuenta: se acaba de calcar. Elegir entre caracteres no es escribir: no suma ni resta, y sin z no se le pide nada.
  // Sin z y con historia, es de antes de esta regla. Si ya estaba dominado, conserva lo logrado; si no, se le cuentan los aciertos seguidos que tenga anotados.
  // Decidido por el autor (30 de diciembre): con la memoria ya cumplida y sin las tres, vuelve a los 30 días como mucho. Si no, el repaso siguiente caía a más de cien y casi ninguno llegaba en un año.
  const LIMPIAS = 3, CITA_LIMPIA = 30;
  const pideLimpias = (s, z) => e.ajustes.caracter === "escribir" && s >= e.ajustes.dominio && z < LIMPIAS;
  function limpias(k, c = e.cartas[k]) {
    if (!c) return 0; if (c.z !== undefined) return c.z; if (c.v) return 0; if (c.s >= e.ajustes.dominio) return LIMPIAS;
    const suyas = e.registro.filter((r) => r[1] === k && !r[5]); let n = 0; for (let i = suyas.length - 1; i > 0 && suyas[i][2] >= 3; i--) n++;
    return Math.min(LIMPIAS, n);
  }
  function contarLimpia(k, antes, nota, x) {
    if (k[0] !== "c" || k[1] !== "~" || !x || !(x.tr || x.ps) || x.fo === "elegir") { if (antes && antes.z !== undefined) e.cartas[k].z = antes.z; return; }
    const limpia = nota > 1 && !(x.tr && !x.tr[0]) && !(x.ps ? x.ps[0] : x.tr[2]);
    const c = e.cartas[k]; c.z = !antes || !limpia ? 0 : Math.min(LIMPIAS, limpias(k, antes) + 1);
    if (!c.q && pideLimpias(c.s, c.z)) c.due = Math.min(c.due, inicioDia(c.u, CITA_LIMPIA));
  }
  function calificar(k, nota, segundos = 0, ahora = Date.now(), { olvido = false, senales = null } = {}) {
    // La prueba de dominio de un cuantificador usa un sustantivo de reserva y no crea tarjeta.
    if (k[0] === "q" && !e.cartas[k] && !unidad(k)) { const [, cl, h] = k.split("~"); if (reservaDe(cl, h)) return probado(cl, h, nota > 1, segundos, ahora, senales); }
    const antes = e.cartas[k], pasos = tomarSueltos(), h = hoy(ahora), marca = h.c[k] ? [...h.c[k]] : null, iban = h.n;
    pasos.push(() => { if (antes) e.cartas[k] = antes; else delete e.cartas[k]; if (marca) h.c[k] = marca; else delete h.c[k]; h.n = iban; });
    h.n++;
    // Segunda vez en el mismo día: no mueve la memoria de largo plazo (ni sube ni baja). Solo dice si la tarjeta quedó cerrada por hoy.
    const mismoDia = !!antes && recien(antes, ahora);
    if (mismoDia) {
      const a = h.c[k];
      if (a && a[0] === 0) { if (nota > 1) a[0] = 1; else if (++a[3] >= FALLOS_DIA) a[0] = 2; a[1] = ahora; a[2] = h.n; }
      else if (nota === 1 && !(a && a[0] === 2)) h.c[k] = [0, ahora, h.n, 1]; // lo que ya quedó para mañana no se vuelve a abrir
      // Falló hoy las tres veces: vuelve mañana aunque su primera respuesta, recién vista, le hubiera dado más plazo. La memoria no se toca.
      if (a && a[0] === 2 && nota === 1) e.cartas[k] = { ...antes, due: Math.min(antes.due, inicioDia(ahora, 1)) };
    } else if (nota === 1 && !olvido && dudosa(antes)) {
      e.cartas[k] = { ...antes, q: enDuda(antes, ahora), u: ahora, i: 1, due: inicioDia(ahora, 1) };
    } else if (antes && antes.q && nota > 1) {
      const c = e.cartas[k] = { ...antes, u: ahora, r: antes.r + 1, i: intervalo(antes.s) }; delete c.q; delete c.h; c.due = inicioDia(ahora, c.i);
    } else {
      const faltan = antes && antes.v, c = e.cartas[k] = deFsrs(planDe(k[0]).next(aFsrs(antes), corrida(ahora), nota).card, ahora);
      // Tras varios rechazos del juez, los días de espera no prueban memoria: un solo «bien» no la aleja más de dos semanas.
      if (antes && antes.h >= 2 && nota > 1) c.due = Math.min(c.due, inicioDia(ahora, TRAS_RECHAZOS));
      // Si falla una confirmación, lo declarado no valía: la tarjeta sigue como cualquiera que se olvidó.
      if (faltan > 1 && nota > 1) { c.v = faltan - 1; c.due = Math.min(c.due, ahora + ENTRE * DIA); }
      // Lo que falló, y el significado recién presentado (esa primera respuesta viene de acabar de verlo), piden un acierto separado hoy.
      if (nota === 1 || (!antes && k[0] === "s")) h.c[k] = [0, ahora, h.n, nota === 1 ? 1 : 0];
    }
    if (!mismoDia) contarLimpia(k, antes, nota, senales);
    if (e.traer[k]) { const t = e.traer[k]; delete e.traer[k]; pasos.push(() => { e.traer[k] = t; }); }
    else if (!antes && ABRE[k[0]]) { // cuenta para el cupo diario de unidades nuevas de su tipo
      const dia = diaEstudio(ahora), a = e.abre && e.abre.dia === dia ? e.abre : (e.abre = { dia });
      a[k[0]] = (a[k[0]] || 0) + 1; pasos.push(() => { a[k[0]]--; });
    }
    if (k[0] === "m" && e.causas && e.causas.abierta && typeof Causas !== "undefined") { const a = e.causas.abierta; if (contrastes(a).some((c) => "m~" + c.id === k)) { a.hechas = (a.hechas || 0) + 1; pasos.push(() => { a.hechas--; }); } }
    // Lo declarado y aún sin confirmar no tiene predicción que valga.
    const fila = anotar(k, nota, segundos, ahora, antes && !antes.v && !antes.q && !mismoDia ? Math.round(prob(antes, ahora) * 100) : null, mismoDia, !!antes, olvido && nota > 1);
    const llave = alDiario(k, nota, segundos, ahora, antes, mismoDia, iban, senales); if (llave) pasos.push(() => Diario.quitar(llave));
    if (k[0] === "d") { const [, a, b] = k.split("~"); if (cruceDe(a, b)) { h.cruce = 1; } }
    cruzar(k, olvido ? 1 : nota, senales, ahora, pasos);
    previo = { fila, pasos };
    guardar({ cartas: [k] });
  }
  // Al diario va todo lo que se sabe del intento; ver las señales en diario.js. Las piezas (tonos, contrastes) las junta «pieza» durante la tarjeta.
  let piezasDe = {}, vozDe = {}; // vozDe: los sonidos dichos dentro de una tarjeta que no es de pronunciación
  // Al empezar otra tarjeta: lo anotado en una que se dejó a medias no es de la siguiente.
  function soltarPiezas() { piezasDe = {}; vozDe = {}; sueltos = []; }
  function alDiario(k, nota, segundos, ahora, antes, mismoDia, iban, senales) {
    const pz = piezasDe, v = vozDe; piezasDe = {}; vozDe = {}; if (typeof Diario === "undefined") return 0;
    const r = antes && !mismoDia ? prob(antes, ahora) : null, clase = !antes ? "n" : mismoDia ? "z" : antes.v || antes.q ? "q" : diasEntre(ahora, antes.due) > 0 ? "a" : "r", s = { ...senales, h: iban };
    if (Object.keys(pz).length) s.pz = pz;
    if (!s.v && Object.keys(v).length) s.v = v;
    return Diario.apuntar([ahora, k, nota, +(+segundos).toFixed(1), r === null ? null : +(r * 100).toFixed(1), clase, antes ? antes.s : null, antes ? antes.d : null, antes ? diasEntre(antes.u, ahora) : null, s]);
  }
  // La séptima distingue un repaso sin predicción (en duda o declarado) de un primer intento: no cuestan lo mismo.
  // La sexta casilla marca las repeticiones del mismo día: quedan en el registro para medir después cuánto sirven, y no cuentan como repasos.
  // segunda: acertó en el segundo intento. Para medir si el calendario acierta, eso es un fallo.
  function anotar(k, nota, segundos, ahora, r = null, mismoDia = false, vista = false, segunda = false) {
    const f = [ahora, k, nota, Math.min(120, Math.round(segundos)), r]; if (mismoDia) f.push(1); else if (vista && r === null) f.push(0, 1); else if (segunda) f.push(0, 0, 1);
    e.registro.push(f);
    if (e.registro.length > MAX_FILAS + Almacen.FILAS) { // antes de recortar, las palabras que ya cumplieron sus pasos lo llevan escrito: su prueba está en las filas que se van
      const ids = Object.values(e.palabras).filter((w) => !w.hecha && empezada(w) && paso(w, ahora).pasada).map((w) => { w.hecha = true; return w.id; });
      ids.forEach((i) => tocadas.add(i));
    }
    if (e.registro.length > MAX_FILAS + Almacen.FILAS) e.registro.splice(0, e.registro.length - MAX_FILAS); // de a un trozo entero, para no reescribirlos todos en cada respuesta
    return f;
  }
  // La tarjeta en curso se deja sin nota (Salir, Deshacer): lo que anotó por el camino no cuenta, y no se pega a la siguiente.
  function abandonar() { piezasDe = {}; vozDe = {}; const p = tomarSueltos(); if (!p.length) return; for (const f of p.reverse()) f(); guardar({}); }
  function deshacer() {
    if (!previo) return false; abandonar(); // lo anotado en la tarjeta que se deja a medias
    for (const f of previo.pasos.reverse()) f();
    const i = e.registro.lastIndexOf(previo.fila); if (i >= 0) e.registro.splice(i, 1);
    previo = null; sueltos = []; guardar();
    return true;
  }
  // La oyó con ruido y era otra. No se sabe si fue el ruido o el olvido: queda en duda y mañana se pregunta en silencio. Si sale, conserva su nivel; si no, fue olvido.
  // Preguntarla hoy mismo no serviría: ya vio la respuesta, y ese acierto contaba como un repaso a tiempo y la alejaba meses.
  function dudar(k, segundos = 0, ahora = Date.now(), senales = null) {
    const c = e.cartas[k]; if (!c || c.v || c.q) return;
    alDiario(k, 1, segundos, ahora, c, false, hoy(ahora).n++, senales);
    e.cartas[k] = { ...c, q: enDuda(c, ahora), u: ahora, i: 1, due: inicioDia(ahora, 1) }; previo = null; guardar({ cartas: [k] });
  }
  // Lo que el juez no pudo decidir hoy: ni acierto ni fallo. La tarjeta queda como estaba y no vuelve a salir hasta otro día,
  // para que una palabra dudosa no se repita sin fin ni ocupe la pila.
  // Días hasta volver a pedir lo que el juez no aceptó o no pudo decidir n veces seguidas (27 dic): cada vez más, hasta una semana. Decirla bien,
  // o que lo que falló fuera la memoria, vuelve a empezar la cuenta: c.h en la tarjeta (rechazos) y e.dudas[k] = [veces, hasta cuándo] (sin decidir).
  const TRAS_RECHAZOS = 14, VUELVE = [1, 1, 2, 4, 7], espaciar = (n) => VUELVE[Math.min(n, VUELVE.length) - 1];
  const seguidas = (k) => ((e.cartas[k] || {}).h || 0) + ((e.dudas || {})[k] || [0])[0];
  const esperaVoz = (k) => espaciar(seguidas(k) + 1); // si hoy tampoco sale
  const aparcada = (k, ahora = Date.now()) => { const h = hoy(ahora), x = e.dudas && e.dudas[k], c = e.cartas[k]; return !!(h.sin && h.sin[k]) || !!x && x[1] > ahora || !!c && c.h > 0 && c.due > ahora; };
  // cuenta: false si la dijo bien después de oírla. No sirve de prueba, pero tampoco es otro intento perdido.
  // senales: lo que se sabe de ese intento (juez que respondió, sonidos que no pudo decidir), solo para el diario.
  function aparcar(k, ahora = Date.now(), segundos = 0, cuenta = true, senales = null) {
    const h = hoy(ahora); (h.sin || (h.sin = {}))[k] = 1;
    if (h.c[k] && h.c[k][0] === 0) h.c[k][0] = 2; // un cierre sin veredicto queda para mañana
    const x = (e.dudas || (e.dudas = {}))[k], n = (x ? x[0] : 0) + (cuenta ? 1 : 0); e.dudas[k] = [n, inicioDia(ahora, cuenta ? espaciar(seguidas(k) + 1) : 1)];
    if (typeof Diario !== "undefined") Diario.apuntar([ahora, "~duda", null, +(+segundos).toFixed(1), null, "~", null, null, null, { k, ...senales }]);
    soltarPiezas(); guardar({ cartas: [k] });
  }
  // Palabras que el juez lleva SIN_ACEPTAR intentos seguidos sin aceptar (rechazos y dudas; cada uno es de un día distinto): [{ w, k, veces, rechazos, dudas }], la más insistente primero.
  // Solo informa: siguen volviendo cada siete días, como decidió el autor el 30 de diciembre de 2026. Qué sonido es, en Causas.sinAceptar.
  const SIN_ACEPTAR = 5;
  const sinAceptar = () => Object.values(e.palabras).flatMap((w) => claves(w).filter((x) => x.dim === "p" && seguidas(x.k) >= SIN_ACEPTAR).map((x) => { const rechazos = (e.cartas[x.k] || {}).h || 0, veces = seguidas(x.k); return { w, k: x.k, veces, rechazos, dudas: veces - rechazos }; }))
    .sort((a, b) => b.veces - a.veces);
  // Consonantes, vocales y tonos dichos con el pinyin a la vista (o acertados sin él). Se deshacen con la tarjeta en curso.
  function sonar(unidades) {
    if (unidades && unidades.length) sonidosDe(unidades, vozDe);
    for (const u of unidades || []) { const c = e.sonidos[u.clase + ":" + u.nombre] || (e.sonidos[u.clase + ":" + u.nombre] = [0, 0]), i = u.ok ? 0 : 1; c[i]++; if (sueltos.length < 60) sueltos.push(() => { if (c[i] > 0) c[i]--; }); }
    guardar({});
  }
  // { sonido: 1 bien, 0 mal }. Si un sonido se repite en la palabra (los dos cuartos tonos de 电话), manda el que salió mal.
  const sonidosDe = (us, v = {}) => { for (const u of us) { const c = u.clase + ":" + u.nombre; v[c] = Math.min(v[c] ?? 1, u.ok ? 1 : 0); } return v; };
  // Lo que devuelve el módulo de pronunciación, traducido al calendario.
  function pronunciada(k, r, segundos, ahora = Date.now(), senales = {}) {
    if (r.unidades && r.unidades.length) senales = { ...senales, v: sonidosDe(r.unidades) };
    if (r.resultado === "sin-juicio") { if (r.motivo !== "no-puedo") aparcar(k, ahora, segundos); return; }
    const du = e.dudas && e.dudas[k]; if (du) delete e.dudas[k];
    if (r.resultado === "habilidad") {
      const antes = e.cartas[k] ? { ...e.cartas[k] } : null, pasos = tomarSueltos();
      pasos.push(() => { if (antes) e.cartas[k] = antes; else delete e.cartas[k]; });
      if (!e.cartas[k]) e.cartas[k] = deFsrs(planDe(k[0]).next(aFsrs(null), corrida(ahora), 1).card, ahora);
      // Vuelve otro día: por hoy queda aparte, para que no regrese el mismo día como repaso adelantado.
      if (!aparcada(k, ahora)) { const h = hoy(ahora); (h.sin || (h.sin = {}))[k] = 1; pasos.push(() => { delete h.sin[k]; }); }
      const c = e.cartas[k]; c.h = (c.h || 0) + 1 + (du ? du[0] : 0); c.due = inicioDia(ahora, espaciar(c.h)); previo = { fila: anotar(k, 0, segundos, ahora, null, false, !!antes), pasos };
      const llave = alDiario(k, 0, segundos, ahora, antes, !!antes && recien(antes, ahora), hoy(ahora).n, senales); if (llave) pasos.push(() => Diario.quitar(llave));
    } else calificar(k, r.resultado === "bien" ? 3 : 1, segundos, ahora, { senales });
    if (du) previo.pasos.push(() => { (e.dudas || (e.dudas = {}))[k] = du; });
    for (const u of r.unidades) { const c = e.sonidos[u.clase + ":" + u.nombre] || (e.sonidos[u.clase + ":" + u.nombre] = [0, 0]), i = u.ok ? 0 : 1; c[i]++; previo.pasos.push(() => { if (c[i] > 0) c[i]--; }); }
    guardar({ cartas: [k] });
  }

  // ---------- Piezas: el fallo se anota a lo que falló, no a la tarjeta entera ----------
  function pieza(clave, bien) {
    piezasDe[clave] = Math.min(piezasDe[clave] ?? 1, bien ? 1 : 0); // en una ronda de cinco, un solo fallo ya es un fallo
    const c = e.piezas[clave] || (e.piezas[clave] = [0, 0]), i = bien ? 0 : 1;
    c[i]++; if (sueltos.length < 60) sueltos.push(() => { if (c[i] > 0) c[i]--; if (!c[0] && !c[1] && e.piezas[clave] === c) delete e.piezas[clave]; });
    guardar({});
  }
  // La pieza que falló dentro de otra tarjeta vuelve hoy a su propia tarjeta, sin contar como olvido.
  function culpar(k, ahora = Date.now()) {
    const c = e.cartas[k], u = c || k[0] !== "q" ? null : unidad(k);
    if (!c && !u) return false;
    // Si ya se repasó hoy, no cambia su fecha: queda por cerrar, con su separación, como cualquier cosa que falla en el día.
    if (c && recien(c, ahora)) {
      const h = hoy(ahora), marca = h.c[k] ? [...h.c[k]] : null; if (marca && marca[0] === 2) return true;
      h.c[k] = [0, ahora, h.n, marca && marca[0] === 0 ? marca[3] : 0];
      sueltos.push(() => { if (marca) h.c[k] = marca; else delete h.c[k]; }); guardar({}); return true;
    }
    const due = c && c.due, t = e.traer[k];
    if (c) c.due = Math.min(c.due, ahora);
    e.traer[k] = ahora;
    sueltos.push(() => { if (c && e.cartas[k] === c) c.due = due; if (t) e.traer[k] = t; else delete e.traer[k]; });
    guardar({ cartas: [k] }); return true;
  }

  // ---------- El tono de una sílaba ----------
  // El significado y el tono se recuerdan por separado: fallar un tono no dice que se olvidó la palabra. La sílaba fallada abre su propia tarjeta, t~<palabra>~<sílaba>, que pregunta solo ese tono;
  // la que se acierta no abre nada. Cuando esa memoria llega a FIN_TONO días, la tarjeta deja de salir. Si el tono se vuelve a fallar, regresa.
  // Mientras el significado aguanta menos de ABRE_TONO días, la palabra vuelve pronto y ahí se pregunta el tono otra vez: una tarjeta aparte solo repetiría.
  const ABRE_TONO = 7, FIN_TONO = 21;
  function deTono(k) {
    const [, id, i] = k.split("~"), w = e.palabras[id], s = w && !w.pausa && w.p.split(/\s+/)[+i], c = e.cartas[k];
    return !s || c && c.s >= FIN_TONO && !c.q ? null : { w, i: +i, tono: Pinyin.silaba(s).tono, suena: Pinyin.hablado(w.h, w.p)[+i], valen: Pinyin.valen(w.h, w.p)[+i] };
  }
  // La primera respuesta de una sílaba dentro de otra tarjeta. Devuelve «bien», «mal» o «suena»: eligió el tono que se oye en esa combinación (el segundo de 你 en 你好).
  // «Suena» es un acierto pleno (decidido por el autor, 31 de diciembre): la persona oyó bien. Solo vale donde la combinación cambia el tono; el del diccionario vale siempre. Se deshace con la tarjeta en curso.
  function tono(w, i, elegido, ahora = Date.now()) {
    const real = Pinyin.silaba(w.p.split(/\s+/)[i]).tono, suena = elegido !== real && Pinyin.valen(w.h, w.p)[i].includes(elegido), bien = suena || elegido === real, si = suena ? "suena" : "bien";
    pieza("tono:" + (bien ? elegido : real) + ">" + elegido, bien); // el que se oye se apunta como tal: es el tono que reconoció
    const k = "t~" + w.id + "~" + i, antes = e.cartas[k], h = hoy(ahora), marca = h.c[k] ? [...h.c[k]] : null;
    if (bien && !(antes && deTono(k) && vence(antes, ahora))) return si; // acertar solo mueve la tarjeta si ya le tocaba: así no se pregunta dos veces
    const sig = e.cartas[claves(w)[0].k]; if (!antes && !(sig && sig.s >= ABRE_TONO)) return "mal";
    if (!antes || !recien(antes, ahora)) e.cartas[k] = deFsrs(planDe("t").next(aFsrs(antes), corrida(ahora), bien ? 3 : 1).card, ahora);
    if (!bien) h.c[k] = [0, ahora, h.n, marca && marca[0] === 0 ? marca[3] : 1]; // como todo lo que falla, pide un acierto separado hoy
    if (sueltos.length < 60) sueltos.push(() => { if (antes) e.cartas[k] = antes; else delete e.cartas[k]; if (marca) h.c[k] = marca; else delete h.c[k]; });
    guardar({ cartas: [k] }); return bien ? si : "mal";
  }

  // ---------- Tarjetas de una palabra ----------
  const recordar = (f) => { const m = new Map(); return (x) => { let v = m.get(x); if (v === undefined) { if (m.size > 20000) m.clear(); m.set(x, v = f(x)); } return v; }; };
  const han = recordar((h) => [...new Set([...h])].filter((c) => /\p{Script=Han}/u.test(c)));
  // Las tarjetas de una palabra solo cambian si cambian sus usos, o si aparece una voz o el módulo de pronunciación. Con miles de palabras,
  // volver a deducirlas en cada pasada era la mitad del tiempo. s: solo significado, que basta para saber si una palabra empezó.
  let epoca = 0; const guardadas = new WeakMap();
  Empalme.alActivar(() => { epoca++; });
  function deducidas(w) {
    let a = guardadas.get(w);
    if (!a || a.epoca !== epoca || a.usos !== w.usos || a.n !== w.usos.length) guardadas.set(w, a = { epoca, usos: w.usos, n: w.usos.length, s: w.usos.map((u) => ({ k: "s~" + w.id + "~" + u.n, dim: "s", uso: u })), k: null });
    return a;
  }
  function claves(w) {
    const a = deducidas(w);
    if (a.k) return a.k;
    const k = [...a.s];
    if (w.tipo !== "gramatical") {
      if (Voz.falta || Voz.tiene(w.h, w.p)) k.push({ k: "e~" + w.id, dim: "e" }); // sin la lista de voces no se sabe: suponer que no hay escucha la daba por hecha
      for (const c of han(w.h)) k.push({ k: "c~" + c, dim: "c", c });
      if (Empalme.puede(w)) k.push({ k: "p~" + w.id, dim: "p" });
    }
    return Voz.falta ? k : a.k = k;
  }
  const probado01 = (c) => c && c.v ? (CONFIRMAR - c.v) / CONFIRMAR : 1; // lo declarado no cuenta como fuerza hasta confirmarlo
  const porConfirmar = (w) => claves(w).some((x) => e.cartas[x.k] && e.cartas[x.k].v);
  const empezada = (w) => { for (const x of deducidas(w).s) if (e.cartas[x.k]) return true; return false; };
  // 0 a 1 en cada dimensión: cuánto falta para «dominada»; null si no aplica.
  const enFoto = (cual, f) => (w) => { if (!quieta) return f(w); const m = quieta[cual] || (quieta[cual] = new Map()); let v = m.get(w); if (v === undefined) m.set(w, v = f(w)); return v; };
  const fuerzas = enFoto("fuerzas", (w) => {
    const t = { p: 0, e: 0, c: 0, s: 0 }, n = { p: 0, e: 0, c: 0, s: 0 };
    for (const x of claves(w)) { const c = e.cartas[x.k]; n[x.dim]++; if (c) t[x.dim] += Math.min(1, lleno(c.s) / 100) * probado01(c); }
    for (const d in t) t[d] = n[d] ? t[d] / n[d] : null;
    return t;
  });
  const fuerza = (w, dim) => fuerzas(w)[dim];
  const dominada = (w) => { if (!empezada(w)) return false; const f = fuerzas(w); for (const d in f) if (f[d] !== null && f[d] < 0.999) return false; return !faltanLimpias(w).length; };
  // Escribir a mano se puede apagar en Ajustes, por tipo de aparato, porque con el ratón molesta. Viene prendido en todos (decidido por el autor, 30 de diciembre).
  // Apagada, la dimensión c no sale, no ocupa sitio ni minutos y no frena nada; tampoco cuenta como fallo ni como hecha. Elegir entre parecidos no es escribir a mano: sale en todas partes.
  const llaveEscribe = () => typeof Trazos !== "undefined" && typeof matchMedia !== "undefined" && Trazos.conRaton() ? "escribeRaton" : "escribeDedo";
  const escribe = () => e.ajustes.caracter !== "escribir" || e.ajustes[llaveEscribe()] !== false;
  const cabeAqui = (x) => x.dim !== "c" || escribe(), ESPERO = 2; // repasos del significado: con tantos, su escritura espera turno y no frena lo nuevo. Con 3, tras un mes apagada no entraba nada nuevo en 10 días (simulado)
  // Los caracteres que esperan un aparato donde se escriba: los que nunca se han escrito y los vencidos, de palabras que ya se recuerdan de un día para otro.
  const sinPracticar = (ahora = Date.now()) => { const s = new Set(); for (const w of activas()) { const a = e.cartas[claves(w)[0].k]; if (a && a.r > 1) for (const x of claves(w)) if (x.dim === "c" && (!e.cartas[x.k] || vence(e.cartas[x.k], ahora))) s.add(x.c); } return s.size; };
  // Los caracteres de la palabra que aún no llevan sus escrituras sin pistas: [{ c, van, de }]. Quien eligió reconocer en vez de escribir no las necesita.
  const faltanLimpias = (w) => e.ajustes.caracter !== "escribir" ? [] : claves(w).filter((x) => x.dim === "c" && e.cartas[x.k]).map((x) => ({ c: x.c, van: limpias(x.k), de: LIMPIAS })).filter((x) => x.van < x.de && e.cartas["c~" + x.c].z !== undefined);
  const estadoDe = enFoto("estados", (w) => w.pausa ? "pausada" : !empezada(w) ? "cola" : porConfirmar(w) ? "confirmar" : dominada(w) ? "dominada" : "curso");
  // Dentro de foto(f) nada cambia, así que lo que recorre todo el mazo se calcula una vez. Guardar la invalida.
  let quieta = null;
  function foto(f) { if (quieta) return f(); quieta = {}; try { return f(); } finally { quieta = null; } }
  const deFoto = (k, f) => quieta ? quieta[k] || (quieta[k] = f()) : f();
  const activas = () => deFoto("activas", () => Object.values(e.palabras).filter((w) => !w.pausa && empezada(w) && !(e.ajustes.retirar && dominada(w))));

  // La siguiente dimensión o uso que toca abrir. Las dimensiones de una palabra pueden abrirse el mismo día, de una en una:
  // la siguiente espera a que lo abierto hoy quede cerrado, y lo que falló tres veces hoy la deja para mañana.
  // La voz es la excepción: una vez intentada, aunque no saliera, deja pasar a la escritura. Si no, a quien el juez le acepta poco casi nunca le tocaba escribir.
  // hablar: false cuando se estudia en silencio. Decir va antes que escribir, pero quien no puede hablar no se queda sin escritura:
  // lo que lleva al menos una noche esperando su turno de voz abre el carácter, y la voz queda pendiente para cuando se pueda.
  // Quien empieza dice sus tres primeras palabras en la misma sesión, sin esperar a que su significado salga bien otra vez: si no, el primer día no hablaba nadie con diez minutos.
  // Solo al principio: con siete palabras empezadas ya no, así que no toca a quien estudió en silencio ni a quien llegó sabiendo. Tampoco a la que ya sabía ni a la que hoy falló tres veces.
  const DICE_YA = 3;
  function estrenaVoz() {
    let dichas = 0, vistas = 0;
    for (const k in e.cartas) if (k[1] === "~" && (k[0] === "p" ? ++dichas >= DICE_YA : k[0] === "s" && ++vistas > 2 * DICE_YA)) return false;
    return vistas > 0;
  }
  function apertura(w, ahora, hablar = true) {
    const ks = claves(w).filter(cabeAqui), h = hoy(ahora);
    if (hablar && !w.sabia && e.cartas[ks[0].k] && (h.c[ks[0].k] || [0])[0] !== 2 && estrenaVoz()) { const voz = ks.find((x) => x.dim === "p" && !e.cartas[x.k] && !aparcada(x.k, ahora)); if (voz) return voz; }
    const porCerrar = (x) => h.c[x.k] && h.c[x.k][0] !== 1;
    if (ks.some((x) => x.dim !== "p" && porCerrar(x))) return null;
    const s = ks.filter((x) => x.dim === "s"), abiertas = s.filter((x) => e.cartas[x.k]);
    if (!abiertas.length || (e.cartas[abiertas[0].k].s < 1 && !h.c[abiertas[0].k])) return null;
    const c0 = e.cartas[abiertas[0].k], sinVoz = !hablar && (c0.r > 1 || diasEntre(c0.u, ahora) > 0);
    for (const d of sinVoz ? ["e", "c"] : ["e", "p", "c"]) { const x = ks.find((y) => y.dim === d && !e.cartas[y.k] && !aparcada(y.k, ahora)); if (x) return x; }
    if (abiertas.length < s.length && !ks.some(porCerrar) && abiertas.every((x) => e.cartas[x.k].s >= USO_ESTABLE && !e.cartas[x.k].v)) return s.find((x) => !e.cartas[x.k] && abrible(w, x.uso)) || null;
    return null;
  }

  // ---------- Declarar cuánto se sabe ----------
  const supuesta = (nivel, cuando) => ({ due: cuando, s: PARTIDA[nivel], d: 5, i: PARTIDA[nivel], r: 1, l: 0, e: 2, u: cuando - PARTIDA[nivel] * DIA, v: CONFIRMAR });
  const declarada = (w) => !!PARTIDA[w.nivel];
  // Crea las tarjetas de significado y de escucha que faltan, una por día. «La domino» incluye todos los usos; «la conozco», solo el primero.
  // Decirla y escribirla no se suponen: se abren a su turno. Quien marca que conoce una palabra dice que la reconoce, no que sabe trazarla.
  function sembrar(w, ahora, usos) {
    let hubo = false;
    const ks = claves(w), dias = ["s", "e"].filter((d) => ks.some((x) => x.dim === d));
    for (const x of ks) {
      if (!dias.includes(x.dim) || e.cartas[x.k] || (x.dim === "s" && !(usos && (w.nivel === "dominada" || x.uso === w.usos[0])))) continue;
      e.cartas[x.k] = supuesta(w.nivel, ahora + dias.indexOf(x.dim) * DIA); hubo = true;
    }
    return hubo;
  }
  // nivel: "nueva", "conocida" o "dominada". Se puede cambiar mientras no se haya confirmado nada.
  function declarar(w, nivel, ahora = Date.now(), guarda = true) {
    if (!e.palabras[w.id]) { e.palabras[w.id] = w; e.cola.push(w.id); }
    w = e.palabras[w.id]; w.nivel = nivel; w.t = ahora; olvidar(w.id);
    const deOtras = new Set(Object.values(e.palabras).filter((v) => v !== w && declarada(v)).flatMap((v) => han(v.h)));
    for (const x of claves(w)) if (e.cartas[x.k] && e.cartas[x.k].v === CONFIRMAR && !(x.dim === "c" && deOtras.has(x.c))) delete e.cartas[x.k];
    if (declarada(w)) { sembrar(w, ahora, true); w.completa = true; } else delete w.completa;
    previo = null; sabidas = null; if (guarda) guardar();
  }
  // Al empalmar la pronunciación, las palabras ya declaradas reciben también esa tarjeta: cinco por día, para que no lleguen todas juntas.
  const GOTEO = 5;
  function completar(ahora) {
    sanar(ahora);
    let n = 0;
    for (const w of Object.values(e.palabras)) if (declarada(w) && !w.pausa && empezada(w) && sembrar(w, ahora + Math.floor(n / GOTEO) * DIA, false)) n++;
    if (n) guardar();
  }
  // La primera vez que hay pronunciación: lo que ya tenía abiertas todas sus otras dimensiones no vuelve a la pila (si no, la llenaría y no entrarían palabras nuevas).
  function empalmar() {
    if (e.empalmado || !Empalme.activo) return;
    for (const w of Object.values(e.palabras)) if (empezada(w) && !w.completa && claves(w).every((x) => x.dim === "p" || e.cartas[x.k] || (x.dim === "s" && x.uso !== w.usos[0]))) w.completa = true;
    e.empalmado = 1; guardar();
  }
  // Se puede reclasificar si no ha empezado o si todo lo suyo sigue sin confirmar.
  const clasificable = (w) => !empezada(w) || (declarada(w) && w.usos.every((u) => { const c = e.cartas["s~" + w.id + "~" + u.n]; return !c || c.v === CONFIRMAR; }) && !(e.cartas["e~" + w.id] && e.cartas["e~" + w.id].v !== CONFIRMAR));

  // ---------- Vecinos que se confunden ----------
  const rasgos = new WeakMap(); // lo que decide un parecido depende solo del carácter y del pinyin, que no cambian
  // De cada carácter o palabra a sus grupos: recorrerlos todos por cada palabra del mazo costaba más que todo lo demás al abrir.
  const porMiembro = (gs) => { const m = new Map(); for (const g of gs) for (const x of new Set(g)) m.has(x) ? m.get(x).push(g) : m.set(x, [g]); return m; };
  const porForma = porMiembro(FORMAS), porGrupo = porMiembro(GRUPOS), juntos = (m, x) => new Set((m.get(x) || []).flatMap((g) => [...g]));
  function rasgo(w) {
    let r = rasgos.get(w);
    if (!r) {
      const cs = han(w.h);
      rasgos.set(w, r = { plano: Pinyin.plano(w.p), cs, forma: cs.length === 1 ? juntos(porForma, cs[0]) : new Set(), sentido: juntos(porGrupo, w.h) });
    }
    return r;
  }
  function parecido(a, b) {
    if (a.p === b.p) return "suena igual";
    const r = rasgo(a);
    return r.plano === rasgo(b).plano ? "suena parecido, con otro tono" : r.forma.has(b.h) ? "se escribe parecido" : r.sentido.has(b.h) && !otraLectura(a, b) ? "se confunde por el significado" : "";
  }
  // El duelo de 了 es con 过 «guo», el de haber hecho algo, y no con 过 «guò», cruzar.
  const ES_DUELO = dato(() => DUELOS), otraLectura = (a, b) => { const d = ES_DUELO[a.h + "|" + b.h] || ES_DUELO[b.h + "|" + a.h], p = d && d.p; return !!p && [a, b].some((w) => p[w.h] && p[w.h] !== w.p); };
  function vecinos(w, entre = Object.values(e.palabras)) {
    const cs = han(w.h), out = [];
    for (const v of entre) { if (v.id === w.id) continue; const por = parecido(w, v) || (han(v.h).some((c) => cs.includes(c)) ? "comparte carácter" : ""); if (por) out.push({ w: v, por }); }
    return out;
  }
  // Las palabras de la fila que pueden entrar ya, en orden. La que espera a una parecida guarda el turno: otra que también choque con ella no se le adelanta,
  // porque al entrar volvería a cerrarle el paso.
  // La de gramática que espera a que se lean sus frases solo detiene a la que suena igual que ella: entre homófonas va antes la más usada (在 y luego 再).
  function* listas(ahora = Date.now()) {
    const t = tiernas(), turno = [], esperan = [];
    for (const i of e.cola) {
      const w = e.palabras[i]; if (!w || w.pausa || empezada(w) || pospuesta(w, ahora) || (e.sabidas && Sabidas.espera(i))) continue;
      if (!abrible(w, w.usos[0])) { esperan.push(w); continue; }
      if (esperan.some((v) => v.p === w.p)) { turno.push(w); continue; }
      if (frena(w, t, ahora)) turno.push(w); else if (vencida(w, ahora) || !turno.some((v) => chocan(v, w))) yield w;
    }
  }
  const hayLista = (ahora = Date.now()) => !listas(ahora).next().done;
  // Los sentidos en español de una palabra, para que una pregunta no tenga dos respuestas correctas. Se parten antes de limpiar y sin lo que va entre paréntesis:
  // «esperar» y «esperar (en sala)» son la misma respuesta.
  const sentidosDe = (es) => new Set((es || "").replace(/\([^)]*\)/g, "").split(/[,;/]| o /).map((t) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean));
  const sentidos = (w) => new Set(w.usos.flatMap((u) => [...sentidosDe(u.es)]));
  const mismoSentido = (a, b) => { const y = sentidos(b); return [...sentidos(a)].some((x) => y.has(x)); };
  const chocan = (a, b) => a.id !== b.id && !!(parecido(a, b) || parecido(b, a));
  // Una palabra está consolidada cuando todo lo que tiene abierto aguanta una semana y se repasó al menos dos veces. Lo declarado como sabido cuenta.
  // Lo que se comprobó al llegar (w.sabia) también cuenta, mientras no falle.
  const consolidada = (w, sinTrazo = false) => claves(w).every((x) => { const c = e.cartas[x.k]; return !c || c.v || ((sinTrazo || !escribe()) && x.dim === "c") || (c.s >= ESTABLE && (c.r >= 2 || (!!w.sabia && !c.l))); });
  const tiernas = () => deFoto("tiernas", () => Object.values(e.palabras).filter((w) => !w.pausa && empezada(w) && !consolidada(w)));
  const vencida = (w, ahora) => ESENCIAL.includes(w.escena) && w.aplazada && ahora - w.aplazada > VALVULA * DIA;
  const fallosDe = (w) => claves(w).reduce((n, x) => { const c = x.dim !== "c" && e.cartas[x.k]; return c ? n + c.l + (c.h || 0) : n; }, 0); // el carácter puede ser compartido: sus fallos no son solo de esta palabra
  // Una palabra nueva no entra mientras una parecida siga tierna: se aplaza ella, no la fila.
  function frena(w, entre = tiernas(), ahora = Date.now()) {
    if (vencida(w, ahora)) return null;
    // El carácter solo cuenta si es lo que se parece: uno que no sale no debe cerrarle el paso a otra que solo suena igual o significa lo mismo.
    const porTrazo = (x) => rasgo(w).forma.has(x.h) || rasgo(x).forma.has(w.h);
    const v = entre.find((x) => x !== w && chocan(w, x) && fallosDe(x) < SALIDA && (porTrazo(x) || !consolidada(x, true)));
    if (v && !w.aplazada) { w.aplazada = ahora; tocadas.add(w.id); }
    return v || null;
  }

  // ---------- Unidades que no son palabras: contrastes de oído (m), pares de cuantificador (q), moldes (f), reglas con error (r) y frases propias (x) ----------
  function unidad(k) {
    const [d, a, b] = k.split("~");
    if (d === "m") return porOID.get(a) || null;
    if (d === "f") return porMOL.get(a) || null;
    if (d === "r") return porERR.get(a) || null;
    if (d === "x") return e.propias.find((p) => p.id === a) || null;
    if (d === "d") { const x = lado(a), y = lado(b), por = x && y && !x.pausa && !y.pausa ? (x.cl ? "dos cuantificadores que cruzaste" : rivalidad(x, y) || (cruceDe(a, b) ? "las cruzaste" : "")) : ""; return por ? { a: x, b: y, por } : null; }
    if (d === "t") return deTono(k);
    if (d !== "q") return null;
    const cl = porCLA.get(a), par = cl && cl.pares.find((p) => p.h === b);
    return par ? { cl, par } : null;
  }
  const reservaDe = (cl, h) => { const c = porCLA.get(cl); return c && (c.reserva || []).find((p) => p.h === h); };
  // Una ficha es conocida si su palabra ya empezó o se declaró, si es de las básicas, o si es un cuantificador con algún par abierto.
  function conocida(h) {
    if (!sabidas) {
      sabidas = new Set(BAS);
      for (const w of Object.values(e.palabras)) if (declarada(w) || empezada(w)) sabidas.add(w.h);
      for (const k in e.cartas) if (k[0] === "q") sabidas.add(k.split("~")[1]);
    }
    return sabidas.has(h);
  }
  // Quien empezó de cero, hasta sus primeras NOVATO palabras, oye primero los tonos y calca cada carácter antes de escribirlo de memoria.
  const NOVATO = 150;
  const novato = () => !!(e.examen && e.examen.cero) && deFoto("novato", () => { let n = 0; for (const k in e.cartas) if (k[0] === "s" && ++n >= NOVATO) return ["no"]; return ["si"]; })[0] === "si";
  // ---------- Qué frases se pueden leer ----------
  // Un ejercicio de gramática solo usa palabras que la persona ya sabe (decidido por el autor, 1 de enero): carácter, escucha y significado, cada uno recordado una vez
  // días después. Pronunciarla no cuenta. Carácter es leerlo: la tarjeta de significado lo muestra solo, sin pinyin, así que un mismo acierto prueba los dos.
  // Si lo último que respondió en una de las dos fue un fallo, deja de contar hasta que acierte. Lo que ya sabía al llegar cuenta: lo declarado, lo que
  // comprobó sin fallarlo y lo que el examen de nivel da casi por seguro.
  // Lo que no está en el mazo no se puede haber estudiado: un cuantificador se sabe con un par acertado dos veces, y 北京 o 上海 se dan por sabidos.
  // Días después: otro día de estudio, uno o más. Con dos, quien la acertaba al día siguiente quedaba peor: no se le volvía a preguntar en dos semanas y sus frases esperaban.
  // Con siete no sale ninguna en seis semanas. Exigir además escribirla, con siete minutos al día, retrasa la primera del día 12 al 16 y deja un tercio de las frases (simulado).
  const DESPUES = 1;
  const sabida = (w) => {
    if (!empezada(w)) return !!e.sabidas && Sabidas.espera(w.id);
    if (declarada(w) || llegoSabida(w)) return true;
    const ks = claves(w), { lejos, fallo } = veces();
    return ks.every((x, i) => {
      if (i && x.dim !== "e") return true; // el primero es el significado de su primer uso; una gramatical solo tiene ese
      const c = e.cartas[x.k]; if (!c || c.q || fallo.has(x.k)) return false;
      const a = lejos.get(x.k); return a ? a[1] : c.r - c.l >= 2; // sin filas suyas en el registro: lo que diga su tarjeta
    });
  };
  const porHan = () => deFoto("porHan", () => { const m = new Map(); for (const w of Object.values(e.palabras)) m.has(w.h) ? m.get(w.h).push(w) : m.set(w.h, [w]); return m; });
  const sabe = (h) => { const m = deFoto("sabe", () => new Map()); if (!m.has(h)) m.set(h, mirar(h)); return m.get(h); };
  function mirar(h) {
    const ws = porHan().get(h); if (ws) return ws.some(sabida);
    const cl = porCLA.get(h); return cl ? cl.pares.some((p) => { const c = e.cartas["q~" + h + "~" + p.h]; return !!c && c.r - c.l >= 2; }) : BAS.includes(h);
  }
  // Una pieza que no es palabra del mazo (在银行, 等朋友) se corta en las más largas que sí lo son, y se lee si se saben todas. propia: la que se está preguntando.
  const esPalabra = (h) => porHan().has(h) || porCLA.has(h) || BAS.includes(h), cortes = new Map();
  function cortar(t) {
    if (!cortes.has(t)) { const c = [...t], out = []; for (let i = 0; i < c.length;) { let n = Math.min(6, c.length - i); while (n > 1 && !esPalabra(c.slice(i, i + n).join(""))) n--; out.push(c.slice(i, i += n).join("")); } cortes.set(t, out); }
    return cortes.get(t);
  }
  const seLee = (t, propia) => t === propia || (esPalabra(t) ? sabe(t) : cortar(t).every((x) => x === propia || sabe(x)));
  const faltan = (piezas, propia = null) => new Set(piezas.filter((t) => !seLee(t, propia))).size;
  // Las frases de una lista que se leen enteras. Si ninguna, las que menos piezas desconocidas traen: una tarjeta ya abierta no se queda sin salir.
  const legibles = (frases, piezas, propia) => { const n = frases.map((f) => faltan(piezas(f), propia)), m = Math.min(...n); return frases.filter((_, i) => n[i] === m); };
  const enteras = (frases, piezas, propia) => frases.filter((f) => !faltan(piezas(f), propia));
  const FICHAS = (f) => f.fichas.split(" "), ERROR = (f) => (f.mal + " " + f.bien).split(" "); // de una regla, lo que se busca y lo que se enseña al corregir
  // Una frase con hueco, en palabras: el corte ya viene en su pinyin. Sin pinyin, lo que queda entre signos, que se corta como una pieza.
  const cortadas = new Map();
  function palabrasDe(f) {
    if (!cortadas.has(f)) {
      const s = FRASES[f] && Pinyin.deFrase(f, FRASES[f].split(" ")); let out = f.match(/\p{Script=Han}+/gu) || [], k = 0;
      if (s) { const cs = out.join(""); out = []; for (const c of cs) { const x = s[k++]; if (!x || x.inicio || !out.length) out.push(c); else out[out.length - 1] += c; } }
      cortadas.set(f, out);
    }
    return cortadas.get(f);
  }
  const leen = (...x) => foto(() => legibles(...x)); // para las pantallas
  const PIDE = 2; // con dos frases, la que presenta y la que pregunta son distintas
  const frasesDe = (w, uso) => leen(uso.frases, (f) => palabrasDe(f[0].replace("□", w.h)), w.h);
  // Una palabra de gramática entra cuando se leen dos frases suyas; cada uso, cuando se leen dos de ese uso. Las demás palabras no traen frases con hueco.
  const abrible = (w, uso) => w.tipo !== "gramatical" || foto(() => enteras(uso.frases, (f) => palabrasDe(f[0].replace("□", w.h)), w.h).length) >= Math.min(PIDE, uso.frases.length);
  const abiertasHoy = (d, ahora) => e.abre && e.abre.dia === diaEstudio(ahora) ? e.abre[d] || 0 : 0;
  // Sin tope por día: el cupo de unidades nuevas crece con lo practicado hoy.
  function segHoy(ahora = Date.now()) { const d = diaEstudio(ahora), reg = e.registro; let s = 0; for (let i = reg.length - 1; i >= 0 && diaEstudio(reg[i][0]) === d; i--) s += reg[i][3] || 0; return s; }
  const cupoAbre = (d, ahora) => ABRE[d] * (1 + Math.floor(segHoy(ahora) / 600));
  // Las parejas de DUELOS se enfrentan aunque no estén en CONFUSIONES: esa lista además aplaza la segunda palabra, y varias hacen falta pronto.
  const DUE = new Map();
  for (const c of Object.keys(dato(() => DUELOS))) { const [x, y] = c.split("|"); for (const [p, q] of [[x, y], [y, x]]) DUE.has(p) ? DUE.get(p).push(q) : DUE.set(p, [q]); }
  const rivalidad = (a, b) => parecido(a, b) || parecido(b, a) || ((DUE.get(a.h) || []).includes(b.h) && !otraLectura(a, b) ? "se confunde por el significado" : "");
  // Un lado de un duelo: la clave de una palabra, o «q:» y un cuantificador, que se enfrenta con sus sustantivos.
  const lado = (i) => { if (!i || !i.startsWith("q:")) return e.palabras[i]; const cl = porCLA.get(i.slice(2)); return cl ? { id: i, h: cl.h, p: cl.p, usos: [{ n: 0, es: cl.idea }], cl } : null; };
  // Cruces: respondió una y era la otra. Un día puede ser un despiste; dos días distintos piden el duelo sin esperar a que las dos estén firmes, porque
  // justo las que se cruzan tardan en afirmarse. Juntarlas también puede mezclarlas más, así que: 1) antes, cada una se acierta por separado en un día
  // posterior al último cruce, y ya aguanta unos días sola; 2) el duelo empieza por la diferencia; 3) acertarlo con la diferencia a la vista no lo cierra: se
  // vuelve a preguntar a los dos días, sin pista; 4) como mucho uno de estos al día; 5) si falla dos veces seguidas, se separan
  // LEJOS días y vuelven a empezar por el paso 1.
  // e.cruces["a|b"] = { d: [días en que las cruzó], v: último cruce, ok: [acierto posterior de cada lado], f: duelos fallados seguidos, lejos: hasta cuándo no se juntan, pi: cuándo lo acertó con la diferencia a la vista }
  const CRUCE = { dias: 2, memoria: 60, lejos: 7, prueba: 2, firme: 4 };
  // La clave de un cruce une dos lados con «|», y una palabra ya lleva uno dentro («不|bù»); un cuantificador, no («q:瓶»).
  const lados = (y) => { const z = y.split("|"), o = []; for (let i = 0; i < z.length;) o.push(z[i].startsWith("q:") ? z[i++] : z[i++] + "|" + z[i++]); return o; };
  const cruceDe = (a, b) => (e.cruces || {})[a < b ? a + "|" + b : b + "|" + a];
  const ladosDe = (k) => { const [d, x] = k.split("~"); return d === "q" ? ["q:" + x] : "sep".includes(d) ? [x] : d === "c" ? Object.values(e.palabras).filter((w) => w.h === x && empezada(w)).map((w) => w.id) : []; };
  const ladoCon = (k, h) => k[0] === "q" ? (porCLA.has(h) ? ["q:" + h] : []) : "sc".includes(k[0]) ? Object.values(e.palabras).filter((w) => w.h === h && empezada(w)).map((w) => w.id) : [];
  function cruzar(k, nota, senales, ahora, pasos) {
    const x = senales && senales.x || [], C = e.cruces || (e.cruces = {}), antes = JSON.stringify(C), dia = diaEstudio(ahora);
    if (k[0] === "d") {
      const [, a, b] = k.split("~"), c = cruceDe(a, b); if (!c) return;
      // Acertar con la diferencia recién vista no prueba nada: el cruce se cierra cuando la acierta otro día, sin pista.
      if (nota > 1 && senales && senales.pi) { c.pi = ahora; const x = e.cartas[k]; x.due = Math.min(x.due, inicioDia(ahora, CRUCE.prueba)); }
      else if (nota > 1) { if (!recien({ u: c.pi || 0 }, ahora)) { c.f = 0; c.d = []; delete c.lejos; delete c.pi; } }
      else if (delete c.pi, ++c.f >= 2) { c.f = 0; c.ok = [0, 0]; c.lejos = inicioDia(ahora, CRUCE.lejos); delete e.cartas[k]; delete e.traer[k]; delete hoy(ahora).c[k]; }
    } else {
      const yo = ladosDe(k);
      for (const h of x) for (const b of ladoCon(k, h)) for (const a of yo) if (a !== b) {
        const y = a < b ? a + "|" + b : b + "|" + a, c = C[y] || (C[y] = { d: [], v: 0, ok: [0, 0], f: 0 });
        c.d = [...new Set([...c.d.filter((z) => diasEntre(+new Date(z + "T12:00"), ahora) <= CRUCE.memoria), dia])]; c.v = ahora; c.ok = [0, 0];
      }
      if (nota > 1 && !x.length) for (const y in C) { const i = lados(y).findIndex((z) => yo.includes(z)); if (i >= 0 && C[y].d.length && !C[y].ok[i] && diasEntre(C[y].v, ahora) > 0) C[y].ok[i] = ahora; }
    }
    const luego = JSON.stringify(C); if (luego !== antes) pasos.push(() => { e.cruces = JSON.parse(antes); });
  }
  const separadas = (k, ahora) => { const [, a, b] = k.split("~"), c = cruceDe(a, b); return !!c && c.lejos > ahora; };
  // Cada lado tiene al menos una tarjeta que aguanta unos días sola. Las dos firmes del todo tardaría demasiado; un solo acierto es poco.
  const aguanta = (i) => (i.startsWith("q:") ? Object.keys(e.cartas).filter((k) => k.startsWith("q~" + i.slice(2) + "~")) : e.palabras[i] ? claves(e.palabras[i]).map((x) => x.k) : []).some((k) => { const c = e.cartas[k]; return c && !c.v && !c.q && c.s >= CRUCE.firme; });
  // El duelo de cruce que toca hoy, si hay. Primero la pareja que se cruzó en más días.
  function dueloDeCruce(ahora = Date.now()) {
    if (typeof Duelo === "undefined" || hoy(ahora).cruce) return null;
    const xs = Object.entries(e.cruces || {}).filter(([y, c]) => c.d.length >= CRUCE.dias && c.ok[0] && c.ok[1] && !c.pi && !(c.lejos > ahora) && lados(y).every(aguanta)).sort((p, q) => q[1].d.length - p[1].d.length);
    for (const [y] of xs) { const k = "d~" + lados(y).join("~"), u = unidad(k), c = e.cartas[k]; if (u && Duelo.puede(u) && !(c && recien(c, ahora))) return { k, dim: "d", u, ...(c ? { carta: c } : { abre: true }), presenta: true }; }
    return null;
  }
  // Duelos: dos palabras que se confunden y que ya están firmes por separado. Se enfrentan entonces y no antes: mientras una está tierna, verlas juntas las mezcla.
  // Primero las parejas que más han fallado. Las que suenan igual solo entran si hay frase para distinguirlas, y cuando esa frase se lee entera (lo decide Duelo.lee).
  function duelosPorAbrir(cuantos, ahora = Date.now()) {
    if (typeof Duelo === "undefined") return [];
    const firmes = activas().filter((w) => consolidada(w)), porPlano = new Map(), porH = new Map(), vistos = new Set(), out = [];
    const mete = (m, c, w) => m.has(c) ? m.get(c).push(w) : m.set(c, [w]);
    for (const w of firmes) { mete(porPlano, rasgo(w).plano, w); mete(porH, w.h, w); }
    const fallos = (w) => claves(w).reduce((s, x) => s + ((e.cartas[x.k] || {}).l || 0), 0);
    for (const w of firmes) {
      const r = rasgo(w), rivales = [...porPlano.get(r.plano)];
      for (const h of [...r.forma, ...r.sentido, ...(DUE.get(w.h) || [])]) if (porH.has(h)) rivales.push(...porH.get(h));
      for (const v of rivales) {
        if (v === w) continue;
        const [a, b] = w.id < v.id ? [w, v] : [v, w], k = "d~" + a.id + "~" + b.id;
        if (vistos.has(k)) continue; vistos.add(k);
        if (!e.cartas[k] && !e.traer[k] && !separadas(k, ahora)) out.push({ k, a, b, f: fallos(a) + fallos(b) });
      }
    }
    out.sort((x, y) => y.f - x.f);
    const sirven = [];
    for (const x of out) { if (sirven.length >= cuantos) break; const u = unidad(x.k); if (u && Duelo.lee(u)) sirven.push({ k: x.k, dim: "d", u, abre: true }); }
    return sirven;
  }
  // Vencidas o que abren hoy. Las que abren no tienen carta; las pruebas de dominio nunca la tendrán.
  // De cero, los tonos van antes que las consonantes, y de lo más distinto a lo más parecido.
  const TONOS_CERO = ["tono 1 / tono 4", "tono 2 / tono 4", "tono 1 / tono 3", "tono 1 / tono 2", "tono 3 / tono 4", "tono 2 / tono 3"].map((n) => OID.find((c) => c.nombre === n)).filter(Boolean);
  const OIDO_CERO = [...TONOS_CERO, ...OID.filter((c) => !TONOS_CERO.includes(c))];
  const extras = (ahora = Date.now()) => foto(() => armarExtras(ahora));
  function armarExtras(ahora) {
    const out = [], hay = (k) => !!e.cartas[k];
    for (const k in e.cartas) { if (!"mqfxdrt".includes(k[0]) || k[1] !== "~" || !vence(e.cartas[k], ahora)) continue; const u = unidad(k); if (u && (k[0] !== "d" || typeof Duelo === "undefined" || Duelo.puede(u))) out.push({ k, dim: k[0], u, carta: e.cartas[k] }); }
    for (const [d, H] of [["o", RUT], ["n", NUM]]) { const nivel = H.toca(ahora); if (nivel) out.push({ k: d + "~" + nivel, dim: d, u: { nivel }, habilidad: true }); }
    const ro = rondaDe(ahora); if (ro && !out.some((x) => x.k === ro.k)) out.push(ro);
    // Lo que falló dentro de una frase y todavía no tiene tarjeta: abre hoy, fuera del cupo.
    for (const k in e.traer) if (!hay(k)) { const u = unidad(k); if (u) out.push({ k, dim: k[0], u, abre: true }); }
    // Pares: el sustantivo ya se conoce. Se recorre por rondas (el primer par de cada cuantificador, luego el segundo…) para que haya con qué contrastar.
    let n = cupoAbre("q", ahora) - abiertasHoy("q", ahora);
    for (let i = 0; n > 0 && i < 8; i++) for (const cl of CLA) {
      const par = cl.pares[i], k = par && "q~" + cl.h + "~" + par.h;
      if (n > 0 && par && !hay(k) && !e.traer[k] && sabe(par.h)) { out.push({ k, dim: "q", u: { cl, par }, abre: true }); n--; }
    }
    // Prueba de dominio: un sustantivo que nunca se enseñó. Si falla, vuelve en una semana con otro.
    let pr = 0;
    for (const cl of CLA) {
      const p = (e.clas[cl.h] || {}).prueba, res = cl.reserva || [];
      if (pr >= 2 || !res.length || (p && (p[2] || p[0] + ENTRE * DIA > ahora))) continue;
      if (cl.pares.filter((x) => { const c = e.cartas["q~" + cl.h + "~" + x.h]; return c && c.s >= ESTABLE; }).length < Math.min(3, cl.pares.length)) continue;
      const par = res[p ? (res.findIndex((x) => x.h === p[1]) + 1) % res.length : 0];
      out.push({ k: "q~" + cl.h + "~" + par.h, dim: "q", u: { cl, par, prueba: true }, prueba: true }); pr++;
    }
    // Molde: abre cuando se leen enteras al menos dos de sus frases.
    if (abiertasHoy("f", ahora) < cupoAbre("f", ahora)) {
      const m = MOL.find((m) => !hay("f~" + m.id) && enteras(m.frases, FICHAS).length >= Math.min(PIDE, m.frases.length));
      if (m) out.push({ k: "f~" + m.id, dim: "f", u: m, abre: true });
    }
    // Contraste: primero el de los sonidos que más fallan al pronunciar; el oído va antes que la boca.
    if (abiertasHoy("m", ahora) < cupoAbre("m", ahora)) {
      const libres = (novato() ? OIDO_CERO : OID).filter((c) => !hay("m~" + c.id)), falla = (c) => (c.sonidos || []).some((s) => { const x = e.sonidos[s]; return x && x[0] + x[1] >= 3 && x[1] > x[0]; });
      const c = libres.find(falla) || libres[0];
      if (c) out.push({ k: "m~" + c.id, dim: "m", u: c, abre: true });
    }
    // Regla con error: abre cuando se pueden leer al menos dos de sus frases, y una de ellas trae el error.
    if (abiertasHoy("r", ahora) < cupoAbre("r", ahora)) {
      const r = ERR.find((r) => { if (hay("r~" + r.id)) return false; const fs = enteras(r.frases, ERROR); return fs.length >= PIDE && fs.some((f) => f.tipo !== "nada"); });
      if (r) out.push({ k: "r~" + r.id, dim: "r", u: r, abre: true });
    }
    for (const p of e.propias) if (!hay("x~" + p.id)) out.push({ k: "x~" + p.id, dim: "x", u: p, abre: true });
    const nd = cupoAbre("d", ahora) - abiertasHoy("d", ahora);
    const cr = dueloDeCruce(ahora), i = cr ? out.findIndex((x) => x.k === cr.k) : -1; if (i >= 0) out[i] = cr; else if (cr) out.push(cr);
    if (nd > 0) out.push(...duelosPorAbrir(nd, ahora).filter((x) => !cr || x.k !== cr.k));
    return out;
  }
  function probado(cl, h, bien, segundos = 0, ahora = Date.now(), senales = null) {
    const est = e.clas[cl] || (e.clas[cl] = {}), antes = est.prueba, pasos = tomarSueltos();
    pasos.push(() => { if (antes) est.prueba = antes; else delete est.prueba; });
    est.prueba = [ahora, h, !!bien]; const k = "q~" + cl + "~" + h, d = hoy(ahora), llave = alDiario(k, bien ? 3 : 1, segundos, ahora, null, false, d.n++, { ...senales, ex: 1 }); pasos.push(() => { d.n--; if (llave) Diario.quitar(llave); });
    previo = { fila: anotar(k, bien ? 3 : 1, segundos, ahora), pasos }; guardar({});
  }
  function propia({ zh, es, nota = "" }, ahora = Date.now()) {
    const n = 1 + Math.max(0, ...e.propias.map((p) => +p.id.slice(1) || 0)), p = { id: "x" + n, zh: String(zh).trim(), es: String(es).trim(), nota: String(nota).trim(), t: ahora };
    e.propias.push(p); guardar({}); return p.id;
  }
  function quitarPropia(i) { const p = e.propias.find((x) => x.id === i); if (p) (e.quitadas || (e.quitadas = {}))["x:" + p.zh] = Date.now(); e.propias = e.propias.filter((p) => p.id !== i); delete e.cartas["x~" + i]; delete e.traer["x~" + i]; guardar(); }

  // ---------- Habilidades: oír algo que nunca se oyó ----------
  // Una por nivel, no una tarjeta: la frase no vuelve, así que no hay recuerdo que programar. Rutas (o): marcar en un mapa a dónde lo mandaron. Números (n): escribir la cifra que oyó.
  // No dan puntos a ninguna palabra. Con «cada» segundos de práctica del día salen «dosis»; con los tres niveles pasados, una cada «luego» segundos.
  // Estado (e.rutas, e.numeros): u = últimas diez de cada nivel [cuándo, bien a la primera escucha]; pasado = cuándo se pasó cada nivel; n = respondidas; ids = las ya oídas; examen = respuestas del examen, aparte.
  const NIVELES = 3, SUBE = { ultimas: 10, bien: 8, dias: 3 }, ESPERA_EXAMEN = 90 * DIA;
  // Una palabra se da por oída si su escucha ya empezó. La que no está en el mazo o no tiene voz no cierra el nivel.
  const oida = (i) => !!e.cartas["e~" + i], cierra = (i) => !!e.palabras[i] && !e.palabras[i].pausa && claves(e.palabras[i]).some((x) => x.dim === "e") && !oida(i);
  // La clave que más falla entre las que empiezan así, con al menos dos fallos y más del 15 %.
  function masFalla(prefijo) {
    const xs = Object.entries(e.piezas).filter(([k, v]) => k.startsWith(prefijo) && v[1] > 1).map(([k, [a, b]]) => [b / (a + b), k]).sort((x, y) => y[0] - x[0]);
    return xs.length && xs[0][0] > 0.15 ? xs[0][1] : undefined;
  }
  // letra: la de su tarjeta; gen: su generador, si está cargado; pide: qué se le pide además del nivel; prueban: claves de pieza que un acierto deja bien.
  // Sin sus audios una habilidad no existe todavía: ni tarjetas ni exámenes.
  const conVoz = (g) => typeof Voz !== "undefined" && g.tieneVoz(Voz.indice || {}) ? g : null;
  function habilidad({ letra, campo, gen, dosis, cada, luego, guarda, pide, prueban }) {
    const G = () => { try { return gen(); } catch (x) { return null; } }, est = () => e[campo] || (e[campo] = { u: {}, pasado: {}, n: 0, ids: [], examen: {} });
    function nivel() {
      const g = G(); if (!g) return 0;
      const p = est().pasado; let n = 0;
      while (n < NIVELES && (!n || p[n]) && !g.usa(n + 1).some(cierra)) n++;
      return n;
    }
    const deHoy = (ahora) => { const d = diaEstudio(ahora), reg = e.registro; let n = 0; for (let i = reg.length - 1; i >= 0 && diaEstudio(reg[i][0]) === d; i--) if (reg[i][1].startsWith(letra + "~")) n++; return n; };
    // El nivel que toca ahora, o 0. Tres de cada diez son de niveles ya pasados, para que no se pierdan.
    function toca(ahora = Date.now()) {
      const n = nivel(); if (!n) return 0;
      const r = est(), seg = segHoy(ahora), van = r.pasado[NIVELES] ? 1 + Math.floor(seg / luego) : dosis * (1 + Math.floor(seg / cada));
      if (deHoy(ahora) >= van) return 0;
      const cual = n > 1 && [2, 5, 8].includes(r.n % 10) ? 1 + Math.floor(r.n / 10 + r.n % 3) % (n - 1) : n;
      return nueva(cual) ? cual : 0; // con una palabra clave en pausa puede no salir ninguna
    }
    const nueva = (nivel, mas = {}) => { const g = G(); return g ? g.generar({ nivel, evita: est().ids, ...pide(est(), nivel), ...mas }) : null; };
    // Lo que se respondió. escuchas: cuántas veces sonó antes de responder; falla: { clave, palabra } de lo que entendió mal, o null si no se sabe; nose: tocó «No lo sé», que es fallo sin confusión.
    function hecha(q, { bien, escuchas = 1, falla = null, nose = false }, segundos = 0, ahora = Date.now()) {
      if (q.id.includes("examen")) return enExamen(q.id, bien, escuchas, segundos, ahora);
      const r = est(), antes = JSON.stringify(r), limpia = !!bien && escuchas <= 1, otra = r.ids.includes(q.id), nota = bien ? (limpia ? 3 : 2) : 1;
      for (const [c, si] of prueban(q, !!bien)) pieza(c, si);
      if (!bien && falla && falla.clave) { pieza(falla.clave, false); if (falla.palabra) culpar("e~" + falla.palabra, ahora); }
      const pasos = tomarSueltos(), h = hoy(ahora); h.n++; pasos.push(() => { e[campo] = JSON.parse(antes); h.n--; });
      // Acertar tras repetir el audio no es fallo, pero tampoco sirve para subir.
      const u = r.u[q.nivel] = [...(r.u[q.nivel] || []), [ahora, limpia ? 1 : 0]].slice(-SUBE.ultimas), si = u.filter((x) => x[1]), ds = r.dias || (r.dias = {}); r.n++; r.ids = [...r.ids.filter((x) => x !== q.id), q.id].slice(-guarda);
      // Los días con acierto se guardan aparte: quien responde más de cinco al día llena sus últimas diez en uno o dos, y no subiría nunca.
      ds[q.nivel] = [...new Set([...(ds[q.nivel] || []), ...si.map((x) => diaEstudio(x[0]))])].slice(-SUBE.dias);
      if (!r.pasado[q.nivel] && si.length >= SUBE.bien && ds[q.nivel].length >= SUBE.dias) r.pasado[q.nivel] = ahora;
      const k = letra + "~" + q.nivel, fila = anotar(k, nota, segundos, ahora);
      const llave = alDiario(k, nota, segundos, ahora, null, false, 0, { rt: q.id, vz: q.voz, i: escuchas, ...(otra ? { re: 1 } : {}), ...(falla ? { fa: falla.clave || "ruta:doble" } : {}), ...(nose ? { ns: 1 } : {}) }); if (llave) pasos.push(() => Diario.quitar(llave));
      previo = { fila, pasos }; guardar({});
    }
    // El examen: frases que la práctica nunca usa. La mitad al abrir el nivel 3 y la otra más adelante. Se responde una sola vez y no cuenta en ningún otro número.
    // Con el viaje por delante, la otra mitad sale un mes antes, y ese día se abre todo aunque no haya llegado al nivel 3, si ya oyó lo del nivel 1. Sin fecha, o con el viaje ya hecho, 90 días después de acabar la primera.
    function abreOtra(ahora, total) {
      const f = (e.metas || {}).fecha || 0; if (f > ahora) { const d = new Date(f), dia = d.getDate(); d.setMonth(d.getMonth() - 1); if (d.getDate() !== dia) d.setDate(0); return d.setHours(0, 0, 0, 0); }
      const pares = Object.entries(est().examen).filter(([n]) => n % 2 === 0).map(([, v]) => v[0]); return pares.length >= Math.ceil(total / 2) ? Math.max(...pares) + ESPERA_EXAMEN : 0;
    }
    function examen(ahora = Date.now()) {
      const g = G(); if (!g) return { toca: [], hechas: 0, total: 0, bien: 0, tandas: [] };
      const x = est().examen, total = g.cuantasExamen(), otra = abreOtra(ahora, total), ya = !!otra && ahora >= otra, n = nivel(), abre = n >= NIVELES || (ya && n > 0), van = Object.values(x);
      return { toca: abre ? Array.from({ length: total }, (_, n) => n).filter((n) => !x[n] && (n % 2 === 0 || ya)) : [], otra: ya || van.length >= total ? 0 : otra, hechas: van.length, total, bien: van.filter((v) => v[1]).length,
        tandas: [0, 1].map((r) => { const y = Object.entries(x).filter(([n]) => n % 2 === r).map(([, v]) => v[1]); return { n: y.length, bien: y.filter(Boolean).length }; }) };
    }
    function enExamen(id, bien, escuchas, segundos, ahora) {
      const n = +(id.match(/examen(\d+)$/) || [])[1], x = est().examen; if (!(n < G().cuantasExamen()) || x[n]) return;
      x[n] = [ahora, bien ? 1 : 0, escuchas]; previo = { fila: anotar(letra + "e~" + n, bien ? 3 : 1, segundos, ahora), pasos: [() => { delete x[n]; }] }; guardar({});
    }
    return { nivel, toca, nueva, hecha, examen };
  }
  // Qué pone a prueba un paso de la explicación, con las mismas claves que usa el generador al fallar.
  const pasoRuta = (p) => !p ? [] : [p.lado && "lado", p.ref ? (p.ref.k === "luz" ? "luz" : p.ref.k === "lugar" ? "lugar" : "cruce") : null, p.salto && "cruce", (p.t === "junto" || p.t === "frente") && "relacion", p.l && "lugar"].filter(Boolean).map((x) => "ruta:" + x);
  // El lugar del final sale dos veces en el mapa cuando la ruta simple ya le sale: cuatro de sus últimas cinco en ese nivel, a la primera escucha. Si vuelve a fallar, el mapa vuelve a ser simple.
  const seguro = (r, nivel) => { const u = (r.u[nivel] || []).slice(-5); return u.length === 5 && u.filter((x) => x[1]).length >= 4; };
  const RUT = habilidad({ letra: "o", campo: "rutas", gen: () => conVoz(Rutas), dosis: 1, cada: 600, luego: 1800, guarda: 60,
    pide: (r, nivel) => ({ pieza: masFalla("ruta:"), conocida: oida, doble: seguro(r, nivel) }), prueban: (q, bien) => bien ? [...new Set(q.piezas.flatMap((x) => pasoRuta(x.valor)))].map((c) => [c, true]) : [] });
  // Los números son frases enteras y se acaban: se guardan todas las oídas y, cuando no queda ninguna nueva, vuelve la más vieja. Una de cada dos es del tipo que más falla.
  const NUM = habilidad({ letra: "n", campo: "numeros", gen: () => conVoz(Numeros), dosis: 3, cada: 600, luego: 1200, guarda: 600,
    pide: (r) => ({ tipo: r.n % 2 ? (masFalla("num:t:") || "").slice(6) || null : null }), prueban: (q, bien) => [["num:t:" + q.tipo, bien]] });
  // Si en el nivel pedido no hay frases de ese tipo, vale cualquiera.
  const numero = (nivel, mas) => NUM.nueva(nivel, mas) || NUM.nueva(nivel, { ...mas, tipo: null });

  // ---------- Lo aprendido ----------
  function estadoClas() {
    return CLA.map((cl) => {
      const cs = cl.pares.map((p) => e.cartas["q~" + cl.h + "~" + p.h]).filter(Boolean), p = (e.clas[cl.h] || {}).prueba;
      return { cl, abiertos: cs.length, estables: cs.filter((c) => c.s >= ESTABLE).length, total: cl.pares.length, prueba: p ? { t: p[0], h: p[1], bien: p[2] } : null, dominado: !!(p && p[2]) };
    });
  }
  function cuadro() {
    return OID.map((c) => {
      const d = (c.sonidos || []).map((s) => e.sonidos[s]).filter(Boolean);
      return { id: c.id, clase: c.clase, nombre: c.nombre, oir: e.piezas["m:" + c.id] || null, decir: d.length ? [d.reduce((s, x) => s + x[0], 0), d.reduce((s, x) => s + x[1], 0)] : null, carta: e.cartas["m~" + c.id] || null };
    });
  }
  // «Firme»: 21 días de memoria en todo lo abierto. Lo declarado no cuenta hasta confirmarse.
  // Primera y dos últimas veces de cada tarjeta. El registro solo crece por el final: se lee lo nuevo, y todo otra vez si se recortó o se deshizo algo.
  let vistas = { reg: null };
  function veces() {
    const reg = e.registro;
    if (vistas.reg !== reg || vistas.n > reg.length || (vistas.n && reg[vistas.n - 1] !== vistas.fin)) vistas = { reg, n: 0, fin: null, primera: new Map(), ult: new Map(), otra: new Set(), acierto: new Set(), fallo: new Set(), lejos: new Map(), suyas: new Map(), cortado: reg.length >= MAX_FILAS };
    const { primera, ult, otra, acierto, fallo, lejos, suyas, cortado } = vistas;
    for (let i = vistas.n; i < reg.length; i++) {
      const [t, k, n, , , repe] = reg[i];
      if (k[1] === "~" && "sep".includes(k[0])) { // de cada palabra: cuándo salió por primera vez y cuándo se acertó otro día (0: antes de lo que conserva el registro)
        const w = k.split("~")[1], a = suyas.get(w); if (!a) suyas.set(w, [t, cortado && (reg[i][4] != null || reg[i][6]) ? 0 : null]); else if (a[1] === null && n > 1 && diaEstudio(t) !== diaEstudio(a[0])) a[1] = t;
      }
      if (n > 1) { acierto.add(k); fallo.delete(k); if (primera.has(k)) otra.add(k); } else fallo.add(k);
      if (k[0] === "s" || k[0] === "e") { const a = lejos.get(k); if (!a) lejos.set(k, [t, cortado && (reg[i][4] != null || !!reg[i][6])]); else if (!a[1] && n > 1 && diasEntre(a[0], t) >= DESPUES) a[1] = true; } /* de cada tarjeta: cuándo salió y si se acertó días después */
      if (!n || repe) continue; if (!primera.has(k)) primera.set(k, reg[i][4] != null || reg[i][6] ? 0 : t); /* 0: su primera vez ya no está en el registro */ const u = ult.get(k); ult.set(k, [u ? u[1] : null, t]);
    }
    vistas.n = reg.length; vistas.fin = reg[reg.length - 1];
    return vistas;
  }
  // Palabras aprendidas: acertadas al menos una vez en un día distinto al que se vieron. Cada una cuenta una vez y no se descuenta si después se olvida.
  // cuando: la hora de cada una, para contar por día o por semana; las anteriores a lo que conserva el registro solo entran en el total.
  const aprendidas = () => deFoto("aprendidas", () => {
    const { suyas } = veces(), cuando = []; let total = 0;
    for (const w of Object.values(e.palabras)) {
      const a = suyas.get(w.id), c = e.cartas["s~" + w.id + "~" + w.usos[0].n]; if (a && a[1] !== null) { total++; if (a[1]) cuando.push(a[1]); } else if (w.hecha || (!a && c && !c.v && c.r - c.l >= 2)) total++;
    }
    return { total, cuando };
  });
  const CIEN = 100, cien = () => !!(e.nombre && e.nombre.h) || aprendidas().total >= CIEN; // desde aquí se arma el nombre chino propio y se abren más piezas del muñequito
  function aprendizaje(ahora = Date.now()) {
    const ws = Object.values(e.palabras), sem = ahora - 7 * DIA, { primera, ult } = veces();
    const firme = (c) => !!c && !c.v && c.s >= FIRME;
    const abiertas = (w) => claves(w).filter((x) => e.cartas[x.k]);
    // A la que llegó sabida se le preguntó solo el significado: no es firme hasta que lo sea también al oírla y al escribirla. La voz no se exige: puede estudiar en silencio.
    const esFirme = (w) => { const ks = abiertas(w); return ks.length > 0 && ks.every((x) => firme(e.cartas[x.k])) && (!w.sabia || claves(w).every((x) => e.cartas[x.k] || x.dim === "p" || x.dim === "s")); };
    // Estimado: es firme hoy y alguna de sus tarjetas llegó a 21 días en un repaso de esta semana (antes venía de un intervalo más corto).
    const reciente = (k) => { const u = ult.get(k); return !!u && u[1] >= sem && (u[0] === null || u[1] - u[0] < FIRME * DIA); };
    const cuenta = { cola: 0, curso: 0, confirmar: 0, dominada: 0, pausada: 0 };
    for (const w of ws) cuenta[estadoDe(w)]++;
    const firmes = ws.filter((w) => !w.pausa && empezada(w) && esFirme(w));
    const grupos = { m: [], f: [], r: [] }, de = (d) => grupos[d], cl = estadoClas();
    for (const k in e.cartas) if (k[1] === "~" && grupos[k[0]] && unidad(k)) grupos[k[0]].push(k);
    return {
      firmes: firmes.length, dominadas: cuenta.dominada, enCurso: cuenta.curso + cuenta.confirmar, espera: cuenta.cola,
      nuevasSemana: ws.filter((w) => !declarada(w) && primera.get("s~" + w.id + "~" + w.usos[0].n) >= sem).length,
      firmesSemana: firmes.filter((w) => abiertas(w).some((x) => reciente(x.k))).length,
      oido: { firmes: de("m").filter((k) => firme(e.cartas[k])).length, abiertos: de("m").length, total: OID.length },
      clas: { dominados: cl.filter((x) => x.dominado).length, abiertos: cl.filter((x) => x.abiertos).length, total: CLA.length },
      moldes: { firmes: de("f").filter((k) => firme(e.cartas[k])).length, abiertos: de("f").length, total: MOL.length },
      reglas: { firmes: de("r").filter((k) => firme(e.cartas[k])).length, abiertos: de("r").length, total: ERR.length },
    };
  }

  // ---------- De nueva a repasada ----------
  // Una palabra deja de ser nueva cuando su significado salió bien en un repaso separado de la presentación (el cierre del día o un día posterior)
  // se reconoció al oírla y se dijo bien en voz alta sin ver el pinyin. Sin voz grabada no se exige oírla; si el juez no conoce
  // sus sonidos o la palabra es más larga de lo que mide, no se exige decirla. Lo que la persona declaró que ya sabía nunca fue nuevo.
  // Solo lee: no mueve el calendario. listo: desde cuándo puede dar el paso que le falta (null: cuando le toque en la sesión).
  function paso(w, ahora = Date.now()) {
    if (!empezada(w)) return { vista: false, oida: false, dicha: false, repasada: false, pasada: false, listo: null };
    if (w.hecha) return { vista: true, oida: true, dicha: true, repasada: true, pasada: true, listo: null };
    const { otra, acierto } = veces(), h = hoy(ahora), ks = claves(w), s = ks[0].k, oir = ks.find((x) => x.dim === "e"), voz = ks.find((x) => x.dim === "p");
    const bien = (k) => { const c = e.cartas[k]; return !!c && (c.r >= 2 && c.l === 0 || otra.has(k) || !!(h.c[k] && h.c[k][0] === 1)); };
    const repasada = declarada(w) || bien(s), logro = (x) => !x ? null : declarada(w) || (!!e.cartas[x.k] && (acierto.has(x.k) || bien(x.k)));
    const oida = logro(oir), dicha = logro(voz);
    const pend = [s, oir && oir.k, voz && voz.k].map((k) => k && h.c[k]).find((a) => a && a[0] === 0);
    return { vista: true, oida, dicha, repasada, pasada: repasada && oida !== false && dicha !== false, listo: pend ? pend[1] + 30 * 60000 : null };
  }
  // Acertó su pregunta al llegar (Sabidas) y no la ha fallado desde entonces. Si falla un repaso, vuelve a contar como nueva hasta dar los pasos.
  const llegoSabida = (w) => { const c = w.sabia && e.cartas[claves(w)[0].k]; return !!c && c.l === 0 && !c.q; };
  // Las que van de camino: las que entraron hoy y las de antes a las que aún les falta un paso. Primero las que faltan.
  function enPaso(ahora = Date.now()) {
    const { primera } = veces(), dia = diaEstudio(ahora), out = [];
    for (const w of activas()) {
      if (declarada(w) || llegoSabida(w)) continue;
      const t = primera.get(claves(w)[0].k), p = paso(w, ahora), deHoy = t !== undefined && diaEstudio(t) === dia;
      if (!p.pasada || deHoy) out.push({ w, ...p, t: t || 0, deHoy });
    }
    return out.sort((a, b) => a.pasada - b.pasada || b.t - a.t);
  }

  // ---------- Qué hay para hoy ----------
  function deHoy(ahora) { // claves calificadas hoy
    const dia = diaEstudio(ahora), out = [];
    for (let i = e.registro.length - 1; i >= 0 && diaEstudio(e.registro[i][0]) === dia; i--) out.push(e.registro[i][1]);
    return out;
  }
  // Palabras cuyo primer uso se calificó hoy por primera vez.
  const nuevasHoy = (ahora) => [...new Set(deHoy(ahora).filter((k) => { const [d, i, n] = k.split("~"), w = d === "s" && e.palabras[i]; return !!w && +n === w.usos[0].n; }).filter((k) => e.cartas[k] && e.cartas[k].r <= 1).map((k) => k.split("~")[1]))];
  const vencidas = (ahora = Date.now()) => deFoto("vencidas", () => buscarVencidas(ahora));
  function buscarVencidas(ahora) {
    const out = new Map();
    for (const w of activas()) for (const x of claves(w)) {
      const c = cabeAqui(x) && e.cartas[x.k];
      if (!c || !vence(c, ahora) || aparcada(x.k, ahora)) continue;
      const ya = out.get(x.k); // un carácter compartido se practica desde una u otra palabra
      if (!ya || (x.dim === "c" && (c.r + w.h.length) % 2)) out.set(x.k, { ...x, w, carta: c });
    }
    return [...out.values()];
  }
  // De una clave a lo que la pantalla necesita para dibujarla.
  function itemDe(k) {
    const [d, a, b] = k.split("~"), carta = e.cartas[k];
    if (!carta || (d === "c" && !escribe())) return null;
    if ("mqfxdrt".includes(d)) { const u = unidad(k); return u ? { k, dim: d, u, carta } : null; }
    const w = d === "c" ? Object.values(e.palabras).find((v) => v.h.includes(a) && !v.pausa && empezada(v) && !(e.ajustes.retirar && dominada(v))) : e.palabras[a];
    if (!w || w.pausa) return null;
    return d === "s" ? { k, dim: d, uso: w.usos.find((u) => u.n === +b) || w.usos[0], w, carta } : d === "c" ? { k, dim: d, c: a, w, carta } : { k, dim: d, w, carta };
  }
  // Cierres listos: lo nuevo o fallado hoy cuya separación ya pasó (20 tarjetas y 5 minutos, o media hora). relajado: cuando no hay otra cosa que hacer.
  function cierres(ahora = Date.now(), relajado = false) {
    const h = hoy(ahora), out = [];
    for (const k in h.c) {
      const a = h.c[k]; if (a[0] !== 0) continue;
      const min = (ahora - a[1]) / 60000, tj = h.n - a[2];
      if (!(relajado ? (min >= 2 && tj >= 6) || min >= 10 : (min >= SEP_MIN && tj >= SEP_TARJETAS) || min >= 30)) continue;
      const x = itemDe(k); if (x) out.push({ ...x, cierre: true, repaso: 1 });
    }
    return out.sort((x, y) => h.c[x.k][1] - h.c[y.k][1]);
  }
  // Cierres que aún esperan su separación, y en cuántos minutos queda listo el primero.
  function espera(ahora = Date.now()) {
    // Minutos que le faltan a cada una: 5 desde que se vio si ya pasaron 20 tarjetas por medio; si no, 30. listas: las que estarán a punto con la primera.
    const h = hoy(ahora), xs = Object.entries(h.c).filter(([k, a]) => a[0] === 0 && itemDe(k)).map(([, a]) => Math.max(0, Math.ceil((h.n - a[2] >= SEP_TARJETAS ? SEP_MIN : 30) - (ahora - a[1]) / 60000)));
    const min = xs.length ? Math.min(...xs) : 0;
    return { n: xs.length, min, listas: xs.filter((x) => x <= min + 5).length };
  }
  // Una palabra está completa cuando alguna vez tuvo abiertas todas sus dimensiones. Si después aparece otra (la pronunciación, al empalmar), ya no vuelve a la pila.
  function completa(w) {
    if (!w.completa && claves(w).every((x) => e.cartas[x.k] || (x.dim === "s" && x.uso !== w.usos[0]))) { w.completa = true; tocadas.add(w.id); }
    return !!w.completa;
  }
  // La pila: palabras a medio abrir (de hoy o de antes) que hoy tienen algo por cerrar o por abrir. Mientras esté llena no entran palabras:
  // primero se termina lo empezado. No es un tope del día: al cerrar, entran otras.
  // hablar false: lo que solo espera su pronunciación no ocupa sitio (si no, estudiar en silencio dejaría de traer palabras).
  const pila = (ahora = Date.now(), hablar = true) => deFoto("pila" + hablar, () => enPila(ahora, hablar));
  function enPila(ahora, hablar) {
    const h = hoy(ahora), sirve = (x) => x && (hablar || x.dim !== "p") && cabeAqui(x);
    // La escritura que se quedó esperando (se estudió en un computador) no llena la pila al volver al teléfono: si no, no entraría ninguna palabra hasta escribirlas todas.
    // Sale por el camino de lo viejo, que alterna una con cada palabra nueva.
    const espero = (w, x) => x && x.dim === "c" && e.cartas[claves(w)[0].k].r >= ESPERO;
    const abre = (w) => { const x = apertura(w, ahora, hablar); return sirve(x) && !espero(w, x); };
    return Object.values(e.palabras).filter((w) => !w.pausa && empezada(w) && !completa(w) && (claves(w).some((x) => sirve(x) && h.c[x.k] && h.c[x.k][0] === 0) || abre(w)));
  }
  // Repasos que se pueden adelantar: no están en cola, no se vieron hoy y ya se degradaron algo.
  function adelantables(ahora = Date.now()) {
    const out = new Map(), sirve = (c) => c && !c.v && diasEntre(ahora, c.due) > 0 && !recien(c, ahora) && prob(c, ahora) <= ADELANTO;
    for (const w of activas()) for (const x of claves(w)) { const c = cabeAqui(x) && e.cartas[x.k]; if (sirve(c) && !out.has(x.k) && !aparcada(x.k, ahora)) out.set(x.k, { ...x, w, carta: c, adelanto: true }); }
    for (const k in e.cartas) if ("mqfxdrt".includes(k[0]) && k[1] === "~" && sirve(e.cartas[k])) { const u = unidad(k); if (u) out.set(k, { k, dim: k[0], u, carta: e.cartas[k], adelanto: true }); }
    return [...out.values()];
  }
  // Puntos de una palabra: los de su tarjeta más débil, y cuál es.
  function indice(w, ahora = Date.now()) {
    let m = null;
    for (const x of claves(w)) { const c = e.cartas[x.k]; if (!c) continue; const p = puntos(c, ahora); if (!m || p < m.puntos) m = { puntos: p, dim: x.dim, k: x.k }; }
    return m && { ...m, puntos: Math.round(m.puntos) };
  }
  // Como antes de los bloques por tiempo: solo tarjetas de palabra. La sesión de verdad la arma Sesion.armar.
  const armar = (minutos, ahora = Date.now(), extra = 0) => Sesion.armar({ segundos: minutos * 60, hablar: true, extra, solo: true }, ahora);
  // Cuántas tarjetas de palabra hay hoy, sin límite de tiempo.
  function resumen(ahora = Date.now()) {
    completar(ahora);
    const v = vencidas(ahora), confirmar = v.filter((x) => x.carta.v).length, porDim = { p: 0, e: 0, c: 0, s: 0 };
    v.forEach((x) => porDim[x.dim]++);
    let abre = 0;
    for (const w of activas()) { const x = apertura(w, ahora); if (x) { abre++; porDim[x.dim]++; } }
    const cupo = typeof Sesion === "undefined" ? e.ajustes.pila : Sesion.cupoNuevas(ahora);
    const nuevas = Math.min(cupo, e.cola.filter((i) => e.palabras[i] && !e.palabras[i].pausa && !empezada(e.palabras[i])).length);
    return { repasos: v.length - confirmar, confirmar, abre, nuevas, porDim };
  }
  // Fuerza media por dimensión, sobre las palabras empezadas.
  function mapa() {
    const ws = Object.values(e.palabras).filter(empezada), out = {};
    const todas = ws.map(fuerzas);
    for (const d of DIMENSIONES) { const f = todas.map((x) => x[d.id]).filter((x) => x !== null); out[d.id] = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; }
    return out;
  }

  // ---------- Editar el mazo ----------
  // w.t: cuándo cambió la persona algo de la palabra (nivel, pausa, usos). quitadas: cuándo la quitó. Sirven para unir dos dispositivos y para que una palabra quitada no vuelva sola.
  const olvidar = (i) => { if (e.quitadas) delete e.quitadas[i]; };
  const tocar = (w) => { w.t = Date.now(); guardar(); };
  function agregar(w, primero = true) {
    if (e.palabras[w.id]) return false;
    e.palabras[w.id] = w; w.t = Date.now(); olvidar(w.id);
    if (primero) { const n = e.cola.findIndex((i) => !e.palabras[i] || !e.palabras[i].mia); w.mia = true; e.cola.splice(n < 0 ? e.cola.length : n, 0, w.id); } else e.cola.push(w.id);
    guardar(); return true;
  }
  function quitar(i) {
    if (!e.palabras[i]) return;
    podar(e, [i]); previo = null; (e.quitadas || (e.quitadas = {}))[i] = Date.now(); guardar();
  }
  // Saca palabras de un progreso, con sus tarjetas, sus duelos y los caracteres que ya no usa ninguna otra.
  function podar(e, fuera) {
    const van = new Set(fuera); for (const i of van) delete e.palabras[i]; e.cola = e.cola.filter((x) => !van.has(x));
    for (const o of [e.traer, e.hoy && e.hoy.c, e.hoy && e.hoy.sin]) for (const k in o) if (k.split("~").some((y) => van.has(y))) delete o[k];
    const viven = new Set(Object.values(e.palabras).flatMap((v) => han(v.h)));
    for (const k of Object.keys(e.cartas)) { const [d, x] = k.split("~"); if (d === "d") { if (k.split("~").some((y) => van.has(y))) { delete e.cartas[k]; delete e.traer[k]; } continue; } if ("mqfxr".includes(d)) continue; if (d === "c" ? !viven.has(x) : van.has(x)) delete e.cartas[k]; }
  }
  // «Más adelante»: la palabra conserva su puesto y vuelve a ofrecerse en una semana. «Que sea la próxima»: pasa delante de todas.
  const pospuesta = (w, ahora) => w.luego > ahora;
  function posponer(i, ahora = Date.now()) { const w = e.palabras[i]; w.luego = ahora + 7 * DIA; delete w.antes; ordenarFila(e); tocar(w); }
  function adelantar(i, ahora = Date.now()) { const w = e.palabras[i]; w.antes = ahora; delete w.luego; ordenarFila(e); tocar(w); }
  // Para qué aprende la persona: metas, algunas de Metas.TODAS; fecha, cuándo lo necesita, o nada. Se puede llamar otra vez; sin metas vuelve el orden de siempre.
  function priorizar({ metas, fecha } = {}, ahora = Date.now()) { e.metas = { metas: Metas.limpias(metas), fecha: +new Date(fecha || 0) || 0, t: ahora }; ordenarFila(e); guardar(); }
  const reordenar = () => ordenarFila(e);
  function adelantarVarias(is, ahora = Date.now()) { [...is].reverse().forEach((i, n) => { const w = e.palabras[i]; if (w) { w.antes = ahora + n; w.t = ahora; delete w.luego; tocadas.add(i); } }); ordenarFila(e); guardar(); }
  // La copia lleva el progreso y el diario de intentos: { progreso, diario }. Las copias viejas son solo el progreso y también entran.
  // Sin lo que es de este dispositivo: la altura de la voz y el juez elegido. Al restaurar se conserva lo que ya hay aquí.
  const SOLO_AQUI = ["centroVoz", "juezListo", "juez"];
  async function exportarTodo() {
    let diario = []; try { diario = await Diario.leer(); } catch (x) {}
    const p = { ...e, ajustes: { ...e.ajustes }, cuando: { ...e.cuando } }; for (const k of SOLO_AQUI) { delete p.ajustes[k]; delete p.cuando[k]; }
    return JSON.stringify({ progreso: p, diario });
  }
  // En este dispositivo entra otra persona. Lo que había se aparta entero, con su diario, y se puede recuperar 30 días desde Ajustes; aquí se empieza como en una instalación nueva.
  async function otraPersona() {
    const txt = await exportarTodo(); Almacen.apartarBorrado(txt, e.registro.length); if (typeof Diario !== "undefined") await Diario.vaciar().catch(() => {});
    e = inicial(); danos = ""; previo = null; soltarPiezas(); afinar(); guardar();
  }
  // junta: en vez de reemplazar lo de aquí, le suma lo que trae la copia.
  function importar(txt, junta = false) {
    const d = JSON.parse(txt); let s = revisar(d && d.progreso ? d.progreso : d), filas = d && Array.isArray(d.diario) ? d.diario.filter((f) => Array.isArray(f) && Number.isFinite(f[0]) && typeof f[1] === "string") : [];
    for (const k of SOLO_AQUI) if (e.ajustes[k] !== undefined) s.ajustes[k] = e.ajustes[k];
    if (junta) s = revisar(Nube.unir(e, s), []);
    if (typeof Diario !== "undefined") Diario.sumar(filas, junta ? {} : { restaurar: true }).catch(() => {});
    junta ? Almacen.apartar("anterior", JSON.stringify(e)) : Almacen.apartarBorrado(JSON.stringify(e), e.registro.length); e = s; danos = ""; previo = null; soltarPiezas(); afinar(); empalmar(); guardar();
  }
  // Un progreso que llega de la nube, ya elegido o unido. Lo que había aquí se aparta antes; si es porque la persona borró o volvió atrás a propósito, donde nada lo pise.
  function reemplazar(s, aProposito) { const x = revisar(JSON.parse(JSON.stringify(s)), []), t = JSON.stringify(e); aProposito ? Almacen.apartarBorrado(t, e.registro.length) : Almacen.apartar("anterior", t); e = x; danos = ""; perdido = false; previo = null; sueltos = []; tocadas.clear(); afinar(); empalmar(); guardar(); }
  function borrarTodo() { Almacen.apartarBorrado(JSON.stringify(e), e.registro.length); const { muneco, nombre } = e; e = inicial(); if (muneco) e.muneco = muneco; if (nombre) e.nombre = nombre; // ni el muñequito ni el nombre son progreso: se quedan
    danos = ""; previo = null; soltarPiezas(); if (typeof Diario !== "undefined") Diario.cortar(); afinar(); guardar(); }

  return {
    nivelRuta: RUT.nivel, tocaRuta: RUT.toca, ruta: RUT.nueva, rutaHecha: RUT.hecha, examenRutas: RUT.examen, nivelNumero: NUM.nivel, tocaNumero: NUM.toca, numero, numeroHecho: NUM.hecha, examenNumeros: NUM.examen,
    limpias, faltanLimpias, escribe, llaveEscribe, sinPracticar, primerRepaso, cargar, abrir, guardar, ajustar, porAnalizar, paraAjustar, aprender, causas, causa, propone, hacer, preparada, id, intervalos, calificar, pronunciada, sonar, aparcar, sinAceptar, esperaVoz, dudar, deshacer, alDeshacer, abandonar, claves, fuerza, fuerzas, estadoDe, empezada, vecinos, vencidas, armar, resumen, mapa, agregar, quitar, posponer, adelantar, adelantarVarias, priorizar, reordenar, declarar, clasificable, CONFIRMAR, importar, borrarTodo, otraPersona, han,
    podar, tocar, pieza, tono, culpar, conocida, novato, sabe, seLee: (t) => foto(() => seLee(t)), legibles: leen, enteras: (...x) => foto(() => enteras(...x)), frasesDe, palabrasDe, piezasError: ERROR, extras, probado, propia, quitarPropia, aprendizaje, aprendidas, cien, CIEN, cuadro, estadoClas, calibracion, unidad, FIRME,
    mismoSentido, sentidosDe, paso, enPaso, foto, puntos, indice, cierres, espera, pila, adelantables,
    // Para sesion.js, que arma los bloques.
    interno: { deshacible, intervalo, deFoto, listas, hayLista, sanar, relojAtrasado, recien, prob, prioridad, apertura, activas, completar, nuevasHoy, deHoy, chocan, declarada, tiernas, frena, hoy, segHoy, diasEntre, tocadas },
    exportar: () => JSON.stringify(e), exportarTodo, marcarRespaldo() { e.respaldo = Date.now(); guardar(); },
    get e() { return e; }, get guardaOk() { return Almacen.ok; }, get danos() { return danos; }, get perdido() { return perdido; }, reemplazar, CLAVE,
  };
})();
