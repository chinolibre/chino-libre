// EMPALME DE PRONUNCIACIÓN
// La página no juzga pronunciación: se la pide a un módulo que se registra aquí (pronunciacion/modulo.js).
// Sin módulo, la dimensión aparece como pendiente, no crea tarjetas y las demás salen sin parte hablada.
//
//   Empalme.registrar({
//     version: "hub1",                     // opcional: qué juez es; se lee en Empalme.version y va al diario.
//     preparar() {},                       // opcional: empezar a cargar modelos.
//     puede(palabra) { return true; },     // opcional: false si no sabe juzgar esa palabra (sonidos raros, o más de dos sílabas).
//     montar(nodo, palabra, terminar) {},  // la tarjeta de pronunciación completa: intento sin pinyin y, si falla, con pinyin.
//     decir(nodo, objetivo, opciones) {},  // opcional: la parte hablada de cualquier otra tarjeta (ver abajo).
//     leer(nodo, objetivo, alFin) {},      // opcional: el examen de nivel. Graba y entrega solo veredictos, sin mostrarlos ni anotarlos.
//     permiso() {},                        // opcional: promesa; pide el micrófono desde un toque. Falla con {name, message} si no hay.
//     porBajar() { return 0; },            // opcional: qué falta descargar para poder hablar.
//     impide() { return ""; }, reintentar() {}, cerro() {}, // opcionales: por qué no hay juez ("descanso", "red" o "error"); volver a probar; si la última vez se cerró la página.
//     calibrar(nodo, listo) {},            // opcional: ajustar el juez a la voz de la persona.
//     desmontar() {},                      // opcional: soltar micrófono y audio.
//     voz: { puede(texto, pinyin), decir(texto, pinyin, { despacio }), callar() }, // opcional: manda sobre las grabaciones de la página.
//   });
//
// Audio: los botones «Oír», «Oír más lento» y «Oír la frase» llaman a Voz.decir; con módulo.voz cambian de voz solos.
//   pinyin llega con las sílabas separadas por espacios; el texto de una frase conserva la puntuación.
//
// palabra / objetivo: { id, hanzi, es, vuelve: "mañana" | "en 4 días", pinyin: ["mǎi"], silabas: [{ i: "m", f: "ai", t: 3 }], variantes: [silabas…], voz() → Promise<Blob|null>, nota }
//   vuelve (solo al montar): cuándo se volverá a pedir si hoy no sale, para decirlo.
//   silabas: consonante y vocal como se ESCRIBEN en pinyin («shi» es sh + i, «qu» es q + u, «wen» es w + en; juez.js las traduce)
//   y el tono que se dice (你好 → 2 y 3; 0 es neutro). variantes: otras formas igual de correctas (两个 con 个 neutro, 这 dicho zhèi).
//   En una frase, una sílaba puede traer libre: "f" o "t": esa parte no se juzga (儿 pegada a la vocal, terceros tonos entre palabras).
//
// terminar(resultado), una sola vez por tarjeta:
//   { resultado: "bien" | "memoria" | "habilidad" | "sin-juicio", unidades: [{ clase: "i" | "f" | "t", nombre: "zh", ok: true }], motivo }
//   bien:       acertó sin pinyin. La palabra se aleja en el calendario.
//   memoria:    falló sin pinyin y acertó con pinyin. Cuenta como olvido.
//   habilidad:  falló también con pinyin. No castiga el calendario de la palabra: vuelve otro día (mañana, y cada vez más tarde si se repite) y queda en el registro de sonidos.
//   sin-juicio: el juez no pudo decidir. No es acierto ni fallo: la tarjeta queda igual y se vuelve a intentar otro día.
//     motivo "ayudada": la dijo bien, pero la oyó antes. Vuelve mañana y no cuenta como otro intento sin decidir.
//     motivo "no-puedo": la persona no puede hablar ahora. Las tarjetas de voz salen de la sesión y no se marca nada.
//     motivo "sin-juez": el juez no pudo cargar. Como "no-puedo", y además no se vuelve a preguntar por la voz.
//   Opcionales: antes, las unidades del primer intento si falló sin pinyin; contesto, cuándo terminó de decirla la primera vez.
//   dudosas, { "f:in": 2 }: en cuántas grabaciones no pudo decidir cada sonido; juicio, [segundos hasta el veredicto, versión del juez].
//   Las unidades en duda no se incluyen en unidades. No se recibe ni se guarda audio.
//
// decir(nodo, objetivo, { frase, ciego, etiqueta, alResultado, alPasar }): dibuja el botón de grabar y su resultado dentro de nodo.
//   frase: orientativo (el juez se equivoca más en frases). ciego: no nombra el sonido esperado ni da consejos, porque la respuesta no se ha visto.
//   alResultado({ estado: "bien" | "mal", unidades, primero }) en cada intento con veredicto; una duda se repite sola y no llega aquí.
//   alPasar(): tras tres dudas la persona prefirió seguir.
"use strict";
const Empalme = (() => {
  let modulo = null;
  const avisos = [];
  const RESULTADOS = ["bien", "memoria", "habilidad", "sin-juicio"];
  function registrar(m) {
    if (typeof m.montar !== "function") throw new Error("El módulo de pronunciación necesita montar()");
    modulo = m;
    Voz.usar(m.voz || null);
    avisos.forEach((f) => f());
  }
  const enSilabas = (pin, tonos) => pin.map((s, k) => ({ ...Pinyin.partes(Pinyin.silaba(s).letras), t: tonos[k] }));
  // Formas igual de correctas de una palabra corta: 个 tras un número suele ir neutro, y 这 / 那 ante un cuantificador se dicen también zhèi / nèi.
  function variantes(h, silabas) {
    const c = [...h], out = [];
    if (c.length !== 2 || silabas.length !== 2) return out;
    let base = [silabas];
    if (c[1] === "个") base.push([silabas[0], { ...silabas[1], t: silabas[1].t ? 0 : 4 }]);
    if ("这那".includes(c[0]) && silabas[0].f !== "ei") base = base.concat(base.map((s) => [{ ...s[0], f: "ei" }, s[1]]));
    return base.slice(1);
  }
  // Una palabra o un trozo corto, con el tono que se oye.
  function objetivo(h, p, es = "", id = h + "|" + p) {
    const pin = p.split(/\s+/), tonos = Pinyin.hablado(h, p), citados = pin.map((s) => Pinyin.silaba(s).tono), silabas = enSilabas(pin, tonos);
    return {
      id, hanzi: h, pinyin: pin, es, silabas, variantes: variantes(h, silabas),
      nota: tonos.some((t, k) => t !== citados[k]) ? "El pinyin se escribe con el tono de diccionario, pero al hablar cambia." : "",
      voz: () => Voz.blob(h, p),
    };
  }
  const palabra = (w) => objetivo(w.h, w.p, w.usos[0].es, w.id);
  // Una frase entera. palabras: una entrada de pinyin por palabra, con guion entre sílabas. null si el pinyin no cuadra o no se conoce.
  function frase(texto, palabras, es = "") {
    const s = palabras && Pinyin.deFrase(texto, palabras);
    if (!s || s.some((x) => x.s === "?")) return null;
    const c = [...texto].filter((x) => /\p{Script=Han}/u.test(x)), seguido = Pinyin.hablado(c.join(""), s.map((x) => x.s).join(" ")), silabas = [], trozos = [];
    s.forEach((x, k) => {
      if (x.inicio) trozos.push({ h: "", p: [], de: silabas.length, n: 0 });
      const t = trozos[trozos.length - 1]; t.h += c[k]; t.p.push(x.s);
      // 儿 se funde con la vocal anterior: no es una sílaba y esa vocal cambia de sonido.
      if (x.s === "r") { if (silabas.length) silabas[silabas.length - 1].libre = (silabas[silabas.length - 1].libre || "") + "f"; return; }
      silabas.push({ ...Pinyin.partes(Pinyin.silaba(x.s).letras), t: seguido[k], letras: x.s, car: k, ...(seguido[k] !== x.suena ? { libre: "t" } : {}) }); t.n++;
    });
    return { id: texto, hanzi: texto, es, pinyin: s.map((x) => x.s), silabas, variantes: [], trozos: trozos.map((t) => ({ ...t, p: t.p.join(" ") })), nota: "", voz: async () => null };
  }
  function montar(nodo, w, terminar, mas = {}) {
    let hecho = false;
    modulo.montar(nodo, { ...palabra(w), ...mas }, (r) => {
      if (hecho) return;
      if (!r || !RESULTADOS.includes(r.resultado)) throw new Error("Resultado de pronunciación desconocido");
      hecho = true;
      terminar({ resultado: r.resultado, unidades: r.unidades || [], antes: r.antes || [], contesto: r.contesto || 0, motivo: r.motivo || "", carga: r.carga || 0, juicio: r.juicio || null, dudosas: r.dudosas || null });
    });
  }
  return {
    registrar, montar, palabra, objetivo, frase,
    get activo() { return !!modulo; },
    get version() { return (modulo && modulo.version) || null; },
    get dice() { return !!modulo && typeof modulo.decir === "function"; },
    puede: (w) => !!modulo && (!modulo.puede || modulo.puede(palabra(w))),
    puedeDecir: (o) => !!modulo && typeof modulo.decir === "function" && !!o && (!modulo.puede || modulo.puede(o)),
    decir: (nodo, o, opciones = {}) => modulo.decir(nodo, o, opciones),
    get lee() { return !!modulo && typeof modulo.leer === "function"; },
    leer: (nodo, o, alFin) => modulo.leer(nodo, o, alFin),
    permiso: () => (modulo && modulo.permiso ? modulo.permiso() : Promise.resolve()),
    calibrar: (nodo, listo) => modulo && modulo.calibrar && modulo.calibrar(nodo, listo),
    preparar: () => modulo && modulo.preparar && modulo.preparar(),
    desmontar: () => modulo && modulo.desmontar && modulo.desmontar(),
    alActivar: (f) => avisos.push(f),
    // Megas que faltan por descargar para poder hablar; 0 si el juez ya está en este dispositivo.
    porBajar: () => (modulo && modulo.porBajar ? modulo.porBajar() : 0),
    // Sin juez que cargue en este dispositivo, la app sigue con lo que no lo necesita: no pregunta por la voz ni trae tarjetas de decir.
    // Las palabras conservan esa dimensión pendiente, así que ninguna pasa por dicha.
    get impide() { return (modulo && modulo.impide && modulo.impide()) || ""; },
    reintentar: () => modulo && modulo.reintentar && modulo.reintentar(),
    get cerro() { return !!(modulo && modulo.cerro && modulo.cerro()); },
  };
})();
