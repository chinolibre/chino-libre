"use strict";
// Causas: junta los fallos de varias palabras y varias tarjetas cuando los une un mismo sonido o un mismo tono. No cambia lo que se sabe de ninguna palabra: solo dice qué oír hoy.
// La pregunta es siempre la misma: ¿las palabras con este sonido fallan más de lo que el calendario ya esperaba de ellas? Una palabra débil falla mucho y no es una causa;
// tres palabras distintas que fallan de más y comparten «sh», sí. Todo en el dispositivo, con las filas del diario: ni audio ni altura de voz.
const Causas = (() => {
  const DIA = 86400000, MEDIA = 21, EXCESO = 0.3; // MEDIA: a los 21 días una prueba vale la mitad. EXCESO: lo que añade la causa a la probabilidad de fallar
  // Avisa cuando la causa es 40 veces más creíble que la casualidad, con tres palabras y dos días. Se cierra cuando, desde que se trabaja, es unas siete veces menos creíble.
  const ABRE = Math.log(40), PALABRAS = 3, DIAS = 2, PEOR = 1.6, CIERRA = -2;
  const GRUPOS = {
    "g:soplo": ["i:p", "i:t", "i:k", "i:c", "i:ch", "i:q"], "g:atras": ["i:zh", "i:ch", "i:sh", "i:r"],
    "g:ng": ["f:ang", "f:eng", "f:ing", "f:ong", "f:iang", "f:uang", "f:iong", "f:ueng"], "g:ü": ["f:ü", "f:üe", "f:üan", "f:ün"],
  };
  const NOMBRES = { "g:soplo": "las consonantes con soplo (p, t, k, c, ch, q)", "g:atras": "los sonidos con la lengua atrás (zh, ch, sh, r)", "g:ng": "las terminaciones en -ng", "g:ü": "la vocal ü" };
  const miembros = (c) => GRUPOS[c] || [c];
  const nombre = (c) => NOMBRES[c] || { "f:-i": "la i de zi, ci, si", "f:-ii": "la i de zhi, chi, shi" }[c] || (c[0] === "i" ? "el sonido " + c.slice(2) : c[0] === "f" ? "la terminación " + c.slice(2) : c === "t:0" ? "el tono neutro" : "el tono " + c.slice(2));
  // El juez de pronunciación rechaza a nativos con ciertos sonidos: eso es un límite suyo, no una causa de la persona. Medido en palabra suelta el 27 de diciembre de 2026.
  const JUEZ = { "f:in": 0.53, "f:ua": 0.32, "f:uai": 0.27, "f:a": 0.26, "f:üe": 0.26, "f:o": 0.5 }, SILBA = ["zh", "ch", "sh", "z", "c", "s", "j", "q", "x", "r"];
  const delJuez = (u) => JUEZ[u] || (u[0] === "i" && SILBA.includes(u.slice(2)) ? 0.13 : 0.07);
  const conGrupos = (xs) => { const s = new Set(xs); for (const g in GRUPOS) if (GRUPOS[g].some((x) => s.has(x))) s.add(g); return [...s]; };
  // Los sonidos de una palabra como suenan y con los nombres que apunta el juez: «xu» lleva ü, «wen» es «un», y el primer tercer tono de 你好 suena segundo.
  function sonidos(w) {
    const ps = w.p.split(/\s+/), t = Pinyin.hablado(w.h, w.p), out = [];
    ps.forEach((s, i) => { const x = Pinyin.partes(Pinyin.silaba(s).letras), [c, f] = Juez.canon(x.i, x.f); if (c) out.push("i:" + c); if (f) out.push("f:" + f); out.push("t:" + t[i]); });
    return conGrupos(out);
  }
  const mapa = new Map(), deW = (w) => { let r = mapa.get(w.id); if (!r) mapa.set(w.id, r = sonidos(w)); return r; };

  // Cada fila del diario, convertida en pruebas: { t, día, palabra, sonidos, falló, lo esperado }.
  // cortes: { causa: cuándo se superó }. Lo anterior ya no cuenta para ella.
  const conVoz = (f) => f[9] && f[9].v && typeof f[9].v === "object"; // rutas y números guardaron aquí un tiempo el nombre de la voz
  function pruebas(diario, palabras, numDia, ahora, cortes = {}) {
    const out = [], dudas = [1, 3], primera = [3, 10], tonos = [1, 6]; // fallos y veces: lo esperado en un primer intento sale de lo que le pasa a esta persona
    // A quien el juez le rechaza el doble que a un nativo, se lo rechaza en todo: lo que cuenta es el sonido que se sale de su propia media.
    let rechazo = [20, 20]; for (const f of diario) if (conVoz(f) && ahora - f[0] < 90 * DIA) for (const u in f[9].v) { rechazo[0] += !f[9].v[u] / 0.09; rechazo[1]++; }
    const media = Math.max(1, rechazo[0] / rechazo[1]);
    for (const f of diario) {
      const [t, k, n, , prev, clase] = f, s = f[9] || {}, w = k[1] === "~" && palabras[k.split("~")[1]] || null;
      if (ahora - t > 90 * DIA || clase === "z") continue;
      const peso = Math.pow(0.5, (ahora - t) / (MEDIA * DIA)), pon = (quien, xs, mal, esp, olvido = false) => out.push({ olvido, t, d: numDia(t), quien, xs, mal: mal ? 1 : 0, esp: Math.min(0.9, Math.max(0.03, esp)), peso });
      if (k.startsWith("e~") && w && n && !(s.ru && (s.ru[1] || s.era))) { // con ruido no se sabe si falló el oído
        const mal = n === 1; let esp;
        // Lo declarado y lo que está en duda no tienen predicción que valga: lo esperado sale también de lo que le pasa a esta persona.
        const propio = clase === "n" ? primera : clase === "q" || prev === null ? dudas : null;
        if (propio) { esp = propio[0] / propio[1]; propio[0] += mal; propio[1]++; } else esp = 1 - 0.97 * prev / 100;
        pon(w.id, deW(w), mal, esp, !propio);
      }
      if (conVoz(f)) { const quien = w ? w.id : k; for (const u in s.v) pon(quien, conGrupos([u]), !s.v[u], delJuez(u) * media); }
      if (s.pz && w) for (const p in s.pz) { const m = p.match(/^tono:(\d)>/); if (!m) continue; pon(w.id, ["t:" + m[1]], !s.pz[p], tonos[0] / tonos[1]); tonos[0] += !s.pz[p]; tonos[1]++; }
    }
    for (const c in cortes) for (const p of out) if (p.t <= cortes[c] && p.xs.includes(c)) p.xs = p.xs.filter((x) => x !== c && !miembros(c).includes(x) && !miembros(x).includes(c));
    return out;
  }
  // Quien olvida más de lo previsto falla de más en todo lo que oye, y eso no es un sonido. Lo esperado se corrige con lo que le pasa en las palabras que NO llevan la causa:
  // con todas, una causa que está en media lengua (un tono) se escondería a sí misma.
  function propia(P, causa) {
    let mal = 5, esp = 5; for (const p of P) if (p.olvido && !p.xs.includes(causa)) { mal += p.mal * p.peso; esp += p.esp * p.peso; }
    const r = Math.max(1, mal / esp); return (p) => p.olvido ? Math.min(0.9, p.esp * r) : p.esp;
  }
  // Cuánto más creíble es que haya causa. Lo que aporta una sola palabra tiene tope: una palabra que falla diez veces sigue siendo una palabra.
  function medir(P, causa) {
    const suya = propia(P, causa), por = new Map(), falladas = new Map(), dias = new Set(); let mal = 0, esp = 0, n = 0;
    for (const p of P) {
      if (!p.xs.includes(causa)) continue;
      const q = suya(p), q1 = q + (1 - q) * EXCESO, l = p.peso * Math.log(p.mal ? q1 / q : (1 - q1) / (1 - q));
      por.set(p.quien, (por.get(p.quien) || 0) + l); mal += p.mal * p.peso; esp += q * p.peso; n++;
      if (p.mal) { falladas.set(p.quien, (falladas.get(p.quien) || 0) + 1); dias.add(p.d); }
    }
    let fe = 0; for (const l of por.values()) fe += Math.min(1.6, l);
    return { causa, fe, mal, esp, n, falladas, dias: dias.size };
  }
  // Devuelve las causas encontradas, la más clara primero. Encontrada una, lo que ella explica no cuenta para las demás: así «sh» no arrastra al tono de las mismas palabras.
  const buscar = (diario, palabras, numDia, ahora = Date.now(), cortes) => deP(pruebas(diario, palabras, numDia, ahora, cortes));
  function deP(P) {
    const out = [];
    while (out.length < 3) {
      const cual = new Set(P.filter((p) => p.mal).flatMap((p) => p.xs)); let mejor = null;
      for (const c of cual) { const m = medir(P, c); if (m.fe >= ABRE && m.falladas.size >= PALABRAS && m.dias >= DIAS && m.mal >= PEOR * m.esp && (!mejor || m.fe > mejor.fe)) mejor = m; }
      if (!mejor) break;
      out.push(mejor); P = P.filter((p) => !p.xs.includes(mejor.causa));
    }
    return out.map((m) => ({ causa: m.causa, nombre: nombre(m.causa), fe: +m.fe.toFixed(2), mal: +m.mal.toFixed(1), esperado: +m.esp.toFixed(1), n: m.n, palabras: [...m.falladas].sort((a, b) => b[1] - a[1]).map((x) => x[0]) }));
  }
  // Qué pasó con una causa desde que se trabaja en ella: sin pesos por antigüedad y sin tope por palabra, porque aquí la duda ya es otra.
  function desde(P, causa, t) {
    const suya = propia(P, causa); let mal = 0, esp = 0, n = 0, fe = 0;
    for (const p of P) { if (p.t <= t || !p.xs.includes(causa)) continue; const q = suya(p), q1 = q + (1 - q) * EXCESO; fe += Math.log(p.mal ? q1 / q : (1 - q1) / (1 - q)); mal += p.mal; esp += q; n++; }
    return { mal, esp: +esp.toFixed(1), n, fe, superada: fe <= CIERRA };
  }
  // Para cada palabra que el juez no acepta (Nucleo.sinAceptar), qué sonidos no pasan y qué pasa con ellos en las demás palabras. diario: las filas de Diario.leer.
  // sonidos: { causa, nombre, mal, duda, otras: [bien, mal], juez, pista }, el que más falla primero. mal y duda: en cuántos de los intentos de la racha.
  // juez: con qué frecuencia rechaza ese sonido a un nativo. pista: «juez» si en otras palabras se lo acepta casi siempre o si rechaza a muchos nativos; «practica» si tampoco se lo acepta en otras; null si no alcanza para decir nada.
  // desde: primer intento de la racha, o null si es anterior al diario. versiones: jueces que la rechazaron.
  const CASI = 0.8, POCAS = 5, NATIVOS = 0.25;
  function sinAceptar(diario, lista) {
    return lista.map((q) => {
      const por = new Map(), versiones = new Set(); let desde = null, n = 0;
      const suma = (c, que) => { const x = por.get(c) || { mal: 0, duda: 0 }; x[que]++; por.set(c, x); };
      for (let i = diario.length - 1; i >= 0; i--) {
        const f = diario[i], s = f[9] || {}, duda = f[1] === "~duda" && s.k === q.k; if (!duda && f[1] !== q.k) continue;
        if (!duda && f[2] > 0) break; // la aceptó, o leyéndola salió bien: ahí empieza la racha
        if (duda && s.ay) continue; // la dijo bien después de oírla: ni prueba ni rechazo
        n++; desde = f[0]; if (s.j && s.j[1]) versiones.add(s.j[1] === "grande" ? "hub1" : s.j[1]); // hasta el 30 de diciembre hub1 se anotaba «grande»
        const malas = Object.keys(s.v || (duda && s.v1) || {}).filter((c) => (s.v || s.v1)[c] === 0); malas.forEach((c) => suma(c, "mal"));
        Object.keys(s.ds || {}).filter((c) => !malas.includes(c)).forEach((c) => suma(c, "duda"));
      }
      const sonidos = [...por].map(([causa, x]) => {
        const otras = [0, 0]; for (const f of diario) if (f[1] !== q.k && conVoz(f) && f[9].v[causa] !== undefined) otras[f[9].v[causa] ? 0 : 1]++;
        const t = otras[0] + otras[1], b = t ? otras[0] / t : 0, juez = delJuez(causa);
        return { causa, nombre: nombre(causa), ...x, otras, juez, pista: juez >= NATIVOS || (t >= POCAS && b >= CASI) ? "juez" : t >= POCAS && b <= 0.5 ? "practica" : null };
      }).sort((a, b) => b.mal - a.mal || b.duda - a.duda);
      return { ...q, desde: n >= q.veces ? desde : null, versiones: [...versiones], sonidos };
    });
  }
  // ---------- Qué otra forma de estudiar proponer hoy ----------
  // Decidido por el autor el 31 de diciembre: lo que más se está fallando; si no hay un fallo claro, lo que no se ha probado; siempre diciendo por qué. Con pocos datos no dice nada.
  // La vara es la misma de las causas: 40 veces más creíble que la casualidad, tres preguntas distintas y dos días. Un acierto reciente también cuenta, así que la propuesta se calla sola cuando deja de fallar.
  const ORDEN = ["numeros", "carteles", "sombra", "historias", "rutas", "caminar", "cuantificadores"], NORMAL = 0.2; // NORMAL: fallar dos de cada diez es lo que la app espera de quien va bien
  const DE_FALLO = { "num:parecida": "confundes números que suenan parecido", "num:diez": "se te cruzan las decenas", "num:mao": "se te escapan los décimos del precio", "num:cero": "se te escapa el cero de en medio", "num:media": "se te cruza la media hora", "num:cuarto": "se te cruzan los cuartos de hora",
    "num:falta": "se te cruza «faltan» en las horas", "num:yao": "se te escapa el 1 dicho yāo", "num:orden": "se te cruzan el mes y el día", "num:zhe": "se te cruzan los descuentos", "num:franja": "se te escapa el momento del día",
    "ruta:lado": "se te cruzan la izquierda y la derecha", "ruta:cruce": "se te escapa en qué cruce doblar", "ruta:luz": "se te escapan los semáforos", "ruta:relacion": "se te cruzan «al lado» y «enfrente»", "ruta:lugar": "se te escapan los lugares" };
  const masVeces = (xs) => { const m = new Map(); for (const x of xs) if (x) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0] || [null, 0]; };
  // Cada respuesta que habla de una forma: { t, d, quien (la pregunta), xs: [forma], mal, esp, peso, que (en qué se equivocó) }.
  function deFormas(diario, numDia, ahora) {
    const out = [], vistos = new Set();
    for (const f of diario) {
      const [t, k, n, , prev, clase] = f, s = f[9] || {}, l = k.slice(0, 2); let forma = null, mal = false, quien = null, que = null, esp = NORMAL;
      if (k === "~cartel" && s.id) { const nuevo = !vistos.has(s.id); vistos.add(s.id); if (nuevo || s.re) continue; forma = "carteles"; mal = !s.bien; quien = que = s.id; } // la primera vez no se puede saber
      else if ((l === "n~" || l === "o~") && n && s.rt) { if (s.re) continue; forma = l === "n~" ? "numeros" : "rutas"; mal = n === 1; quien = s.rt; que = s.fa; }
      else if (l === "q~" && n && clase !== "n") { forma = "cuantificadores"; mal = n === 1; quien = k; que = k.split("~")[1]; if (prev !== null && clase !== "q") esp = 1 - 0.97 * prev / 100; }
      if (!forma || ahora - t > 90 * DIA) continue;
      out.push({ t, d: numDia(t), quien, xs: [forma], mal: mal ? 1 : 0, esp: Math.min(0.9, Math.max(0.03, esp)), peso: Math.pow(0.5, (ahora - t) / (MEDIA * DIA)), que });
    }
    return out;
  }
  // En qué tono convierte el que falla: { real, elegido } si más de la mitad de sus errores van al mismo, y son tres o más.
  function cruce(diario, tono, ahora) {
    const van = []; for (const f of diario) if (ahora - f[0] < 90 * DIA && f[9] && f[9].pz) for (const p in f[9].pz) { const m = p.match(/^tono:(\d)>(\d)$/); if (m && m[1] === tono && m[2] !== tono && !f[9].pz[p]) van.push(m[2]); }
    const [cual, n] = masVeces(van); return n >= 3 && n * 2 > van.length ? cual : null;
  }
  const nombreTono = (t) => t === "0" ? "el tono neutro" : "el tono " + t;
  // diario: filas de Diario.leer. usos: { forma: cuándo se hizo }. hay: ids que hoy se pueden abrir, ya sin las que la persona calló. No guarda nada.
  // Devuelve { funcion, por: "falla" | "nueva", dato: { dice, que, bien, mal } } o null. dice: el porqué, en minúscula y sin punto, para seguir a una frase.
  function propone({ diario, palabras, numDia, usos = {}, hay = ORDEN, cortes = {} }, ahora = Date.now()) {
    const van = [], P = deFormas(diario, numDia, ahora);
    for (const id of ["numeros", "carteles", "rutas", "cuantificadores"]) {
      const m = medir(P, id); if (!hay.includes(id) || m.fe < ABRE || m.falladas.size < PALABRAS || m.dias < DIAS || m.mal < PEOR * m.esp) continue;
      const malas = P.filter((p) => p.xs[0] === id && p.mal), [que, n] = masVeces(malas.map((p) => p.que)), claro = n >= 3 && n * 3 >= malas.length, dato = { que: claro ? que : null, mal: malas.length, bien: m.n - malas.length };
      dato.dice = claro && DE_FALLO[que] || (claro && id === "carteles" ? "se te escapa el letrero " + que : claro && id === "cuantificadores" ? "se te escapa " + que : { numeros: "se te escapan los números al oírlos", carteles: "se te escapan los letreros", rutas: "se te escapa por dónde ir", cuantificadores: "se te escapa con qué palabra se cuenta cada cosa" }[id]);
      van.push({ funcion: id, por: "falla", dato, sobra: m.mal - m.esp });
    }
    // Un sonido o un tono que falla en varias palabras: Sombra lo pone en frases, primero oído y después dicho.
    const [c] = hay.includes("sombra") ? buscar(diario, palabras, numDia, ahora, cortes) : [];
    if (c) { const t = c.causa[0] === "t" ? c.causa.slice(2) : null, otro = t && cruce(diario, t, ahora); van.push({ funcion: "sombra", por: "falla", dato: { dice: otro ? "confundes " + nombreTono(t) + " con " + nombreTono(otro).replace(/^el tono (?=\d)/, "el ") : "se te escapa" + (/^(las|los) /.test(c.nombre) ? "n " : " ") + c.nombre, que: c.causa, ...(otro ? { con: "t:" + otro } : {}), mal: Math.round(c.mal), bien: Math.round(c.n - c.mal) }, sobra: c.mal - c.esperado }); }
    if (van.length) { const { sobra, ...x } = van.reduce((a, b) => b.sobra > a.sobra ? b : a); return x; }
    // Sin un fallo claro: la primera que nunca se ha hecho. El diario también lo sabe, por si se cambió de aparato.
    const hechas = new Set(Object.keys(usos).filter((id) => usos[id])); for (const f of diario) { const id = { "~cartel": "carteles", "~sombra": "sombra", "~caminar": "caminar" }[f[1]] || { "n~": "numeros", "o~": "rutas" }[f[1].slice(0, 2)]; if (id) hechas.add(id); }
    const nueva = ORDEN.find((id) => hay.includes(id) && !hechas.has(id));
    return nueva ? { funcion: nueva, por: "nueva", dato: { dice: "todavía no la has probado", que: null, mal: 0, bien: 0 } } : null;
  }
  return { propone, sinAceptar, buscar, desde, deP, conGrupos, pruebas, sonidos: deW, nombre, miembros, delJuez };
})();
