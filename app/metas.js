// En qué orden entran las palabras nuevas según para qué aprende cada persona. Solo ordena lo que espera en la fila; lo empezado, lo añadido y lo adelantado a mano no se tocan.
// Lo llama Nucleo.ordenarFila con e.metas = { metas: ["viajar", "conversar", "hsk", "economia"], fecha, t }. Solo con «viajar» manda ORDEN_FILA tal cual.
// Quien llega nuevo recibe otro trato (decidido por el autor, 31-12-2026): con «viajar», dos del viaje por cada palabra común; con «conversar», un orden propio, con más peso de lo hablado.
// Sin metas: por uso para quien llega nuevo (e.examen.nuevo); quien ya estudiaba conserva ORDEN_FILA.
// Los datos (ORDEN_FILA, NIVEL_FILA, USO_FILA) los arma gen/construir-contenido.js. Medidas en docs/entregas/metas-27-dic-ANEXO.md.
"use strict";
const Metas = (() => {
  const TODAS = ["viajar", "conversar", "hsk", "economia"];
  // Mazo básico: a quien empieza en esta app le va antes que todo, elija lo que elija en la encuesta (decidido por el autor, 30-12-2026): saludar, agradecer, presentarse, pedir que repitan y salir del paso.
  // Con estas 30 se dice «你好！你叫什么名字？», «我叫…», «请再说一遍», «厕所在哪里？» y «这个多少钱？». Detrás sigue el orden de cada meta, sin cambios.
  // Entre las que suenan igual va antes la más usada (decidido por el autor, 30-12-2026): 在 antes que 再.
  const BASICO = new Map(("你好|nǐ hǎo,谢谢|xiè xie,再见|zài jiàn,我|wǒ,叫|jiào,你|nǐ,什么|shén me,名字|míng zi,是|shì,人|rén,不|bù,请|qǐng,听|tīng,懂|dǒng,在|zài,再|zài,说|shuō,遍|biàn,慢|màn,一点儿|yī diǎn r," +
    "对不起|duì bu qǐ,没关系|méi guān xi,不客气|bù kè qi,厕所|cè suǒ,哪里|nǎ lǐ,要|yào,水|shuǐ,这个|zhè ge,多少|duō shao,钱|qián").split(",").map((i, n) => [i, n]));
  const RESCATE = 20;   // las primeras de ORDEN_FILA («¿puede repetir?», «no entiendo») van primero con cualquier meta a quien no recibe el mazo básico
  const JERGA = 8;      // valor de NIVEL_FILA para la jerga de economía: sin esa meta va al final
  // Con la meta de economía, sus palabras entran por turnos con las más usadas, desde qué puesto y una por cada cuántas: por uso, 国内生产总值 (PIB) saldría en el 4.900.
  // Las de HSK 1 a 6, desde el principio; la jerga, cuando ya hay base para usarla.
  const TURNOS = [{ jerga: false, desde: RESCATE, cada: 8 }, { jerga: true, desde: 1000, cada: 10 }];
  const VIAJE = new Set(["cuando no entiendo", "direcciones", "emergencia", "transporte", "hotel", "comer", "pagar y conectarse", "trato básico"]);
  const MEZCLA = { viaje: 2, comunes: 1 };
  let base = null, hecho = ["", null];

  function datos() {
    if (base) return base;
    const tema = new Map([...ESCENAS, ...PALABRAS].map((x) => [x[0] + "|" + x[1], x[3]]));
    const filas = ORDEN_FILA.map((i, n) => ({ i, n, nivel: +NIVEL_FILA[n], uso: USO_FILA[n], habla: HABLA_FILA[n], viaje: VIAJE_FILA[n] === "1", economia: tema.get(i) === "economía" }));
    // Hasta la última del viaje, con las palabras de toda frase que van repartidas entre ellas.
    return base = { filas, viaje: 1 + ORDEN_FILA.reduce((u, i, n) => VIAJE.has(tema.get(i)) ? n : u, -1) };
  }
  // Cada meta es una lista de criterios; el primero que distinga a dos palabras decide. Menos es antes.
  const CRITERIOS = {
    viajar: (x) => [x.n],
    conversar: (x) => [x.nivel === JERGA, -x.uso, x.n], // por uso; también quien llega nuevo y no contesta
    hablar: (x) => [x.nivel === JERGA, -x.habla, x.n],
    hsk: (x) => [x.nivel, -x.uso, x.n],
    economia: (x) => [-x.uso, x.n],
  };
  const comparar = (a, b) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] - b[k]; return 0; };
  // Las palabras en el orden de una meta.
  function ordenadas(filas, criterio, rescate = RESCATE) {
    return filas.map((x) => [x.n < rescate ? [-1, x.n] : [0, ...criterio(x).map(Number)], x]).sort((a, b) => comparar(a[0], b[0])).map((y) => y[1]);
  }
  // Las del tema pasan delante de su sitio cuando les llega el turno; la que por uso ya iba antes se queda donde estaba.
  function conTurnos(xs) {
    const colas = TURNOS.map((t) => ({ ...t, n: 0, xs: xs.filter((x) => x.economia && (x.nivel === JERGA) === t.jerga) })), van = new Set(), out = [], mete = (x) => { van.add(x); out.push(x); };
    for (const x of xs) {
      if (van.has(x)) continue; mete(x); if (x.economia) continue;
      for (const t of colas) if (out.length > t.desde && ++t.n % t.cada === 0) { while (t.xs.length && van.has(t.xs[0])) t.xs.shift(); if (t.xs.length) mete(t.xs.shift()); }
    }
    return out;
  }
  // A quien llega nuevo y va a viajar: dos palabras del viaje, en su orden, por cada una de las comunes. Las del mazo básico van aparte.
  function mezclar(viaje, comunes) {
    const van = new Set(BASICO.keys()), out = [], filas = [[viaje, MEZCLA.viaje, 0], [comunes, MEZCLA.comunes, 0]];
    while (filas.some((f) => f[2] < f[0].length)) for (const f of filas) for (let n = 0; n < f[1] && f[2] < f[0].length;) { const i = f[0][f[2]++].i; if (!van.has(i)) { van.add(i); out.push(i); n++; } }
    return new Map([...BASICO.keys(), ...out].map((i, n) => [i, n]));
  }
  const limpias = (metas) => Array.isArray(metas) ? TODAS.filter((m) => metas.includes(m)) : [];

  // Map de identificador a puesto, o null si no hay nada que cambiar.
  // Con varias metas, cada palabra va por el mejor de sus puestos: las listas entran por turnos. Con una fecha por delante, lo del viaje va entero antes que el resto;
  // cuando pasa, «viajar» deja de contar frente a las otras.
  function puesto(s, ahora = Date.now(), nuevo = false) {
    if (nuevo && !s) s = {};
    if (!s || typeof NIVEL_FILA === "undefined") return null;
    const fecha = s.fecha || 0, todas = limpias(s.metas), van = fecha && fecha <= ahora ? todas.filter((m) => m !== "viajar") : todas;
    if (!nuevo && (!van.length || (van.length === 1 && van[0] === "viajar"))) return null;
    const antes = !nuevo && van.includes("viajar") && fecha > ahora, clave = van + (antes ? "!" : "") + (nuevo ? "+" : "");
    if (hecho[0] === clave) return hecho[1];
    const { filas, viaje } = datos(), mezcla = nuevo && van.includes("viajar");
    // De qué listas salen. Para quien llega nuevo: sin respuesta, o con el viaje ya pasado, solo por uso; si solo viaja, sus palabras comunes son las de conversar.
    const de = !nuevo ? van : !van.length ? ["uso"] : van.filter((m) => m !== "viajar").map((m) => m === "conversar" ? "hablar" : m);
    if (mezcla && !de.length) de.push("hablar");
    const listas = de.map((m) => { const xs = ordenadas(filas, CRITERIOS[m === "uso" ? "conversar" : m], nuevo ? 0 : RESCATE), out = []; (m === "economia" ? conTurnos(xs) : xs).forEach((x, k) => { out[x.n] = k; }); return out; });
    const orden = filas.map((x) => { const p = listas.map((l) => l[x.n]).sort((a, b) => a - b); return [[antes && x.n < viaje ? x.n - viaje : 0, ...p, x.n], x]; }).sort((a, b) => comparar(a[0], b[0])).map((y) => y[1]);
    hecho = [clave, mezcla ? mezclar(filas.filter((x) => x.viaje), orden) : new Map(orden.map((x, n) => [x.i, n]))];
    return hecho[1];
  }

  // Quien llegó nuevo con esta regla (lo marca examen.js en la primera pantalla). Quien ya estudiaba no lleva la marca y conserva su orden.
  const nuevo = (s) => !!(s.examen && s.examen.nuevo);
  return { TODAS, BASICO, limpias, puesto, nuevo };
})();
