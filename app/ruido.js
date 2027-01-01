// Escuchar con ruido de fondo. Entrena a la persona, no al juez: el ruido suena solo al oír una palabra y se corta antes de abrir el micrófono.
// Solo en palabras que ya entiende en silencio. Acertar vale lo mismo que en silencio y fallar no baja la palabra: se le pregunta otra vez sin ruido.
// El nivel es uno para toda la app: sube tras tres aciertos seguidos y baja tras dos fallos seguidos. e.ruido = { n nivel, b aciertos seguidos, m fallos seguidos, t cuándo, lista: tarjetas que vuelven sin ruido }
"use strict";
const Ruido = (() => {
  // Cuánto más fuerte suena la voz que el ruido, en decibelios. En 0 suenan igual; en negativo gana el ruido.
  const NIVELES = [12, 9, 6, 4, 2, 0, -2, -4], SUBE = 3, BAJA = 2, FIRME = 7, CADA = 3;
  const SITIOS = ["en un restaurante", "en una calle con tráfico", "en el metro", "en una estación"], LARGO = 24; // segundos de cada sonido dentro de datos/ruidos.mp3
  const N = Nucleo; let ctx = null, sonidos = null, sonando = null, turno = 0;
  const estado = () => N.e.ruido || (N.e.ruido = { n: 0, b: 0, m: 0, t: 0, lista: [] });
  const huella = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

  // ¿Esta tarjeta de escucha sale con ruido? Una de cada tres de las que pueden, siempre la misma mientras no se responda.
  function toca(x) {
    const c = N.e.cartas[x.k], r = N.e.ruido;
    if (N.e.ajustes.ruido === false || x.dim !== "e" || !c || c.q || c.v || x.cierre || x.repaso || x.abre || c.s < FIRME || c.r < 2 || (r && r.lista.includes(x.k))) return null;
    const h = huella(x.k + "|" + c.u); return h % CADA ? null : { sitio: (h >>> 3) % SITIOS.length, nivel: r ? r.n : 0 };
  }
  // Al deshacer la tarjeta, el nivel y las que vuelven sin ruido quedan como estaban.
  const guardado = () => { const v = N.e.ruido && JSON.stringify(N.e.ruido); return () => { if (v) N.e.ruido = JSON.parse(v); else delete N.e.ruido; }; };
  function anotar(k, bien, ahora = Date.now()) {
    N.alDeshacer(guardado()); const r = estado(), antes = r.n; r.t = ahora;
    if (bien) { r.b++; r.m = 0; if (r.b >= SUBE && r.n < NIVELES.length - 1) { r.n++; r.b = 0; } r.lista = r.lista.filter((x) => x !== k); }
    else { r.m++; r.b = 0; if (r.m >= BAJA) { r.n = Math.max(0, r.n - 1); r.m = 0; } r.lista = [...r.lista.filter((x) => x !== k), k].slice(-60); }
    return r.n - antes;
  }
  // La tarjeta se respondió en silencio: la próxima vez puede volver a salir con ruido.
  function enSilencio(k) { const r = N.e.ruido; if (r && r.lista.includes(k)) { N.alDeshacer(guardado()); r.lista = r.lista.filter((x) => x !== k); } }

  async function preparar() {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") await Promise.race([ctx.resume(), new Promise((si) => setTimeout(si, 1200))]);
    if (ctx.state !== "running") throw new Error("sin permiso para sonar");
    if (!sonidos) { sonidos = fetch("datos/ruidos.mp3").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)); sonidos.catch(() => { sonidos = null; }); }
    return sonidos;
  }
  // La fuerza de la voz se mide en cada grabación, sin contar sus silencios: unas suenan más bajo que otras y el nivel tiene que significar lo mismo.
  function fuerza(b) {
    const d = b.getChannelData(0), paso = Math.round(b.sampleRate / 50), m = []; let max = 0;
    for (let i = 0; i + paso <= d.length; i += paso) { let s = 0; for (let j = i; j < i + paso; j++) s += d[j] * d[j]; m.push(s / paso); max = Math.max(max, s / paso); }
    const v = m.filter((x) => x > max / 100); return Math.sqrt(v.reduce((a, x) => a + x, 0) / Math.max(1, v.length)) || .1;
  }
  const FONDO = .1; // fuerza media con que se grabaron los sonidos de datos/ruidos.mp3
  // Suena la palabra dentro del ruido, que entra un momento antes y sale un momento después. Falla con un error si no se puede: quien llama la dice en silencio.
  async function decir(w, { sitio, nivel }, despacio = false) {
    callar(); const mio = ++turno, [fondo, b] = await Promise.all([preparar(), Voz.blob(w.h, w.p).then((x) => { if (!x) throw new Error("sin voz"); return x.arrayBuffer(); })]);
    const voz = await ctx.decodeAudioData(b); if (mio !== turno) return;
    const v = fuerza(voz), r = v * Math.pow(10, -NIVELES[nivel] / 20), tope = .9 / Math.max(.9, v * 5 + r * 4), t = ctx.currentTime + .05, antes = .7, dura = voz.duration / (despacio ? .8 : 1), fin = t + antes + dura + .5;
    const gv = ctx.createGain(), gr = ctx.createGain(), sv = ctx.createBufferSource(), sr = ctx.createBufferSource();
    gv.gain.value = tope; sv.buffer = voz; if (despacio) sv.playbackRate.value = .8; sv.connect(gv).connect(ctx.destination);
    sr.buffer = fondo; sr.loop = true; sr.loopStart = sitio * LARGO; sr.loopEnd = (sitio + 1) * LARGO; sr.connect(gr).connect(ctx.destination);
    const g = r / FONDO * tope; gr.gain.setValueAtTime(0, t); gr.gain.linearRampToValueAtTime(g, t + .35); gr.gain.setValueAtTime(g, fin - .3); gr.gain.linearRampToValueAtTime(0, fin);
    sr.start(t, sitio * LARGO + Math.random() * LARGO); sr.stop(fin); sv.start(t + antes); sonando = [sv, sr];
    return { voz: v, ruido: r, dura: fin - t };
  }
  function callar() { turno++; if (sonando) { for (const s of sonando) { try { s.stop(); s.disconnect(); } catch (x) {} } sonando = null; } }
  return { toca, anotar, enSilencio, decir, callar, estado, fuerza, NIVELES, SITIOS, get suena() { return !!sonando; } };
})();
