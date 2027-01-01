// Módulo de pronunciación: graba, juzga en el dispositivo y dibuja la parte hablada de cada tarjeta. El contrato está en ../empalme.js.
// El juez (grande/juez-worker.js): un modelo grande decide consonantes y vocales, y el tono lo decide otro, con el detector y la curva de la voz.
// La voz no sale del dispositivo ni se guarda: lo grabado vive en memoria mientras se juzga y se suelta. No hay «oírme» ni archivos de audio.
"use strict";
(() => {
  const DIR = "pronunciacion/", LENTO = 0.65;
  const ORDEN = ["primera", "segunda", "tercera", "cuarta"];
  const LECTURA = "Hoy voy a practicar palabras en chino, despacio y sin prisa, hasta que me salgan bien.";
  // En frases el juez marca mal muchas sílabas buenas si se usa la vara de las palabras. Para avisar de una consonante o una vocal, tienen que
  // rechazarla con holgura él (z) y el detector (m); para el tono, su juez y el detector. Medido con 880 frases de OMPAL: ver CONTRATO.md.
  const HOLGURA = { z: -5, m: -4, tono: { z: -3.5, m: -2.5 } }, AVISOS = 2;

  // ---------- El juez ----------
  // mb: lo que se descarga la primera vez. Quien sirve la página puede traer uno más liviano (web/anfitrion-web.js).
  // Qué modelo oye las consonantes y las vocales. Cambia con los pesos (pesados.json) o con los cortes; si no cambia con los pesos, pruebas/juez-version.js avisa. Va al diario con cada intento.
  const VERSION_JUEZ = "hub1";
  const JUEZ = "grande", ARCHIVO = "grande/juez-worker.js", MB = (self.AnfitrionWeb && self.AnfitrionWeb.jueces[JUEZ]) || 107;
  // Qué jueces se bajaron en este dispositivo: una lista de nombres. «anterior» y «true» son de cuando había otro, retirado el 30 de diciembre de 2026.
  const guardados = () => { const v = Nucleo.e.ajustes.juezListo; return typeof v === "string" ? v.split(" ") : []; };
  // Lo que aquel dejó descargado (70 MB) ya no lo usa nadie. Es un modelo, no algo de la persona.
  addEventListener("load", () => { try { indexedDB.deleteDatabase("zipa-small-int8-2026-02-12"); } catch (e) {} });

  // Si el teléfono se queda sin memoria, cierra la página sin avisar y volvería a pasar cada vez. Se apunta el arranque del juez y se borra cuando
  // ya respondió varias veces; si la persona sale antes, queda como estaba. Con dos cierres seguidos (o dos arranques con error) descansa: la app sigue sin
  // la parte hablada (ver impide) y no se vuelve a intentar solo: hay que pedirlo.
  // El número va solo en su clave, porque la app de Android también lo lee; la fecha, en otra.
  const CIERRES = 2, DESCANSO = 7 * 864e5, BUENAS = 3; let apuntado = false, previo = [0, 0], buenas = 0;
  const ARRANQUE = () => Nucleo.CLAVE + "-juez"; // Nucleo se carga después que este archivo
  const lee = () => { try { return [+localStorage.getItem(ARRANQUE()) || 0, +localStorage.getItem(ARRANQUE() + "-dia") || 0]; } catch (e) { return [0, 0]; } };
  const pon = (n, dia = Date.now()) => { try { const k = ARRANQUE(); if (n) { localStorage.setItem(k, n); localStorage.setItem(k + "-dia", dia); } else { localStorage.removeItem(k); localStorage.removeItem(k + "-dia"); } } catch (e) {} };
  function cierres() { // uno suelto se olvida a la semana
    const [n, dia] = lee(); if (!n) return 0;
    if (!dia) { pon(n); return n; }
    if (n >= CIERRES || Date.now() - dia <= DESCANSO) return n;
    pon(0); return 0;
  }
  // El arranque que está en marcha no cuenta contra sí mismo: si contara, tras un cierre suelto el segundo intento se daría por perdido al empezar.
  const van = () => (apuntado ? previo[0] : cierres()), cansado = () => van() >= CIERRES;
  const apunta = () => { if (!apuntado) { const n = cierres(); previo = lee(); apuntado = true; buenas = 0; pon(n + 1); } };
  const suelta = () => { if (apuntado) { pon(...previo); apuntado = false; } };
  const sano = () => { if (apuntado && ++buenas >= BUENAS) { pon(0); apuntado = false; probado = true; } };
  let probado = false; // este juez ya respondió varias veces desde que se abrió la página
  // Solo se corta lo que ya graba: el cuadro que pide el permiso también tapa la página, y cortar ahí hacía fallar siempre el primer intento.
  document.addEventListener("visibilitychange", () => { if (document.hidden && grabando && grabando.vivo) grabando.soltar(); });
  addEventListener("pagehide", suelta); document.addEventListener("visibilitychange", () => { if (document.hidden) suelta(); else if (juez.w && juez.encendido && !probado) apunta(); });
  const juez = { w: null, encendido: false, listo: false, fallo: "", avance: 0, estado: "", trabajos: new Map(), n: 0, tropiezos: 0, reloj: 0 };
  const oyentes = new Set(), avisa = () => { for (const f of [...oyentes]) f(); };
  function cerrar(por) {
    clearInterval(juez.reloj); juez.reloj = 0; juez.listo = juez.encendido = probado = false; juez.avance = 0; for (const t of juez.trabajos.values()) t.mal(new Error(por));
    juez.trabajos.clear(); if (juez.w) juez.w.terminate(); juez.w = null;
  }
  // Si no puede (memoria, red, navegador), juez.fallo dice por qué y la app sigue sin la parte
  // hablada hasta que la persona pida reintentar o vuelva la conexión. Un juez que no llegó a encender cuenta como un cierre: si no, se repetiría en cada visita.
  const DE_RED = /descarg|tamaño inesperado|fetch|load failed|network|importScripts/i;
  function cayo(por) {
    por = por || "error"; const red = DE_RED.test(por) || navigator.onLine === false, falla = !juez.listo && !red;
    suelta(); cerrar(por); if (falla) pon(cierres() + 1);
    juez.tropiezos = 0; juez.fallo = red ? "red" : "error"; avisa();
  }
  // Un intento que sale con error, o que no contesta a tiempo. Al segundo seguido se da por caído (en Android, al cuarto). Uno que no contesta sigue ocupado: hay que
  // volver a encenderlo, sin descargar nada.
  // ESPERA: segundos con la página viva; si el teléfono la congela, ese rato no cuenta. En la app de Android el oído nativo tiene su propio plazo
  // (35 s) y, al segundo error, su propio relevo al del navegador (apk/anfitrion/sonidos-worker.js): aquí se le deja terminar.
  const NATIVO = !!self.AnfitrionNativo, ESPERA = NATIVO ? 45 : 20, TROPIEZOS = NATIVO ? 4 : 2;
  function tropezo(por, colgado) {
    if (++juez.tropiezos >= TROPIEZOS) return cayo(por);
    if (colgado) { cerrar(por); preparar(); avisa(); }
  }
  // El reloj cuenta por trabajo: empieza otra vez con cada respuesta, porque el juez los atiende en fila.
  function vigila() { clearInterval(juez.reloj); let van = 0; juez.reloj = juez.trabajos.size ? setInterval(() => { if (++van >= ESPERA) tropezo("no contestó", true); }, 1000) : 0; }
  // Por qué no hay juez que valga ahora: "" (lo hay), "descanso" (no arrancó dos veces), "red" o "error".
  const impide = () => (cansado() ? "descanso" : juez.fallo);
  function reintentar() { pon(0); apuntado = false; cerrar("otra vez"); juez.fallo = ""; juez.tropiezos = 0; avisa(); }
  addEventListener("online", () => { if (juez.fallo === "red") { juez.fallo = ""; avisa(); } });
  function preparar() {
    if (juez.w || impide()) return;
    juez.estado = "Cargando el juez…";
    try { juez.w = new Worker(DIR + ARCHIVO); } catch (e) { return cayo("este navegador no lo permite"); }
    juez.w.onerror = (e) => cayo(e.message);
    juez.w.onmessage = ({ data: d }) => {
      if (d.type === "progress") { juez.avance = d.value; juez.estado = "Cargando el juez: " + Math.round(d.value * MB) + " de " + MB + " MB"; }
      else if (d.type === "starting") { juez.estado = "Encendiendo el juez…"; juez.encendido = true; if (!document.hidden) apunta(); }
      else if (d.type === "ready") {
        juez.listo = true; if (medida && medida.pide) { medida.carga += Date.now() - medida.pide; medida.pide = 0; }
        if (!guardados().includes(JUEZ)) Nucleo.ajustar("juezListo", [...guardados(), JUEZ].join(" "));
      } else if (d.type === "error") return cayo(d.message);
      else if (d.type === "result") { const t = juez.trabajos.get(d.id); juez.trabajos.delete(d.id); sano(); vigila();
        if (t) d.error ? t.mal(new Error(d.error)) : t.bien(d);
        if (d.error) tropezo(d.error); else juez.tropiezos = 0; return;
      }
      avisa();
    };
  }
  const oir = (samples, silabas, centro, soloCurva = false) => new Promise((bien, mal) => {
    if (!juez.w) return mal(new Error("sin juez"));
    const id = ++juez.n; juez.trabajos.set(id, { bien, mal }); juez.w.postMessage({ id, samples, syllables: silabas.map(({ i, f, t }) => ({ i, f, t })), center: centro, soloCurva }); if (juez.trabajos.size === 1) vigila();
  });
  const centro = () => { const c = Nucleo.e.ajustes.centroVoz; return Number.isFinite(c) ? c : null; };

  // ---------- Micrófono ----------
  let grabando = null, turno = 0; // turno cambia al dejar la tarjeta: lo que llegue tarde se descarta
  function problemaMicro(e) {
    if (e.name === "Cortado") return "Se cortó la grabación. Repite.";
    if (e.name === "NotFoundError") return "No encuentro un micrófono en este dispositivo.";
    if (e.name === "NotAllowedError" && self.AnfitrionNativo) return "No tengo permiso para usar el micrófono. Dalo en los ajustes de Android, en Permisos, y toca Grabar otra vez.";
    if (e.name === "NotAllowedError") return "No tengo permiso para usar el micrófono. Si acabas de darlo, toca otra vez. Si lo negaste, toca el icono que está junto a la dirección de la página, entra en Permisos y permite el micrófono. " + (self.AnfitrionWeb ? "Si la abriste dentro de otra app, como WhatsApp o Instagram, ábrela en Safari o en Chrome." : "Dentro de la app de Claude no funciona: abre esta página en Chrome.");
    if (e.name === "NotReadableError" || e.name === "AbortError") return "El micrófono está ocupado o apagado. Cierra la llamada o la app que lo esté usando y toca otra vez.";
    return "No se pudo abrir el micrófono: " + (e.name === "Error" ? e.message : "toca otra vez y, si sigue igual, recarga la página.");
  }
  async function abrirMicro() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("sin micrófono"), { name: "NotAllowedError" });
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  }
  async function permiso() {
    try { (await abrirMicro()).getTracks().forEach((t) => t.stop()); } catch (e) { throw Object.assign(new Error(problemaMicro(e)), { name: e.name }); }
  }
  // El micrófono se abrió con la página todavía tapada por el cuadro del permiso: se le da un momento para volver. Si no vuelve, se cierra.
  const aLaVista = (ms) => new Promise((si, no) => {
    const fin = (f) => { clearTimeout(t); document.removeEventListener("visibilitychange", mira); f(); }, mira = () => { if (!document.hidden) fin(si); }, t = setTimeout(() => fin(() => no(Object.assign(new Error(), { name: "Cortado" }))), ms);
    document.addEventListener("visibilitychange", mira);
  });
  async function a16k(x, sr) {
    if (sr === 16000) return x;
    const off = new OfflineAudioContext(1, Math.ceil(x.length * 16000 / sr), 16000), b = off.createBuffer(1, x.length, sr);
    b.copyToChannel(x, 0); const s = off.createBufferSource(); s.buffer = b; s.connect(off.destination); s.start();
    return (await off.startRendering()).getChannelData(0);
  }
  // ¿Hay voz en este trozo? El umbral sigue al ruido de fondo y al pico de esta grabación, para que sirva con micrófonos bajos.
  function hayVoz(dt) {
    let piso = null, pico = 0; const sube = 1.02 ** (dt / 0.0427); // el piso sube igual de rápido con cualquier tamaño de bloque
    return (r) => { piso = piso === null ? r : Math.min(piso * sube + 1e-6, Math.max(r, 1e-5)); if (r > pico) pico = r; return r > Math.max(piso * 4, pico * 0.05, 0.0015); };
  }
  const PRONTO = 0.3; // segundos de silencio tras los que el juez empieza por adelantado
  async function grabar({ max, silencio, alAbrir, alNivel, alPausar, alSeguir }) {
    // Desde que se pide el micrófono hay a quién cerrar: si se deja la tarjeta mientras abre, o el audio no arranca, no queda abierto. Solo uno a la vez.
    if (grabando) grabando.soltar();
    const cancelado = () => Object.assign(new Error(), { name: "Cancelado" }); let flujo = null, ctx = null, src = null, corta, reloj = 0;
    const corte = new Promise((_, no) => { corta = no; }); corte.catch(() => {});
    const cierra = () => { clearTimeout(reloj); if (grabando === esta) grabando = null; if (flujo) flujo.getTracks().forEach((t) => t.stop()); if (ctx && ctx.state !== "closed") ctx.close().catch(() => {}); };
    const esta = grabando = { soltar() { cierra(); corta(cancelado()); }, acabar() { esta.soltar(); } };
    try {
      flujo = await Promise.race([corte, abrirMicro().then((f) => { if (grabando !== esta) { f.getTracks().forEach((t) => t.stop()); throw cancelado(); } return f; })]);
      if (document.hidden) await Promise.race([corte, aLaVista(3000)]); esta.vivo = true;
      // A 16 kHz desde el principio: el navegador filtra los agudos antes de bajar, como se hizo al entrenar el juez. Donde no se pueda, se baja después.
      const Contexto = window.AudioContext || window.webkitAudioContext;
      try { ctx = new Contexto({ sampleRate: 16000 }); src = ctx.createMediaStreamSource(flujo); } catch (e) { if (ctx) ctx.close().catch(() => {}); ctx = new Contexto(); src = ctx.createMediaStreamSource(flujo); }
      await Promise.race([corte, ctx.resume(), new Promise((_, no) => { reloj = setTimeout(() => no(new Error("el audio no arrancó. Toca otra vez.")), 4000); })]);
    } catch (e) { cierra(); throw e; }
    clearTimeout(reloj);
    const BLOQUE = ctx.sampleRate === 16000 ? 512 : 2048, nodo = ctx.createScriptProcessor(BLOQUE, 1, 1), voz = hayVoz(BLOQUE / ctx.sampleRate), pista = flujo.getAudioTracks()[0];
    let trozos = [], hablo = 0, callado = 0, total = 0, pronto = false;
    const todo = () => { const a = new Float32Array(total); let o = 0; for (const c of trozos) { a.set(c, o); o += c.length; } return a; };
    return new Promise((bien, mal) => {
      const cerrar = () => { ctx.onstatechange = pista.onended = pista.onmute = null; nodo.onaudioprocess = null; nodo.disconnect(); src.disconnect(); const sr = ctx.sampleRate; cierra(); return sr; };
      const acabar = () => { if (grabando !== esta) return; const x = todo(), sr = cerrar(); trozos = []; bien({ x, sr }); };
      esta.acabar = acabar; esta.soltar = () => { cerrar(); trozos = []; mal(cancelado()); };
      // Una llamada u otra app se quedó con el micrófono: lo grabado está incompleto y no se juzga.
      const cortar = () => { if (grabando !== esta) return; cerrar(); trozos = []; mal(Object.assign(new Error("cortado"), { name: "Cortado" })); };
      pista.onended = cortar; pista.onmute = () => { if (total) cortar(); }; ctx.onstatechange = () => { if (ctx.state !== "running") cortar(); };
      reloj = setTimeout(cortar, (max + 3) * 1000); // si el teléfono suspende el audio sin avisar, el tope por muestras no llega nunca
      nodo.onaudioprocess = (e) => {
        const c = new Float32Array(e.inputBuffer.getChannelData(0)), dt = c.length / ctx.sampleRate;
        if (!total) alAbrir();
        trozos.push(c); total += c.length;
        let s = 0; for (const v of c) s += v * v; const r = Math.sqrt(s / c.length); alNivel(Math.min(1, r * 8));
        if (voz(r)) { hablo += dt; callado = 0; if (pronto) { pronto = false; if (alSeguir) alSeguir(); } } else callado += dt;
        if (alPausar && !pronto && hablo > 0.1 && callado >= PRONTO && callado < silencio) { pronto = true; alPausar({ x: todo(), sr: ctx.sampleRate }); }
        if ((hablo > 0.1 && callado > silencio) || total / ctx.sampleRate > max) acabar();
      };
      src.connect(nodo); nodo.connect(ctx.destination);
    });
  }

  // ---------- Juzgar un intento ----------
  const igual = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false; return true; };
  const limpiar = async (t) => Jueces.prepare(await a16k(t.x, t.sr), 16000);
  let antes = null; // el juicio adelantado durante la pausa: vale solo si el audio final resulta ser el mismo
  function adelantar(o, t) {
    if (!juez.listo) return;
    const c = centro(), mio = antes = { o, c, p: null };
    mio.p = (async () => { const x = await limpiar(t); return !x || antes !== mio ? null : { x, h: await oir(x, o.silabas, c) }; })(); mio.p.catch(() => {});
  }
  // Cuánto se esperó en la tarjeta que está a la vista: segundos de carga del juez, que no son estudio, y la espera más larga entre callar y el veredicto.
  let medida = null;
  const RANGO = { bien: 0, duda: 1, mal: 2 };
  async function juzgar(o, t, enFrase) {
    const ya = antes; antes = null;
    const x = await limpiar(t), c = centro();
    if (!x) return { problema: "No te oí. Acércate al micrófono y repite." };
    let h = null;
    if (ya && ya.o === o && ya.c === c) { const r = await ya.p; if (r && igual(r.x, x)) h = r.h; } // si el adelantado falló, falla el intento: repetirlo aquí contaría doble y esperaría el doble
    if (!h) h = await oir(x, o.silabas, c);
    if (enFrase) return enFraseEntera(o, h);
    let mejor = resultado(o.silabas, h, c);
    // Formas igual de correctas (两个 con 个 neutro): cuenta la que mejor salga.
    for (const s of o.variantes || []) {
      if (!mejor.problema && mejor.estado === "bien") break;
      const r = resultado(s, await oir(x, s, c), c);
      if (!r.problema && (mejor.problema || RANGO[r.estado] < RANGO[mejor.estado])) mejor = r;
    }
    return mejor;
  }
  // partes: [{ syl, clase, nombre (para mostrar), clave (canónica, para el registro), estado }]
  function resultado(silabas, h, c) {
    const v = h.veredicto;
    if (v.problem) return { problema: v.problem };
    const can = silabas.map((s) => Juez.canon(s.i, s.f)), partes = [];
    silabas.forEach((s, k) => {
      v.units.filter((u) => u.syl === k).forEach((u) => partes.push({ syl: k, clase: u.kind, nombre: u.name, clave: can[k][u.kind === "i" ? 0 : 1], estado: u.estado }));
      partes.push({ syl: k, clase: "t", nombre: s.t, clave: String(s.t), estado: v.tones[k].estado });
    });
    return { estado: v.estado, partes, silabas, curvas: curvas(h, silabas.length, c), h: null };
  }
  const curvas = (h, n, c) => Array.from({ length: n }, (_, k) => { const x = Jueces.contour(h.frames, k ? h.edge[k] + 0.06 : 0, k < n - 1 ? h.edge[k + 1] + 0.06 : Infinity, c, k > 0); return x && x.points; });
  // Frase: no hay «bien» ni «mal» de la frase entera. Solo se señala lo que se rechaza con holgura (HOLGURA), lo más claro primero.
  function enFraseEntera(o, h) {
    const pega = Juez.count(h, o.silabas);
    if (pega) return { problema: pega.kind === "extra" ? "Me pareció oír sílabas de más. Di la frase una sola vez, seguida." : "Me pareció oír menos sílabas de las que tiene. Dila completa." };
    if (!h.v3 || h.v3.short) return { problema: h.v3 ? "Sonó demasiado corta para oírla entera. Repite un poco más despacio." : "El juez no está completo y no puede orientar frases." };
    const flojas = [];
    o.silabas.forEach((s, k) => {
      const [i, f] = Juez.canon(s.i, s.f), u = h.v3.syl[k], libre = s.libre || "";
      const pon = (clase, nombre, clave, peso) => { if (!libre.includes(clase)) flojas.push({ syl: k, clase, nombre, clave, estado: "mal", peso }); };
      const oido = h.heard[k], G = HOLGURA, T = HOLGURA.tono, margen = (l, e) => l[e] - Math.max(...l.filter((_, j) => j !== e)), z = u.tone.z - u.tone.thr;
      if (i && u.ini.z < G.z && margen(oido.ini, Juez.INI.indexOf(i)) < G.m) pon("i", i, i, u.ini.z / -G.z);
      if (u.fin.z < G.z && margen(oido.fin, Juez.FIN.indexOf(f)) < G.m) pon("f", Juez.written(i, f), f, u.fin.z / -G.z);
      if (u.tone.measurable && z < T.z && margen(oido.tone, (s.t + 4) % 5) < T.m) pon("t", s.t, String(s.t), z / -T.z);
    });
    return { frase: true, estado: flojas.length ? "mal" : "bien", partes: flojas.sort((a, b) => a.peso - b.peso).slice(0, AVISOS), silabas: o.silabas };
  }
  // Lo que se cuenta en el registro de sonidos: nada de lo que quedó en duda.
  const unidades = (r) => r.partes.filter((p) => p.estado !== "duda").map((p) => ({ clase: p.clase, nombre: p.clave, ok: p.estado === "ok" }));

  // ---------- Piezas de pantalla ----------
  const nombreParte = (p) => (p.clase === "i" ? "consonante " : p.clase === "f" ? "vocal " : p.nombre ? "tono " : "tono neutro") + (p.clase === "t" && !p.nombre ? "" : p.nombre);
  // Cómo se hace el sonido ESPERADO de lo que falló o quedó en duda. No se dice a qué sonó.
  function consejos(partes) {
    const vistos = new Set(), xs = [];
    for (const p of partes) {
      if (p.estado === "ok" || vistos.has(p.clase + p.clave)) continue; vistos.add(p.clase + p.clave);
      const t = p.clase === "i" ? CONSEJOS.iniciales[p.clave] : p.clase === "f" ? CONSEJOS.finales[p.clave] : CONSEJOS.tonos[p.clave];
      if (t) xs.push(el("p", { clase: "consejo" }, el("b", {}, nombreParte(p)[0].toUpperCase() + nombreParte(p).slice(1)), " ", t));
    }
    return xs.length ? el("div", { clase: "consejos" }, xs) : null;
  }
  const DICE = { ok: "bien", duda: "no estoy seguro", mal: "no coincidió" };
  // Cada sílaba en sus sonidos, como en la entrada: la consonante, la vocal y la línea del tono, en verde o en rojo tenue y con su signo.
  const LINEA = { 1: "M8 12H92", 2: "M8 50L92 10", 3: "M8 26C26 48 36 52 47 52C64 52 78 32 92 10", 4: "M8 10L92 50", 0: "M50 34h.1" };
  const lineaDe = (t) => { const d = el("b", {}); d.innerHTML = '<svg viewBox="0 0 100 60" aria-hidden="true"><path d="' + LINEA[t] + '"/></svg>'; return d; };
  const tabla = (o, r) => el("div", { clase: "sonidos" }, r.silabas.map((s, k) => el("div", {}, r.partes.filter((p) => p.syl === k).map((p) => el("p", { clase: "sonido " + p.estado },
    p.clase === "t" ? lineaDe(Pinyin.silaba(o.pinyin[k]).tono) : el("b", { "aria-hidden": "true", lang: "zh-Latn" }, p.nombre), el("span", {}, p.clase === "i" ? "consonante" : p.clase === "f" ? "vocal" : "tono"), el("span", { clase: "solo" }, " " + (p.clase === "t" ? "" : p.nombre) + ": " + DICE[p.estado]))))));
  // «No estoy seguro de la consonante "z" de la segunda sílaba». A ciegas (la respuesta no se ha visto) no se nombra el sonido.
  function textoDuda(o, r, ciego) {
    const xs = r.partes.filter((p) => p.estado === "duda").map((p) => (p.clase === "t" ? "del " + (ciego ? "tono" : nombreParte(p)) : "de la " + (ciego ? (p.clase === "i" ? "consonante" : "vocal") : nombreParte(p).replace(/ (.*)/, " «$1»"))) + (r.silabas.length > 1 ? " de la " + ORDEN[p.syl] + " sílaba" : ""));
    return "No estoy seguro " + (xs.length > 1 ? xs.slice(0, -1).join(", ") + " ni " + xs[xs.length - 1] : xs[0]) + ".";
  }
  // La curva de la voz modelo, medida con el mismo juez. La altura media de cada grupo de grabaciones se midió antes (CENTROS).
  const CENTROS = { propia1: 20.75, propia2: 17.71, silaba: 21.46, silabaMujer: 27.45, palabra: 18.79, palabraMujer: 26.3 }; // en semitonos, como Jueces.pitch
  const modelos = new Map();
  async function curvaModelo(o) {
    // La curva es la de la voz que suena en este intento.
    const una = o.silabas.length === 1, mujer = Voz.quien(o.hanzi, o.pinyin.join(" ")) === "m", id = o.id + (mujer ? " mujer" : ""); if (modelos.has(id)) return modelos.get(id);
    const propia = !mujer && MIAS[o.hanzi + "|" + o.pinyin.join(" ")], c = CENTROS[propia ? "propia" + o.silabas.length : (una ? "silaba" : "palabra") + (mujer ? "Mujer" : "")];
    const b = await o.voz();
    if (!b) return null;
    const ctx = new OfflineAudioContext(1, 16000, 16000), a = await ctx.decodeAudioData(await b.arrayBuffer()), x = Jueces.prepare(a.getChannelData(0), 16000);
    if (!x) return null;
    const cs = curvas(await oir(x, o.silabas, c, true), o.silabas.length, c); modelos.set(id, cs); return cs;
  }
  function grafica(o, r) {
    const NS = "http://www.w3.org/2000/svg", W = 480, H = 200, L = 52, R = 8, alto = 10, bajo = 168, n = r.silabas.length, ancho = (W - L - R) / n;
    const svg = document.createElementNS(NS, "svg"), caja = el("div", { clase: "curva" }, svg);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Altura de tu voz sobre la de la voz modelo");
    const pon = (tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt) e.textContent = txt; svg.append(e); };
    const y = (v) => bajo - (Math.max(-1.4, Math.min(5.8, v)) + 1.4) / 7.2 * (bajo - alto);
    const linea = (p, k) => p.map((v, i) => (i ? "L" : "M") + (L + k * ancho + 14 + (ancho - 28) * i / (p.length - 1)).toFixed(1) + " " + y(v).toFixed(1)).join("");
    for (let v = 1; v <= 5; v++) pon("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "pauta" });
    pon("text", { x: 0, y: y(5) + 5 }, "aguda"); pon("text", { x: 0, y: y(1) + 5 }, "grave");
    for (let k = 0; k < n; k++) { if (k) pon("line", { x1: L + k * ancho, x2: L + k * ancho, y1: alto, y2: bajo, class: "corte" }); pon("text", { x: L + (k + .5) * ancho, y: 192, "text-anchor": "middle" }, o.pinyin[k]); if (r.curvas[k]) pon("path", { d: linea(r.curvas[k], k), class: "mia" }); }
    const clave = el("p", { clase: "chico suave" }, el("i", { clase: "mia" }), "tu voz"); caja.append(clave);
    curvaModelo(o).then((m) => { if (!m || !m.some(Boolean) || !caja.isConnected) return; m.forEach((p, k) => p && pon("path", { d: linea(p, k), class: "modelo" })); clave.append(el("i", { clase: "modelo" }), "voz modelo"); }).catch(() => {});
    return caja;
  }

  // ---------- Botón de grabar ----------
  // Un toque empieza; se detiene solo al callar, o con otro toque. alFin recibe el resultado de juzgar().
  const DOBLE = 500; // milisegundos: el segundo toque de un doble toque cortaba la grabación recién abierta
  // alCaer: qué hace la tarjeta si no hay juez. Llega después de dibujarla.
  function grabadora(o, { etiqueta = "Grabar", enFrase = false, alFin, alCaer }) {
    const nivel = el("i"), barra = el("div", { clase: "nivel", "aria-hidden": "true" }, nivel), aviso = el("p", { clase: "chico aviso-voz", role: "status" });
    let ocupado = false, abrio = 0; // ocupado: grabando o revisando con este botón.
    if (grabando) grabando.soltar(); for (const f of oyentes) if (!f.caja.isConnected) oyentes.delete(f);
    const b = boton(etiqueta, async () => {
      if (ocupado) return void (grabando && Date.now() - abrio > DOBLE && grabando.acabar());
      Voz.callar(); callarMia(); antes = null; ocupado = true; aviso.textContent = ""; b.disabled = true; b.textContent = "Abriendo el micrófono…";
      const mio = turno;
      try {
        const t = await grabar({ max: enFrase ? 14 : 5, silencio: enFrase ? 1.3 : 0.9, alPausar: enFrase ? null : (t) => adelantar(o, t), alSeguir: () => { antes = null; },
          alAbrir() { abrio = Date.now(); b.disabled = false; b.classList.add("viva"); b.textContent = "Habla. Toca para terminar"; }, alNivel(v) { b.style.setProperty("--voz", v); } });
        b.classList.remove("viva"); b.disabled = true; b.textContent = "Revisando…"; b.style.removeProperty("--voz");
        const callo = Date.now(); let r; try { r = await juzgar(o, t, enFrase); } catch (e) { r = { problema: "El juez falló en este intento. Repite." }; }
        if (mio !== turno || !b.isConnected) return libre();
        if (medida && !medida.contesto) medida.contesto = callo;
        if (medida) medida.juicio = Math.max(medida.juicio, (Date.now() - callo) / 1000);
        if (r.problema) aviso.textContent = r.problema;
        libre(); alFin(r);
      } catch (e) { antes = null; if (mio !== turno || e.name === "Cancelado") return libre(); aviso.textContent = problemaMicro(e); libre(); }
    }, "fuerte grabar");
    const libre = () => { ocupado = false; b.classList.remove("viva"); b.style.removeProperty("--voz"); refresca(); };
    const refresca = () => {
      if (!caja.isConnected && caja.puesta) return void oyentes.delete(refresca);
      if (caja.isConnected) caja.puesta = true;
      if (ocupado) return;
      if (impide()) { b.disabled = true; if (caja.puesta) { oyentes.delete(refresca); alCaer(); } else setTimeout(refresca); return; }
      b.disabled = !juez.listo; b.textContent = juez.listo ? etiqueta : juez.estado || "Cargando el juez…";
      barra.classList.toggle("carga", !juez.listo); if (!juez.listo) nivel.style.width = juez.avance * 100 + "%"; else if (barra.dataset.lista !== "1") { barra.dataset.lista = "1"; nivel.style.width = "0"; }
    };
    const caja = el("div", { clase: "grabadora" }, b, barra, aviso); caja.boton = b; refresca.caja = caja;
    oyentes.add(refresca); preparar(); refresca();
    return caja;
  }

  // ---------- Ajustar a la voz ----------
  // El tono se mide según lo grave o aguda que sea cada voz: una lectura en español basta. Solo se guarda un número.
  // sinVoz: qué hacer si no puede hablar ahora. Sin esa salida, quien no lograba grabar la frase se quedaba aquí y no le llegaba ni la escritura.
  function calibrar(nodo, listo, sinVoz) {
    const aviso = el("p", { clase: "chico aviso-voz", role: "status" });
    let abrio = 0, fallos = 0; const salida = sinVoz ? el("p", { clase: "suave", hidden: true }, "Puedes seguir sin voz: lo demás sale igual y esto lo intentas otro día.") : null;
    const b = boton("Grabar la frase", async () => {
      const mio = turno;
      if (grabando) return void (Date.now() - abrio > DOBLE && grabando.acabar());
      Voz.callar(); callarMia(); aviso.textContent = ""; b.disabled = true; b.textContent = "Abriendo el micrófono…";
      try {
        const t = await grabar({ max: 12, silencio: 1.3, alAbrir() { abrio = Date.now(); b.disabled = false; b.classList.add("viva"); b.textContent = "Lee. Toca para terminar"; }, alNivel(v) { b.style.setProperty("--voz", v); } });
        const st = Jueces.pitch(await a16k(t.x, t.sr), 16000).filter((f) => f.st !== null).map((f) => f.st);
        if (!b.isConnected) return;
        if (mio !== turno) aviso.textContent = "Se cortó. Lee la frase otra vez."; else if (st.length < 100) aviso.textContent = "Oí muy poca voz. Lee la frase completa, un poco más cerca del micrófono.";
        else { Nucleo.ajustar("centroVoz", +Jueces.median(st).toFixed(2)); return listo(); }
      } catch (e) { if (e.name !== "Cancelado") aviso.textContent = problemaMicro(e); }
      if (salida && aviso.textContent && ++fallos >= 2) salida.hidden = false;
      b.classList.remove("viva"); b.disabled = false; b.textContent = "Grabar la frase"; b.style.removeProperty("--voz");
    }, "fuerte grabar");
    nodo.replaceChildren(el("div", { clase: "voz-caja" }, el("p", { clase: "sentido" }, "Primero, tu voz"), el("p", { clase: "suave" }, "Lee esto en español, con tu voz normal. Se hace una sola vez y solo se guarda un número."),
      el("p", { clase: "lectura" }, "«" + LECTURA + "»"), el("div", { clase: "grabadora" }, b, aviso), salida, sinVoz ? boton("Ahora no puedo hablar", sinVoz, "liga") : null));
  }
  const conVoz = (nodo, seguir, sinVoz) => { preparar(); if (centro() === null && !impide()) calibrar(nodo, seguir, sinVoz); else seguir(); };
  const oirla = (o) => { const w = { h: o.hanzi, p: o.pinyin.join(" ") }; return Voz.tiene(w.h, w.p) ? w : null; };
  const botonesOir = (o, antesDe) => { const w = oirla(o); return w ? [boton("Oír", () => { if (antesDe) antesDe(); decir(w, false); }), boton("Oír más lento", () => { if (antesDe) antesDe(); decir(w, true); })] : []; };

  // ---------- La parte hablada de otra tarjeta ----------
  const SIN_JUEZ = "El juez no pudo cargar. Dilo en voz alta igual: esta vez no cuenta como dicha.";
  function decirEn(nodo, o, op) { conVoz(nodo, () => dibujaDecir(nodo, o, op || {})); }
  function dibujaDecir(nodo, o, op) {
    let dudas = 0, n = 0, zona = el("div", { clase: "voz-res", role: "status" });
    const ver = (r) => {
      if (r.problema) return zona.replaceChildren();
      if (r.frase) { if (op.alResultado) op.alResultado({ estado: r.estado, unidades: [], primero: !n }); n++; return zona.replaceChildren(...verFrase(o, r, nodo, op)); }
      if (r.estado === "duda") {
        dudas++;
        return zona.replaceChildren(...[el("p", { clase: "duda" }, textoDuda(o, r, op.ciego) + " Repítelo: este intento no cuenta."), op.ciego ? null : consejos(r.partes),
          dudas >= 3 ? el("p", { clase: "chico suave" }, "Sigo sin poder decidir. No es un fallo tuyo: el juez no alcanza.") : null, dudas >= 3 && op.alPasar ? boton("Pasar", op.alPasar) : null].filter(Boolean));
      }
      dudas = 0; const bien = r.estado === "bien", primero = !n; n++;
      zona.replaceChildren(...[el("p", { clase: "veredicto " + (bien ? "si" : "no") }, bien ? "Bien dicho" : "Algo no coincidió"), op.ciego ? null : tabla(o, r), op.ciego || bien ? null : grafica(o, r), op.ciego ? null : consejos(r.partes),
        null].filter(Boolean));
      if (op.alResultado) op.alResultado({ estado: r.estado, unidades: unidades(r), primero });
    };
    nodo.replaceChildren(el("div", { clase: "voz-caja" }, grabadora(o, { etiqueta: op.etiqueta || "Grabar", enFrase: !!op.frase, alFin: ver, alCaer: () => { if (op.ciego && op.alPasar) op.alPasar(); else nodo.replaceChildren(el("p", { clase: "chico suave", role: "status" }, SIN_JUEZ)); } }), zona));
  }
  // El examen de nivel: no se muestra si salió bien y nada va al registro de sonidos ni al diario. alFin recibe solo veredictos:
  // { problema } si no se oyó, { sinJuez: true } si no hay juez, o { partes: [{ x: "i:zh", estado: "ok" | "duda" | "mal" }] }.
  function leerEn(nodo, o, alFin) {
    conVoz(nodo, () => nodo.replaceChildren(el("div", { clase: "voz-caja" }, grabadora(o, { etiqueta: "Grabar", alCaer: () => alFin({ sinJuez: true }), alFin: (r) => alFin(r.problema ? { problema: r.problema } : { partes: r.partes.map((p) => ({ x: p.clase + ":" + p.clave, estado: p.estado })) }) }))));
  }
  function verFrase(o, r, nodo, op) {
    const nota = el("p", { clase: "chico suave" }, "En frases enteras el juez solo orienta" + (r.partes.length ? ": cerca de la mitad de los avisos son falsos" : " y se le escapan errores") + ".");
    if (!r.partes.length) return [el("p", { clase: "veredicto si" }, "No noté nada claramente mal"), nota];
    const malas = new Set(r.partes.map((p) => p.syl)), trozos = (o.trozos || []).filter((t) => [...malas].some((k) => k >= t.de && k < t.de + t.n));
    const sueltas = trozos.map((t) => Empalme.objetivo(t.h, t.p)).filter((x, i) => trozos[i].n <= 2 && puede(x));
    return [el("p", { clase: "sentido" }, "Revisa esto"), el("div", { clase: "partes" }, [...malas].map((k) => el("div", {}, el("span", { clase: "pinyin chico t" + Pinyin.silaba(o.silabas[k].letras).tono, lang: "zh-Latn" }, o.silabas[k].letras), r.partes.filter((p) => p.syl === k).map((p) => el("p", { clase: "parte mal" }, nombreParte(p)))))),
      consejos(r.partes), sueltas.length ? el("div", { clase: "fila", estilo: "justify-content:center" }, sueltas.map((x) => boton(["Practicar ", el("span", { clase: "han", lang: "zh" }, x.hanzi)], () => {
        dibujaDecir(nodo, x, { libre: true, etiqueta: "Grabar" });
        nodo.prepend(el("p", { clase: "sentido" }, el("span", { clase: "han", lang: "zh" }, x.hanzi), " ", pin(x.hanzi, x.pinyin.join(" "))), el("div", { clase: "fila", estilo: "justify-content:center" }, botonesOir(x), boton("Volver a la frase", () => dibujaDecir(nodo, o, op), "liga")));
      }))) : null, nota].filter(Boolean);
  }

  // ---------- La tarjeta de pronunciación ----------
  // Primer intento de memoria, sin pinyin. Si falla, se repite leyéndolo: bien = falló la memoria; mal = falta habilidad.
  function montar(nodo, o, terminar) {
    const mio = turno; medida = { pide: juez.listo ? 0 : Date.now(), carga: 0, juicio: 0, contesto: 0 }; const dudosas = {}; let primera = null, fallado = false, dudas = 0, pegas = 0, ayudado = false;
    const T = typeof Practica !== "undefined" ? Practica.util.teclas : {}, siSale = (f) => { if (typeof Practica !== "undefined") Practica.util.pendiente(f); }; // siSale: qué se anota si toca «Salir» aquí
    const cabeza = (rotulo) => [el("p", { clase: "rotulo" }, rotulo), casillas(o.hanzi), fallado ? pin(o.hanzi, o.pinyin.join(" "), "p", "pinyin") : null, el("p", { clase: "sentido" }, o.es), fallado && o.nota ? el("p", { clase: "chico suave" }, o.nota) : null];
    const pon = (...xs) => nodo.replaceChildren(el("div", { clase: "voz-caja" }, xs.flat().filter(Boolean)));
    const fin = (resultado, r, motivo) => { if (mio === turno) terminar({ resultado, unidades: r ? unidades(r) : [], antes: primera ? unidades(primera) : [], contesto: medida.contesto, motivo, carga: medida.carga / 1000, juicio: medida.juicio ? [+medida.juicio.toFixed(1), VERSION_JUEZ] : null, dudosas: Object.keys(dudosas).length ? dudosas : null }); };
    function pedir(encima) {
      const g = grabadora(o, { alFin, alCaer: () => fin("sin-juicio", null, "sin-juez") });
      T.Enter = T[" "] = () => g.boton.click();
      pon(cabeza(fallado ? "Dila otra vez, leyendo" : "¿Cómo se dice?"), encima, g,
        dudas >= 3 || pegas >= 4 ? el("div", { clase: "fila", estilo: "justify-content:center" }, boton("Pasar a la siguiente", () => fin("sin-juicio")), botonesOir(o, () => { if (!fallado) ayudado = true; })) : null,
        el("div", { clase: "fila", estilo: "justify-content:center;gap:0 28px" }, fallado ? null : boton("No me acuerdo", () => { fallado = true; dudas = 0; siSale(() => fin("memoria")); pedir(el("p", { clase: "suave" }, "Anotado como olvido.")); }, "liga"), boton("Ahora no puedo hablar", () => fin("sin-juicio", null, "no-puedo"), "liga")));
    }
    function alFin(r) {
      if (r.problema) { if (++pegas === 4) pedir(el("p", { clase: "duda" }, r.problema)); return; }
      if (r.estado === "duda") {
        dudas++; for (const x of new Set(r.partes.filter((p) => p.estado === "duda").map((p) => p.clase + ":" + p.clave))) dudosas[x] = (dudosas[x] || 0) + 1;
        return pedir(el("div", { clase: "duda" }, el("p", {}, textoDuda(o, r, !fallado) + " Repítela: este intento no cuenta."), fallado ? consejos(r.partes) : null, dudas >= 3 ? el("p", {}, "Sigo sin poder decidir. Puedes pasar: vuelve " + (o.vuelve || "mañana") + ", sin castigo.") : null));
      }
      dudas = 0;
      if (!fallado && r.estado === "mal") { fallado = true; primera = r; siSale(() => fin("sin-juicio")); return pedir(el("p", { clase: "suave" }, "Algo no coincidió.")); }
      const bien = r.estado === "bien";
      const res = !fallado ? (ayudado ? "sin-juicio" : "bien") : bien ? "memoria" : "habilidad";
      const [titulo, texto] = { bien: ["Bien", ""], "sin-juicio": ["Bien", "La oíste antes de decirla, así que este intento no cuenta. Vuelve mañana."], memoria: ["Sabes decirla", "Leyendo salió bien. Lo que falló fue la memoria."], habilidad: ["Falta pronunciación", "No baja la palabra: vuelve " + (o.vuelve || "mañana") + "."] }[res];
      const libre = el("div", { clase: "zona-decir menor" }), otra = boton("Practicar otra vez", () => { otra.hidden = true; dibujaDecir(libre, o, { libre: true }); });
      const acaba = () => fin(res, r, res === "sin-juicio" ? "ayudada" : undefined), seguir = boton("Seguir", acaba, "fuerte"); fallado = true; siSale(acaba);
      T.Enter = T[" "] = () => seguir.click();
      pon(casillas(o.hanzi), pin(o.hanzi, o.pinyin.join(" "), "p", "pinyin"), el("p", { clase: "veredicto " + (bien ? "si" : "no") }, titulo), texto ? el("p", { clase: "suave" }, texto) : null, o.nota ? el("p", { clase: "chico suave" }, o.nota) : null,
        tabla(o, r), bien ? null : consejos(r.partes), grafica(o, r), el("div", { clase: "fila", estilo: "justify-content:center" }, botonesOir(o), bien ? null : otra), libre, el("div", { clase: "abajo" }, seguir));
      scrollTo(0, 0);
    }
    conVoz(nodo, () => pedir(), () => fin("sin-juicio", null, "no-puedo"));
  }

  // ---------- Qué sabe juzgar ----------
  // Palabras de una o dos sílabas (lo medido) y frases de hasta 16, donde solo orienta. Sin los sonidos que el juez no conoce (儿 suelta).
  function puede(o) {
    const n = o.silabas.length;
    return n > 0 && n <= (o.trozos ? 16 : 2) && o.silabas.every((s) => { const [i, f] = Juez.canon(s.i, s.f); return Juez.INI.includes(i) && Juez.FIN.includes(f); });
  }
  function desmontar() { turno++; medida = null; antes = null; callarMia(); if (grabando) grabando.soltar(); }

  // ---------- Voz ----------
  // Veinte palabras con voz masculina verificada (artefacto de pronunciación). Las demás siguen sonando con las grabaciones de la página.
  const MIAS = { "买|mǎi": "mai3", "卖|mài": "mai4", "问|wèn": "wen4", "吻|wěn": "wen3", "妈|mā": "ma1", "马|mǎ": "ma3", "八|bā": "ba1", "七|qī": "qi1", "茶|chá": "cha2", "书|shū": "shu1", "去|qù": "qu4", "你好|nǐ hǎo": "ni2hao3", "咖啡|kā fēi": "ka1fei1", "中国|zhōng guó": "zhong1guo2", "老师|lǎo shī": "lao3shi1", "再见|zài jiàn": "zai4jian4", "妈妈|mā ma": "ma1ma5", "孩子|hái zi": "hai2zi5", "我们|wǒ men": "wo3men5", "爸爸|bà ba": "ba4ba5" };
  let mia = null;
  const callarMia = () => { if (mia) { mia.pause(); mia = null; } };
  const voz = {
    puede: (h, p) => !!MIAS[h + "|" + p],
    async decir(h, p, { despacio } = {}) { callarMia(); const a = mia = new Audio(DIR + "voz/" + MIAS[h + "|" + p] + ".wav"); a.preservesPitch = true; a.playbackRate = despacio ? LENTO : 1; await a.play(); },
    blob: async (h, p) => (await fetch(DIR + "voz/" + MIAS[h + "|" + p] + ".wav")).blob(),
    callar: callarMia, queda: () => (mia && !mia.paused && mia.duration ? (mia.duration - mia.currentTime) / mia.playbackRate * 1000 : 0), suelta() { if (grabando) grabando.soltar(); },
  };

  Empalme.registrar({ version: VERSION_JUEZ, preparar, puede, montar, decir: decirEn, leer: leerEn, permiso, calibrar: (nodo, listo) => { preparar(); calibrar(nodo, listo); }, desmontar, voz,
    impide, reintentar, cerro: () => !impide() && van() === CIERRES - 1, porBajar: () => (self.AnfitrionNativo || guardados().includes(JUEZ) ? 0 : MB) });
})();
