// EJEMPLO-DE-JUEZ: respuestas inventadas para revisar el diseño de la parte hablada sin el modelo. No oye ni analiza nada.
// Solo lo pone web/ver.py, y solo si en la copia no está el juez de verdad. web/armar.py no lo copia y se detiene si lo encuentra.
// Contesta lo mismo que pronunciacion/grande/juez-worker.js: si cambian esos mensajes, cambia este archivo.
"use strict";
if (["localhost", "127.0.0.1"].includes(location.hostname)) (() => {
  const CASOS = { bien: "Todo bien", mal: "Un tono que no coincidió", duda: "Un sonido en duda", nada: "No se oyó" }; let caso = "bien";
  // Si esta copia se abrió antes sin juez, la app lo recuerda y no lo vuelve a intentar sola.
  try { for (const k of Object.keys(localStorage)) if (/-juez(-dia)?$/.test(k)) localStorage.removeItem(k); } catch (e) {}

  const FORMA = { 1: [5, 5, 5], 2: [3, 3.4, 5], 3: [2.2, 1, 2.6], 4: [5, 3.4, 1], 0: [3, 2.6, 2.2] }, LARGO = .4;
  const altura = (p, u) => (u < .5 ? p[0] + (p[1] - p[0]) * u * 2 : p[1] + (p[2] - p[1]) * (u * 2 - 1));
  function contesta({ id, syllables, center, soloCurva }) {
    const n = syllables.length, c = center ?? 20, frames = [], heard = [], units = [], tones = [], free = [], v3 = { short: caso === "nada", syl: [] };
    syllables.forEach((s, k) => {
      const [i, f] = Juez.canon(s.i, s.f), malo = !soloCurva && caso === "mal" && k === n - 1, duda = caso === "duda" && k === 0, forma = malo ? FORMA[s.t === 4 ? 1 : 4] : FORMA[s.t];
      for (let m = 0; m < 40; m++) frames.push({ t: k * LARGO + m * .01, st: k && m < 7 ? null : (altura(forma, m / 39) + (soloCurva ? 0 : -.35 + .12 * Math.sin(m / 5)) - 3) * 2.6 + c - 1.5 });
      if (i) { units.push({ syl: k, kind: "i", name: i, estado: duda ? "duda" : "ok" }); free.push({ s: i }); }
      units.push({ syl: k, kind: "f", name: Juez.written(i, f), estado: duda && !i ? "duda" : "ok" }); free.push({ s: f });
      tones.push({ expected: s.t, estado: malo ? "mal" : "ok" });
      const uno = (largo, e) => Array.from({ length: largo }, (_, j) => (j === e ? 0 : -9));
      heard.push({ ini: uno(Juez.INI.length, Juez.INI.indexOf(i)), fin: uno(Juez.FIN.length, Juez.FIN.indexOf(f)), tone: uno(5, ((malo ? (s.t === 4 ? 1 : 4) : s.t) + 4) % 5) });
      v3.syl.push({ ini: { z: 3 }, fin: { z: 3 }, tone: { z: malo ? -9 : 3, thr: 0, measurable: true } });
    });
    const estado = caso === "mal" || caso === "duda" ? caso : "bien";
    return { type: "result", id, grande: true, frames, heard, free, v3, edge: Array.from({ length: n + 1 }, (_, k) => k * LARGO),
      veredicto: caso === "nada" ? { problem: "No te oí. Acércate al micrófono y repite." } : { units, tones, estado, ok: estado === "bien" } };
  }

  const DeVerdad = self.Worker;
  self.Worker = class {
    constructor(u, o) { if (!/grande\/juez-worker\.js/.test(u)) return new DeVerdad(u, o); this.di({ type: "starting" }, 50); this.di({ type: "ready", grande: true, v3: true }, 60); }
    di(data, ms) { setTimeout(() => { if (!this.fin && this.onmessage) this.onmessage({ data }); }, ms); }
    postMessage(d) { this.di(contesta(d), d.soloCurva ? 0 : 600); }
    terminate() { this.fin = true; }
  };

  const tira = document.createElement("div"), elige = document.createElement("select"); tira.id = "ejemplo-juez";
  tira.style.cssText = "display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:center;padding:8px 12px;background:#ffd34d;color:#1a1400;font:600 14px/1.3 system-ui,sans-serif";
  elige.style.cssText = "font:inherit;color:#1a1400;background:#fff;border:1px solid #1a1400;border-radius:6px;padding:4px 6px;width:auto;min-height:32px"; elige.setAttribute("aria-label", "Qué respuesta de ejemplo mostrar");
  for (const [v, t] of Object.entries(CASOS)) elige.append(new Option(t, v)); elige.onchange = () => { caso = elige.value; };
  tira.append("Ejemplo: al hablar, tu voz no se analiza. Mostrar:", elige); document.body.prepend(tira);
})();
