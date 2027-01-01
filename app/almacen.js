// Guardado del progreso. Vive en IndexedDB partido en trozos: cada respuesta escribe solo lo que cambió, no el progreso entero.
// Con miles de palabras, un solo texto en localStorage tarda en cada tarjeta y choca con su límite (unos 5 millones de letras).
// localStorage queda como espejo: una copia completa y legible por versiones anteriores, que se refresca al terminar un bloque y al salir de la página.
// Si IndexedDB no está disponible, todo sigue en localStorage como antes.
"use strict";
const Almacen = (() => {
  const CLAVE = "chino-cuatro-dimensiones-v1", SELLO = CLAVE + "-sello", CORTE = CLAVE + "-corte", BASE = "chino-progreso", CAJON = "partes", APARTE = "aparte";
  const CARTAS = 128, PALABRAS = 100, FILAS = 500; // cajones de tarjetas; palabras y respuestas por trozo
  const LIGERO = 400000;                           // hasta este tamaño, el espejo se escribe en cada guardado: cuesta menos de 5 ms
  let db = null, listo = false, ok = true, e = null, rev = 0, armado = false, enEspejo = "", noCabe = Infinity, porSellar = "";
  let escrito = new Map(), donde = new Map(), cajones = [], filas = 0, peso = 0; // lo que ya está en la base, y dónde cae cada cosa
  let todo = false, cartas = new Set(), palabras = new Set(), conSesiones = false, pendiente = false, espejoViejo = false, asiento = Promise.resolve(true);
  const oyentes = [], guardados = [], canal = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(BASE);

  const huella = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + "." + s.length; };
  const cajonDe = (k) => { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return (h >>> 0) % CARTAS; };
  const leerLocal = (k) => { try { return localStorage.getItem(k); } catch (x) { return null; } };

  // ---------- Base ----------
  function abrirBase() {
    return new Promise((si, no) => {
      if (typeof indexedDB === "undefined") return no(new Error("sin IndexedDB"));
      const r = indexedDB.open(BASE, 1), plazo = setTimeout(() => no(new Error("la base no respondió")), 8000);
      r.onupgradeneeded = () => { r.result.createObjectStore(CAJON); r.result.createObjectStore(APARTE); };
      r.onsuccess = () => { clearTimeout(plazo); si(r.result); };
      r.onerror = () => { clearTimeout(plazo); no(r.error); };
    });
  }
  const pedir = (r) => new Promise((si, no) => { r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
  async function leerBase() {
    const c = db.transaction(CAJON).objectStore(CAJON), [ks, vs] = await Promise.all([pedir(c.getAllKeys()), pedir(c.getAll())]);
    const m = new Map(ks.map((k, i) => [k, vs[i]]));
    if (!m.has("cab")) { if (m.size) throw new Error("sin cabecera"); return null; }
    const rotos = [], uno = (k, si) => { try { return JSON.parse(m.get(k)) || si; } catch (x) { rotos.push(k); return si; } };
    const serie = (l) => { const out = []; for (let i = 0; m.has(l + i); i++) out.push(uno(l + i, l === "r" ? [] : {})); return out; };
    const s = JSON.parse(m.get("cab"));
    s.cola = uno("cola", []); s.sesiones = uno("sesiones", []); s.historias = m.has("historias") ? uno("historias", []) : [];
    s.palabras = Object.assign({}, ...serie("p")); s.cartas = Object.assign({}, ...serie("c")); s.registro = serie("r").flat();
    const rv = m.get("rev") || 0; m.delete("rev");
    if (rotos.length) apartar("base-dañada", JSON.stringify([...m]));
    return { s, rev: rv, partes: m, rotos };
  }

  // ---------- Partir ----------
  const cabeza = () => { const { palabras: _p, cartas: _c, registro: _r, cola: _q, sesiones: _s, historias: _h, ...resto } = e; return JSON.stringify(resto); };
  const trozoFilas = (i) => JSON.stringify(e.registro.slice(i * FILAS, (i + 1) * FILAS));
  const trozoCartas = (i) => { const o = {}; for (const k of cajones[i]) o[k] = e.cartas[k]; return JSON.stringify(o); };
  const trozoPalabras = (ids) => { const o = {}; for (const i of ids) o[i] = e.palabras[i]; return JSON.stringify(o); };
  let trozos = [];
  function partirTodo() {
    const m = new Map([["cab", cabeza()], ["cola", JSON.stringify(e.cola)], ["sesiones", JSON.stringify(e.sesiones || [])], ["historias", JSON.stringify(e.historias || [])]]), ids = Object.keys(e.palabras);
    donde = new Map(); trozos = [];
    for (let i = 0; i < ids.length; i += PALABRAS) { const t = ids.slice(i, i + PALABRAS); t.forEach((x) => donde.set(x, trozos.length)); m.set("p" + trozos.length, trozoPalabras(t)); trozos.push(t); }
    cajones = Array.from({ length: CARTAS }, () => new Set());
    for (const k in e.cartas) cajones[cajonDe(k)].add(k);
    for (let i = 0; i < CARTAS; i++) m.set("c" + i, trozoCartas(i));
    filas = e.registro.length;
    for (let i = 0; i * FILAS < filas; i++) m.set("r" + i, trozoFilas(i));
    return m;
  }
  function partirLoTocado() {
    const m = new Map([["cab", cabeza()]]), cs = new Set(), ps = new Set();
    if (conSesiones) m.set("sesiones", JSON.stringify(e.sesiones || []));
    for (const k of cartas) { const i = cajonDe(k); e.cartas[k] ? cajones[i].add(k) : cajones[i].delete(k); cs.add(i); }
    for (const i of palabras) { if (!donde.has(i) || !e.palabras[i]) return partirTodo(); ps.add(donde.get(i)); }
    for (const i of cs) m.set("c" + i, trozoCartas(i));
    for (const i of ps) m.set("p" + i, trozoPalabras(trozos[i]));
    if (e.registro.length < filas) return partirTodo();
    for (let i = Math.floor(filas / FILAS); i * FILAS < e.registro.length; i++) if (e.registro.length > filas) m.set("r" + i, trozoFilas(i));
    filas = e.registro.length;
    return m;
  }

  // ---------- Escribir ----------
  async function conectar() {
    db = await abrirBase();
    db.onversionchange = () => { db.close(); db = null; };
    db.onclose = () => { db = null; armado = false; escrito = new Map(); peso = 0; reconectar(); };
  }
  let intento = 0;
  function reconectar() { if (intento > 3 || db) return; intento++; setTimeout(() => conectar().then(() => { intento = 0; if (e) guardar(e); }, reconectar), 1000 * intento); }
  function volcar() {
    if (!pendiente || !e) return;
    pendiente = false;
    if (!db) { todo = false; cartas.clear(); palabras.clear(); rev = Math.max(rev + 1, Date.now()); guardados.forEach((f) => f()); espejar(true); asiento = Promise.resolve(ok); return; }
    const completo = todo || !armado, m = completo ? partirTodo() : partirLoTocado(), puestas = [], quitadas = [], limpia = !escrito.size;
    todo = conSesiones = false; armado = true; cartas.clear(); palabras.clear();
    for (const [k, v] of m) if (escrito.get(k) !== v) { puestas.push(k); peso += v.length - (escrito.get(k) || "").length; escrito.set(k, v); }
    if (m.has("cola")) for (const k of [...escrito.keys()]) if (!m.has(k)) { quitadas.push(k); peso -= escrito.get(k).length; escrito.delete(k); }
    if (!puestas.length && !quitadas.length) return;
    rev = Math.max(rev + 1, Date.now()); espejoViejo = true; guardados.forEach((f) => f());
    let asentar; asiento = new Promise((si) => { asentar = si; });
    // Lo que no entró se reintenta entero en el próximo guardado. La revisión sube: una escritura pequeña que venía detrás pudo entrar, y sin esto la base, vieja, mandaría sobre el espejo.
    const falla = () => { ok = false; armado = false; escrito = new Map(); peso = 0; rev = Math.max(rev + 1, Date.now()); espejoViejo = true; espejar(true); asentar(!espejoViejo); };
    try {
      const tx = db.transaction(CAJON, "readwrite"), c = tx.objectStore(CAJON), mia = rev;
      if (limpia) c.clear(); // no se sabe qué hay: lo que sobre de un progreso más largo reaparecería
      for (const k of puestas) c.put(m.get(k), k);
      for (const k of quitadas) c.delete(k);
      c.put(mia, "rev");
      tx.oncomplete = () => { ok = true; asentar(true); if (porSellar) { try { localStorage.setItem(SELLO, porSellar + "|0|" + porSellar); } catch (x) {} porSellar = ""; } // ya está en la base: esa copia no vuelve a mandar
        if (canal) canal.postMessage(mia); };
      tx.onabort = falla;
    } catch (x) { falla(); if (x && x.name === "InvalidStateError") { db = null; reconectar(); } }
    if (peso < LIGERO) espejar();
  }
  // La copia completa en localStorage. El sello se escribe antes y dice «huella nueva | revisión | huella anterior»: si la copia no cupo, se sabe
  // que la que quedó es una nuestra y vieja; si la huella no es ninguna de las dos, la escribió otro programa y manda ella.
  function espejar(forzar) {
    if (!e || (!espejoViejo && !forzar)) return;
    if (db && peso >= noCabe) return;
    const s = JSON.stringify(e), h = huella(s);
    try { localStorage.setItem(SELLO, h + "|" + rev + "|" + enEspejo); localStorage.setItem(CLAVE, s); if (db && s.length > 1e6 && !holgura()) { soltarEspejo(); noCabe = peso * 0.98; return; } enEspejo = h; porSellar = ""; espejoViejo = false; if (!db) ok = true; }
    catch (x) { if (db) noCabe = peso * 0.98; else ok = false; } // con la base abierta no importa: la copia vieja está sellada como vieja
  }
  // Con la base abierta, el espejo es lo que sobra: si llena el navegador no cabe ni la llave de la sesión, y la persona aparece fuera de su cuenta.
  const HOLGURA = "chino-holgura", holgura = () => { try { localStorage.setItem(HOLGURA, "x".repeat(60000)); return true; } catch (x) { return false; } finally { try { localStorage.removeItem(HOLGURA); } catch (x) {} } };
  // El sello se queda: sin espejo y sin base, dice que aquí hubo progreso.
  const soltarEspejo = () => { try { localStorage.removeItem(CLAVE); } catch (x) {} enEspejo = ""; espejoViejo = true; };
  // ¿Caben las cosas pequeñas? Si no, se suelta el espejo, y solo cuando el progreso ya quedó en la base.
  async function hazSitio() { if (holgura()) return true; volcar(); if (!db || porSellar || !await asentado() || !ok) return false; soltarEspejo(); noCabe = 0; return holgura(); }
  function leerEspejo() {
    const texto = leerLocal(CLAVE), [h, r, vieja] = (leerLocal(SELLO) || "").split("|"), mia = texto ? huella(texto) : "";
    return { texto, mia, rev: mia && mia === h ? +r || 0 : 0, ajeno: !!texto && mia !== h && mia !== vieja };
  }
  // Sin «que», se compara todo y se escribe lo que cambió: siempre es correcto. Con «que», solo se miran esas tarjetas y palabras.
  function guardar(estado, que) {
    if (estado !== e) { e = estado; todo = true; }
    if (!que) todo = true; else { for (const k of que.cartas || []) cartas.add(k); for (const i of que.palabras || []) palabras.add(i); if (que.sesiones) conSesiones = true; }
    if (!pendiente) { pendiente = true; queueMicrotask(volcar); }
  }
  // Fin de bloque, o la página se va: que no quede nada en el aire.
  function asegurar(completo) { if (completo && e) { todo = true; pendiente = true; } volcar(); espejar(); }

  const asentado = () => Promise.race([asiento, new Promise((si) => setTimeout(() => si(false), 10000))]);

  // ---------- Leer ----------
  // Devuelve { s, texto }: el estado de la base o, si es más nuevo o lo escribió otra versión de la página, el texto del espejo.
  // perdida: la página ya usó la base y hoy no abre, así que el espejo puede estar atrasado.
  async function abrir() {
    if (!listo || !db) { try { await conectar(); } catch (x) { db = null; } listo = true; }
    let b = null, danada = false;
    if (db) try { b = await leerBase(); } catch (x) { danada = true; }
    const m = leerEspejo(), sello = leerLocal(SELLO);
    e = null; armado = false; escrito = new Map(); peso = 0; todo = false; pendiente = false; cartas.clear(); palabras.clear();
    rev = Math.max(b ? b.rev : 0, m.rev); enEspejo = m.mia; porSellar = m.ajeno ? m.mia : "";
    // Lo que se borró o restauró a propósito no vuelve por la copia de antes. Fuera de eso, si las dos tienen algo que la otra no, se unen (otra): elegir una perdía respuestas.
    const corte = +leerLocal(CORTE) || 0, unible = !!b && !!m.texto && !((b.rev < corte) !== (m.rev < corte));
    if (b && !m.ajeno && m.rev <= b.rev) { escrito = b.partes; for (const v of escrito.values()) peso += v.length; espejoViejo = m.rev < b.rev; const rota = b.rotos.length > 0; return { s: b.s, texto: m.texto, danada: rota, otra: rota && unible ? JSON.parse(m.texto) : null }; }
    if (b && m.texto) apartar("anterior", JSON.stringify(b.s)); // manda el espejo, pero lo que había no se tira
    return { s: null, texto: m.texto, danada, perdida: !db && !!sello, otra: unible && !m.ajeno ? b.s : null };
  }
  // ¿Otra pestaña, u otra versión de la página, guardó algo después de lo que hay aquí?
  async function masNuevo() {
    if (porSellar) return false;
    if (db) try { if ((await pedir(db.transaction(CAJON).objectStore(CAJON).get("rev"))) > rev) return true; } catch (x) {}
    const m = leerEspejo(); return m.ajeno || m.rev > rev;
  }
  // Copias que no se usan pero tampoco se borran: un progreso ilegible, o el que quedó desplazado. Se anota cuándo se apartó: si después la persona empieza de cero, se van con lo borrado.
  const CUANDO = CLAVE + "-cuando-";
  function apartar(nombre, texto) {
    if (!nombre.startsWith(BORRADO)) try { localStorage.setItem(CUANDO + nombre, Date.now()); } catch (x) {}
    if (db) try { db.transaction(APARTE, "readwrite").objectStore(APARTE).put(texto, nombre); return; } catch (x) {}
    try { localStorage.setItem(CLAVE + "-" + nombre, texto); } catch (x) {}
  }
  const apartada = async (nombre) => { try { return (db && await pedir(db.transaction(APARTE).objectStore(APARTE).get(nombre))) || leerLocal(CLAVE + "-" + nombre); } catch (x) { return leerLocal(CLAVE + "-" + nombre); } };

  // Lo que la persona borra o reemplaza a propósito se guarda 30 días, con su fecha y sin que lo pise uno vacío ni lo que llega de la nube. Caben cinco: si hay más, sale el de menos respuestas.
  const BORRADO = "borrado-", PLAZO = 30 * 86400000, LIMPIO = CLAVE + "-limpio";
  async function borrados() {
    let ks = []; try { if (db) ks = await pedir(db.transaction(APARTE).objectStore(APARTE).getAllKeys()); } catch (x) {}
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(CLAVE + "-" + BORRADO)) ks.push(k.slice(CLAVE.length + 1)); } } catch (x) {}
    return [...new Set(ks)].filter((k) => String(k).startsWith(BORRADO)).map((k) => { const [t, n] = k.slice(BORRADO.length).split("-").map(Number); return { nombre: k, t, n }; }).sort((a, b) => b.t - a.t);
  }
  function apartarBorrado(texto, n) {
    try { localStorage.setItem(CORTE, Math.max(rev + 1, Date.now())); } catch (x) {}
    if (!n) return;
    apartar(BORRADO + Date.now() + "-" + n, texto);
    borrados().then((xs) => { for (const x of xs.sort((a, b) => b.n - a.n).slice(5)) tirar(x.nombre); return limpiar(); }).catch(() => {});
  }
  function tirar(nombre) { try { if (db) db.transaction(APARTE, "readwrite").objectStore(APARTE).delete(nombre); } catch (x) {} try { localStorage.removeItem(CLAVE + "-" + nombre); localStorage.removeItem(CUANDO + nombre); } catch (x) {} }
  // Lo que cumplió sus 30 días se elimina al abrir: las copias, lo que se había apartado antes de ese borrado y su parte del diario. El progreso vivo no se toca.
  async function limpiar(ahora = Date.now()) {
    const corte = +leerLocal(CORTE) || 0, viejos = (await borrados()).filter((x) => ahora - x.t >= PLAZO), fin = Math.max(ahora - corte >= PLAZO ? corte : 0, ...viejos.map((x) => x.t));
    if (!fin) return;
    viejos.forEach((x) => tirar(x.nombre));
    // Una copia ilegible sin fecha es de una versión anterior: no se sabe si es de después, y se queda.
    for (const [nombre, si] of [["anterior", 1], ["dañado", Infinity], ["base-dañada", Infinity]]) if ((+leerLocal(CUANDO + nombre) || si) < fin) tirar(nombre);
    if (typeof Diario !== "undefined" && (+leerLocal(LIMPIO) || 0) < fin) { await Diario.leer(); try { localStorage.setItem(LIMPIO, fin); } catch (x) {} } // leerlo entero ya quita lo vencido; cuesta, así que una vez por borrado
  }

  // ---------- Otras pestañas ----------
  // Una pestaña que quedó abierta desde ayer no debe pisar lo que se practicó en otra: al volver a ella, o al recibir aviso, se compara.
  let aviso = 0;
  const comparar = () => { clearTimeout(aviso); aviso = setTimeout(async () => { if (e && !pendiente && await masNuevo()) oyentes.forEach((f) => f()); }, 120); };
  if (canal) canal.onmessage = comparar;
  addEventListener("storage", (ev) => { if (ev.key === CLAVE) comparar(); });
  addEventListener("pagehide", () => asegurar());
  document.addEventListener("visibilitychange", () => document.hidden ? asegurar() : comparar());

  return { CLAVE, FILAS, abrir, guardar, asegurar, volcar, alGuardar: (f) => guardados.push(f), get rev() { return rev; }, apartar, apartada, apartarBorrado, borrados, limpiar, asentado, hazSitio, // asentado: ¿quedó guardado en el dispositivo lo último que se escribió?
    alCambiar: (f) => oyentes.push(f), get ok() { return ok; }, get enBase() { return !!db; } };
})();
