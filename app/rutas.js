// Entender respuestas nuevas: arma una explicación de cómo llegar con piezas grabadas y un mapa donde solo un sitio la cumple. Sin DOM.
// Datos en datos/rutas.js (RUTAS), generado por gen/construir-rutas.js.
const Rutas = (() => {
  const CX = 8, CY = 10, CALLES = 3, FILAS = 4;      // casillas y cruces; las calles pasan entre casillas, en x = 2, 4, 6 e y = 2, 4, 6, 8
  const azar = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const id = ([x, y]) => x + "," + y, dentro = ([x, y]) => x >= 0 && y >= 0 && x < CX && y < CY;
  const cruceDe = ([x, y]) => [Math.ceil(x / 2) - 1, Math.ceil(y / 2) - 1];       // el único cruce que toca una casilla
  const hay = ([i, j]) => i >= 0 && j >= 0 && i < CALLES && j < FILAS;
  const izq = ([a, b]) => [-b, a], der = ([a, b]) => [b, -a], gira = (h, lado) => lado === "i" ? izq(h) : der(h);
  const punto = ([i, j]) => [2 * i + 2, 2 * j + 2], cruce = ([x, y]) => [x / 2 - 1, y / 2 - 1];
  // Las dos casillas de un lado del tramo que sale del cruce c con rumbo h: primero la cercana.
  function tramo(c, h, lado) {
    const [x, y] = punto(c), l = gira(h, lado), celda = (d) => [Math.floor(x + h[0] * d + l[0] * .5), Math.floor(y + h[1] * d + l[1] * .5)];
    return [celda(.5), celda(1.5)].filter(dentro);
  }
  // Un lugar puede estar dos veces en el mapa (m.doble): solo uno queda en el tramo final, y saber cuál exige haber seguido los giros.
  const estan = (m, l) => [m.lugares[l], m.doble && m.doble.l === l && m.doble.celda].filter(Boolean);
  // Los dos sitios que nombra «al lado de» y «enfrente de» para el lugar L, visto desde un tramo.
  function alrededor(q, h, lado, L) {
    const f = tramo(q, h, lado), k = f.findIndex((x) => id(x) === id(L)); if (k < 0) return null;
    const al = f[1 - k], en = tramo(q, h, lado === "i" ? "d" : "i")[k], vecinas = [];
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) vecinas.push([L[0] + a, L[1] + b]);
    return { junto: al, frente: en, evita: vecinas.filter((x) => ![al, en].some((y) => y && id(x) === id(y))) };
  }
  // Sigue la explicación. Devuelve null si no se puede cumplir en este mapa.
  function sigue(m, pasos) {
    let c = m.sale.cruce, h = m.sale.rumbo; const camino = [m.sale.punto];            // c: último cruce pasado (al salir, uno fuera del mapa)
    const adelante = () => { const r = []; for (let q = [c[0] + h[0], c[1] + h[1]]; hay(q); q = [q[0] + h[0], q[1] + h[1]]) r.push(q); return r; };
    for (const p of pasos) {
      const van = adelante();
      if (p.t === "giro") {
        const r = p.ref, q = r.k === "cruce" ? van[r.n - 1] : r.k === "luz" ? van.filter((x) => m.luces.has(id(x)))[r.n - 1] : m.lugares[r.l] && van.find((x) => id(x) === id(cruceDe(m.lugares[r.l])));
        if (!q) return null;
        c = q; h = gira(h, p.lado); camino.push(punto(c)); continue;
      }
      if (p.t === "lado") {
        const q = p.salto ? van[p.salto - 1] : c; if (!q || !hay(q)) return null;
        return { camino, h, celdas: tramo(q, h, p.lado), evita: [] };
      }
      for (const q of [c, van[0]].filter((x) => x && hay(x))) for (const lado of ["i", "d"]) for (const L of estan(m, p.l)) {   // junto o frente: el lugar está en uno de los dos tramos que siguen
        const s = alrededor(q, h, lado, L); if (!s) continue;
        return s[p.t] ? { camino, h, celdas: [s[p.t]], evita: s.evita } : null;
      }
      return null;
    }
    return null;
  }
  // Cada malentendido posible: cambia una sola pieza.
  function malentendidos(pasos, lugares) {
    const out = [], pon = (i, tipo, q) => out.push({ i, tipo, pasos: pasos.map((p, k) => k === i ? { ...p, ...q } : p) });
    pasos.forEach((p, i) => {
      if (p.lado) pon(i, "lado", { lado: p.lado === "i" ? "d" : "i" });
      if (p.t === "giro") {
        const r = p.ref;
        if (r.k === "cruce") for (const n of [r.n - 1, r.n + 1]) if (n) pon(i, "cruce", { ref: { k: "cruce", n } });
        if (r.k === "luz") { pon(i, "luz", { ref: { k: "cruce", n: r.n } }); for (const n of [r.n - 1, r.n + 1]) if (n) pon(i, "cruce", { ref: { k: "luz", n } }); }
        if (r.k === "lugar") for (const l of lugares) if (l !== r.l) pon(i, "lugar", { ref: { k: "lugar", l } });
      } else if (p.t === "lado") pon(i, "cruce", { salto: p.salto ? 0 : 1 });
      else { pon(i, "relacion", { t: p.t === "junto" ? "frente" : "junto" }); for (const l of lugares) if (l !== p.l) pon(i, "lugar", { l }); }
    });
    return out;
  }
  const SALIDAS = { s: [[0, 1], (n) => [n, -1]], n: [[0, -1], (n) => [n, FILAS]], o: [[1, 0], (n) => [-1, n]], e: [[-1, 0], (n) => [CALLES, n]] };
  function mapa(r, pasos, lugares, desde) {
    const uno = (a) => a[Math.floor(r() * a.length)], lado = uno(desde), [rumbo, pone] = SALIDAS[lado], n = Math.floor(r() * (rumbo[0] ? FILAS : CALLES)), cruce = pone(n);
    const p = punto(cruce), m = { sale: { cruce, rumbo, punto: [Math.min(CX - .5, Math.max(.5, p[0])), Math.min(CY - .5, Math.max(.5, p[1]))] }, luces: new Set(), lugares: {} };
    const libres = []; for (let x = 1; x < CX - 1; x++) for (let y = 1; y < CY - 1; y++) libres.push([x, y]);
    for (const l of lugares) m.lugares[l] = libres.splice(Math.floor(r() * libres.length), 1)[0];
    for (let i = 0; i < CALLES; i++) for (let j = 0; j < FILAS; j++) if (r() < .45) m.luces.add(i + "," + j);
    return m;
  }
  // Pone el mismo lugar otra vez, donde acabaría quien entendió mal un giro, y nunca a la vista en la calle final.
  // Así, quedarse solo con «al lado de la farmacia» ya no basta. Devuelve los dos sitios que la rodean, o null si no cabe.
  function duplica(m, pasos, r) {
    const f = pasos.length - 1, l = pasos[f].l, bien = sigue(m, pasos); if (!bien) return null;
    const u = bien.camino[bien.camino.length - 1], calle = new Set(), h = bien.h;
    for (let q = cruce(u); hay(q); q = [q[0] + h[0], q[1] + h[1]]) for (const lado of ["i", "d"]) for (const x of tramo(q, h, lado)) calle.add(id(x));
    const ocupa = new Set(Object.values(m.lugares).map(id)), otros = baraja(malentendidos(pasos, []).filter((x) => x.i < f), r);
    for (const x of otros) for (const lado of baraja(["i", "d"], r)) {
      const w = sigue(m, [...x.pasos.slice(0, f), { t: "lado", salto: 0, lado }]); if (!w) continue;
      const q = cruce(w.camino[w.camino.length - 1]);
      for (const L of baraja(w.celdas, r)) {
        if (calle.has(id(L)) || ocupa.has(id(L)) || L[0] < 1 || L[1] < 1 || L[0] > CX - 2 || L[1] > CY - 2) continue;
        const s = alrededor(q, w.h, lado, L); if (!s || !s.junto || !s.frente) continue;
        if ([s.junto, s.frente].some((c) => calle.has(id(c)) || ocupa.has(id(c)))) continue;
        m.doble = { l, celda: L }; return s;
      }
    }
    return null;
  }
  // Sitios para tocar: el correcto y los que saldrían de entender mal una pieza. Nunca dos en la misma esquina. null si el mapa no sirve.
  function sitios(m, pasos, r, minimo, doble) {
    const s = sigue(m, pasos), otra = doble && duplica(m, pasos, r); if (!s || (doble && !otra)) return null;
    const lugares = new Set([...Object.values(m.lugares), ...(doble ? [m.doble.celda] : [])].map(id)), bien = s.celdas.filter((c) => !lugares.has(id(c))); if (!bien.length) return null;
    const elegida = bien[Math.floor(r() * bien.length)], no = new Set([...lugares, ...s.celdas, ...s.evita, ...(doble ? otra.evita : [])].map(id2)), esquinas = new Set([id(cruceDe(elegida))]), out = new Map(), casos = [];
    for (const x of malentendidos(pasos, Object.keys(m.lugares))) {
      const q = sigue(m, x.pasos), f = x.pasos.length - 1, l = x.pasos[f].l; if (q) { casos.push({ x, celdas: q.celdas.map(id) }); continue; }
      if (!l) continue;                                                                       // el final nombra un lugar que por ese camino no aparece
      if (x.i < f) for (const lado of ["i", "d"]) { const w = sigue(m, [...x.pasos.slice(0, f), { t: "lado", salto: 0, lado }]); if (w) casos.push({ x, celdas: w.celdas.map(id) }); }
      else if (x.tipo === "lugar") { const [a, b] = m.lugares[l]; casos.push({ x, celdas: [[a ^ 1, b], [a, b ^ 1]].map(id) }); }
    }
    // Los dos lugares iguales llevan los mismos dos sitios alrededor: si uno tuviera menos, el mapa daría la respuesta.
    if (doble) {
      const u = pasos.length - 1, opuesto = casos.find(({ x }) => x.i === u && x.tipo === "relacion"), c = opuesto && opuesto.celdas[0];
      for (const [k, de] of [[c, null], [id(otra.junto), "junto"], [id(otra.frente), "frente"]]) {
        const xy = k && k.split(",").map(Number); if (!xy || no.has(k) || esquinas.has(id(cruceDe(xy)))) return null;
        esquinas.add(id(cruceDe(xy))); out.set(k, { celda: xy, por: [], ...(de ? { doble: true } : {}) });
      }
    }
    // Primero las confusiones de una pieza oída; las de lugar rellenan.
    for (const { x, celdas } of baraja(casos, r).sort((a, b) => (a.x.tipo === "lugar") - (b.x.tipo === "lugar"))) {
      if (out.size >= 7 || celdas.some((c) => out.has(c))) continue;
      const c = celdas.find((c) => !no.has(c) && !esquinas.has(id(cruceDe(c.split(",").map(Number))))); if (!c) continue;
      esquinas.add(id(cruceDe(c.split(",").map(Number)))); out.set(c, { celda: c.split(",").map(Number), por: [] });
    }
    if (out.size < minimo) return null;
    for (const { x, celdas } of casos) for (const c of celdas) if (out.has(c)) out.get(c).por.push(x);
    const h = s.h, u = s.camino[s.camino.length - 1], centro = [elegida[0] + .5, elegida[1] + .5], fin = h[0] ? [centro[0], u[1]] : [u[0], centro[1]];
    return { camino: [...s.camino, fin, centro], lista: baraja([{ celda: elegida, bien: true, por: [] }, ...out.values()], r) };
  }
  const id2 = (c) => typeof c === "string" ? c : id(c);
  const baraja = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pant = ([x, y]) => ({ x: x / 2, y: (CY - y) / 2 });                               // a cuadras, con la y hacia abajo como en pantalla
  const medio = ([x, y]) => pant([x + .5, y + .5]), ORDINAL = ["primera", "segunda", "tercera", "cuarta", "quinta"];
  const donde = ([x, y]) => ORDINAL[y >> 1] + " cuadra desde abajo, " + ORDINAL[x >> 1] + " desde la izquierda, esquina " + (y & 1 ? "de arriba" : "de abajo") + " a la " + (x & 1 ? "derecha" : "izquierda");
  // Qué pieza se oyó mal si toca ese sitio: solo cuando hay una única explicación.
  function falla(por, piezas) {
    const c = [...new Set(por.map((x) => x.i + ":" + x.tipo))]; if (c.length !== 1) return null;
    const { i, tipo } = por[0], p = piezas.filter((q) => q.paso)[i], busca = { lado: /^[左右]/, cruce: /^(第|过|路口)/, luz: /^红绿灯/, relacion: /^(旁边|对面)/, lugar: null }[tipo];
    return { clave: "ruta:" + tipo, pieza: p.id, palabra: p.palabras.find((k) => busca ? busca.test(k) : RUTAS.lugares[k.split("|")[0]]) || null };
  }
  function presenta(clave, nivel, voz, piezas, m, s) {
    let paso = 0; const giros = piezas.filter((p) => p.paso);
    const suena = piezas.map((p, i) => ({ id: p.id, clase: p.clase, valor: p.paso || null, paso: p.paso ? paso++ : null, palabras: p.palabras, hanzi: p.hanzi, pinyin: p.pinyin, es: p.es, audio: "ruta:" + voz + ":" + p.id, dura: (RUTAS.dur[voz] || {})[p.id] || 0, pausa: i < piezas.length - 1 ? RUTAS.pausa : 0 }));
    const lista = s.lista.map((x, i) => ({ id: "s" + (i + 1), ...medio(x.celda), es: donde(x.celda), bien: !!x.bien, falla: x.bien ? null : falla(x.por, piezas), ...(x.doble ? { doble: true } : {}) }));
    // Dónde se separó de la ruta: el cruce de la pieza que no encaja. Junto al lugar repetido no se sabe si oyó mal un giro o no lo siguió: se señala, pero no se anota como confusión.
    for (const o of lista) if (o.falla) {
      const i = giros.findIndex((p) => p.id === o.falla.pieza); o.desvio = i < 0 ? null : pant(s.camino[Math.min(i + 1, s.camino.length - 2)]);
      if (o.doble) o.falla = { ...o.falla, clave: null, palabra: null };
    }
    return {
      id: clave, nivel, voz, piezas: suena, dura: suena.reduce((t, p) => t + p.dura + p.pausa, 0), respuesta: lista.find((x) => x.bien).id, opciones: lista, camino: s.camino.map(pant),
      mapa: { ancho: CX / 2, alto: CY / 2, callesX: [1, 2, 3], callesY: [1, 2, 3, 4], sale: { ...pant(m.sale.punto), rumbo: { "0,1": 0, "1,0": 90, "0,-1": 180, "-1,0": 270 }[id(m.sale.rumbo)] },
        semaforos: [...m.luces].map((k) => pant(punto(k.split(",").map(Number)))), lugares: Object.keys(m.lugares).flatMap((l) => estan(m, l).map((c) => ({ hanzi: l, pinyin: RUTAS.lugares[l].pinyin, es: RUTAS.lugares[l].es, emoji: RUTAS.lugares[l].emoji, ...medio(c) }))) }
    };
  }
  const lugaresDe = (pasos) => [...new Set(pasos.map((p) => p.l || p.ref && p.ref.l).filter(Boolean))], porId = () => porId.m || (porId.m = new Map(RUTAS.piezas.map((p) => [p.id, p])));
  const nombraLugar = (piezas) => { const f = piezas.filter((p) => p.paso).pop(); return !!(f && f.paso.l); };
  function encaja(clave, nivel, voz, piezas, lugares, r, vueltas, doble) {
    const pasos = piezas.map((p) => p.paso).filter(Boolean);
    for (let k = 0; k < vueltas; k++) { const m = mapa(r, pasos, lugares, nivel < 3 ? ["s"] : ["s", "n", "o", "e"]), s = sitios(m, pasos, r, nivel === 1 ? 3 : 4, doble); if (s) return presenta(clave, nivel, voz, piezas, m, s); }
    return null;
  }
  // Rehace una ruta desde su id, igual hasta el último dato.
  function repetir(clave) {
    if (/^examen/.test(clave)) return examen(+clave.slice(6));
    const [, nivel, semilla, voz, ps, ls, dos] = clave.split("~"), piezas = ps.split(".").map((k) => porId().get(k)), todos = Object.keys(RUTAS.lugares);
    return piezas.every(Boolean) ? encaja(clave, +nivel, voz, piezas, ls.split(".").map((i) => todos[i]), azar(+semilla), 400, dos === "2") : null;
  }
  // Escoge las piezas de un nivel; las que prueban `pieza` (ruta:lado, ruta:cruce…) pesan el triple.
  function arma(r, nivel, puede, pieza) {
    const P = RUTAS.piezas.filter((p) => p.nivel <= nivel && puede(p)), uno = (clase) => {
      const a = P.filter((p) => p.clase === clase), peso = a.map((p) => (pieza && (p.prueba || []).includes(pieza.replace("ruta:", "")) ? 3 : 1) * (p.nivel === nivel ? 2 : 1) * ((p.prueba || []).includes("lugar") ? .4 : 1)); let q = r() * peso.reduce((s, x) => s + x, 0);
      return a.find((_, i) => (q -= peso[i]) < 0) || a[a.length - 1];
    };
    const ps = [r() < .6 && uno("abre"), uno("giro1") || null, nivel === 3 && r() < .8 && uno("giro2"), uno("final") || null, nivel === 3 && r() < .6 && uno("cierra")].filter((p) => p !== false && p !== undefined);
    // «No está lejos» al empezar no va con otra distancia al cerrar: se contradicen o se repiten.
    return ps.some((p) => p && p.id === "a3") ? ps.filter((p) => !(p && /^z[123]$/.test(p.id))) : ps;
  }
  // conocida(«hanzi|pinyin»): si la persona ya empezó a oír esa palabra. evita: ids recientes; no vuelve esa combinación, ni con otra voz. null si no hay con qué.
  // doble: si la ruta termina en «al lado de» o «enfrente de», ese lugar sale dos veces en el mapa.
  function generar({ nivel = 1, semilla = Math.floor(Math.random() * 2 ** 31), pieza = null, voz = null, evita = [], conocida = () => true, doble = false } = {}) {
    const ya = new Set(evita.map((k) => k.split("~")[4])), r = azar(semilla), todos = Object.keys(RUTAS.lugares), sabe = todos.filter((l) => !RUTAS.lugares[l].examen && conocida(RUTAS.lugares[l].id));
    for (let t = 0; t < 300; t++) {
      const piezas = arma(r, nivel, (p) => p.palabras.every(conocida), pieza); if (piezas.includes(null)) return null;
      const ps = piezas.map((p) => p.id).join("."); if (ya.has(ps)) continue;
      const nombra = piezas.map((p) => p.paso).filter(Boolean).map((p) => p.l || p.ref && p.ref.l).filter(Boolean); if (new Set(nombra).size < nombra.length) continue;
      const lugares = [...nombra, ...baraja(sabe.filter((l) => !nombra.includes(l)), r).slice(0, Math.max(0, 5 - nombra.length))], v = voz || RUTAS.voces[Math.floor(r() * RUTAS.voces.length)].id;
      const q = repetir(["o", nivel, Math.floor(r() * 2 ** 31), v, ps, lugares.map((l) => todos.indexOf(l)).join("."), ...(doble && nombraLugar(piezas) ? ["2"] : [])].join("~")); if (q) return q;
    }
    return null;
  }
  // Las reservadas: frases enteras, con lugares y giros que la práctica no usa. Siempre el mismo mapa. Su id empieza por «examen»; el de práctica, por «o~».
  function examen(n) {
    const e = RUTAS.examen[n]; if (!e) return null;
    const r = azar(7919 * (n + 1)), usa = lugaresDe(e.pasos), otros = Object.keys(RUTAS.lugares).filter((l) => RUTAS.lugares[l].examen && !usa.includes(l)), lugares = [...usa, ...otros].slice(0, 5);
    for (let k = 0; k < 20000; k++) {
      const m = mapa(r, e.pasos, lugares, e.nivel < 3 ? ["s"] : ["s", "n", "o", "e"]), s = sitios(m, e.pasos, r, 3); if (!s) continue;
      const q = presenta("examen" + n, e.nivel, e.voz, [{ id: e.id, clase: "examen", palabras: [], hanzi: e.hanzi, pinyin: e.pinyin, es: e.es }], m, { ...s, lista: s.lista.map((x) => ({ ...x, por: [] })) });
      return { ...q, opciones: q.opciones.map((o, i) => ({ ...o, falla: o.bien || new Set(s.lista[i].por.map((x) => x.i + x.tipo)).size !== 1 ? null : { clave: "ruta:" + s.lista[i].por[0].tipo, pieza: e.id, palabra: null } })) };
    }
    return null;
  }
  // Palabras del mazo («hanzi|pinyin») cuya escucha debe estar empezada para abrir el nivel. De los lugares bastan tres.
  function usa(nivel) {
    const es = (k) => RUTAS.lugares[k.split("|")[0]], t = [...new Set(RUTAS.piezas.filter((p) => p.nivel <= nivel).flatMap((p) => p.palabras))];
    return [...t.filter((k) => !es(k)), ...t.filter(es).slice(0, 3)];
  }
  // Si están los audios de una voz (o de todas) en el índice de voces.json.
  const tieneVoz = (indice, voz) => RUTAS.voces.filter((v) => !voz || v.id === voz).every((v) => RUTAS.piezas.every((p) => indice["ruta:" + v.id + ":" + p.id]));
  return { generar, repetir, examen, cuantasExamen: () => RUTAS.examen.length, usa, tieneVoz, voces: () => RUTAS.voces };
})();
