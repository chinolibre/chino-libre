// Duelo (d): dos palabras parecidas, una contra otra, en rondas rápidas. Cuándo se abre y cuándo vuelve lo decide nucleo.js; aquí solo se juega.
// x.u = { a, b, por }: las dos palabras y en qué se parecen (lo que dice Nucleo.vecinos).
// DUELOS (opcional, datos/): { "买|卖": { idea, frases: [["我想□一杯咖啡。", "买", "Quiero comprar un café."]] } }. Sin él se usan las frases y significados de cada palabra.
"use strict";
(() => {
  const N = Nucleo, U = Practica.util, T = U.teclas, RONDAS = 6, PAUSA = 650;
  const zh = (t, clase = "") => el("span", { clase: "han " + clase, lang: "zh" }, t);
  const datos = (a, b) => { const D = typeof DUELOS === "undefined" ? {} : DUELOS; return D[a.h + "|" + b.h] || D[b.h + "|" + a.h] || {}; };
  const ES = (w) => w.usos[0].es;
  const nombre = (x) => [zh(x.u.a.h + " · " + x.u.b.h), ", " + x.u.por];

  // Lo que se oye, con los tonos que cambian al hablar: 意识 (yì shí) y 一时 (yī shí) se escriben distinto en pinyin y suenan igual.
  const sonido = (w) => { const t = Pinyin.hablado(w.h, w.p); return w.p.split(/\s+/).map((s, i) => Pinyin.silaba(s).letras + t[i]).join(" "); };
  // Preguntas posibles para este par. Cada una tiene una sola respuesta: si no se puede asegurar, no se usa.
  function preguntas({ a, b, por }) {
    if (a.h === b.h) return []; // el mismo carácter con dos lecturas no se puede enfrentar por escrito
    const out = [], ws = [a, b], propias = datos(a, b).frases || [];
    // Dos cuantificadores: lo que los separa es el sustantivo, y la frase en español dice cuál. Sin los que admiten los dos.
    if (a.cl) { ws.forEach((w, i) => { const otro = ws[1 - i].h; for (const p of w.cl.pares) if (!(p.vale || "").split(" ").includes(otro)) out.push({ tipo: "hueco", gana: i, f: "一□" + p.h, es: p.es, par: p.h }); }); return out; }
    if (sonido(a) !== sonido(b) && ws.every((w) => Voz.tiene(w.h, w.p))) ws.forEach((w, i) => out.push({ tipo: "oir", gana: i }));
    if (!N.mismoSentido(a, b)) ws.forEach((w, i) => out.push({ tipo: "sentido", gana: i }));
    for (const [f, h, es] of propias) { const i = ws.findIndex((w) => w.h === h); if (i >= 0) out.push({ tipo: "hueco", gana: i, f, es }); }
    // Las frases de cada palabra solo sirven si la otra no cabe: entre palabras que se confunden por el significado no hay garantía.
    if (!propias.length && por !== "se confunde por el significado") ws.forEach((w, i) => { const u = w.usos[0], otra = ws[1 - i].h; if (u.f && u.t && u.f.split(w.h).length === 2 && !u.f.includes(otra)) out.push({ tipo: "hueco", gana: i, f: u.f.replace(w.h, "□"), es: u.t }); });
    // Gramaticales: las frases de su tarjeta donde la otra es una de las opciones, así que solo cabe una.
    if (!propias.length) ws.forEach((w, i) => { for (const u of w.usos) if (u.frases && [...(u.opciones || [])].includes(ws[1 - i].h)) for (const [f, es] of u.frases) out.push({ tipo: "hueco", gana: i, f, es }); });
    return out;
  }
  // Entre dos que se confunden por el significado (也许 y 或许), «¿Cuál suena?» no separa nada: hace falta otra pregunta para cada una.
  const alcanza = (u, todas) => { const p = todas.filter((q) => q.tipo !== "oir" || u.por !== "se confunde por el significado"); return [0, 1].every((i) => p.some((q) => q.gana === i)); };
  const puede = (u) => alcanza(u, preguntas(u));
  // Las frases, solo con palabras que la persona ya sabe. Un duelo nuevo espera a tenerlas; uno ya abierto, o el de dos que cruzó, sale con las que menos desconocidas traen.
  const piezas = (u) => (q) => q.par ? [q.par] : N.palabrasDe(q.f.replace("□", [u.a, u.b][q.gana].h)), suya = (u, i) => [u.a, u.b][i].h;
  const leidas = (u) => { const p = preguntas(u); return [0, 1].flatMap((i) => { const hs = p.filter((q) => q.gana === i && q.tipo === "hueco"); return [...p.filter((q) => q.gana === i && q.tipo !== "hueco"), ...N.enteras(hs, piezas(u), suya(u, i))]; }); };
  const lee = (u) => alcanza(u, leidas(u));
  const mejores = (u) => { const l = leidas(u); return alcanza(u, l) ? l : [0, 1].flatMap((i) => { const hs = preguntas(u).filter((q) => q.gana === i && q.tipo === "hueco"); return [...l.filter((q) => q.gana === i && q.tipo !== "hueco"), ...(hs.length ? N.legibles(hs, piezas(u), suya(u, i)) : [])]; }); };
  // Seis rondas: tres para cada palabra, sin que salga la misma más de dos veces seguidas y rotando el tipo de pregunta.
  function sortear(u) {
    const todas = mejores(u), por = [0, 1].map((i) => todas.filter((q) => q.gana === i).sort(() => Math.random() - 0.5)), out = [];
    const falta = [RONDAS / 2, RONDAS / 2];
    for (let n = 0; n < RONDAS; n++) {
      const [y, z] = out.slice(-2), prohibido = y && z && y.gana === z.gana ? y.gana : -1;
      let i = prohibido >= 0 ? 1 - prohibido : Math.random() < falta[0] / (falta[0] + falta[1]) ? 0 : 1;
      if (!falta[i]) i = 1 - i;
      const lista = por[i], ult = out[out.length - 1], k = Math.max(0, lista.findIndex((q) => !ult || q.tipo !== ult.tipo)), q = lista.splice(k, 1)[0];
      lista.push(q); out.push(q); falta[i]--;
    }
    return out;
  }
  // Las dos, lado a lado: lo que se compara es lo que las separa.
  function cara(w, marca = "") {
    return el("div", { clase: "rival " + marca }, zh(w.h, "gigante"), pin(w.h, w.p, "p", "pinyin"), el("p", {}, w.usos ? w.usos.slice(0, 2).map((u) => u.es).join("; ") : ES(w)), Voz.tiene(w.h, w.p) ? boton("Oír", () => decir(w), "liga") : null);
  }
  const frente = (a, b, m = []) => el("div", { clase: "rivales" }, cara(a, m[0]), cara(b, m[1]));
  const QUE = { "suena igual": "Suenan igual: solo el carácter y el sentido las separan.", "suena parecido, con otro tono": "Mismas letras, otro tono.", "se escribe parecido": "Se escriben casi igual: mira el trazo que cambia.", "se confunde por el significado": "En español se parecen. Fíjate en las frases: ahí se ve qué las separa.", "dos cuantificadores que cruzaste": "La clave está en lo que cuentas, no en el sonido.", "las cruzaste": "Las respondiste una por otra." };

  function verDuelo(x) {
    const { a, b, por } = x.u, ws = [a, b], idea = datos(a, b).idea || QUE[por] || "", rondas = sortear(x.u), hacia = [0, 0], pista = !x.repaso && (!x.carta || !!x.presenta); // pista: acaba de ver qué las separa, así que acertar vale menos y se vuelve a preguntar pronto
    let n = 0, bien = 0; const van = [];
    const acabar = () => {
      const malas = RONDAS - bien;
      // Dos o más veces la misma palabra sin reconocer: esa vuelve hoy a su propia tarjeta.
      if (!x.repaso) hacia.forEach((v, i) => { if (v >= 2) N.culpar(ws[i].cl ? "q~" + ws[i].h + "~" + ws[i].cl.pares[0].h : "s~" + ws[i].id + "~" + ws[i].usos[0].n); });
      const n = malas === 0 ? 3 : malas === 1 ? 2 : 1; if (pista) U.senalar({ pi: 1 });
      U.nota(x, pista ? Math.min(2, n) : n, (Date.now() - U.desde()) / 1000);
    };
    const ronda = () => {
      if (U.actual() !== x) return;
      const q = rondas[n], w = ws[q.gana], caja = el("div", { clase: "duelo", lang: "zh" }), pie = el("div", { clase: "bloque detalle" });
      const pide = q.tipo === "oir" ? (() => { const o = boton("", () => decir(w), "oir", { "aria-label": "Oír otra vez" }); o.innerHTML = SONIDO; return [el("p", { clase: "sentido" }, "¿Cuál suena?"), o]; })()
        : q.tipo === "sentido" ? [el("p", { clase: "rotulo" }, "¿Cuál significa esto?"), el("p", { clase: "pregunta" }, ES(w))]
          : [el("p", { clase: "rotulo" }, "¿Cuál va en el hueco?"), frase(q.f, "□", "gr"), el("p", { clase: "suave" }, q.es)];
      let hecho = false;
      const sigue = () => { if (!hecho || U.actual() !== x) return; n++; hecho = false; n < RONDAS ? ronda() : acabar(); };
      const elegir = (i) => {
        if (hecho) return; hecho = true;
        const ok = i === q.gana; ok ? bien++ : hacia[q.gana]++; van.push([q.tipo, q.gana, ok ? 1 : 0]); U.senalar({ du: van });
        [...caja.children].forEach((bt, j) => { bt.disabled = true; bt.className = j === q.gana ? "si" : j === i ? "no" : ""; });
        U.soltar();
        // El acierto no se detiene: el ritmo es parte del ejercicio. Pero la palabra se oye entera antes de pasar a la otra.
        if (ok) { if (q.tipo !== "oir") decir(w); return void setTimeout(() => setTimeout(sigue, Math.min(1500, Voz.queda())), PAUSA); }
        T.Enter = T[" "] = sigue; T.r = () => decir(w); decir(w);
        pie.replaceChildren(el("p", { clase: "veredicto no", role: "status" }, "Era " + w.h), frente(a, b, q.gana ? ["", "gana"] : ["gana", ""]), el("p", { clase: "idea" }, idea), ...[reporte(w)].filter(Boolean));
        U.abajo.replaceChildren(boton("Seguir", sigue, "fuerte"));
      };
      U.soltar(); if (q.tipo === "oir") T.r = () => decir(w);
      ws.forEach((v, i) => { caja.append(boton(v.h, () => elegir(i))); T[i + 1] = () => elegir(i); });
      U.poner([el("p", { clase: "rotulo" }, "Duelo · " + (n + 1) + " de " + RONDAS), ...pide, caja, pie], []);
      if (q.tipo === "oir") decir(w);
    };
    if ((x.carta && !x.presenta) || x.repaso) return ronda();
    U.soltar(); T.Enter = T[" "] = ronda;
    U.poner([el("p", { clase: "rotulo" }, x.presenta ? "Se te cruzaron" : "Duelo nuevo"), el("h2", {}, "Que no se te crucen"), frente(a, b), el("p", { clase: "idea" }, idea)], [boton("Empezar", ronda, "fuerte")]);
  }
  Practica.registrar("d", verDuelo, nombre);
  self.Duelo = { puede, lee, preguntas, sortear };
})();
