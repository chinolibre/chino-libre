"use strict";
// Memoria propia: corrige con el historial de la persona cuánto dura un recuerdo recién hecho y cuánto crece con cada acierto. Todo en el dispositivo.
// La librería trae valores promedio de mucha gente. Aquí se ajustan solo dos números por dimensión, porque con pocos cientos de repasos no se pueden estimar más:
//   a: por cuánto se multiplica lo que dura un recuerdo nuevo (o rehecho tras un olvido);  b: por cuánto se multiplica lo que crece al acertar.
// Y uno más que NO mueve el calendario: los despistes. Un despiste falla igual a los dos días que a los veinte; un olvido, cada vez más. Por eso se pueden separar.
const Memoria = (() => {
  const DIMS = ["s", "e", "c", "p"], MINIMO = 200, MINIMO_DIM = 100, MUESTRA = 3000;
  const acota = (x, a, b) => Math.min(b, Math.max(a, x));

  // Rehace cada tarjeta desde su primer intento, con las filas del diario. La que no lo tiene (declarada, o de antes del diario) enseña desde su primer repaso con predicción,
  // con la duración que tenía entonces: en 349 personas reales con tres de cada cuatro tarjetas declaradas, el ajuste llegó antes y predijo mejor en 25 y peor en 6.
  // tipo: 0 primer intento, 1 repaso con predicción (lo único que enseña algo), 3 duda resuelta a favor, 4 repaso sin predicción, 5 arranque con una duración ya puesta.
  // Con ruido de fondo (ru) no se puntúa: fallar pudo ser del ruido, y contar solo los aciertos haría parecer que se olvida menos.
  // pasó: 0 bien a la primera, 1 bien a la segunda, 2 falló las dos, 3 falló y no tuvo segunda.
  function historias(diario, cartas, dia, w) {
    const por = new Map();
    for (const f of diario) { if (f[5] === "z") continue; let h = por.get(f[1]); if (!h) por.set(f[1], h = []); h.push(f); }
    const d0 = (g) => w[4] - Math.exp((g - 1) * w[5]) + 1, facil = d0(4), filas = [], claves = [];
    for (const [k, h] of por) {
      if (!cartas[k]) continue;
      // Una palabra quitada y vuelta a añadir empieza otra vez: cuenta desde su último primer intento.
      let ini = h.length - 1; while (ini >= 0 && h[ini][5] !== "n") ini--;
      const entera = ini >= 0; if (!entera) ini = h.findIndex((f) => (f[5] === "r" || f[5] === "a") && f[6] > 0 && f[7] > 0 && f[8] > 0);
      if (ini < 0) continue; if (ini) h.splice(0, ini);
      const desde = filas.length; let D = 0, u = 0, duda = false, sirve = true, veces = 0, ultima = 0;
      for (let i = 0; i < h.length; i++) {
        const f = h[i], n = f[2], t = dia(f[0]);
        if (!i && entera) { const g = n || 1; D = acota(d0(g), 1, 10); filas.push([0, 0, g, 0, 0, f[0]]); u = t; veces = 1; ultima = f[0]; continue; }
        if (!i) { D = f[7]; filas.push([5, f[6], 0, 0, 0, f[0]]); }
        if (!n) continue; // falló la habilidad de pronunciar: no toca la memoria
        const dt = Number.isFinite(f[8]) ? f[8] : t - u; // los días se contaron al responder: con el huso de hoy, quien viajó tendría otros
        if (dt < 1) { sirve = false; break; }
        const sig = h.slice(i + 1).find((y) => y[2]), dos = f[9] && f[9].i > 1, ruido = f[9] && f[9].ru && (f[9].ru[1] || f[9].era), tipo = f[5] === "q" ? (duda && n > 1 ? 3 : 4) : ruido ? 4 : 1;
        const quedo = !duda && n === 1 && f[5] !== "q" && (sig ? sig[5] === "q" : !!cartas[k].q);
        filas.push([tipo, dt, n, (11 - D) * (n === 2 ? w[15] : n === 4 ? w[16] : 1), Math.pow(D, -w[12]), f[0], quedo, n > 1 ? (dos ? 1 : 0) : dos ? 2 : 3, "mx".includes(k[0]) ? 0.1 : 0.33]);
        u = t; duda = quedo; ultima = f[0]; if (!quedo) veces++;
        if (!quedo && tipo !== 3) D = acota(w[7] * facil + (1 - w[7]) * (D - w[6] * (n - 3) * (10 - D) / 9), 1, 10);
      }
      if (!sirve) { filas.length = desde; continue; }
      claves.push([k, desde, filas.length, entera ? veces : 0, ultima]);
    }
    return { claves, filas };
  }
  // Recorre las historias con unos valores (a, b en logaritmo) y entrega a cada repaso con predicción su probabilidad; al final de cada tarjeta con la historia entera, su duración, sus repasos y la hora del último.
  function recorrer(H, w, a, b, ver, fin) {
    const dec = w[20], fac = Math.pow(0.9, -1 / dec) - 1, A = Math.exp(a), G = Math.exp(w[8] + b), L = Math.min(5, w[11] * A); // la librería no deja pasar de 5 ese peso
    for (const [k, i0, i1, veces, ultima] of H.claves) {
      let S = 0;
      for (let i = i0; i < i1; i++) {
        const f = H.filas[i];
        if (f[0] === 0) { S = Math.max(0.1, w[f[2] - 1] * A); continue; }
        if (f[0] === 5) { S = f[1]; continue; }
        if (f[0] === 3) continue;
        const R = Math.pow(1 + fac * f[1] / S, -dec);
        if (f[0] === 1 && ver) ver(R, f[7], f[5], f[8]);
        if (f[6]) continue;
        S = f[2] > 1 ? S * (1 + G * f[3] * Math.pow(S, -w[9]) * (Math.exp((1 - R) * w[10]) - 1)) : Math.min(S, L * f[4] * (Math.pow(S + 1, w[13]) - 1) * Math.exp((1 - R) * w[14]));
        S = acota(S, 0.001, 36500);
      }
      if (fin && veces) fin(k, S, veces, ultima);
    }
  }
  // Sorpresa total (menos logaritmo de la probabilidad) de lo que pasó, con esos valores y esa parte de despistes.
  function sorpresa(H, w, [a, b, z], desde, hasta) {
    // Un acierto a la segunda es un despiste (se corrige casi siempre) o un olvido con suerte (azar: las opciones que quedaban).
    let s = 0, n = 0;
    recorrer(H, w, a, b, (R, paso, t, azar) => {
      if (t < desde || t >= hasta) return;
      const bien = (1 - z) * R, segunda = z * R * 0.9 + (1 - R) * azar, p = paso === 0 ? bien : paso === 1 ? segunda : paso === 2 ? 1 - bien - segunda : 1 - bien;
      s -= Math.log(Math.max(1e-4, p)); n++;
    });
    return [s, n];
  }
  // Busca los valores que menos sorprenden, tirando hacia el centro mientras haya pocos datos.
  function buscar(H, w, centro, ancho, desde, hasta) {
    const lim = [[-1.6, 1.4], [-1.2, 0.9], [0.002, 0.35]], coste = (v) => sorpresa(H, w, v, desde, hasta)[0] + ((v[0] - centro[0]) / ancho[0]) ** 2 / 2 + ((v[1] - centro[1]) / ancho[1]) ** 2 / 2 + (Math.log(v[2] / centro[2]) / ancho[2]) ** 2 / 2;
    let v = [...centro], c = coste(v); const paso = [0.4, 0.2, 0.7];
    while (paso[0] > 0.03) {
      let mejora = false;
      for (const i of [0, 1, 2]) for (const signo of [1, -1]) {
        const x = [...v]; x[i] = acota(i === 2 ? x[i] * Math.exp(signo * paso[i]) : x[i] + signo * paso[i], ...lim[i]);
        const y = coste(x); if (y < c - 1e-6) { v = x; c = y; mejora = true; break; }
      }
      if (!mejora) for (let i = 0; i < 3; i++) paso[i] /= 2;
    }
    return v;
  }
  // Los despistes parten de 3 % y se mueven poco. Con más libertad, los fallos repartidos parejo se tomaban por despistes y los plazos se alargaban de más:
  // en 382 personas reales (Maimemo, 2025), al activarse predecía mejor los repasos siguientes en 32 de 58; así, en 43 de 61, con un tercio menos de error.
  const CENTRO = [0, 0, 0.03], ANCHO = [0.5, 0.25, 0.25], ANCHO_DIM = [0.3, 0.15, 0.25];
  // Para dos números por dimensión bastan unos miles de repasos. Con todos, el ajuste tardaba 2 s por cada 10.000 en un computador, y congelaba la página en un teléfono.
  // Se escogen tarjetas enteras, siempre las mismas para el mismo diario, y sin preferir ninguna.
  function muestra(H) {
    const cuantos = ([, a, b]) => { let n = 0; for (let i = a; i < b; i++) n += H.filas[i][0] === 1; return n; }, azar = (k) => { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); return (h ^ h >>> 13) >>> 0; };
    const xs = H.claves.map((c) => [azar(c[0]), c, cuantos(c)]).filter((x) => x[2]).sort((x, y) => x[0] - y[0]), claves = []; let n = 0;
    for (const [, c, m] of xs) { if (n >= MUESTRA) break; claves.push(c); n += m; }
    return { filas: H.filas, claves };
  }
  const parte = (H, dim) => ({ filas: H.filas, claves: H.claves.filter(([k]) => k[0] === dim) });
  function valores(H, w, desde, hasta) {
    const g = buscar(H, w, CENTRO, ANCHO, desde, hasta), por = { todo: g };
    for (const d of DIMS) { const P = parte(H, d); if (sorpresa(P, w, g, desde, hasta)[1] >= MINIMO_DIM) por[d] = buscar(P, w, g, ANCHO_DIM, desde, hasta); }
    return por;
  }
  // Devuelve los valores de la persona, o los de fábrica si no predicen mejor. La vara: se ajusta con los primeros tres cuartos de los repasos y se compara
  // en el último cuarto, que no se usó. Los de fábrica compiten con el 3 % de despistes del que parte cualquiera: si pudieran subirlo, se explicarían con él los fallos
  // de quien olvida más rápido, y esa persona seguía con plazos demasiado largos. En las mismas 382 personas, a las que olvidan más de lo previsto les acierta
  // 29 de 37 veces que se activa (antes, 13 de 16); a las demás casi no les cambia.
  function ajustar(diario, cartas, dia, w, activa) {
    const todo = historias(diario, cartas, dia, w), n = todo.filas.reduce((s, f) => s + (f[0] === 1), 0);
    if (n < MINIMO) return { n, dims: null };
    const H = muestra(todo), ts = H.claves.flatMap(([, a, b]) => H.filas.slice(a, b)).filter((f) => f[0] === 1).map((f) => f[5]).sort((x, y) => x - y);
    const corte = ts[Math.floor(ts.length * 0.75)], por = valores(H, w, 0, corte);
    let gana = 0;
    for (const d of new Set(H.claves.map(([k]) => k[0]))) { const P = parte(H, d); gana += sorpresa(P, w, CENTRO, corte, Infinity)[0] - sorpresa(P, w, por[d] || por.todo, corte, Infinity)[0]; }
    const vale = gana > (activa ? 0 : 3);
    return { n, gana: +gana.toFixed(2), dims: vale ? valores(H, w, 0, Infinity) : null };
  }
  const pesos = (w, v) => { if (!v) return w; const x = [...w]; for (const i of [0, 1, 2, 3, 11]) x[i] *= Math.exp(v[0]); x[8] += v[1]; return x; };
  // Duración de cada tarjeta según su historia, con los valores de cada dimensión: tarjeta, [duración, repasos, hora del último].
  function duraciones(diario, cartas, dia, w, dims) {
    const H = historias(diario, cartas, dia, w), out = new Map();
    for (const d of new Set(H.claves.map(([k]) => k[0]))) { const v = dims ? dims[d] || dims.todo : [0, 0]; recorrer(parte(H, d), w, v[0], v[1], null, (k, S, veces, ultima) => out.set(k, [S, veces, ultima])); }
    return out;
  }
  // El ajuste tarda segundos en un teléfono: se hace en otro hilo, con este mismo archivo, para que la página siga respondiendo. d: lo que arma Nucleo.paraAjustar.
  function aparte(d) {
    return new Promise((si, no) => {
      const w = new Worker("memoria.js"), fin = (f, x) => { clearTimeout(plazo); w.terminate(); f(x); }, plazo = setTimeout(() => fin(no, new Error("sin respuesta")), 120000);
      w.onmessage = (ev) => fin(si, ev.data); w.onerror = (ev) => { ev.preventDefault(); fin(no, new Error(ev.message || "sin hilo")); }; w.postMessage(d);
    });
  }
  return { ajustar, aparte, duraciones, pesos, MINIMO };
})();
if (typeof document === "undefined" && typeof importScripts === "function") onmessage = ({ data: d }) => postMessage(Memoria.ajustar(d.diario, d.cartas, (t) => d.dias.get(t), d.w, d.activa));
