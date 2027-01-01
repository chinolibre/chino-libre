// Examen corto de nivel: elige las preguntas, calcula qué tan probable es que la persona conozca cada palabra y para cuando ya no aprende nada nuevo.
// No toca el progreso ni el calendario: solo devuelve probabilidades. El estado es JSON, así que se guarda y se sigue después.
// Medido con aprendices simulados en docs/examen-nivel; la pantalla es examen.js.
"use strict";
const Nivel = (() => {
  const AZAR = 0.15, DESCUIDO = 0.05;     // acertar sin saberla (hay cuatro opciones y «no la sé»), fallar sabiéndola
  const MINIMO = 10, MAXIMO = 20, FIRME = 0.35; // para entre 10 y 20 preguntas; FIRME: error del nivel, en niveles, con que se puede parar
  const CENTROS = Array.from({ length: 37 }, (_, i) => -1 + i / 4), ANCHOS = [0.4, 0.8, 1.3];
  const REJA = CENTROS.flatMap((m) => ANCHOS.map((a) => [m, a]));
  const sabe = (dif, [m, a]) => 1 / (1 + Math.exp((dif - m) / a));

  // palabras: [{ k, h, p, es, nivel (1 a 7), uso, voz }]. Devuelve el banco; se calcula una vez.
  function preparar(palabras) {
    const partes = (es) => es.toLowerCase().replace(/\([^)]*\)/g, "").split(/[;,/]/).map((x) => x.trim()).filter(Boolean);
    const cuenta = (f) => palabras.reduce((o, w) => { for (const x of f(w)) o.set(x, (o.get(x) || 0) + 1); return o; }, new Map());
    const suena = cuenta((w) => [w.p.replace(/\s/g, "")]), escribe = cuenta((w) => [w.h]), dice = cuenta((w) => new Set(partes(w.es)));
    const porNivel = new Map();
    for (const w of palabras) { if (!porNivel.has(w.nivel)) porNivel.set(w.nivel, []); porNivel.get(w.nivel).push(w); }
    const banco = [];
    for (const [nivel, ws] of porNivel) {
      const orden = [...ws].sort((a, b) => b.uso - a.uso);
      orden.forEach((w, i) => banco.push({ ...w, partes: partes(w.es), dif: nivel - 0.5 + (i + 0.5) / orden.length,
        // Se pregunta solo lo que tiene una respuesta clara: sin significado repetido en el mazo, ni dos lecturas, ni chino en el significado; al oír, sin homófonos.
        ver: escribe.get(w.h) === 1 && w.es.length <= 32 && !/\p{Script=Han}/u.test(w.es) && partes(w.es).every((x) => dice.get(x) === 1), oir: !!w.voz && suena.get(w.p.replace(/\s/g, "")) === 1 }));
    }
    return banco;
  }

  // hsk: null o { nivel: 1 a 7, parte: de 0 a 1 (puntaje sobre el máximo), hace: años }. Solo orienta el comienzo.
  function nuevo(hsk = null) {
    const centro = hsk && hsk.nivel + (hsk.parte - 0.6) * 1.5 - Math.min(1, 0.2 * (hsk.hace || 0)), ancho = 1.2;
    return { v: 1, hechas: [], peso: normal(REJA.map(([m]) => hsk ? Math.exp(-((m - centro) ** 2) / (2 * ancho ** 2)) : 1)) };
  }
  const normal = (p) => { const t = p.reduce((a, x) => a + x, 0); return p.map((x) => x / t); };
  const exacta = (e, dif) => REJA.reduce((a, r, i) => a + e.peso[i] * sabe(dif, r), 0);

  // Tabla de probabilidad por dificultad (de 0 a 8, cada 0,05): recorrer 5.000 palabras con la suma entera sería lento en el teléfono.
  const tabla = (e) => Array.from({ length: 161 }, (_, i) => exacta(e, i / 20));
  const lee = (t, dif) => t[Math.max(0, Math.min(160, Math.round(dif * 20)))];

  // La siguiente pregunta, o null si ya terminó. Alterna leer y oír. azar: función como Math.random.
  function siguiente(e, banco, azar = Math.random, conVoz = true) {
    if (listo(e)) return null;
    const usadas = new Set(e.hechas.map((x) => x.k)), modo = conVoz && e.hechas.length % 2 ? "oir" : "ver";
    const libres = banco.filter((w) => w.ver && (modo === "ver" || w.oir) && !usadas.has(w.k));
    if (!libres.length) return null;
    // Cerca de 50 % de probabilidad es donde más se aprende. Entre las 40 mejores, al azar, para que no salga siempre la misma.
    const t = tabla(e), mejores = libres.map((w) => [Math.abs(lee(t, w.dif) - 0.5), w]).sort((a, b) => a[0] - b[0]).slice(0, 40), w = mejores[Math.floor(azar() * mejores.length)][1];
    const otras = banco.filter((x) => x !== w && x.ver && Math.abs(x.dif - w.dif) < 1 && x.p !== w.p && ![...x.h].some((c) => w.h.includes(c)));
    // Ninguna otra opción puede significar lo mismo que la buena («cama» y «cama, lecho»).
    const de = typeof Nucleo === "undefined" ? (t) => new Set([t]) : Nucleo.sentidosDe, suyos = de(w.es), quedan = [...new Set(otras.map((x) => x.es))], opciones = [w.es];
    while (opciones.length < 4 && quedan.length) { const [x] = quedan.splice(Math.floor(azar() * quedan.length), 1); if (x !== w.es && ![...de(x)].some((y) => suyos.has(y))) opciones.push(x); }
    if (opciones.length < 4) return null;
    for (let i = 3; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [opciones[i], opciones[j]] = [opciones[j], opciones[i]]; }
    return { k: w.k, h: w.h, p: w.p, modo, dif: w.dif, opciones, buena: opciones.indexOf(w.es) };
  }
  // elegida: 0 a 3, o null para «no la sé».
  function responder(e, q, elegida) {
    const bien = elegida === q.buena;
    e.peso = normal(e.peso.map((p, i) => { const s = sabe(q.dif, REJA[i]), a = s * (1 - DESCUIDO) + (1 - s) * AZAR; return p * (bien ? a : 1 - a); }));
    e.hechas.push({ k: q.k, modo: q.modo, bien: bien ? 1 : 0 }); return bien;
  }
  function centro(e) {
    const m = REJA.reduce((a, r, i) => a + e.peso[i] * r[0], 0);
    return { nivel: m, error: Math.sqrt(REJA.reduce((a, r, i) => a + e.peso[i] * (r[0] - m) ** 2, 0)) };
  }
  function listo(e) {
    const n = e.hechas.length;
    if (n >= MAXIMO) return true;
    if (empieza(e) && exacta(e, 1) < 0.2) return true; // está empezando: no hacerle fallar veinte
    return n >= MINIMO && centro(e).error < FIRME;
  }
  // «Muy fácil» y «Muy difícil»: la misma estimación, corrida niveles enteros (positivo: sabe más).
  function mover(e, niveles) {
    const peso = REJA.map(() => 0), n = ANCHOS.length, pasos = CENTROS.length - 1;
    e.peso.forEach((p, i) => { peso[Math.max(0, Math.min(pasos, Math.floor(i / n) + 4 * niveles)) * n + i % n] += p; });
    return { ...e, peso };
  }
  // Las primeras cinco falladas: está empezando.
  const empieza = (e) => e.hechas.length >= 5 && e.hechas.slice(0, 5).every((x) => !x.bien);
  // probabilidad de conocer cada palabra, y cuántas del mazo serían.
  function resultado(e, banco) {
    const t = tabla(e), palabras = new Map(banco.map((w) => [w.k, lee(t, w.dif)]));
    return { ...centro(e), conoce: Math.round([...palabras.values()].reduce((a, x) => a + x, 0)), palabras };
  }
  return { preparar, nuevo, siguiente, responder, listo, resultado, mover, empieza, TAMANO: REJA.length, MINIMO, MAXIMO };
})();

