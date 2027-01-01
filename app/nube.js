// Copia del progreso en la nube: el almacén propio del artefacto, en el rincón privado de la cuenta (data/users/<cuenta>/).
// La página funciona igual sin conexión o sin nube: aquí solo se sube y se baja lo que ya está guardado en el dispositivo.
// Va el progreso y el diario de intentos. No va ni audio (la página no lo guarda) ni la altura de la voz medida para ajustar el juez; sí qué sonidos salieron bien o mal.
//
// Cómo queda guardado: el progreso se parte en grupos; cada grupo comprimido es un texto con nombre propio (su huella), que no se reescribe nunca.
// El documento «actual» dice qué textos forman la última copia y se escribe al final: una subida a medias no daña la anterior. «ayer» es la última de un día previo, o la que había antes de borrar o restaurar.
// Entre dispositivos: antes de subir se mira si otro subió algo. Si solo cambió uno, manda ese; si cambiaron los dos, se unen y no se pierden respuestas.
// Un teléfono puede dormirse a mitad de una subida y despertar cuando otro ya subió. Por eso el turno se renueva mientras se sube y «actual» se relee justo antes de escribirlo:
// si cambió, se empieza de nuevo. Y como la nube no permite escribir con condición, cada copia lleva «padres», las revisiones de las que desciende: si la de aquí no está entre ellas, se une en vez de reemplazar.
// «aparte» es la copia que había antes de empezar de cero: se conserva 30 días y no la pisa una más pequeña.
"use strict";
const Nube = (() => {
  const N = Nucleo, ENLACE = N.CLAVE + "-nube", TROZO = 180000;    // un documento admite 256 KB
  const ESPERA = 10 * 60000, OTRA_VEZ = 4 * 60000, CALMA = 20000; // mientras se practica, como mucho una subida cada diez minutos (D83: escribir en la base es lo que más cuesta). Si una falla, se reintenta a los cuatro
  const SOLO_AQUI = ["centroVoz", "juezListo", "juez"];                    // ajustes que no salen del dispositivo
  let casa = null, estado = "buscando", detalle = "", andando = null, reloj = 0, ultima = 0, actual = null, ayer = null, aparte = null, turnoDe = 0;
  const oyentes = [];
  const fijar = (s, d = "") => { estado = s; detalle = d; oyentes.forEach((f) => f()); };
  // enlace: { nube: revisión de la copia de la que desciende lo de aquí, local: revisión del guardado al sincronizar, manda: la persona borró o restauró a propósito, borro: y fue para empezar de cero,
  //   base: el último borrado o restaurado que ya conoce, hasta: cuándo se sincronizó (lo practicado después aún no subió), entera: 1 si ya subió una copia completa con esta versión, apagada }
  // yo: nombre al azar de este dispositivo, para el turno de escritura.
  let enlace = {};
  const leerEnlace = () => { try { enlace = JSON.parse(localStorage.getItem(ENLACE)) || {}; } catch (x) {} };
  leerEnlace();
  const enlazar = (o) => { enlace = { ...enlace, ...o }; try { localStorage.setItem(ENLACE, JSON.stringify(enlace)); } catch (x) {} };

  // ---------- Textos ----------
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const huella = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))).slice(0, 32);
  const aTexto = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const aBytes = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const porTubo = async (bytes, tubo) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(tubo)).arrayBuffer());
  const comprimir = async (t) => aTexto(await porTubo(new TextEncoder().encode(t), new CompressionStream("gzip")));
  const expandir = async (t) => new TextDecoder().decode(await porTubo(aBytes(t), new DecompressionStream("gzip")));

  // ---------- Partir y juntar ----------
  function grupos(e) {
    const { palabras, cartas, registro, cola, sesiones, historias, ajustes, ...resto } = e, aj = { ...ajustes }, out = [];
    for (const k of SOLO_AQUI) delete aj[k];
    const poner = (g, v) => out.push([g, JSON.stringify(v)]), ids = Object.keys(palabras);
    const cuando = { ...resto.cuando }; for (const k of SOLO_AQUI) delete cuando[k];
    poner("cab", { ...resto, cuando, ajustes: aj }); poner("cola", cola); poner("sesiones", sesiones || []); poner("historias", historias || []); poner("cartas", cartas);
    for (let i = 0; i < ids.length; i += 1000) poner("p" + i / 1000, Object.fromEntries(ids.slice(i, i + 1000).map((k) => [k, palabras[k]])));
    for (let i = 0; i < registro.length; i += 5000) poner("r" + i / 5000, registro.slice(i, i + 5000));
    return out;
  }
  function juntar(m) {
    const serie = (l) => { const out = []; for (let i = 0; m[l + i] !== undefined; i++) out.push(JSON.parse(m[l + i])); return out; };
    return { ...JSON.parse(m.cab), cola: JSON.parse(m.cola), sesiones: JSON.parse(m.sesiones), historias: JSON.parse(m.historias || "[]"), cartas: JSON.parse(m.cartas), palabras: Object.assign({}, ...serie("p")), registro: serie("r").flat() };
  }

  // ---------- Unir dos progresos que avanzaron por separado ----------
  // Cada tarjeta queda como la dejó su repaso más reciente y no se pierde ninguna respuesta. En cada ajuste y en cada palabra manda el cambio más reciente;
  // lo que no lleva hora, y el orden de la fila, van con el que practicó de último. Un fallo que el otro dispositivo no conocía no lo tapa un acierto posterior.
  function unir(a, b) {
    const fin = (s) => { const r = s.registro[s.registro.length - 1]; return r ? r[0] : 0; }, [n, v] = fin(b) > fin(a) ? [b, a] : [a, b];
    const s = { ...v, ...n }, max = (x, y) => { const o = { ...x }; for (const k in y) o[k] = o[k] ? o[k].map((c, i) => Math.max(c, y[k][i] || 0)) : y[k]; return o; };
    // Dos frases propias distintas pueden llevar el mismo número si se crearon en dispositivos distintos: la otra recibe uno nuevo.
    const nombre = {}; let libre = 1 + Math.max(0, ...[...n.propias, ...v.propias].map((p) => +p.id.slice(1) || 0));
    s.propias = [...n.propias];
    for (const p of v.propias) { const igual = n.propias.find((q) => q.zh === p.zh); if (igual) { nombre[p.id] = igual.id; continue; } const id = n.propias.some((q) => q.id === p.id) ? "x" + libre++ : p.id; nombre[p.id] = id; s.propias.push({ ...p, id }); }
    const clave = (k) => k[0] === "x" && k[1] === "~" ? "x~" + (nombre[k.slice(2)] || k.slice(2)) : k;
    s.palabras = { ...n.palabras };
    for (const [k, w] of Object.entries(v.palabras)) { const o = s.palabras[k], gana = o && (w.t || 0) > (o.t || 0), m = gana ? w : o; s.palabras[k] = !o ? w : { ...m, ...(m.nivel || !w.nivel ? {} : { nivel: w.nivel }), ...(m.hecha || o.hecha || w.hecha ? { hecha: true } : {}), ...(m.completa || o.completa || w.completa ? { completa: true } : {}), ...(o.mia || w.mia ? { mia: true } : {}) }; }
    const esta = new Set(n.cola), faltan = v.cola.filter((i) => !esta.has(i)), mia = (i) => v.palabras[i] && v.palabras[i].mia;
    s.cola = [...faltan.filter(mia), ...n.cola, ...faltan.filter((i) => !mia(i))];
    s.ajustes = { ...v.ajustes, ...n.ajustes }; s.cuando = { ...v.cuando, ...n.cuando };
    for (const [k, t] of Object.entries(v.cuando || {})) if (t > ((n.cuando || {})[k] || 0)) { s.ajustes[k] = v.ajustes[k]; s.cuando[k] = t; }
    // Fallos de un lado que el otro no tiene. Lo más viejo que el registro del otro no cuenta: allí pudo recortarse.
    const falta = (x, y, cl) => { const hay = new Set(y.registro.map((r) => r[0] + r[1])), desde = y.registro.length ? y.registro[0][0] : 0, out = new Map(); for (const r of x.registro) if (r[2] === 1 && r[0] >= desde) { const k = cl(r[1]); if (!hay.has(r[0] + k)) out.set(k, r[0]); } return out; };
    const deV = falta(v, n, clave), deN = falta(n, { registro: v.registro.map((r) => [r[0], clave(r[1])]) }, (k) => k);
    // La tarjeta conserva la fecha del último repaso, pero con la memoria que dejó el fallo; si el fallo quedó en duda, el acierto posterior la resuelve. Las escrituras seguidas sin pistas (z) se cuentan desde el fallo.
    const bajar = (m0, c) => { const m = m0.z > 1 && c.z !== undefined ? { ...m0, z: Math.min(m0.z, c.z + 1) } : m0; return c.q || c.s >= m.s ? m : { ...m, s: c.s, d: Math.max(m.d, c.d), l: Math.max(m.l, c.l), i: Math.min(m.i, c.i), due: Math.min(m.due, m.u + c.i * 86400000) }; };
    // De una palabra manda el lado que la cambió después: no vuelven la tarjeta de un uso que quitó ni lo declarado que corrigió.
    const sobra = (k, c, x, y) => { const [d, i, u] = k.split("~"), w = "sep".includes(d) && x.palabras[i], o = w && y.palabras[i]; return !!w && !!o && !y.cartas[k] && (o.t || 0) > (w.t || 0) && c.u < o.t && (c.v === N.CONFIRMAR || (d === "s" && !o.usos.some((z) => z.n === +u))); };
    s.cartas = {}; for (const [k, c] of Object.entries(n.cartas)) if (!sobra(k, c, n, v)) s.cartas[k] = c;
    for (const [k0, c] of Object.entries(v.cartas)) {
      const k = clave(k0), m = s.cartas[k]; if (!m) { if (!sobra(k, c, v, n)) s.cartas[k] = c; continue; }
      const otra = c.u > m.u || (c.u === m.u && c.r > m.r), [gana, pierde, fallo] = otra ? [c, m, deN.get(k)] : [m, c, deV.get(k)];
      s.cartas[k] = fallo && fallo < gana.u ? bajar(gana, pierde) : gana;
    }
    // Lo quitado en un dispositivo no vuelve por el otro, salvo que allí se haya añadido o repasado después.
    s.quitadas = { ...v.quitadas }; for (const [k, t] of Object.entries(n.quitadas || {})) s.quitadas[k] = Math.max(t, s.quitadas[k] || 0);
    const repasada = {}; for (const k in s.cartas) if ("sep".includes(k[0])) { const i = k.split("~")[1]; repasada[i] = Math.max(repasada[i] || 0, s.cartas[k].u); }
    s.propias = s.propias.filter((p) => { const t = s.quitadas["x:" + p.zh]; if (!t) return true; if ((p.t || 0) > t || ((s.cartas["x~" + p.id] || {}).u || 0) > t) { delete s.quitadas["x:" + p.zh]; return true; } delete s.cartas["x~" + p.id]; return false; });
    const van = []; for (const [k, t] of Object.entries(s.quitadas)) if (!s.palabras[k]) continue; else if ((s.palabras[k].t || 0) > t || (repasada[k] || 0) > t) delete s.quitadas[k]; else van.push(k);
    const vistas = new Set(n.registro.map((r) => r[0] + r[1])), otras = v.registro.map((r) => [r[0], clave(r[1]), ...r.slice(2)]).filter((r) => !vistas.has(r[0] + r[1]));
    s.registro = otras.length ? [...n.registro, ...otras].sort((x, y) => x[0] - y[0]).slice(-30000) : n.registro;
    const ses = new Map([...(v.sesiones || []), ...(n.sesiones || [])].map((x) => [x[0], x])); s.sesiones = [...ses.values()].sort((x, y) => x[0] - y[0]);
    if (n.ruido && v.ruido && v.ruido.t > n.ruido.t) s.ruido = v.ruido;
    if (n.linea || v.linea) { s.linea = { ...v.linea }; for (const [k, t] of Object.entries(n.linea || {})) s.linea[k] = Math.min(t, s.linea[k] || t); }
    // Historias: todas las de los dos, menos las quitadas; leída en uno vale para ambos.
    const his = new Map((v.historias || []).map((h) => [h.id, h])); for (const h of n.historias || []) his.set(h.id, { ...h, leida: Math.max(h.leida || 0, (his.get(h.id) || {}).leida || 0) });
    s.historias = [...his.values()].filter((h) => !s.quitadas["h:" + h.id]).sort((x, y) => y.t - x.t);
    s.piezas = max(n.piezas, v.piezas); s.sonidos = max(n.sonidos, v.sonidos);
    // Lo traído a hoy sigue para hoy, salvo que ya se haya respondido en el otro.
    s.traer = { ...v.traer, ...n.traer }; for (const [k, t] of Object.entries(s.traer)) { const c = s.cartas[k]; if (c && c.u >= t) delete s.traer[k]; else if (c && c.due > t) s.cartas[k] = { ...c, due: t }; }
    // Dudas del juez: la cuenta más larga, y ninguna que el otro ya haya resuelto (la respondió después de esa cita, o la tenía y la quitó al decidir).
    if (n.dudas || v.dudas) { s.dudas = {}; for (const [x, y] of [[n, v], [v, n]]) for (const [k, d] of Object.entries(x.dudas || {})) { const o = (y.dudas || {})[k], cx = x.cartas[k], cy = y.cartas[k]; if (o ? !s.dudas[k] || d[0] > s.dudas[k][0] || (d[0] === s.dudas[k][0] && d[1] > s.dudas[k][1]) : !(cy && cy.u > (cx ? cx.u : 0))) s.dudas[k] = d; } }
    s.respaldo = Math.max(n.respaldo || 0, v.respaldo || 0);
    if (n.cruces || v.cruces) { s.cruces = { ...n.cruces }; for (const [k, c] of Object.entries(v.cruces || {})) { const o = s.cruces[k]; if (!o || (c.v || 0) > (o.v || 0)) s.cruces[k] = c; } }
    // La primera lección: terminada en cualquiera de los dos, terminada.
    if (v.primeros && (!n.primeros || !!v.primeros.hecho > !!n.primeros.hecho || (!!v.primeros.hecho === !!n.primeros.hecho && v.primeros.t > n.primeros.t))) s.primeros = v.primeros;
    if (v.muneco && v.muneco.t > ((n.muneco || {}).t || 0)) s.muneco = v.muneco;
    if (v.nombre && v.nombre.t > ((n.nombre || {}).t || 0)) s.nombre = v.nombre;
    if (v.metas && v.metas.t > ((n.metas || {}).t || 0)) s.metas = v.metas;
    // Lo que quizá ya sabía: manda el examen más reciente; lo que cualquiera de los dos ya preguntó no se repite.
    if (n.sabidas && v.sabidas && n.sabidas.t === v.sabidas.t) {
      const [x, y] = [n.sabidas, v.sabidas], p = {}, h = {}; for (const k in x.p) if (y.p[k]) p[k] = x.p[k]; for (const k in p) if (x.h[k] || y.h[k]) h[k] = x.h[k] || y.h[k];
      s.sabidas = { ...x, p, h, n: { ...y.n, ...x.n }, tr: x.tr.map((a, i) => (y.tr[i][1] > a[1] ? y.tr[i] : a)), si: Math.max(x.si, y.si), no: Math.max(x.no, y.no) };
    } else if (v.sabidas && (!n.sabidas || v.sabidas.t > n.sabidas.t)) s.sabidas = v.sabidas;
    // Examen de nivel: uno terminado vale más que uno a medias; entre iguales, el más reciente.
    if (v.examen && (!n.examen || !!v.examen.hecho > !!n.examen.hecho || (!!v.examen.hecho === !!n.examen.hecho && v.examen.t > n.examen.t))) s.examen = v.examen;
    // «Nuevo» (metas.js) solo si lo es en todo aparato con práctica: unir un teléfono recién estrenado no le cambia el orden a quien ya estudiaba.
    if (n.examen || v.examen) { const con = [n, v].filter((x) => x.registro.length), es = (con.length ? con : [n, v].filter((x) => x.examen)).every((x) => x.examen && x.examen.nuevo), x = { ...(s.examen || n.examen) }; delete x.nuevo; s.examen = es ? { ...x, nuevo: true } : x; }
    s.clas = { ...v.clas };
    for (const [k, c] of Object.entries(n.clas)) { const o = s.clas[k] || {}; s.clas[k] = { ...o, ...c, ...(o.prueba && (!c.prueba || o.prueba[0] > c.prueba[0]) ? { prueba: o.prueba } : {}) }; }
    if (n.hoy && v.hoy && n.hoy.dia === v.hoy.dia) {
      const c = { ...v.hoy.c }; for (const [k, x] of Object.entries(n.hoy.c)) if (!c[k] || x[1] >= c[k][1]) c[k] = x;
      s.hoy = { ...v.hoy, ...n.hoy, n: Math.max(n.hoy.n, v.hoy.n), c, sin: { ...v.hoy.sin, ...n.hoy.sin } };
    } else if (v.hoy && (!n.hoy || v.hoy.dia > n.hoy.dia)) s.hoy = v.hoy;
    if (n.abre && v.abre && n.abre.dia === v.abre.dia) { s.abre = { ...v.abre, ...n.abre }; for (const k in v.abre) if (k !== "dia") s.abre[k] = Math.max(n.abre[k] || 0, v.abre[k]); }
    for (const k of ["sembrado", "empalmado"]) if (n[k] || v[k]) s[k] = Math.max(+n[k] || 0, +v[k] || 0);
    if (n.niveles || v.niveles) s.niveles = Math.min(+n.niveles || 0, +v.niveles || 0); // el menor: lo que traiga la copia vieja se pone al día al leerla
    // Los valores de memoria personal: los que salieron de más repasos. Se vuelven a ajustar solos con el diario ya unido.
    if (n.memoria && v.memoria) s.memoria = (v.memoria.vistas || 0) > (n.memoria.vistas || 0) ? v.memoria : n.memoria;
    if (s.memoria && s.memoria.dims) s.memoria = { ...s.memoria, unida: 1 };
    // Causas: manda la que se miró después; las superadas, de los dos.
    // Que el otro no la tenga abierta no la cierra: solo la cierra haberla superado después.
    const abierta = (a, b) => { const x = a.abierta, y = b.abierta; if (!y || a.pasadas.some((p) => p.causa === y.causa && p.hasta >= y.desde)) return x; if (!x) return y; return x.causa === y.causa ? { ...x, desde: Math.min(x.desde, y.desde), hechas: Math.max(x.hechas || 0, y.hechas || 0) } : x; };
    if (n.causas && v.causas) { const [a, b] = n.causas.dia >= v.causas.dia ? [n.causas, v.causas] : [v.causas, n.causas]; s.causas = { ...a, abierta: abierta(a, b), pasadas: [...new Map([...b.pasadas, ...a.pasadas].map((p) => [p.causa + p.hasta, p])).values()].sort((p, q) => p.hasta - q.hasta) }; }
    // Habilidades: las últimas de los dos por fecha, el nivel ya pasado en cualquiera y el examen completo.
    for (const campo of ["rutas", "numeros"]) if (n[campo] && v[campo]) {
      const a = n[campo], c = v[campo], junta = (x, y) => [...new Map([...(x || []), ...(y || [])].map((z) => [z[0], z])).values()].sort((x, y) => x[0] - y[0]).slice(-10), u = {}, pasado = { ...c.pasado };
      for (const k of new Set([...Object.keys(a.u), ...Object.keys(c.u)])) u[k] = junta(a.u[k], c.u[k]);
      for (const [k, t] of Object.entries(a.pasado)) pasado[k] = Math.min(t, pasado[k] || t);
      const dias = { ...c.dias }; for (const [k, xs] of Object.entries(a.dias || {})) dias[k] = [...new Set([...(dias[k] || []), ...xs])].sort().slice(-3);
      s[campo] = { u, pasado, dias, n: Math.max(a.n, c.n), ids: [...new Set([...c.ids, ...a.ids])].slice(campo === "rutas" ? -60 : -600), examen: { ...a.examen, ...c.examen } };
    }
    // Carteles: de cada letrero, lo que se respondió después.
    if (n.carteles && v.carteles) { s.carteles = { ...v.carteles }; for (const [h, x] of Object.entries(n.carteles)) if (!s.carteles[h] || x[2] >= s.carteles[h][2]) s.carteles[h] = x; }
    if (van.length) N.podar(s, van);
    return s;
  }

  // ---------- Leer y escribir en la nube ----------
  const plazo = (p, ms = 20000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("sin respuesta")), ms))]);
  async function pedir(f) { // una falla pasajera se reintenta una vez
    try { return await plazo(f()); } catch (x) { if (x && x.code && x.code !== "unavailable") throw x; await new Promise((si) => setTimeout(si, 800 + Math.random() * 1200)); return plazo(f()); }
  }
  const doc = (id) => casa.doc(id);
  async function leer(id) {
    const s = await pedir(() => doc(id).get());
    // Una lectura sin confirmar puede ser vieja o decir que no hay nada: con ella no se decide qué pisar. Los textos llevan su huella en el nombre y no cambian.
    if (s.metadata && s.metadata.fromCache && !(s.exists && id.startsWith("t-"))) throw new Error("sin confirmar");
    return s.exists ? s.data() : null;
  }
  const copia = async (id) => { const m = await leer(id); return m && Array.isArray(m.partes) ? m : null; };
  const nombres = (m) => m ? m.partes.flatMap((p) => Array.from({ length: p.n }, (_, i) => "t-" + p.h + "-" + i)) : [];
  async function bajar(m) {
    const textos = {};
    await Promise.all(m.partes.map(async (p) => {
      const xs = await Promise.all(Array.from({ length: p.n }, (_, i) => leer("t-" + p.h + "-" + i)));
      if (xs.some((x) => !x || typeof x.d !== "string")) throw new Error("copia incompleta");
      const t = xs.map((x) => x.d).join(""), claro = p.z ? await expandir(t) : t;
      if (await huella(claro) !== p.h) throw new Error("copia dañada");
      textos[p.g] = claro;
    }));
    return juntar(textos);
  }
  // El turno dura un minuto. Se renueva mientras se trabaja; si ya lo tiene otro, o si alguien subió entretanto, lo empezado aquí no vale.
  const CAMBIO = "cambio", cambio = () => Object.assign(new Error("otro dispositivo guardó mientras tanto"), { code: CAMBIO });
  async function pedirTurno() { const t = await pedir(() => doc("turno").acquire({ holder: enlace.yo, ttlMs: 60000 })); if (t.acquired) turnoDe = Date.now(); return t.acquired; }
  async function renovar(ms = 20000) { if (Date.now() - turnoDe > ms && !await pedirTurno()) throw cambio(); }
  const rev = (m) => (m ? m.rev : 0);
  // Lo que había antes de empezar de cero o de restaurar deja de estar en la nube a los 30 días, aunque nadie practique y no haya nada nuevo que subir.
  const vencido = (t, ahora = Date.now()) => !!t && ahora - t >= 30 * DIA, sobraAyer = (m) => !!ayer && !!m && vencido(m.base) && ayer.t < m.base;
  async function subir(antes) {
    Almacen.volcar();
    const hasta = Date.now(), manda = enlace.manda, borro = manda && enlace.borro, desciende = enlace.nube, entera = !enlace.entera, local = Almacen.rev, e = N.e, gs = grupos(e), datos = { filas: e.registro.length, cartas: Object.keys(e.cartas).length, palabras: Object.keys(e.palabras).length };
    const seguro = Almacen.asentado(), previas = entera ? [] : [aparte, ayer, antes], hay = new Set(previas.flatMap(nombres)), partes = [], ya = new Map(previas.flatMap((m) => m ? m.partes : []).map((p) => [p.h, p]));
    for (const [g, texto] of gs) {
      const h = await huella(texto), previa = ya.get(h);
      if (previa) { partes.push({ ...previa, g }); continue; }
      const z = typeof CompressionStream === "undefined" ? 0 : 1, t = z ? await comprimir(texto) : texto, n = Math.ceil(t.length / TROZO);
      for (let i = 0; i < n; i++) if (!hay.has("t-" + h + "-" + i)) await renovar(), await pedir(() => doc("t-" + h + "-" + i).set({ d: t.slice(i * TROZO, (i + 1) * TROZO) }));
      partes.push({ g, h, n, z });
    }
    const ahora = Date.now(), m = { v: 1, rev: Math.max(ahora, antes ? antes.rev + 1 : 0), t: ahora, dia: diaEstudio(ahora), partes, ...datos };
    m.padres = [...new Set([rev(antes), ...((antes && antes.padres) || []), desciende])].filter(Boolean).slice(0, 80);
    m.base = manda ? ahora : (antes && antes.base) || 0; m.cero = manda ? !!borro : !!(antes && antes.cero); // base: el último cambio a propósito, y si fue empezar de cero
    const guardada = antes && (antes.dia !== m.dia || manda) && (antes.filas || !ayer) ? antes : sobraAyer(antes) && !manda ? null : ayer; // borrar o restaurar también deja la anterior a mano; una vacía no la pisa
    const vale = aparte && !vencido(aparte.apartada, ahora) ? aparte : null, otra = borro && antes && antes.filas && (!vale || antes.filas >= vale.filas) ? { ...antes, apartada: ahora } : vale;
    // Último momento: que el turno siga siendo de aquí y que nadie haya subido desde que se miró.
    await renovar(0);
    { const [a, y] = await Promise.all(["actual", "ayer"].map(copia)); if (rev(a) !== rev(antes) || rev(y) !== rev(ayer)) throw cambio(); }
    const deUna = async (id, v) => { if (Date.now() - turnoDe > 30000) throw cambio(); await pedir(() => (v ? doc(id).set(v) : doc(id).delete())); }; // si el dispositivo se durmió aquí en medio, se empieza de nuevo
    if (otra !== aparte) await deUna("aparte", otra);
    if (guardada !== ayer) await deUna("ayer", guardada);
    await deUna("actual", m);
    // Recién ahora sobran los textos que ninguna copia usa. Se quitan solo con el turno en la mano: otro podría estar usándolos de nuevo.
    const usa = new Set([m, guardada, otra].flatMap(nombres)), sobra = [...new Set([antes, ayer, aparte].flatMap(nombres))].filter((x) => !usa.has(x));
    actual = m; ayer = guardada; aparte = otra;
    // «Ya lo tengo» se anota cuando el dispositivo confirma que guardó. Si no pudo, la próxima vez se une con la nube en vez de pisarla.
    enlazar({ ...(await seguro ? { nube: m.rev, local } : { local: -1 }), base: m.base, hasta, entera: 1, ...(enlace.manda === manda ? { manda: false, borro: false } : {}) }); // si borró o restauró mientras subía, eso queda por subir
    try { for (const x of sobra) { await renovar(); await pedir(() => doc(x).delete()).catch(() => {}); } } catch (x) { if (!x || x.code !== CAMBIO) throw x; }
  }
  // Lo que baja se revisa como cualquier copia; lo de la voz de este dispositivo se queda como estaba.
  async function poner(s, m, unido, borrado) {
    const aj = N.e.ajustes; s = { ...s, ajustes: { ...s.ajustes } };
    for (const k of SOLO_AQUI) if (aj[k] !== undefined) s.ajustes[k] = aj[k];
    N.reemplazar(s, borrado); Almacen.volcar();
    const hasta = Date.now(), local = Almacen.rev, seguro = await Almacen.asentado();
    enlazar({ ...(seguro ? { nube: m.rev } : {}), local: unido || !seguro ? -1 : local, base: m.base || 0, ...(unido ? {} : { hasta }), manda: false, borro: false }); // si se unió, falta subir el resultado
  }

  // ---------- Sincronizar ----------
  const vacio = () => { const e = N.e, nada = (o) => !Object.keys(o || {}).length; return !e.sabidas && !e.muneco && !e.nombre && !e.registro.length && !e.historias.length && !e.propias.length && [e.cartas, e.carteles, e.cuando, e.quitadas].every(nada) && !Object.values(e.palabras).some((w) => w.t); };
  const libre = () => !Practica.activa && !Caminar.activa && !Sombra.activa && !Carteles.activa && !Examen.activo && !Primeros.activo && !$("ficha").open && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName);
  const cambiado = () => Almacen.rev !== enlace.local;
  // ¿Hay aquí respuestas que allá no están? Un registro lleno (30.000) pierde las más viejas: esas no cuentan. El número de una frase propia puede cambiar al unir.
  const faltan = (aqui, alla) => { const k = (r) => r[0] + (r[1].startsWith("x~") ? "x" : r[1]), hay = new Set(alla.registro.map(k)), desde = alla.registro.length < 30000 ? 0 : alla.registro[0][0]; return aqui.registro.some((r) => r[0] >= desde && !hay.has(k(r))); };
  // Dos pestañas del mismo dispositivo se turnan aquí; dos dispositivos, con el turno guardado en la nube.
  const darYa = async (vez = 0) => { try { return await darUna(); } catch (x) { if (!x || x.code !== CAMBIO) throw x; if (vez < 2) return darYa(vez + 1); programar(15000); fijar("lista", "otro dispositivo está guardando"); } };
  // ¿La copia de la nube continúa lo de aquí? Si guarda de quién desciende, basta mirar; si no (la escribió una versión anterior, o la cadena ya no llega tan atrás), se comparan las respuestas.
  const desciende = (m, traido) => { const de = m.padres; return !de || (de.length >= 80 && enlace.nube < Math.min(...de)) ? !faltan(N.e, traido) : de.includes(enlace.nube); };
  const turnar = async () => { if (await darYa()) { await subirDiario().catch((x) => { if (x && x.code === "revoked") throw x; console.warn("diario", x); }); fijar("lista"); } }; // si el diario falla se repite a la próxima: el progreso ya está a salvo
  // Al terminar se suelta el turno, donde la nube lo permite (en claude.ai solo vence): si no, quien entra en un segundo aparato espera un minuto sin ver nada.
  const turno = async () => { turnoDe = 0; try { return await turnar(); } finally { if (casa && turnoDe && doc("turno").release) { turnoDe = 0; await doc("turno").release({ holder: enlace.yo }).catch(() => {}); } } };
  const dar = () => navigator.locks ? navigator.locks.request(ENLACE, turno) : turno();
  async function darUna() {
    if (!casa) return;
    leerEnlace(); if (!enlace.yo) enlazar({ yo: Math.random().toString(36).slice(2) });
    if (enlace.apagada) return fijar("apagada");
    if (navigator.onLine === false) return fijar("sin conexión");
    fijar("guardando");
    const fuera = await leer("quitada"); if (fuera && fuera.t !== enlace.quitada) { enlazar({ quitada: fuera.t, apagada: true, nube: null, local: -1, diario: 0, vistas: {} }); return fijar("apagada", "la quitaste desde otro dispositivo"); }
    if (!await pedirTurno()) { programar(15000); return fijar("lista", "otro dispositivo está guardando"); }
    [actual, ayer, aparte] = await Promise.all(["actual", "ayer", "aparte"].map(copia)); // siempre de la nube: otro dispositivo pudo cambiarlas
    ultima = Date.now();
    if (!actual || enlace.manda) { if (!vacio() || enlace.manda) await subir(actual); return true; }
    // Que falte buena parte de lo que hay en la nube no es avance: es un guardado local perdido. Entonces se une, nunca se pisa.
    const perdido = N.e.registro.length < actual.filas * 0.9 || Object.keys(N.e.cartas).length < actual.cartas * 0.5;
    if (actual.rev === enlace.nube && !perdido) { if (cambiado() || !enlace.entera || (aparte && vencido(aparte.apartada)) || sobraAyer(actual)) await subir(actual); return true; } // la primera vez con esta versión se sube entera: repara una copia a la que le falten textos
    let traido;
    try { traido = await bajar(actual); } catch (x) {
      if (rev(await copia("actual")) !== actual.rev) throw cambio();
      if (x.message !== "copia incompleta") throw x;
      if (vacio()) { programar(OTRA_VEZ); return fijar("falló", "la copia de la nube está incompleta: abre la app en el dispositivo donde practicaste"); }
      enlazar({ entera: 0 }); await subir(actual); return true; // a esa copia ya no se llega: se deja una buena, y quien tenga lo que falta lo une al abrir
    }
    if (enlace.manda) { await subir(actual); return true; } // borró o restauró mientras bajaba
    if (!libre()) { pendiente = true; return fijar("lista", "hay progreso de otro dispositivo: lo traigo al terminar el bloque"); }
    pendiente = false;
    // Empezó de cero en otro dispositivo y aquí no practicó después: también aquí se empieza de cero, y lo que había queda aparte 30 días. Igual si restauró una copia, siempre que aquí no haya respuestas sin subir.
    const desde = actual.cero ? actual.base : enlace.hasta || 0, cero = !!enlace.nube && actual.base > (enlace.base || 0) && !N.e.registro.some((r) => r[0] >= desde);
    const solo = vacio() || cero || (enlace.nube && !cambiado() && !perdido && desciende(actual, traido));
    await poner(solo ? traido : unir(N.e, traido), actual, !solo, cero);
    llego.forEach((f) => f(solo ? "Traje lo que practicaste en otro dispositivo." : "Uní lo de este dispositivo con lo que practicaste en otro."));
    if (!solo) await subir(actual);
    return true;
  }

  // ---------- Diario de intentos ----------
  // Solo crece, así que va por tandas de hasta 400 filas que no se reescriben; la última de cada dispositivo se rehace hasta llenarse.
  // «diario» las lista: { corte, tandas: [{ h: huella, n: filas, de: dispositivo, hasta, z }] }. corte: cuándo se borró el progreso; lo anterior no cuenta y se elimina a los 30 días.
  // En el enlace: diario = hasta dónde subió lo de aquí; vistas = hasta dónde bajó lo de cada dispositivo; corte = el último conocido; porCortar = uno de aquí que falta subir (0: se deshizo).
  const TANDA = 400;
  async function filasDe(x) {
    const d = await leer("d-" + x.h); if (!d || typeof d.d !== "string") throw new Error("tanda incompleta");
    const t = x.z ? await expandir(d.d) : d.d; if (await huella(t) !== x.h) throw new Error("tanda dañada");
    return JSON.parse(t);
  }
  async function subirDiario() {
    if (typeof Diario === "undefined") return;
    const ahora = Date.now(), m = await leer("diario"), era = JSON.stringify(m), sobra = []; let corte = (m && m.corte) || 0, tandas = m && Array.isArray(m.tandas) ? [...m.tandas] : [], cambio = false;
    if (Number.isFinite(enlace.porCortar)) { cambio = corte !== enlace.porCortar; corte = enlace.porCortar; }
    else if (corte !== (enlace.corte || 0)) { if (corte) await Diario.cortar(corte); else await Diario.sumar([], { restaurar: true }); }
    // ajenas: filas bajadas con hora posterior a la de aquí, porque el reloj del otro dispositivo va adelantado; no son de aquí.
    const ajenas = new Set(enlace.ajenas || []);
    // Lo de aquí que aún no subió. Se lee antes de bajar lo ajeno, para no devolverlo como propio.
    const vacia = !await Diario.cuantas(), nuevas = (await Diario.leer(enlace.diario || 0)).filter((f) => f[0] >= corte && !ajenas.has(f[0] + f[1]));
    if (nuevas.length) {
      const mias = tandas.filter((x) => x.de === enlace.yo && x.hasta >= corte), abierta = mias.find((x) => x.n < TANDA), filas = [...(abierta ? await filasDe(abierta) : [])], hay = new Set(filas.map((f) => f[0] + f[1])), antes = filas.length;
      for (const f of nuevas) if (!hay.has(f[0] + f[1])) filas.push(f);
      if (filas.length > antes) {
        if (abierta) { tandas = tandas.filter((x) => x !== abierta); sobra.push(abierta.h); }
        for (let i = 0; i < filas.length; i += TANDA) {
          const xs = filas.slice(i, i + TANDA), t = JSON.stringify(xs), h = await huella(t), z = typeof CompressionStream === "undefined" ? 0 : 1;
          await renovar(); await pedir(async () => doc("d-" + h).set({ d: z ? await comprimir(t) : t })); tandas.push({ h, n: xs.length, de: enlace.yo, hasta: xs[xs.length - 1][0], z });
        }
        cambio = true;
      }
    }
    // Lo de otros dispositivos que falta aquí. Con el diario local vacío, también lo propio.
    const vistas = vacia ? {} : { ...enlace.vistas }, faltan = tandas.filter((x) => x.hasta >= corte && (vacia || x.de !== enlace.yo) && x.hasta > (vistas[x.de] || 0)), bajadas = [];
    for (const x of faltan) { bajadas.push(...await filasDe(x)); vistas[x.de] = Math.max(vistas[x.de] || 0, x.hasta); }
    if (bajadas.length) await Diario.sumar(bajadas.filter((f) => f[0] >= corte));
    const viejas = corte && ahora - corte > 30 * DIA ? tandas.filter((x) => x.hasta < corte) : [];
    if (viejas.length) { tandas = tandas.filter((x) => !viejas.includes(x)); sobra.push(...viejas.map((x) => x.h)); cambio = true; }
    if (cambio) { await renovar(0); if (JSON.stringify(await leer("diario")) !== era) throw new Error("otro dispositivo guardó mientras tanto"); await pedir(() => doc("diario").set({ v: 1, corte, tandas })); }
    enlazar({ diario: ahora, vistas, corte, porCortar: null, ajenas: [...[...ajenas].filter((k) => parseInt(k, 10) >= ahora), ...bajadas.filter((f) => f[0] >= ahora).map((f) => f[0] + f[1])].slice(-2000) });
    const usa = new Set(tandas.map((x) => x.h)); for (const h of sobra) if (!usa.has(h)) await pedir(() => doc("d-" + h).delete()).catch(() => {});
  }
  let pendiente = false; const llego = [];
  function sincronizar() {
    clearTimeout(reloj); reloj = 0;
    return andando || (andando = dar().catch((x) => {
      if (x && (x.code === "revoked" || x.code === "not_granted" || x.code === "capability_disabled")) { casa = null; return fijar("no disponible"); }
      if (x && x.code === "pais") { programar(3600000); return fijar("en pausa"); } // donde está ahora no se guardan copias. Lo de aquí espera y sube solo al volver; se prueba cada hora, al abrir y al recuperar la conexión
      fijar("falló", x && x.code === "quota_exceeded" ? "la nube está llena" : ""); programar(OTRA_VEZ);
    }).finally(() => { andando = null; if (enlace.manda) programar(1000); }));
  }
  function programar(ms) { if (casa && !enlace.apagada && !reloj) reloj = setTimeout(sincronizar, ms ?? Math.max(CALMA, ultima + ESPERA - Date.now())); }
  // Al terminar un bloque: trae lo que esperaba, o programa la subida. Al dejar la página (ya), sube sin esperar los diez minutos.
  function pronto(ya) { if (!casa || enlace.apagada || !(pendiente || cambiado())) return; if (pendiente || (ya && Date.now() - ultima > 60000)) sincronizar(); else programar(); }

  // El diario sigue al progreso: borrar lo corta y restaurar lo recupera, también lo que ya no esté en este dispositivo.
  function alRestaurar(borrado) {
    if (typeof Diario === "undefined") return;
    if (borrado) return enlazar({ porCortar: Date.now() });
    Diario.sumar([], { restaurar: true }).catch(() => {}); enlazar({ porCortar: 0, vistas: {} });
  }
  // Quien aloja la app puede traer otra nube con las mismas cuatro operaciones (la versión web, con su cuenta): «conectar» se llama otra vez al entrar.
  // entra: la persona acaba de iniciar sesión. Lo que borró o restauró sin sesión fue solo aquí y no manda sobre la copia; y si la cuenta es otra, de la anterior no se sabe nada.
  let atento = false;
  async function conectar(entra) {
    let db = null, id = null;
    try { if (self.claude && claude.use) { const [d, u] = await Promise.all([claude.use("db"), claude.use("user")]); db = d; id = u && await u.id(); } } catch (x) {}
    if (!db || !id) { casa = null; return fijar("no disponible"); }
    if (entra) {
      if (andando) await andando; // la tanda de antes de salir termina con lo suyo
      if (enlace.cuenta !== id) enlace = { yo: null, nube: null, local: -1 };
      else if (Number.isFinite(enlace.porCortar)) { if (typeof Diario !== "undefined") await Diario.sumar([], { restaurar: true }).catch(() => {}); enlazar({ vistas: {} }); }
      enlazar({ cuenta: id, manda: false, borro: false, porCortar: null });
    }
    // La cuenta cambió en otra pestaña: lo que esta tiene en memoria puede ser de la persona anterior. No se conecta; quien aloja la app recarga la página.
    else if (enlace.cuenta && enlace.cuenta !== id) { leerEnlace(); if (enlace.cuenta && enlace.cuenta !== id) { casa = null; return fijar("no disponible"); } }
    casa = db.collection("data/users/" + id);
    if (enlace.apagada) return fijar("apagada");
    if (N.perdido) enlazar({ nube: null, local: -1 }); // lo de aquí no se pudo leer: manda la nube
    if (!atento) escuchar();
    return sincronizar();
  }
  function escuchar() {
    atento = true;
    addEventListener("online", () => { clearTimeout(reloj); reloj = 0; programar(1000); }); // aunque ya hubiera un reintento esperando, que puede tardar cuatro minutos
    addEventListener("offline", () => fijar("sin conexión"));
    document.addEventListener("visibilitychange", () => document.hidden ? pronto(true) : Date.now() - ultima > 60000 && sincronizar());
  }
  function iniciar() { Almacen.alGuardar(() => programar()); return conectar(); }
  // Cerrar sesión: lo que hay aquí se queda; la copia, también.
  async function soltar() { if (andando) await andando; clearTimeout(reloj); reloj = 0; casa = null; actual = ayer = aparte = null; pendiente = false; fijar("no disponible"); }
  // La cuenta se borró: aquí no queda dicho de quién era.
  const olvidar = () => enlazar({ cuenta: null, nube: null, local: -1 });
  return {
    iniciar, conectar, soltar, olvidar, vacio, sincronizar, pronto, unir, grupos,
    alCambiar: (f) => oyentes.push(f), alLlegar: (f) => llego.push(f),
    // La persona borró o restauró a propósito: eso manda sobre la nube. La copia de ayer sigue disponible.
    manda(borrado = false) { alRestaurar(borrado); enlazar({ manda: Date.now(), borro: borrado }); programar(1000); },
    async volver(id) { const m = await copia(id); if (!m) throw new Error("no hay"); await poner(await bajar(m), m, true, true); alRestaurar(false); enlazar({ manda: Date.now(), borro: false }); return sincronizar(); },
    encender(si) { enlazar({ apagada: !si }); if (si && casa) return pedir(() => doc("quitada").delete()).catch(() => {}).then(sincronizar); return si ? sincronizar() : (clearTimeout(reloj), reloj = 0, fijar("apagada")); },
    // Deja una marca para los demás dispositivos: sin ella, el que siguiera abierto volvía a subir la copia. Se quita al encenderla otra vez en cualquiera.
    async borrar() { if (andando) await andando; if (!await pedirTurno()) throw new Error("otro dispositivo está guardando"); const t = Date.now(); await pedir(() => doc("quitada").set({ t })); enlazar({ quitada: t }); const a = await copia("actual"), y = await copia("ayer"), z = await copia("aparte"); const d = await leer("diario"); enlazar({ apagada: true, nube: null, local: -1, diario: 0, vistas: {} }); for (const x of ["actual", "ayer", "aparte", "diario", ...(d ? d.tandas.map((x) => "d-" + x.h) : []), ...new Set([a, y, z].flatMap(nombres))]) await pedir(() => doc(x).delete()); actual = ayer = aparte = null; fijar("apagada"); },
    get estado() { return estado; }, get detalle() { return detalle; }, get apagada() { return !!enlace.apagada; }, get hay() { return !!casa; }, get cuenta() { return enlace.cuenta || null; }, get subido() { return !!casa && estado === "lista" && !detalle && (!!actual || vacio()); },
    get cuando() { return actual ? actual.t : 0; }, get ayer() { return ayer ? ayer.t : 0; }, get aparte() { return aparte && Date.now() - aparte.apartada < 30 * DIA && aparte.rev !== rev(ayer) ? aparte : null; }, get alDia() { return !!actual && !enlace.apagada && Date.now() - actual.t < DIA; },
  };
})();
