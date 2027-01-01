// Sesión diaria: qué entra en cada bloque y en qué orden. No toca la pantalla.
// El único techo es el tiempo: cada bloque toma lo que más memoria suma por segundo y no hay tope diario de palabras nuevas.
"use strict";
const Sesion = (() => {
  const N = Nucleo, I = N.interno;
  // Segundos por tarjeta mientras el registro no diga otra cosa.
  const DUR = { nueva: 20, s: 10, e: 10, c: 25, p: 20, m: 30, q: 10, f: 25, x: 25, d: 25, r: 20, o: 35, n: 12, k: 10, t: 6 };
  const MINIMO = 4;             // tarjetas de un bloque, si las hay
  const DIAS_OPTIMO = 21;       // días con práctica antes de sugerir una duración
  const suma = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
  const mediana = (xs) => { const o = [...xs].sort((a, b) => a - b); return o[(o.length - 1) >> 1]; };
  const hoyDe = (ahora) => diaEstudio(ahora);
  const LARGO = 20 * 60;        // segundos de práctica desde los que un día cuenta como largo
  // Entran palabras nuevas mientras los repasos previstos para 7 días quepan en esta parte del tiempo que de verdad se estudia en una semana.
  const FRENO = { fondo: 0.9, suave: 0.7 };

  // ---------- El precio de cada intento ----------
  // Un intento es una tarjeta de una dimensión, y se paga en segundos. El precio parte de DUR y se corrige con lo que de verdad tarda la persona, por dimensión
  // y por clase: «n» primer intento (el de significado incluye la presentación de la palabra), «r» repaso, «z» cierre del mismo día.
  // Es un promedio, porque lo que importa es cuánto suman muchos; una pausa larga cuenta como mucho tres veces lo normal. DUR pesa como cinco intentos.
  const PESO = 5, ULTIMOS = 40;
  const deFabrica = (dim, clase) => (DUR[dim] || 12) + (dim === "s" && clase === "n" ? DUR.nueva : 0);
  let precios = {}, preciosDe = null, preciosEn = -1, preciosFin = null;
  function duracion(x, clase = x.cierre ? "z" : x.carta ? "r" : "n") {
    const reg = N.e.registro, fin = reg[reg.length - 1];
    if (preciosDe !== reg || preciosEn !== reg.length || preciosFin !== fin) {
      const por = {};
      for (let i = reg.length - 1, n = 0; i >= 0 && n < 4000; i--, n++) {
        const f = reg[i], c = f[1][0] + (f[5] ? "z" : f[4] != null || f[6] ? "r" : "n");
        if (f[3] > 0 && (por[c] || (por[c] = [])).length < ULTIMOS) por[c].push(f[3]);
      }
      precios = {};
      for (const c in por) { const tope = 3 * mediana(por[c]); precios[c] = Math.max(3, (PESO * deFabrica(c[0], c[1]) + suma(por[c], (s) => Math.min(s, tope))) / (PESO + por[c].length)); }
      preciosDe = reg; preciosEn = reg.length; preciosFin = fin;
    }
    return precios[x.dim + clase] || deFabrica(x.dim, clase);
  }
  const DIMS = (hablar = true) => ["s", "e", ...(N.escribe() ? ["c"] : []), ...(Empalme.activo && hablar ? ["p"] : [])];
  const SABIDA = 12; // segundos de presentar una palabra que ya sabía
  const costoNueva = () => duracion({ dim: "s" }, "n");   // la presentación y su primera pregunta

  // ---------- El día ----------
  // Variación del presupuesto, fija para cada fecha: permite comparar después días largos con cortos sin que las ganas contaminen la medida.
  function factorHoy(ahora = Date.now()) {
    if (!N.e.ajustes.auto) return 1;
    let h = 2166136261;
    for (const c of hoyDe(ahora)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return +(0.8 + ((h >>> 0) % 1000) / 999 * 0.4).toFixed(3);
  }
  const presupuestoHoy = (ahora) => Math.round(N.e.ajustes.presupuesto * 60 * factorHoy(ahora));
  const sesionesHoy = (ahora) => { const hoy = hoyDe(ahora); return N.e.sesiones.filter((s) => diaEstudio(s[0]) === hoy); };
  // Segundos practicados hoy: lo que midieron los bloques o, si falta, lo que suma el registro.
  function hecho(ahora = Date.now()) {
    const hoy = hoyDe(ahora), reg = N.e.registro;
    let r = 0;
    for (let i = reg.length - 1; i >= 0 && diaEstudio(reg[i][0]) === hoy; i--) r += reg[i][3] || 0;
    return Math.round(Math.max(r, suma(sesionesHoy(ahora), (s) => Math.min((s[1] - s[0]) / 1000, s[2] * 90))));
  }
  function anotar({ inicio, fin = Date.now(), tarjetas = 0, aciertos = 0, segundos = 0 }) {
    if (!tarjetas) return;
    const s = N.e.sesiones;
    s.push([inicio, fin, tarjetas, aciertos, Math.round(segundos), factorHoy(inicio)]);
    if (s.length > 6000) s.splice(0, s.length - 6000);
    N.guardar({ sesiones: true });
  }

  // ---------- Cuántas palabras nuevas caben ----------
  // Repasos que una tarjeta pedirá en los próximos 7 días: el primero y, si su intervalo es corto, los que siguen (cada acierto lo alarga algo más del doble).
  function repasosSemana(c, ahora) {
    let t = Math.max(0, (c.due - ahora) / DIA), paso = Math.max(1, c.i) * 2.2, n = 0;
    while (t < 7) { n++; t += paso; paso *= 2.2; }
    return n;
  }
  function cargaSemana(ahora) { // segundos de repaso previstos en 7 días, con lo vencido
    let seg = 0;
    const vistas = new Set(), c = N.e.cartas;
    for (const w of I.activas()) for (const x of N.claves(w)) {
      if (vistas.has(x.k)) continue; vistas.add(x.k);
      if (c[x.k]) seg += repasosSemana(c[x.k], ahora) * duracion(x, "r");
      else if (x.dim !== "s") seg += duracion(x, "n") + duracion(x, "r");          // dimensión por abrir: llega esta semana y vuelve al menos una vez
    }
    for (const k in c) if ("mqfxdrt".includes(k[0]) && k[1] === "~" && N.unidad(k)) seg += repasosSemana(c[k], ahora) * duracion({ dim: k[0] }, "r");
    return seg;
  }
  // Segundos que se practican en un día corriente: mediana de los últimos siete días con práctica; sin registro, el tiempo fijado en Ajustes.
  function habitual(ahora) {
    const por = new Map(), reg = N.e.registro;
    for (let i = reg.length - 1; i >= 0 && reg[i][0] > ahora - 15 * DIA; i--) { const d = diaEstudio(reg[i][0]); if (d !== hoyDe(ahora)) por.set(d, (por.get(d) || 0) + (reg[i][3] || 0)); }
    const xs = [...por.values()].slice(0, 7);
    return xs.length >= 3 ? mediana(xs) : N.e.ajustes.presupuesto * 60;
  }
  // Cuántas palabras nuevas pueden entrar ahora. No hay tope por día: la pila solo limita cuántas están abiertas a la vez,
  // para que sus repeticiones queden separadas; al cerrarlas entran otras. Entran de nuevo cuando la pila baja al 80 %.
  // Mientras no haya salido ninguna tarjeta de escritura la pila es de tres: así las primeras palabras recorren todos sus pasos en los primeros minutos,
  // en vez de quedarse diez a medias. En silencio no: ahí la escritura espera al día siguiente de todos modos.
  const PRIMERAS = 3;
  function sinEscribir(hablar) { if (!hablar || !N.escribe()) return false; for (const k in N.e.cartas) if (k.startsWith("c~")) return false; return true; }
  function cupoNuevas(ahora = Date.now(), hablar = true) {
    const n = sinEscribir(hablar) ? PRIMERAS : Math.max(2, N.e.ajustes.pila || 12), abiertas = N.pila(ahora, hablar).length;
    return abiertas <= Math.round(n * 0.8) ? caben(ahora, n - abiertas, hablar) : 0;
  }
  // Con la pila corta, las que completan un bloque mientras todo lo abierto espera su separación. La cuentan armar y plan: si plan no la contara, la pantalla diría «hecho» a los cuatro minutos.
  // El primer día, igual: no hay repasos de antes ni, todavía, gramática que se pueda leer. Hasta el doble de la pila.
  const primerDia = (ahora) => { const f = N.e.registro[0]; return !f || diaEstudio(f[0]) === diaEstudio(ahora); };
  const relleno = (ahora, hablar) => { const n = sinEscribir(hablar) || primerDia(ahora) ? Math.min(MINIMO, 2 * Math.max(2, N.e.ajustes.pila || 12) - N.pila(ahora, hablar).length) : 0; return n > 0 ? caben(ahora, n, hablar) : 0; };
  // Holgura: en un día largo la pila puede estar llena de palabras que solo esperan su separación. Antes que adelantar repasos, que rinden menos,
  // entran más, hasta el doble de la pila. Solo tras 20 minutos de práctica: en un día corto, abrir más dejaría sin cerrar lo de hoy.
  function holgura(ahora = Date.now(), hablar = true) {
    const libres = 2 * Math.max(2, N.e.ajustes.pila || 12) - N.pila(ahora, hablar).length;
    return libres > 0 && hecho(ahora) >= LARGO ? caben(ahora, libres, hablar) : 0;
  }
  // Lo que evita la pila: cada día de la semana entrante tiene un tope de minutos de repaso, y solo entran palabras si lo que ya vence cabe en él.
  // Estudiar de más adelanta repasos de esos días, y el sitio que dejan lo ocupan palabras nuevas. El tope es lo que se estudia de verdad, no lo prometido, y
  // manda el menor de dos: el promedio diario de la última semana y lo que ese día de la semana suele dar (ver «suelen»). Así, dos horas del domingo no llenan un lunes de 30 minutos,
  // y un martes malo no quita palabras al martes siguiente: un día flojo solo baja la carga si lo fue en tres de las últimas cuatro semanas (decidido por el autor, 31 de diciembre).
  // Un día que suele quedar en blanco no tiene tope propio: lo suyo se cuenta con el día siguiente. Si no, un descanso fijo impediría estudiar palabras la víspera.
  // Devuelve cuántas de las que se quieren abrir caben: cada una cobra enseguida un repaso de cada dimensión.
  // hablar false: en silencio la voz vencida no se puede hacer, así que no quita sitio. Si contara, quien deja de hablar una temporada se queda sin palabras nuevas.
  function caben(ahora, quiere = 1, hablar = true) {
    const parte = FRENO[N.e.ajustes.nivel];
    if (!parte) return 0; // «solo mantener»
    const pasado = estudiado(ahora), suele = suma(pasado.slice(1), (x) => x), medio = Math.max(suele, suele - pasado[7] + pasado[0]) / 7, dias = vencePorDia(ahora, hablar), dan = suelen(ahora);
    let seg = 0, igual = 0, libre = Infinity;
    for (let j = 1; j <= 7; j++) {
      const da = Math.min(medio, dan[j]); seg += dias[j]; igual += da;
      if (j < 7 && da < medio / 10) continue;
      libre = Math.min(libre, parte * Math.min(medio * j, igual) - seg);
    }
    return Math.max(0, Math.min(quiere, Math.floor(libre / suma(DIMS(hablar), (dim) => duracion({ dim }, "r")))));
  }
  // Segundos de repaso que vencen cada uno de los próximos siete días. Lo atrasado cuenta en el primero. Supone que cada acierto alarga el plazo 2,2 veces.
  const vencePorDia = (ahora, hablar = true) => I.deFoto("porDia" + hablar, () => sumarPorDia(ahora, hablar));
  function sumarPorDia(ahora, hablar) {
    const out = Array(8).fill(0), c = N.e.cartas, vistas = new Set();
    const pon = (k, dim) => {
      if (!c[k] || vistas.has(k)) return; vistas.add(k);
      let t = Math.max(1, I.diasEntre(ahora, c[k].due)), paso = Math.max(1, c[k].i) * 2.2;
      while (t <= 7) { out[Math.round(t)] += duracion({ dim }, "r"); t += paso; paso *= 2.2; }
    };
    const mano = N.escribe();
    for (const w of I.activas()) for (const x of N.claves(w)) if ((hablar || x.dim !== "p") && (mano || x.dim !== "c")) pon(x.k, x.dim);
    for (const k in c) if ("mqfxdrt".includes(k[0]) && k[1] === "~" && N.unidad(k)) pon(k, k[0]);
    return out;
  }
  // Segundos estudiados hace 0 a 7 días, con los días en blanco. La meta solo suple los días anteriores a empezar: cambiarla no cambia lo que de verdad se estudia.
  // El de hoy sirve para prever el mismo día de la semana entrante: como hoy no ha terminado, vale al menos lo de hace una semana.
  function estudiado(ahora) {
    const reg = N.e.registro, a = N.e.ajustes, out = Array(8).fill(0);
    const dias = reg.length ? I.diasEntre(reg[0][0], ahora) : 0;
    // Una respuesta suelta con fecha vieja (reloj cambiado) no corta la cuenta: hacen falta veinte seguidas.
    for (let i = reg.length - 1, viejas = 0; i >= 0 && viejas < 20; i--) { if (reg[i][0] <= ahora - 9 * DIA) { viejas++; continue; } viejas = 0; const d = I.diasEntre(reg[i][0], ahora); if (d >= 0 && d <= 7) out[d] += reg[i][3] || 0; }
    for (let d = Math.max(0, dias) + 1; d <= 7; d++) out[d] = a.presupuesto * 60;
    out[0] = Math.max(out[0], out[7]);
    return out;
  }
  // Lo que suele dar el día de la semana que cae dentro de j días (1 a 7): el segundo más alto de sus cuatro últimos. Solo es bajo si tres de los cuatro lo fueron.
  // Las semanas anteriores a empezar no cuentan como flojas: sin tres semanas de historia manda el promedio.
  const suelen = (ahora) => I.deFoto("suelen", () => contarSuelen(ahora));
  function contarSuelen(ahora) {
    const reg = N.e.registro, dias = reg.length ? I.diasEntre(reg[0][0], ahora) : 0, por = Array(29).fill(0);
    for (let i = reg.length - 1, viejas = 0; i >= 0 && viejas < 20; i--) { if (reg[i][0] <= ahora - 30 * DIA) { viejas++; continue; } viejas = 0; const d = I.diasEntre(reg[i][0], ahora); if (d >= 0 && d <= 28) por[d] += reg[i][3] || 0; }
    for (let d = Math.max(0, dias) + 1; d <= 28; d++) por[d] = Infinity;
    return Array.from({ length: 8 }, (_, j) => { const h = 7 - j % 7; return [h, h + 7, h + 14, h + 21].map((d) => por[d]).sort((a, b) => b - a)[1]; }); // hoy no entra: no ha terminado
  }
  const semana = (ahora) => suma(estudiado(ahora).slice(1), (x) => x);
  // Segundos de estudio que una palabra nueva pide en su primera semana: el primer intento de cada dimensión y unas dos vueltas.
  const costoSemana = (hablar) => suma(DIMS(hablar), (dim) => duracion({ dim }, "n") + 2 * duracion({ dim }, "r"));

  // ---------- Armar un bloque ----------
  // Orden: dos fáciles para arrancar, luego lo de mayor riesgo, tipos mezclados, lo nuevo repartido y una fácil al final.
  function ordenar(items, nuevas) {
    const cartas = items.filter((x) => x.carta), sin = items.filter((x) => !x.carta);
    const porFirmeza = cartas.filter((x) => !x.cierre).sort((a, b) => b.carta.s - a.carta.s);
    const ini = porFirmeza.slice(0, cartas.length >= 4 ? 2 : cartas.length >= 2 ? 1 : 0);
    let resto = cartas.filter((x) => !ini.includes(x)), fin = null;
    const faciles = resto.filter((x) => !x.cierre);
    if (faciles.length && (ini.length || sin.length)) { fin = faciles.reduce((a, b) => (b.r > a.r ? b : a)); resto = resto.filter((x) => x !== fin); }
    resto.sort((a, b) => a.r - b.r);
    const medio = [...resto], out = [...ini];
    sin.forEach((x, i) => medio.splice(Math.round((i + 1) * resto.length / (sin.length + 1)) + i, 0, x));
    while (medio.length) { // no más de dos seguidas del mismo tipo, si hay con qué alternar
      const n = out.length, d = n >= 2 && out[n - 1].dim === out[n - 2].dim ? out[n - 1].dim : null, i = d ? medio.findIndex((x) => x.dim !== d) : 0;
      out.push(medio.splice(Math.max(0, i), 1)[0]);
    }
    if (fin) out.push(fin);
    const de = !cartas.length && N.novato() ? 0 : 2; // el primer bloque de quien empieza de cero abre con una palabra, no con una ronda de oído
    nuevas.forEach((w, n) => out.splice(Math.max(0, Math.min(out.length - (fin ? 1 : 0), de + n * 3)), 0, { dim: "nueva", w }));
    return out;
  }
  // Con atraso, ordenar solo por puntos ganados por segundo deja siempre de último lo que más tarda: el carácter (25 segundos contra 10) no salía en días.
  // Con atraso de verdad (lo vencido no cabe en lo que suele quedar del día), uno de cada cuatro puestos es para el tipo más desatendido hoy: lo que tiene pendiente frente a lo ya hecho.
  // Si cabe, todo va a salir hoy: basta uno de cada cinco, y solo para las cuatro dimensiones de una palabra. Darles sitio a frases y duelos también entonces quitaba un 4 % de palabras nuevas.
  function conTurno(xs, ahora) {
    if (xs.length < 10) return xs; // tan pocas caben siempre
    const cabe = suma(xs, duracion) <= habitual(ahora) - hecho(ahora), cada = cabe ? 5 : 4, out = [], quedan = new Set(xs), floja = {}, pide = {}, van = {}, reg = N.e.registro, hoy = hoyDe(ahora);
    for (const x of xs) { pide[x.dim] = (pide[x.dim] || 0) + 1; van[x.dim] = 0; }
    for (let i = reg.length - 1; i >= 0 && diaEstudio(reg[i][0]) === hoy; i--) { const d = reg[i][1][0]; if (d in van && reg[i][5] !== 1) van[d]++; }
    const falta = (d) => pide[d] / (pide[d] + van[d] + 0.5 * out.filter((z) => z.dim === d).length);
    for (const x of xs) if (!cabe || "sepc".includes(x.dim)) (floja[x.dim] || (floja[x.dim] = [])).push(x);
    for (const d in floja) floja[d].sort((a, b) => a.r - b.r);
    for (const x of xs) {
      if (!quedan.has(x)) continue;
      if (out.length % cada === cada - 1) {
        const antes = new Set(out.slice(-4).map((y) => y.dim)), sin = Object.keys(floja).filter((d) => !antes.has(d) && d !== x.dim).map((d) => floja[d].find((y) => quedan.has(y))).filter(Boolean);
        if (sin.length) { const y = sin.reduce((a, c) => ((cabe ? c.r < a.r : falta(c.dim) > falta(a.dim)) ? c : a)); out.push(y); quedan.delete(y); }
      }
      if (quedan.delete(x)) out.push(x);
    }
    return out;
  }
  // Lo que hay para hacer ahora, en orden de valor para la memoria:
  // 1 cola (lo que ya se degradó), por puntos ganados por segundo; 2 cierres listos; 3 pila, palabras nuevas y lo que abre; 4 repasos adelantados.
  function fuentes(ahora, { hablar = true, solo = false } = {}) {
    const e = N.e, ex = solo ? [] : N.extras(ahora), habla = (x) => hablar || x.dim !== "p";
    const medir = (x) => ({ ...x, r: I.prob(x.carta, ahora), g: I.prioridad(x.carta, ahora, duracion(x), x.dim) });
    const urgente = (x) => e.traer[x.k] || x.carta.q ? 0 : 1; // lo que falló hoy dentro de una frase y lo que quedó en duda ayer van primero
    const due = conTurno([...N.vencidas(ahora), ...ex.filter((x) => x.carta)].filter(habla).map(medir).sort((a, b) => urgente(a) - urgente(b) || b.g - a.g), ahora);
    const cierres = N.cierres(ahora).filter(habla).map(medir), flojos = N.cierres(ahora, true).filter(habla).map(medir).filter((x) => !cierres.some((y) => y.k === x.k));
    const pila = new Set(N.pila(ahora, hablar)), dePila = [], viejas = [];
    for (const w of I.activas()) { const x = I.apertura(w, ahora, hablar); if (x && habla(x)) (pila.has(w) ? dePila : viejas).push({ ...x, w, abre: true }); }
    // Se adelanta primero lo que vence antes, porque es lo que alivia los próximos días; a igual fecha, lo que lleva más tiempo sin verse, que es lo que más gana.
    const adelantos = solo ? [] : N.adelantables(ahora).filter(habla).map(medir).sort((a, b) => I.diasEntre(b.carta.due, a.carta.due) || a.carta.u - b.carta.u);
    return { ex, due, cierres, flojos, dePila, viejas, adelantos, traidas: ex.filter((x) => !x.carta && e.traer[x.k]), unidades: ex.filter((x) => !x.carta && !e.traer[x.k] && !x.habilidad), habilidades: ex.filter((x) => x.habilidad) };
  }
  // hechas: las fuentes ya calculadas por quien llama (plan), para no recorrer el mazo dos veces. Se consumen.
  // solo: únicamente tarjetas de palabra (lo que entendía la página antes de las unidades nuevas).
  const armar = (o, ahora = Date.now(), hechas = null) => N.foto(() => armarBloque(Empalme.impide ? { ...o, hablar: false } : o, ahora, hechas)); // sin juez, como en silencio
  function armarBloque({ segundos, hablar = true, solo = false, ampliar = false } = {}, ahora, hechas) {
    if (!hechas) I.completar(ahora);
    const e = N.e, tope = segundos || e.ajustes.piso * 60, usadas = new Set(), caras = new Set(), items = [], nuevas = [];
    let t = 0;
    const libre = (x) => x.w ? !usadas.has(x.w.id) && !N.han(x.w.h).some((c) => caras.has(c)) : !usadas.has(x.k);
    const ocupar = (x) => { if (x.w) { usadas.add(x.w.id); N.han(x.w.h).forEach((c) => caras.add(c)); } else usadas.add(x.k); };
    const meter = (xs, hasta) => { for (const x of xs) { if (t >= hasta) break; if (libre(x)) { items.push(x); ocupar(x); t += duracion(x); } } };
    const f = hechas || fuentes(ahora, { hablar, solo });
    const conf = f.due.filter((x) => x.carta.v).sort((a, b) => a.carta.v - b.carta.v || b.g - a.g), normales = f.due.filter((x) => !x.carta.v);
    // Palabras nuevas: en el orden de la fila, sin las que esperan a una parecida ni dos parecidas en el mismo bloque.
    // Devuelve el sitio que ocuparon: lo que quizá ya sabe ocupa menos, porque se resuelve al presentarla.
    const entrar = (cuantas, hasta) => {
      let sitio = 0; if (cuantas <= 0) return sitio;
      for (const w of I.listas(ahora)) {
        if (cuantas <= 0 || t + costoNueva() > hasta) break;
        if (!libre({ w }) || nuevas.some((v) => I.chocan(w, v))) continue;
        const parte = 1 - (Sabidas.probabilidad(w.id) || 0);
        nuevas.push(w); ocupar({ w }); t += parte * costoNueva() + (1 - parte) * SABIDA; cuantas -= parte; sitio += parte;
      }
      return sitio;
    };
    meter(f.traidas, Infinity);
    meter(f.habilidades, tope); // su dosis ya es pequeña: si esperara a que sobre sitio, en un día cargado no saldría
    if (!solo && e.sabidas) meter(Sabidas.delBloque(tope, hecho(ahora), suma(f.due, duracion), e.ajustes.presupuesto * 60, ahora), tope);
    // Los cierres listos tienen sitio aunque la cola sea larga: si no, lo fallado hoy se quedaría sin su acierto.
    meter(f.cierres, tope / 4);
    // Las confirmaciones van aparte: siempre tienen un cuarto del bloque y no pasan de la mitad mientras haya otra cosa que hacer.
    meter(normales, tope - Math.min(tope / 4, suma(conf, duracion)));
    meter(conf, Math.min(tope, t + tope / 2));
    meter(f.cierres, tope);
    // Primero se termina lo que entró hoy; después, una palabra nueva por cada cosa vieja que abre (dimensión, contraste, par, molde, regla o frase propia).
    meter(f.dePila, tope);
    const abren = [];
    while (f.unidades.length || f.viejas.length) { if (f.unidades.length) abren.push(f.unidades.shift()); if (f.viejas.length) abren.push(f.viejas.shift()); }
    let cupo = cupoNuevas(ahora, hablar);
    while (t < tope && (abren.length || cupo > 0)) {
      const n = nuevas.length;
      if (cupo > 0) { const sitio = entrar(1, tope + costoNueva() / 2); if (nuevas.length > n) cupo -= sitio; else cupo = 0; }
      const x = abren.shift();
      if (x) meter([x], tope);
    }
    meter(conf, tope);
    if (t < tope) entrar(holgura(ahora, hablar) - nuevas.length, tope + costoNueva() / 2);
    // Si no queda nada mejor: repasos adelantados, del que vence antes al que vence después, y cierres con la separación recortada.
    meter(f.adelantos, tope);
    // ampliar: la persona ya sabe que esto dejará repasos y quiere seguir. No hay tope que se lo impida.
    if (ampliar && t < tope) entrar(2 * Math.max(2, e.ajustes.pila || 12) - N.pila(ahora, hablar).length - nuevas.length, tope + costoNueva() / 2);
    if (items.length + nuevas.length < MINIMO) meter(f.flojos, tope);
    // Con la pila corta del comienzo, lo abierto puede estar todo esperando su separación: entra alguna más, para que el rato no se corte.
    if (relleno(ahora, hablar)) entrar(Math.min(MINIMO - items.length - nuevas.length, relleno(ahora, hablar) - nuevas.length), Infinity);
    if (items.length + nuevas.length < MINIMO) for (const x of [...normales, ...conf, ...abren]) { if (items.length + nuevas.length >= MINIMO) break; if (libre(x)) { items.push(x); ocupar(x); t += duracion(x); } }
    if (I.tocadas.size) N.guardar({});
    return ordenar(items, nuevas);
  }

  // ---------- Duración óptima ----------
  // El menor de dos techos: fatiga (minuto en que el acierto cae frente a lo predicho) y retorno (el día más largo tras el cual se vuelve igual).
  // Es una sugerencia; se mueve como mucho 10 % por semana y no existe antes de tres semanas de registro.
  function optimo(ahora = Date.now()) {
    const e = N.e, P = e.ajustes.presupuesto, hoy = hoyDe(ahora), porDia = new Map();
    for (const [t, , n, seg, r] of e.registro) {
      const d = diaEstudio(t); let x = porDia.get(d);
      if (!x) porDia.set(d, x = { t, seg: 0, filas: [] });
      if (r != null && n) x.filas.push([x.seg / 60, r / 100, n > 1 ? 1 : 0]);
      x.seg += seg || 0;
    }
    const dias = porDia.size, faltan = Math.max(0, DIAS_OPTIMO - dias);
    if (faltan) return { listo: false, min: null, fatiga: null, retorno: null, dias, faltan };
    // Fatiga, semana por semana: primer minuto donde ese minuto y todo lo que sigue quedan 10 puntos o más por debajo de lo predicho.
    const caida = (filas) => {
      const n = [], d = []; // por minuto: cuántas filas y cuánto suma lo predicho menos lo real
      for (const [min, p, a] of filas) { const m = Math.floor(min); n[m] = (n[m] || 0) + 1; d[m] = (d[m] || 0) + p - a; }
      let cn = 0, cd = 0, out = Infinity;
      for (let m = n.length - 1; m >= 1; m--) { const k = n[m] || 0, x = d[m] || 0; cn += k; cd += x; if (k >= 4 && cn >= 12 && x / k >= 0.1 && cd / cn >= 0.1) out = m; }
      return out;
    };
    const semanas = [0, 1, 2].map((s) => [...porDia.values()].filter((x) => x.t > ahora - (s + 1) * 7 * DIA && x.t <= ahora - s * 7 * DIA).flatMap((x) => x.filas)).filter((f) => f.length >= 12);
    const mf = semanas.length ? mediana(semanas.map(caida)) : Infinity, fatiga = Number.isFinite(mf) ? mf : null;
    // Retorno: tras qué duración se vuelve al día siguiente tanto como tras los días cortos (con 5 puntos de margen).
    const manana = (d) => { const [y, m, dd] = d.split("-").map(Number); return diaLocal(new Date(y, m - 1, dd + 1)); };
    const ds = [...porDia.entries()].filter(([d, x]) => d !== hoy && x.t > ahora - 60 * DIA && !(manana(d) === hoy && !porDia.has(hoy))).map(([d, x]) => ({ min: x.seg / 60, vuelve: porDia.has(manana(d)) ? 1 : 0 })).sort((a, b) => a.min - b.min);
    let retorno = null;
    if (ds.length >= 9) {
      const cortos = ds.slice(0, Math.max(5, Math.ceil(ds.length / 3))), base = suma(cortos, (x) => x.vuelve) / cortos.length;
      retorno = Math.round(cortos[cortos.length - 1].min);
      for (let T = retorno + 1; T <= Math.ceil(ds[ds.length - 1].min); T++) {
        const g = ds.filter((x) => Math.abs(x.min - T) <= 1.5);
        if (g.length < 4) continue;
        if (suma(g, (x) => x.vuelve) / g.length < base - 0.05) break;
        retorno = T;
      }
    }
    const meta = Math.min(fatiga === null ? Infinity : fatiga, retorno === null ? Infinity : retorno);
    // La sugerencia se revisa una vez por semana y no salta más de 10 % desde la anterior (o desde el presupuesto, si este cambió).
    let [t0, m0, p0] = e.optimo || [0, P, P];
    if (p0 !== P) { t0 = 0; m0 = P; }
    if (ahora - t0 >= 7 * DIA) {
      m0 = +Math.max(m0 * 0.9, Math.min(m0 * 1.1, Number.isFinite(meta) ? meta : m0)).toFixed(1);
      e.optimo = [ahora, m0, P]; N.guardar({});
    }
    return { listo: true, min: m0, fatiga, retorno, dias, faltan: 0 };
  }

  // Tarjetas con parte hablada: la de pronunciación y, si el módulo sabe, cuantificador, frase, frase propia y oído.
  const habla = (x) => x.dim === "p" || (Empalme.dice && "qfxmr".includes(x.dim));

  // Un rato es una tanda de bloques; empieza otro tras 15 minutos sin practicar.
  // rinde: «pleno» con cola, cierres o palabras por abrir; «menos» si solo quedan repasos adelantados o ampliar el mazo; «nada» si hoy ya no suma.
  // desde: minutos hasta que haya cierres listos (0 si ya los hay, null si nada espera); cierran: cuántas tarjetas estarán listas entonces.
  function rato(fase, esp, ahora) {
    const hechos = [];
    for (const [a, b, n] of sesionesHoy(ahora)) { const u = hechos[hechos.length - 1], m = Math.min((b - a) / 60000, n * 1.5); if (u && a - u.fin < 15 * 60000) { u.fin = b; u.minutos += m; } else hechos.push({ inicio: a, fin: b, minutos: m }); }
    return { rinde: fase === "cola" || fase === "nuevo" ? "pleno" : fase === "adelanto" || fase === "ampliar" ? "menos" : "nada", desde: esp.n ? esp.min : null, cierran: esp.listas, hechos };
  }


  // ---------- Lo que la pantalla necesita saber antes de empezar ----------
  // fase: «cola» (hay tarjetas degradadas), «nuevo» (cierres, palabras o unidades por abrir), «espera» (solo cierres que aún no cumplen su separación),
  // «adelanto» (solo repasos adelantados: rinden menos), «ampliar» (caben más palabras, pero dejarán repasos para otros días: se pregunta) o «nada».
  // hablar: si se cuenta con la voz. Por omisión, lo que se respondió la última vez a «¿Puedes hablar ahora?».
  // Si en silencio ya no queda nada, cuenta la voz que espera: la pantalla dice que eso es lo que falta. Sin juez que cargue, no: aquí no se puede hacer.
  const plan = (ahora = Date.now(), hablar = N.e.ajustes.hablar !== false) => N.foto(() => { const mudo = !!Empalme.impide, p = planear(ahora, hablar && !mudo); if (p.queda || hablar || mudo || !Empalme.activo) return p; const v = planear(ahora, true); return v.queda ? v : p; });
  function planear(ahora, hablar) {
    const e = N.e, a = e.ajustes, piso = a.piso * 60, presupuesto = presupuestoHoy(ahora), h = hecho(ahora), o = a.auto ? optimo(ahora) : { listo: false };
    if (Empalme.activo) I.completar(ahora);
    const sugerido = o.listo ? o.min : null, f = fuentes(ahora, { hablar }), esp = N.espera(ahora);
    const hayCola = I.hayLista(ahora); // las que solo esperan a una parecida no cuentan: no se pueden abrir hoy
    const nuevo = f.cierres.length > 0 || f.dePila.length > 0 || f.viejas.length > 0 || f.unidades.length > 0 || f.habilidades.length > 0 || f.traidas.length > 0 || (hayCola && (cupoNuevas(ahora, hablar) > 0 || holgura(ahora, hablar) > 0 || relleno(ahora, hablar) > 0));
    const fase = f.due.length ? "cola" : nuevo ? "nuevo" : f.adelantos.length ? "adelanto" : hayCola && e.ajustes.nivel !== "mantener" && !caben(ahora, 1, hablar) ? "ampliar" : esp.n ? "espera" : "nada";
    const adelantos = f.adelantos.length, atraso = Math.round(suma(f.due, duracion));
    return {
      piso, presupuesto, hecho: h, cumplido: sesionesHoy(ahora).length > 0 || I.deHoy(ahora).length > 0,
      // Adelantar también cuenta como seguir cuando es lo que abre sitio a palabras que esperan.
      queda: fase === "cola" || fase === "nuevo" || (fase === "adelanto" && hayCola && e.ajustes.nivel !== "mantener"), fase, adelantos, rato: rato(fase, esp, ahora), ampliar: hayCola && e.ajustes.nivel !== "mantener" ? { segundos: Math.round(costoSemana(hablar)), manana: Math.round(vencePorDia(ahora, hablar)[1]), suele: Math.round(semana(ahora) / 7) } : null, espera: esp,
      fila: e.cola.filter((i) => e.palabras[i] && !e.palabras[i].pausa && !N.empezada(e.palabras[i])).length,
      atraso, nuevasHoy: I.nuevasHoy(ahora).length, carga7: Math.round(cargaSemana(ahora)), habitual: Math.round(habitual(ahora)),
      hayHabla: Empalme.activo && !Empalme.impide && armar({ segundos: piso, hablar: true }, ahora, hablar ? f : null).some(habla),
      sugerido, rendido: h >= (sugerido ? sugerido * 60 : presupuesto),
    };
  }

  return { habla, plan, armar, duracion, cupoNuevas, holgura, semana, cargaSemana, habitual, anotar, factorHoy, optimo, calibracion: (ahora) => N.calibracion(ahora), hecho, interno: { suelen, caben } };
})();