// Parte hablada del examen de nivel: qué palabras leer en voz alta, cuáles repetir después de oírlas y qué sonidos conviene cuidar desde el comienzo.
// Recibe solo veredictos («ok», «duda», «mal»), nunca audio. No cambia el nivel de vocabulario ni abre una causa: solo dice por dónde empezar.
const VozNivel = (() => {
  const LEER = 8, REPETIR = 4, SENALES = 2; // SENALES: una familia se señala con dos tropiezos en palabras distintas; uno solo puede ser error del juez
  // Familias donde leer el pinyin como español engaña, o donde el español no tiene el sonido.
  const FAMILIAS = {
    soplo: ["i:p", "i:t", "i:k", "i:c", "i:ch", "i:q"], atras: ["i:zh", "i:ch", "i:sh", "i:r"], plana: ["i:j", "i:q", "i:x"], ts: ["i:z", "i:c"],
    ü: ["f:ü", "f:üe", "f:üan", "f:ün"], tono1: ["t:1"], tono2: ["t:2"], tono3: ["t:3"], tono4: ["t:4"],
  };
  const MINIMO = { soplo: 3, atras: 3, plana: 3, ts: 2, ü: 2, tono1: 3, tono2: 3, tono3: 3, tono4: 3 };
  const familias = (x) => Object.keys(FAMILIAS).filter((f) => FAMILIAS[f].includes(x));

  // candidatas: [{ k, sonidos: ["i:zh", "f:ong", "t:1", …], nivel }], de dos sílabas, con voz y sin los sonidos que el juez le rechaza a un nativo.
  // Elige ocho que juntas toquen cada familia varias veces; entre las mejores, al azar.
  function elegir(candidatas, azar = Math.random) {
    const falta = { ...MINIMO }, out = [], libres = [...candidatas];
    while (out.length < LEER && libres.length) {
      const nota = (w) => { const q = { ...falta }; let n = 0; for (const x of w.sonidos) for (const f of familias(x)) if (q[f] > 0) { q[f]--; n++; } return n - w.nivel * 0.2; };
      const xs = libres.map((w) => [nota(w), w]).sort((a, b) => b[0] - a[0]), cerca = xs.filter((x) => x[0] >= xs[0][0] - 0.21).slice(0, 12), w = cerca[Math.floor(azar() * cerca.length)][1];
      for (const x of w.sonidos) for (const f of familias(x)) falta[f]--;
      out.push(w); libres.splice(libres.indexOf(w), 1);
    }
    return out;
  }
  const malas = (r) => r.partes.filter((p) => p.estado === "mal").map((p) => p.x);
  // lecturas y repeticiones: [{ k, partes: [{ x: "i:zh", estado }] }]. Lo que no se pudo oír no entra en la lista.
  // Familias con dos tropiezos al leer, y a cuáles palabras de ellas volver con la voz modelo.
  function dudosas(lecturas) {
    const n = {}; for (const r of lecturas) for (const f of new Set(malas(r).flatMap(familias))) (n[f] ||= []).push(r.k);
    return Object.fromEntries(Object.entries(n).filter(([, ks]) => ks.length >= SENALES));
  }
  function paraRepetir(lecturas) {
    const d = Object.values(dudosas(lecturas)), veces = new Map(); for (const ks of d) for (const k of ks) veces.set(k, (veces.get(k) || 0) + 1);
    return [...veces].sort((a, b) => b[1] - a[1]).slice(0, REPETIR).map((x) => x[0]);
  }
  // «lectura»: al oírla le sale; conviene enseñar cómo se lee. «sonido»: tampoco le sale repitiendo; conviene enseñar a hacerlo. «sin saber»: no alcanzó a repetir.
  function resultado(lecturas, repeticiones = []) {
    const de = new Map(repeticiones.map((r) => [r.k, r]));
    return Object.entries(dudosas(lecturas)).map(([familia, ks]) => {
      let bien = 0, mal = 0; for (const k of ks) for (const p of de.get(k)?.partes || []) if (familias(p.x).includes(familia)) { if (p.estado === "ok") bien++; else if (p.estado === "mal") mal++; }
      const malos = new Map(); for (const r of [...lecturas, ...repeticiones]) for (const x of malas(r)) if (FAMILIAS[familia].includes(x)) malos.set(x, (malos.get(x) || 0) + 1);
      return { familia, sonidos: [...malos].sort((a, b) => b[1] - a[1]).map((x) => x[0]), causa: !bien && !mal ? "sin saber" : mal >= bien ? "sonido" : "lectura" };
    });
  }
  return { elegir, paraRepetir, resultado, FAMILIAS, LEER, REPETIR };
})();
if (typeof module !== "undefined") module.exports = { Nivel, VozNivel };
