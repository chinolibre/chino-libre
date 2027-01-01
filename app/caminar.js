// Solo audio, para repasar caminando: suena la palabra, un silencio para recordarla, la respuesta y la frase. Nadie comprueba la respuesta,
// así que no mueve tarjetas, puntos, registro ni tiempo de estudio: solo deja en el diario qué se oyó («~caminar»).
// Cada tanda se arma como una sola pista, con los silencios dentro. Así sigue con la pantalla apagada, cuando los relojes de la página se frenan,
// y el teléfono la maneja como cualquier música (navigator.mediaSession): pausa, siguiente y anterior desde la pantalla de bloqueo o los audífonos.
"use strict";
const Caminar = (() => {
  const N = Nucleo, SR = 24000, TANDA = 10, POCAS = 5;
  const QUE = { repaso: "Repasar lo que ya viste", nuevas: "Ir oyendo las próximas nuevas" }, SENTIDO = { zh: "Oyes chino y recuerdas el significado", es: "Oyes español y lo dices en chino" }, PAUSA = { 2: "2 segundos", 3: "3 segundos", 5: "5 segundos" };
  let op = { que: "repaso", sentido: "zh", pausa: "3" };
  try { op = { ...op, ...JSON.parse(localStorage.getItem("chino-caminar") || "{}") }; } catch (x) {}

  // La voz en español viaja con las demás, en voces.json: «es:hanzi|pinyin».
  const hayEs = (w) => !!(Voz.indice && Voz.indice["es:" + w.id]);

  // ---------- Qué palabras ----------
  // Repaso: las más débiles de oído entre las que ya pasaron su primer repaso, sin las que tocan hoy o mañana: oírlas antes haría que su acierto mida el paseo y no la memoria.
  function elegir(que = op.que, ahora = Date.now()) {
    const sirve = (w) => w && !w.pausa && w.tipo !== "gramatical" && hayEs(w) && Voz.tiene(w.h, w.p);
    if (que === "nuevas") return N.e.cola.map((i) => N.e.palabras[i]).filter((w) => sirve(w) && !N.empezada(w)).slice(0, 40);
    return Object.values(N.e.palabras).filter(sirve).map((w) => ({ w, cs: N.claves(w).map((x) => N.e.cartas[x.k]).filter(Boolean), c: N.e.cartas["e~" + w.id] }))
      .filter((x) => x.c && x.c.r >= 2 && x.cs.every((c) => N.interno.diasEntre(ahora, c.due) > 1)).map((x) => ({ w: x.w, r: N.interno.prob(x.c, ahora) })).sort((a, b) => a.r - b.r).map((x) => x.w);
  }

  // ---------- Armar la pista ----------
  const deco = () => new OfflineAudioContext(1, 1, SR);
  async function trozo(blob) {
    const b = await deco().decodeAudioData(await blob.arrayBuffer()), d = b.getChannelData(0); let a = 0, z = d.length; const u = .008;
    while (a < z && Math.abs(d[a]) < u) a++; while (z > a && Math.abs(d[z - 1]) < u) z--;
    const x = d.slice(Math.max(0, a - 400), Math.min(d.length, z + 1200)); let s = 0, n = 0; for (const v of x) if (Math.abs(v) > .02) { s += v * v; n++; }
    const g = n ? Math.min(6, .13 / Math.sqrt(s / n)) : 1; for (let i = 0; i < x.length; i++) x[i] = Math.max(-.97, Math.min(.97, x[i] * g)); // todas las voces, igual de fuertes
    return x;
  }
  function fraseDe(w) { const u = w.usos[0], p = u.f && FRASES[u.f] && Pinyin.deFrase(u.f, FRASES[u.f].split(" ")); if (!p) return null; const q = p.map((x) => x.s).join(" "); return Voz.tiene(u.f, q) ? [u.f, q] : null; }
  async function armar(ws) {
    const partes = [], marcas = []; let t = 0;
    const pon = (x) => { partes.push(x); t += x.length; };
    const silencio = (s) => { partes.push(new Float32Array(Math.round(s * SR))); t += Math.round(s * SR); };
    for (const w of ws) {
      try {
        const f = fraseDe(w), s = Voz.elegir([w, f && { h: f[0], p: f[1] }]), [zh, es, fr] = await Promise.all([Voz.blob(w.h, w.p, s).then(trozo), Voz.porClave("es:" + w.id).then(trozo), f ? Voz.blob(f[0], f[1], s).then((b) => b && trozo(b)) : null]);
        marcas.push({ w, t: t / SR }); const p = +op.pausa;
        if (op.sentido === "zh") { pon(zh); silencio(p); pon(es); silencio(.6); pon(zh); } else { pon(es); silencio(p + .5); pon(zh); silencio(1.4); pon(zh); }
        if (fr) { silencio(.8); pon(fr); } silencio(1.6);
      } catch (x) { console.warn("sin audio", w.h, x); }
    }
    if (!marcas.length) throw new Error("sin audio");
    const bytes = new ArrayBuffer(44 + t * 2), v = new DataView(bytes), txt = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    txt(0, "RIFF"); v.setUint32(4, 36 + t * 2, true); txt(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, t * 2, true);
    const s16 = new Int16Array(bytes, 44); let k = 0; for (const x of partes) for (let i = 0; i < x.length; i++) s16[k++] = x[i] * 32767;
    return { url: URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })), marcas, dura: t / SR };
  }

  // ---------- Sonar ----------
  // Un solo elemento de audio; salir de la página lo detiene. La tanda que sigue se prepara mientras suena esta, y entra al terminar («ended»), sin relojes.
  const audio = new Audio(); audio.preload = "auto";
  let lista = [], pos = 0, pista = null, sigue = null, turno = 0, oidas = [], segundos = 0, marca = 0, ver = () => {}, sonando = false, enMarcha = false;
  const M = navigator.mediaSession;
  const estado = (s) => { sonando = s === "playing"; if (M) M.playbackState = s; ver(); };
  function actual() { if (!pista) return null; let m = pista.marcas[0]; for (const x of pista.marcas) if (x.t <= audio.currentTime + .05) m = x; return m; }
  function rotular() { const m = actual(); if (M && m && typeof MediaMetadata !== "undefined") M.metadata = new MediaMetadata({ title: m.w.h + " " + m.w.p, artist: "Repasar caminando", album: "Chino en cuatro dimensiones" }); }
  function preparar() { const ws = lista.slice(pos, pos + TANDA); if (!ws.length) return null; pos += ws.length; if (pos >= lista.length) pos = 0; const p = armar(ws); p.catch(() => {}); return p; }
  let vista = null;
  audio.addEventListener("timeupdate", () => { const m = actual(), t = audio.currentTime; if (t > marca && t - marca < 2) segundos += t - marca; marca = t; if (m && m !== vista) { if (vista) oidas.push(vista.w.id); vista = m; rotular(); ver(); } });
  audio.addEventListener("ended", () => { if (!pista) return; if (vista) oidas.push(vista.w.id); vista = null; anotar(); pasar(); });
  // La tanda que sigue se entrega una sola vez. Saltar otra vez mientras se arma la soltaba dos veces, y la segunda quedaba muda.
  let pasando = false;
  function pasar() { if (pasando) return; pasando = true; const p = sigue || preparar(); sigue = null; poner(p).finally(() => { pasando = false; }); }
  audio.addEventListener("pause", () => { if (!audio.ended && sonando) estado("paused"); });
  audio.addEventListener("play", () => estado("playing"));
  async function poner(promesa) {
    const mio = ++turno; let p; try { p = await promesa; } catch (x) { if (mio === turno) { detener(); avisar("No se pudo preparar el audio. Revisa la conexión y toca de nuevo."); } return; }
    if (mio !== turno || !p) return void (p && olvidar(p.url));
    const vieja = pista; pista = p; marca = 0; vista = null; audio.src = p.url; if (vieja) olvidar(vieja.url);
    try { await audio.play(); } catch (x) { estado("paused"); }
    if (mio === turno) sigue = preparar();
  }
  // Una fila por tanda oída. No se mezcla con las respuestas: esa clave no la lee el calendario.
  function anotar() { if (!oidas.length) return; if (new Set(oidas).size >= POCAS) Formas.hecha("caminar"); Diario.apuntar([Date.now(), "~caminar", null, Math.round(segundos), null, "~", null, null, null, { ids: [...new Set(oidas)], que: op.que, de: op.sentido }]); oidas = []; segundos = 0; }
  function empezar(ws) {
    Voz.callar(); Voz.intento(null); soltar(); lista = ws; pos = 0; enMarcha = true;
    if (M) for (const [a, f] of [["play", () => audio.play()], ["pause", () => audio.pause()], ["nexttrack", () => saltar(1)], ["previoustrack", () => saltar(-1)]]) { try { M.setActionHandler(a, f); } catch (x) {} }
    audio.src = mudo(); audio.play().catch(() => {}); // dentro del toque, para que el navegador deje sonar lo que tarda en armarse
    return poner(preparar());
  }
  // En «blob:», como el resto: una página puede tener prohibidas las URL «data:» para el sonido.
  let mudoUrl = null; const mudo = () => mudoUrl || (mudoUrl = URL.createObjectURL(new Blob([Uint8Array.from(atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA="), (c) => c.charCodeAt(0))], { type: "audio/wav" })));
  function saltar(d) { if (!pista) return; const i = pista.marcas.indexOf(actual()) + d; if (i >= pista.marcas.length) { if (!pasando) audio.dispatchEvent(new Event("ended")); return; } marca = audio.currentTime = pista.marcas[Math.max(0, i)].t; ver(); }
  const alternar = () => audio.paused ? audio.play().catch(() => {}) : audio.pause();
  function soltar() { turno++; pasando = false; anotar(); audio.pause(); if (pista) olvidar(pista.url); if (sigue) sigue.then((p) => p && olvidar(p.url), () => {}); pista = sigue = vista = null; }
  function detener() { enMarcha = false; soltar(); audio.removeAttribute("src"); if (M) { M.metadata = null; } estado("none"); }

  // ---------- Pantalla ----------
  const hay = () => typeof OfflineAudioContext !== "undefined" && !!Voz.indice && Object.keys(N.e.palabras).some((i) => Voz.indice["es:" + i]);
  function pagina({ ver: ir }) {
    const caja = el("div", { clase: "bloque" }), msj = el("p", { role: "status" });
    const guarda = () => { try { localStorage.setItem("chino-caminar", JSON.stringify(op)); } catch (x) {} };
    const elige = (id, t, ops, k) => { const s = el("select", { id }, Object.entries(ops).map(([v, x]) => el("option", { value: v, selected: op[k] === v }, x))); s.addEventListener("change", () => { op[k] = s.value; guarda(); if (pista) detener(); dibujar(); }); return el("label", {}, t, s); };
    const dibujar = () => {
      if (!caja.isConnected && caja.dataset.lista) return; caja.dataset.lista = "1";
      const m = actual(), ws = m ? null : elegir();
      const foco = [...caja.querySelectorAll("button")].indexOf(document.activeElement);
      if (m) { caja.replaceChildren(el("div", { clase: "tarjeta caminar" }, el("p", { clase: "han grande-c", lang: "zh" }, m.w.h), pin(m.w.h, m.w.p, "p", "pinyin"), el("p", { clase: "sentido" }, m.w.usos[0].es)),
        el("div", { clase: "fila tres" }, boton("Anterior", () => saltar(-1), "crece"), boton(sonando ? "Pausa" : "Seguir", alternar, "crece fuerte"), boton("Siguiente", () => saltar(1), "crece")), boton("Terminar", () => { detener(); dibujar(); })); if (foco >= 0) caja.querySelectorAll("button")[foco]?.focus(); return; }
      const pocas = ws.length < POCAS;
      caja.replaceChildren(...[elige("c-que", "Qué quieres oír", QUE, "que"), elige("c-sentido", "Cómo", SENTIDO, "sentido"), elige("c-pausa", "Tiempo para recordar", PAUSA, "pausa"),
        pocas ? el("p", { clase: "nota" }, op.que === "repaso" ? "Todavía hay muy pocas para repasar así: faltan palabras ya repasadas que no toquen hoy ni mañana. Mientras, puedes ir oyendo las próximas nuevas." : "No quedan palabras nuevas con audio en español.") : el("p", { clase: "suave" }, op.que === "repaso" ? cuantos(ws.length, "palabra", "palabras") + ", las que más te cuestan de oído primero." : "Las próximas " + ws.length + " de tu fila. Oírlas no las da por empezadas."),
        boton("Empezar", (ev) => { ev.currentTarget.disabled = true; msj.textContent = "Preparando el audio…"; empezar(ws).then(() => { msj.textContent = ""; }); }, "fuerte", { disabled: pocas })].filter(Boolean));
    };
    ver = dibujar;
    pintar(el("div", { clase: "cuerpo" }, boton("Volver a Hoy", () => ir("hoy"), "liga"), el("div", { clase: "bloque", estilo: "gap:6px" }, el("h1", {}, "Repasar caminando"), el("p", { clase: "suave" }, "Puedes apagar la pantalla. No suma tiempo de estudio. En la calle, deja un oído libre.")), caja, msj));
    if (Voz.indice) return dibujar();
    caja.append(el("p", { clase: "suave" }, "Abriendo…")); Voz.listo.then(() => caja.isConnected && dibujar());
  }
  return { pagina, elegir, armar, empezar, detener, saltar, alternar, hay, get op() { return op; }, get audio() { return audio; }, get pista() { return pista; }, get activa() { return enMarcha; } };
})();
