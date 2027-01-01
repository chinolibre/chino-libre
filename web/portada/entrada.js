"use strict";
{
  // A quien se queda leyendo se le van trayendo los archivos de la app, sin prisa, para que «Empezar» abra enseguida. armar.py escribe cuáles. No se hace si el navegador pide ahorrar datos.
  addEventListener("load", () => setTimeout(() => { if ((navigator.connection || {}).saveData) return; for (const r of "__ADELANTA__".split(" ")) { const l = document.createElement("link"); l.rel = "prefetch"; if (/json$/.test(r)) l.crossOrigin = ""; l.href = "app/" + r; document.head.append(l); } }, 2500));

  const $ = (x) => document.querySelector(x), quieta = () => matchMedia("(prefers-reduced-motion:reduce)").matches || document.documentElement.hasAttribute("data-quieta");

  // 1. El tono se oye, se dibuja y se ve en las orejas: suben y bajan con la altura de la voz.
  const ALTURA = { 4: [1.06, 1.02, .8, .5, .36], 3: [.66, .5, .38, .42, .62, .9] }, DURA = { 4: 480, 3: 1000 }, ANTES = { 4: 320, 3: 270 }, voces = {};
  const muestra = (b) => {
    const t = b.dataset.tono; if (quieta()) return;
    const o = { duration: DURA[t], delay: ANTES[t], fill: "backwards", easing: "linear" }; // ANTES: el silencio con que empieza cada audio. Si cambian wen3 o wen4, volver a medir los dos
    for (const e of document.querySelectorAll(".oreja")) e.animate([...ALTURA[t].map((y) => ({ transform: `scaleY(${y})` })), { transform: `scaleY(${ALTURA[t].at(-1)})`, offset: .999 }], o).onfinish = () => e.animate([{ transform: `scaleY(${ALTURA[t].at(-1)})` }, { transform: "scaleY(1)" }], { duration: 260, delay: 220, fill: "backwards", easing: "ease-out" });
    b.querySelector(".curva path").animate([{ strokeDasharray: "1 2", strokeDashoffset: 1.1 }, { strokeDasharray: "1 2", strokeDashoffset: 0 }], o);
  };
  for (const b of document.querySelectorAll(".tono")) b.onclick = () => {
    const t = b.dataset.tono, a = voces[t] ||= new Audio(`wen${t}.mp3`); if (!a.paused && !a.ended) return; // que termine: otro toque no lo corta
    for (const v of Object.values(voces)) if (v !== a) v.pause();
    a.currentTime = 0; a.play().then(() => muestra(b), () => muestra(b));
  };

  // El juez: la palabra se enciende sonido por sonido, como si alguien la dijera, y queda señalado el que falló. Al llegar pasa una vez por los tres y se queda quieto; tocar uno lo muestra.
  const FALLOS = [["suō", "Lleva la punta de la lengua hacia atrás."], ["shū", "Abre la boca al final: u, o."], ["shuò", "El primer tono no baja: se queda alto."]], piezas = [...document.querySelectorAll(".piezas button")];
  let turno = 0; const espera = (ms) => new Promise((si) => setTimeout(si, ms));
  const juzga = async (n) => {
    const yo = ++turno, dice = $("#fallo"), pon = (i, c) => { piezas[i].className = c; };
    if (!quieta()) { dice.replaceChildren(); piezas.forEach((_, i) => pon(i, "calla")); for (const i of [0, 1, 2]) { await espera(170); if (yo !== turno) return false; pon(i, ""); } await espera(260); if (yo !== turno) return false; }
    piezas.forEach((_, i) => pon(i, i === n ? "mal late" : "bien")); const b = document.createElement("b"); b.lang = "zh-Latn"; b.textContent = FALLOS[n][0]; dice.replaceChildren("Sonó ", b, ". " + FALLOS[n][1]); return true;
  };
  piezas.forEach((b, i) => { b.onclick = () => juzga(i); });
  if (piezas.length && !quieta()) new IntersectionObserver(async ([e], o) => { if (!e.isIntersecting) return; o.disconnect(); for (const i of [0, 1, 2]) { if (!await juzga(i)) return; const yo = turno; if (i < 2) await espera(2100); if (yo !== turno) return; } }, { threshold: .6 }).observe($(".piezas"));

  // 2. Palabras a los 180 días según los minutos: [minutos, mediana, 1 de cada 10 queda por debajo, 1 de cada 10 pasa]. Definitivas (31 de diciembre): diez personas, 180 días seguidos; las da el simulador del algoritmo.
  const CURVA = [[0, 0, 0, 0], [5, 60, 45, 110], [10, 125, 90, 220], [15, 190, 150, 360], [20, 250, 210, 480], [30, 390, 330, 750], [45, 620, 480, 1150], [60, 830, 670, 1540], [90, 1270, 990, 2310], [120, 1690, 1330, 3070], [180, 2560, 2030, 4500]];
  const linea = (m, c) => { const k = CURVA.findIndex(([x]) => x >= m), [a, b] = [CURVA[k - 1], CURVA[k]]; return Math.round((a[c] + (b[c] - a[c]) * (m - a[0]) / (b[0] - a[0])) / 5) * 5; }, mil = (x) => x.toLocaleString("es", { useGrouping: "always" });
  if ($("#campo")) { const campo = $("#campo"), mando = $("#minutos"), cs = [...campo.dataset.c].map((c) => { const i = document.createElement("i"); i.textContent = c; return i; }); campo.append(...cs);
  const tiempo = (m) => m < 60 ? m + " minutos" : (m === 60 ? "1 hora" : Math.floor(m / 60) + (m < 120 ? " hora" : " horas") + (m % 60 ? " y " + m % 60 + " minutos" : ""));
  const pinta = () => {
    const m = +mando.value, p = linea(m, 1), bajo = linea(m, 2), alto = linea(m, 3);
    $("#min").textContent = tiempo(m); $("#palabras").textContent = mil(p); $("#entre").textContent = `Entre ${mil(bajo)} y ${mil(alto)}, según la persona.`; mando.setAttribute("aria-valuetext", `${tiempo(m)} al día, ${p} palabras que recordarías en seis meses`);
    mando.style.setProperty("--v", (m - 5) / 175 * 100 + "%"); cs.forEach((e, i) => { const x = i * 12 < p ? "si" : i * 12 < alto ? "tal" : ""; if (e.className !== x) e.className = x; });
  };
  mando.oninput = pinta; pinta(); }
}
