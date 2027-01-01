// Lo que la persona quizá ya sabe cuando llega. El examen de nivel da una probabilidad por palabra; aquí se comprueba con una pregunta corta, fuera del calendario.
// No sirve Nucleo.declarar en masa: cada palabra declarada pide confirmar todas sus dimensiones, unos 2,5 minutos al mes, y con 800 no entra ninguna nueva.
// Página: Sabidas.recibir(Nivel.resultado(e, banco).palabras) al terminar el examen. Desde ahí, Sesion.armar trae las preguntas (dim "k") y tarjetas.js las dibuja.
//
// Nucleo.e.sabidas = { t, n: { id: 1 } dijo que no la sabe, p: { id: [probabilidad de 0 a 100, tramo] }, tr: [[probabilidad media, preguntadas, acertadas]], h: { id: [cuándo acertó la primera, modo] }, si, no }
//   tramo: cien palabras de probabilidad parecida. Al responder, la palabra sale de p.
"use strict";
const Sabidas = (() => {
  // Solo desde ESPERA se pregunta sin haberla presentado. Con menos, la palabra se presenta como nueva y ahí está «Ya la sabía»: preguntar desde 0,2
  // ponía delante de la persona una de cada cuatro palabras que no había visto nunca, y no enseñaba más (simulado con 20 y 60 minutos).
  const ESPERA = 0.8, VUELVE = 0.6; // desde 0,8 espera su comprobación fuera de la fila de nuevas; si su tramo sale peor y baja de 0,6, vuelve a la fila
  const DUDA = 0.2;       // por debajo, lo que dijo el examen no se guarda
  const DOS = 0.7;        // por debajo, un acierto puede ser azar: hacen falta dos, en días distintos
  const TRAMO = 100, PESO = 4; // lo que dijo el examen pesa como cuatro respuestas
  const AZAR = 0.15, DESCUIDO = 0.05;       // acertar sin saberla, con «No la sé» a mano; fallar sabiéndola
  const PARTE = 0.1, SEGUNDOS = 12, PROXIMAS = 10;
  // Por debajo de los 21 días desde los que un fallo se toma por despiste: si acertó por azar, su primer fallo tiene que contar como olvido.
  const MEMORIA = 20, CITA = [14, 21];      // días que se le suponen a lo acertado, y entre cuáles se cita su primer repaso, repartido
  const N = () => Nucleo, est = () => N().e.sabidas;

  // palabras: Map o pares [id, probabilidad]. Lo ya empezado o declarado no se toca. Otro examen reemplaza lo que quedara por preguntar, pero no lo respondido:
  // lo que ya dijo que no sabe no se vuelve a preguntar (s.n), y lo acertado una vez conserva ese acierto (s.h).
  function recibir(palabras, ahora = Date.now()) {
    const e = N().e, ya = est() || {}, xs = [...palabras].filter(([i, p]) => e.palabras[i] && !(ya.n || {})[i] && p >= DUDA && !N().empezada(e.palabras[i]) && e.palabras[i].tipo !== "gramatical").sort((a, b) => b[1] - a[1]);
    const s = { t: ahora, p: {}, tr: [], h: {}, n: ya.n || {}, si: ya.si || 0, no: ya.no || 0 };
    for (const [i] of xs) if (ya.h && ya.h[i]) s.h[i] = ya.h[i];
    xs.forEach(([i, p], n) => { const t = Math.floor(n / TRAMO); s.p[i] = [Math.round(p * 100), t]; (s.tr[t] || (s.tr[t] = [0, 0, 0]))[0] += p; });
    s.tr.forEach((x, t) => { x[0] = +(x[0] / Math.min(TRAMO, xs.length - t * TRAMO)).toFixed(3); });
    e.sabidas = s; N().guardar();
    return estado();
  }
  // Cuánto se sabe de un tramo: lo que dijo el examen y lo respondido, propio y de los tramos vecinos (a mitad de peso), descontando el azar.
  function tramo(t, s = est()) {
    let n = 0, b = 0; for (const [j, w] of [[t, 1], [t - 1, 0.5], [t + 1, 0.5]]) if (s.tr[j]) { n += w * s.tr[j][1]; b += w * s.tr[j][2]; }
    const visto = n ? Math.max(0, Math.min(1, (b / n - AZAR) / (1 - AZAR - DESCUIDO))) : 0;
    return (PESO * s.tr[t][0] + n * visto) / (PESO + n);
  }
  const probabilidad = (i, s = est()) => { const x = s && s.p[i]; return x ? Math.max(0.02, Math.min(0.98, x[0] / 100 + tramo(x[1], s) - s.tr[x[1]][0])) : null; };
  // Fuera de la fila de nuevas: se cree sabida y está por comprobar. La que ya acertó una vez espera la segunda.
  function espera(i) { const s = est(), x = s && s.p[i]; return !!x && (!!s.h[i] || (x[0] >= ESPERA * 100 && probabilidad(i, s) >= VUELVE)); }

  const modoDe = (w, primero) => primero === "ver" && Voz.tiene(w.h, w.p) ? "oir" : "ver";
  // Las que tocan ahora, en orden: segundas preguntas; las próximas de la fila, antes de enseñarlas; y el resto en el orden de la fila, con las casi
  // seguras al final. Empezar por una muestra de cada tramo no descubría antes un examen inflado (simulado con 20 y 60 minutos).
  function siguientes(cuantas, ahora = Date.now()) {
    const s = est(), e = N().e, I = N().interno; if (!s || cuantas <= 0) return [];
    const out = [], van = new Set(), mete = (i) => { const w = e.palabras[i]; if (!w || w.pausa || van.has(i) || out.length >= cuantas || N().empezada(w)) return; van.add(i); out.push({ k: "k~" + i, dim: "k", w, modo: modoDe(w, s.h[i] && s.h[i][1]) }); };
    const libre = (i) => !s.h[i];
    for (const i in s.h) if (I.diasEntre(s.h[i][0], ahora) > 0) mete(i);
    if (out.length >= cuantas) return out;
    const fila = e.cola.filter((i) => s.p[i] && libre(i)), esperan = fila.filter((i) => espera(i));
    // «Que sea la próxima»: la que se adelantó a mano se pregunta primero, aunque casi seguro se sepa.
    for (const i of fila) if (e.palabras[i].antes) mete(i);
    if (out.length < cuantas) { let n = 0; for (const w of I.listas(ahora)) { if (n++ >= PROXIMAS) break; if (s.p[w.id] && libre(w.id) && probabilidad(w.id, s) >= ESPERA) mete(w.id); } }
    for (const seguras of [false, true]) for (const i of esperan) { if (out.length >= cuantas) break; if (probabilidad(i, s) >= 0.95 === seguras) mete(i); }
    return out;
  }
  // Las de este bloque: una décima parte del tiempo del día. atraso: segundos vencidos; con más de un día de estudio pendiente no se pregunta nada.
  function delBloque(segundos, hecho, atraso, presupuesto, ahora = Date.now()) {
    if (!est() || atraso > presupuesto) return [];
    return siguientes(Math.floor((PARTE * (hecho + segundos) - (N().interno.hoy(ahora).sab || 0)) / SEGUNDOS + 0.01), ahora);
  }
  // bien: eligió el significado correcto; «No la sé» es false.
  function responder(x, bien, segundos = 0, ahora = Date.now()) {
    const s = est(), e = N().e, i = x.w.id, r = s && s.p[i]; if (!r) return null;
    const p = probabilidad(i, s), segunda = !!s.h[i], h = N().interno.hoy(ahora); h.sab = (h.sab || 0) + Math.min(60, Math.round(segundos));
    if (typeof Diario !== "undefined") Diario.apuntar([ahora, "~sabida", null, +(+segundos).toFixed(1), null, "~", null, null, null, { id: i, bien: bien ? 1 : 0, m: x.modo, p: Math.round(p * 100), ...(segunda ? { dos: 1 } : {}) }]);
    if (!segunda) { s.tr[r[1]][1]++; if (bien) s.tr[r[1]][2]++; }
    if (bien && !segunda && p < DOS) { s.h[i] = [ahora, x.modo]; N().guardar(); return "otra"; }
    const modos = [x.modo, segunda && s.h[i][1]]; delete s.p[i]; delete s.h[i];
    if (bien) { s.si++; abrir(x.w, modos.includes("oir"), ahora); } else { s.no++; (s.n || (s.n = {}))[i] = 1; N().guardar(); }
    return bien ? "sabida" : "nueva";
  }
  // Se abre solo lo que demostró. Lo demás (oírla, decirla, escribirla) se abre después, de a poco, como en cualquier palabra que ya pasó por la pila.
  function abrir(w, oida, ahora) {
    const e = N().e, ks = N().claves(w), abre = [ks.find((y) => y.dim === "s"), oida && ks.find((y) => y.dim === "e")].filter(Boolean), dia = 86400000;
    let z = 0; for (const c of w.id) z = (z * 31 + c.codePointAt(0)) % 997; const cita = CITA[0] + z % (CITA[1] - CITA[0] + 1);
    for (const y of abre) if (!e.cartas[y.k]) e.cartas[y.k] = { due: ahora + cita * dia, s: MEMORIA, d: 5, i: Math.max(cita + 2, N().interno.intervalo(MEMORIA)), r: 1, l: 0, e: 2, u: ahora };
    w.completa = true; w.sabia = ahora; N().tocar(w); // sabia: llegó sabiéndola, así que no sale entre las nuevas (Nucleo.enPaso)
  }
  // «Ya la sabía», en la presentación o en la ficha: solo se le cree el significado. Oírla, decirla y escribirla se abren después, como en cualquier palabra.
  // Quien dice que conoce una palabra acierta su significado y su sonido, pero escribirla y decirla suele fallar: por eso no se dan por sabidas.
  function yaSabia(w, segundos = 0, ahora = Date.now()) {
    const e = N().e, s = est(), i = w.id; if (N().empezada(w)) return false;
    const llave = typeof Diario !== "undefined" && Diario.apuntar([ahora, "~sabida", null, +(+segundos).toFixed(1), null, "~", null, null, null, { id: i, bien: 1, m: "dice" }]);
    const p = s && s.p[i], h = s && s.h[i], habia = new Set(Object.keys(e.cartas)), { completa, sabia } = w;
    if (p) { delete s.p[i]; delete s.h[i]; s.si++; }
    abrir(w, false, ahora);
    N().interno.deshacible([() => { // un toque sin querer la mandaría dos semanas lejos
      for (const y of N().claves(w)) if (!habia.has(y.k)) delete e.cartas[y.k];
      if (completa) w.completa = completa; else delete w.completa; if (sabia) w.sabia = sabia; else delete w.sabia;
      if (p) { s.p[i] = p; if (h) s.h[i] = h; s.si--; } if (llave) Diario.quitar(llave); N().tocar(w);
    }]);
    return true;
  }
  function estado() { const s = est(); if (!s) return null; const ps = N().e.palabras, ids = Object.keys(s.p).filter((i) => ps[i] && !N().empezada(ps[i])); return { porComprobar: ids.filter(espera).length, enFila: ids.filter((i) => !espera(i)).length, sabidas: s.si, nuevas: s.no, conoce: s.si + Math.round(ids.reduce((a, i) => a + probabilidad(i, s), 0)) }; }
  // «Muy difícil», o empezar de cero: lo que queda por comprobar vuelve a la fila. Lo ya comprobado se queda.
  function olvidar() { delete N().e.sabidas; N().guardar(); }
  // Cuatro significados sin repetir el sentido: los otros tres, de palabras de dificultad parecida.
  function opciones(w, azar = Math.random) {
    const e = N().e, out = [w], pos = Math.max(0, e.cola.indexOf(w.id));
    const cerca = e.cola.slice(Math.max(0, pos - 150), pos + 150).map((i) => e.palabras[i]).filter((v) => v && v !== w && v.tipo !== "gramatical" && v.p !== w.p && !N().interno.chocan(v, w));
    while (out.length < 4 && cerca.length) { const v = cerca.splice(Math.floor(azar() * cerca.length), 1)[0]; if (!out.some((x) => N().mismoSentido(x, v))) out.push(v); }
    return out.map((v) => [azar(), v]).sort((a, b) => a[0] - b[0]).map((y) => y[1]);
  }
  return { recibir, responder, siguientes, delBloque, espera, probabilidad, estado, olvidar, opciones, yaSabia };
})();
