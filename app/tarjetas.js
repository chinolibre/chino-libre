// Tarjetas que no son de una palabra: oído (m), cuantificador (q), molde de frase (f), regla con error (r) y frase propia (x).
// También los componentes de un carácter, que se muestran al presentar una palabra y al responder su carácter.
"use strict";
const Componentes = (() => {
  let datos = null, carga = null;
  const cargar = () => carga || (carga = fetch("datos/componentes.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => { datos = d; }).catch((x) => { carga = null; throw x; }));
  // Solo los caracteres que se parten en piezas claras. Con tipo "ps", una pieza da el sentido y otra el sonido.
  function lineas(h) {
    if (!datos) return [];
    return [...new Set([...h])].map((c) => { const d = datos[c]; return d && d[0] ? { c, partes: [...d[0]], sem: d[1] === "ps" && d[2] && d[3] ? d[2] : null, fon: d[1] === "ps" && d[2] && d[3] ? d[3] : null } : null; }).filter(Boolean);
  }
  const zh = (t) => el("span", { clase: "han", lang: "zh" }, t);
  function nodo(h) {
    const caja = el("div", { clase: "componentes", hidden: true });
    const llenar = () => { const ls = lineas(h); caja.hidden = !ls.length; caja.replaceChildren(...ls.map((l) => el("p", {}, zh(l.c + " = " + l.partes.join(" + ")), l.sem ? [": ", zh(l.sem), l.sem === "玉" ? " (jade, que a la izquierda se escribe 王)" : null, " da el sentido, ", zh(l.fon), " da el sonido"] : null))); };
    if (datos) llenar(); else cargar().then(llenar).catch(() => {});
    return caja;
  }
  return { cargar, nodo, lineas };
})();

(() => {
  const N = Nucleo, U = Practica.util, T = U.teclas;
  const baraja = (xs) => xs.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const seg = () => (Date.now() - U.desde()) / 1000;
  const zh = (t, clase = "") => el("span", { clase: "han " + clase, lang: "zh" }, t);
  const dato = (f) => { try { return f() || []; } catch (x) { return []; } };
  const CLA = dato(() => CLASIFICADORES), ANTES = dato(() => DELANTE);
  const esClas = new Map(CLA.map((c) => [c.h, c]));
  // Lo que puede ir justo antes de un cuantificador dentro de una frase: números y demostrativos.
  const CUENTA = new Set([..."一二两三四五六七八九十百几这那哪每半"]);
  const seguir = (al, fin = false) => { U.soltar(); if (fin) U.pendiente(al); T.Enter = T[" "] = al; return boton("Seguir", al, "fuerte"); };
  const veredicto = (ok, texto) => el("p", { clase: "veredicto " + (ok ? "si" : "no"), role: "status" }, texto);

  // La parte hablada de una tarjeta, después de responder. Devuelve null si no hay módulo, si la persona no puede hablar o si el juez no conoce esos sonidos.
  // Con el pinyin a la vista, el primer intento cuenta en el registro de sonidos; no cambia la nota de la tarjeta.
  const puedeHablar = (o) => Practica.habla && Empalme.puedeDecir(o);
  function hablada(o, { rotulo = "Dilo en voz alta", frase = false, ...mas } = {}) {
    if (!puedeHablar(o)) return null;
    const nodo = el("div", { clase: "zona-decir" });
    Empalme.decir(nodo, o, { frase, alResultado: (r) => { if (!frase && r.primero) N.sonar(r.unidades); }, ...mas });
    return el("section", { clase: "hablada" }, el("p", { clase: "rotulo" }, rotulo), nodo);
  }

  // Frase con el pinyin encima de cada carácter, pintado por tonos. fichas: palabras; p: una entrada de pinyin por palabra (guion entre sílabas).
  function conPinyin(fichas, p, clase = "") {
    const texto = fichas.join(""), s = Pinyin.deFrase(texto, p), linea = el("p", { clase: "frase con-pinyin " + clase, lang: "zh" });
    if (!s) { linea.className = "frase " + clase; linea.append(texto); return linea; }
    let k = 0, grupo = null;
    for (const c of texto) {
      const x = /\p{Script=Han}/u.test(c) ? s[k++] : null;
      if (x && x.inicio) linea.append(grupo = el("span", { clase: "voz" }));
      (grupo || linea).append(x ? el("ruby", {}, c, el("rt", { lang: "zh-Latn", clase: claseTono(x.tono, x.suena), title: avisoTono(x.tono, x.suena) }, x.s)) : c);
    }
    return linea;
  }
  // El botón solo existe si hay audio de esa frase.
  function oirFrase(fichas, p) {
    const dicha = { h: fichas.join(""), p: p.join(" ").replace(/-/g, " ") };
    return Voz.tiene(dicha.h, dicha.p) ? dicha : null;
  }

  // ====================================================================
  // Oído (m): una ronda de cinco ensayos por contraste. No se dice cuál sonó hasta responder.
  // ====================================================================
  const ENSAYOS = 5;
  const silaba = (clave) => ({ h: "字", p: Pinyin.escribir(clave) });           // la voz de una sílaba suelta se busca por su pinyin
  const palabra = (clave) => { const [h, p] = clave.split("|"); return { h, p }; };
  const patron = (pat) => el("span", { clase: "patron" }, pat.split("-").flatMap((t, i) => [i ? " + " : null, el("b", { clase: "t" + t }, +t ? t : "neutro")]));
  const nombreOido = (x) => "Oído: " + x.u.nombre;
  function verOido(x) {
    const c = x.u, cadena = c.tipo === "cadena";
    // Ensayos de la ronda: lados repartidos parejo y sin repetir material.
    const lados = cadena ? c.opciones : c.lados, orden = baraja(Array.from({ length: ENSAYOS }, (_, i) => i % lados.length));
    const pares = cadena ? null : baraja(c.pares), usadas = new Set();
    const ensayos = orden.map((lado, i) => {
      if (!cadena) { const par = pares[i % pares.length]; return { lado, par, suena: silaba(par[lado]) }; }
      const lista = c.palabras[lados[lado]].filter((k) => !usadas.has(k)), k = lista[Math.floor(Math.random() * lista.length)] || c.palabras[lados[lado]][0];
      usadas.add(k); return { lado, suena: palabra(k) };
    });
    let n = 0, bien = 0;
    const falladas = [], ronda = [];
    // Cierre de la ronda: el mismo contraste, ahora con la boca. Se dice lo que se falló al oír o, si no falló nada, uno al azar. La nota ya está puesta por el oído.
    const decirlo = (nota, t) => {
      const cierra = () => U.nota(x, nota, t), i = falladas.length ? falladas[falladas.length - 1] : Math.floor(Math.random() * ENSAYOS), s = ensayos[i].suena;
      const caja = x.repaso ? null : hablada(Empalme.objetivo(s.h, s.p), { rotulo: "Ahora dilo tú", alPasar: cierra });
      if (!caja) return cierra();
      Voz.intento([s]);
      U.poner([rotulo(), cadena ? zh(s.h, "grande") : null, pin(s.h, s.p, "p", "pinyin"), idea(), el("div", { clase: "fila", estilo: "justify-content:center" }, boton("Oír", () => decir(s)), boton("Oír más lento", () => decir(s, true))), caja], [seguir(cierra, true)]);
      T.r = () => decir(s);
    };
    const rotulo = () => el("p", { clase: "rotulo" }, "Oído · " + c.clase);
    const idea = () => el("p", { clase: "idea" }, c.idea);
    const ensayo = () => {
      const t = ensayos[n], b = boton("", () => decir(t.suena), "oir", { "aria-label": "Oír otra vez" }), caja = el("div", { clase: "lados" + (cadena ? " patrones" : ""), lang: cadena ? null : "zh-Latn" }), abajoTxt = el("div", { clase: "bloque detalle" });
      b.innerHTML = SONIDO; Voz.intento(cadena ? [t.suena] : t.par.map(silaba)); // cada ensayo es un intento: las opciones se comparan con la misma voz
      const textos = cadena ? lados.map(patron) : t.par.map((k) => Pinyin.escribir(k));
      let respondido = false;
      const elegir = (i) => {
        if (respondido) return void (cadena || decir(silaba(t.par[i]))); // ya respondió: la opción solo suena
        respondido = true;
        const ok = i === t.lado; if (ok) bien++; ronda.push([lados[t.lado], ok ? 1 : 0]); U.senalar({ en: ronda });
        if (!x.repaso) { N.pieza("m:" + c.id, ok); N.pieza("m:" + c.id + ":" + lados[t.lado], ok); }
        // Tras responder, cada opción suena: se comparan los lados con el oído ya avisado.
        [...caja.children].forEach((bt, j) => {
          bt.className = j === t.lado ? "si" : j === i ? "no" : "";
          if (cadena) bt.disabled = true; else bt.setAttribute("aria-label", "Oír " + bt.textContent);
        });
        const ultimo = n === ENSAYOS - 1;
        abajoTxt.replaceChildren(...[veredicto(ok, ok ? "Bien" : cadena ? ["Era ", patron(lados[t.lado])] : "Era " + textos[t.lado]),
          cadena ? el("p", {}, zh(t.suena.h, "grande"), " ", pin(t.suena.h, t.suena.p, "b")) : el("p", { clase: "chico suave" }, "Toca cada una para compararlas."),
          ok ? null : idea(), ultimo ? el("p", { clase: "suave" }, "Ronda: " + bien + " de " + ENSAYOS) : null].filter(Boolean));
        if (!ok) falladas.push(n);
        const sigue = () => { n++; if (n < ENSAYOS) return ensayo(); decirlo(bien === ENSAYOS ? 3 : bien === ENSAYOS - 1 ? 2 : 1, seg()); };
        U.abajo.replaceChildren(seguir(sigue)); T.r = () => decir(t.suena);
        if (!cadena) lados.forEach((_, j) => { T[j + 1] = () => decir(silaba(t.par[j])); });
      };
      U.soltar(); T.r = () => decir(t.suena);
      textos.forEach((tx, i) => { caja.append(boton(tx, () => elegir(i))); T[i + 1] = () => elegir(i); });
      U.poner([rotulo(), el("p", { clase: "sentido" }, cadena ? "¿Qué tonos oyes?" : "¿Cuál suena?"), b, caja, abajoTxt, el("p", { clase: "chico suave" }, (n + 1) + " de " + ENSAYOS)], []);
      decir(t.suena);
    };
    // La primera vez se explica qué oír y se dejan probar los lados; después, directo a la ronda.
    if (x.carta || x.repaso) return ensayo();
    const muestra = cadena ? lados.map((l) => [patron(l), palabra(c.palabras[l][0])]) : c.pares[0].map((k) => [Pinyin.escribir(k), silaba(k)]);
    const caja = el("div", { clase: "lados" + (cadena ? " patrones" : ""), lang: cadena ? null : "zh-Latn" }, muestra.map(([tx, s]) => boton(tx, () => decir(s))));
    Voz.intento(muestra.map((m) => m[1])); U.soltar(); T.Enter = T[" "] = ensayo;
    U.poner([el("p", { clase: "rotulo" }, "Oído nuevo · " + c.clase), el("h2", {}, c.nombre), idea(), el("p", { clase: "chico suave" }, "Toca para oír la diferencia."), caja], [boton("Empezar la ronda", ensayo, "fuerte")]);
  }

  // ====================================================================
  // Cuantificador (q): el par sustantivo-cuantificador. Sin pista de forma antes de responder.
  // ====================================================================
  // «un/una {s}» → «una mesa». Si el género no es seguro se deja la forma doble.
  const FEM = new Set("foto moto mano calle llave flor nube torre porción orden serie frase sal piel luz vez red pared".split(" ")), MASC = new Set("mapa idioma poema paraguas día problema sofá planeta sistema programa tema clima peine puente paquete pasaporte restaurante aire traje elefante".split(" "));
  function genero(es) {
    const w = es.split(" ")[0].toLowerCase();
    return FEM.has(w) ? "f" : MASC.has(w) ? "m" : /(a|ción|sión|dad|tad|tud)$/.test(w) ? "f" : /(o|[lrnszxíi]|ús|és)$/.test(w) ? "m" : null;
  }
  function enEspanol(d, par) {
    const pl = d[2].includes("{pl}"), g = genero(par.es);
    return d[2].replace(/([^\s\/¿]+)\/(\S+)/, (_, m, f) => !g ? m + "/" + f : g === "m" ? m : f.length < 3 ? m.slice(0, -f.length) + f : f).replace("{s}", par.es).replace("{pl}", par.pl);
  }
  const nombrePar = (x) => [zh(x.u.cl.h + " + " + x.u.par.h), ", " + x.u.par.es];
  function verPar(x) {
    const { cl, par } = x.u, prueba = !!(x.prueba || x.u.prueba), carta = x.carta || N.e.cartas[x.k];
    const lista = (par.delante || cl.delante || "").split(" ").filter(Boolean), antes = ANTES.filter((d) => !lista.length || lista.includes(d[0]));
    const dd = antes.length ? antes : ANTES, d = x.d || (x.d = dd[(carta ? carta.r + (x.repaso || 0) : Math.floor(Math.random() * dd.length)) % dd.length]); // fijo en el ítem: el repaso del bloque corrige el mismo
    // Opciones: todos los cuantificadores ya abiertos; si son pocos, se completa con otros hasta seis. Con más de doce, los del mismo grupo primero.
    const abiertos = new Set(Object.keys(N.e.cartas).filter((k) => k[0] === "q" && k[1] === "~").map((k) => k.split("~")[1]).filter((h) => esClas.has(h)));
    abiertos.delete(cl.h);
    let otros = baraja([...abiertos]);
    if (otros.length > 11) otros = [...otros.filter((h) => esClas.get(h).grupo === cl.grupo), ...otros.filter((h) => esClas.get(h).grupo !== cl.grupo)].slice(0, 11);
    for (const c of [esClas.get("个"), ...CLA.filter((c) => c.grupo === cl.grupo), ...CLA]) { if (otros.length >= 5) break; if (c && c.h !== cl.h && !otros.includes(c.h)) otros.push(c.h); }
    const op = baraja([cl.h, ...otros]), caja = el("div", { clase: "opciones cuantis", lang: "zh", estilo: "--col:" + (op.length <= 6 ? 3 : 4) });
    const hueco = el("span", { clase: "hueco" }, "\u3000"), linea = el("p", { clase: "frase gr", lang: "zh" }, d[0], hueco, par.h + (d[0] === "几" ? "？" : "")), detalle = el("div", { clase: "bloque detalle" });
    // Lo que se dice: número (o demostrativo) y cuantificador, dos sílabas, que es lo que el juez tiene medido.
    const trozo = Empalme.objetivo(d[0] + cl.h, d[1] + " " + cl.p), conPar = [d[1], cl.p, par.p].join(" ");
    const dilo = (rotulo) => hablada(trozo, { rotulo });
    let primera = null;
    const elegir = (o) => {
      if (o === primera) return;
      const ok = o === cl.h, vale = !ok && (par.vale || "").split(" ").includes(o), n = ok ? 3 : vale ? 2 : 1, t = seg();
      if (n === 1 && !primera && !prueba && U.otraVez(x)) { primera = o; const b = [...caja.children].find((y) => y.textContent === o); b.disabled = true; b.className = "no"; return void detalle.replaceChildren(U.pideOtra()); }
      [...caja.children].forEach((b) => { b.disabled = true; if (b.textContent === cl.h) b.className = "si"; else if (b.textContent === o) b.className = vale ? "casi" : "no"; });
      if (!x.repaso) N.pieza("q:" + cl.h, (ok || vale) && !primera);
      hueco.textContent = cl.h; hueco.classList.add("lleno");
      if (!ok || primera) U.senalar({ x: [primera, ok ? null : o].filter(Boolean) });
      const elegido = esClas.get(o), sigue = () => U.nota(x, primera ? Math.min(2, n) : n, t, { olvido: !!primera });
      detalle.replaceChildren(...[
        veredicto(ok || vale, ok ? (prueba ? "Bien, y con un sustantivo que nunca practicaste" : "Bien") : vale ? "También se dice con " + o + "; el específico es " + cl.h : "Era " + cl.h),
        pin(d[0] + cl.h + par.h, conPar, "p", "pinyin chico"),
        ok ? null : el("p", { clase: "idea" }, zh(cl.h), ": " + cl.idea),
        !ok && !vale && elegido ? el("p", { clase: "idea suave" }, zh(o), ": " + elegido.idea) : null,
        prueba ? el("p", { clase: "chico suave" }, ok ? cl.h + " queda dominado." : "La prueba de " + cl.h + " vuelve en una semana con otro sustantivo.") : null,
        x.repaso ? null : dilo(["Ahora dilo: ", zh(d[0] + cl.h)])].filter(Boolean));
      const voz = { h: cl.h, p: cl.p }; decir(voz);
      U.abajo.replaceChildren(seguir(sigue, true)); T.r = () => decir(voz);
    };
    op.forEach((o) => caja.append(boton(o, () => elegir(o))));
    const enRejilla = (nota) => {
      U.soltar(); op.forEach((o, i) => { if (i < 9) T[i + 1] = () => elegir(o); });
      U.poner([el("p", { clase: "rotulo" }, prueba ? "Prueba de dominio: un sustantivo nuevo" : "¿Qué cuantificador va?"), el("p", { clase: "sentido" }, enEspanol(d, par)), linea, nota ? el("p", { clase: "chico suave" }, nota) : null, caja, detalle], []);
    };
    // Un par ya visto se responde hablando, sin opciones: recordar cuesta más que reconocer y deja más memoria. Si no coincide, la rejilla
    // separa las dos causas: si allí acierta, sabía el cuantificador y falló la pronunciación; si no, falló la memoria.
    // El primer par de un cuantificador llega presentado: qué cuenta, cómo suena y el par entero. Preguntarlo a ciegas solo medía la suerte.
    if (!carta && !prueba && !x.repaso && !Object.keys(N.e.cartas).some((k) => k.startsWith("q~" + cl.h + "~"))) {
      const voz = { h: cl.h, p: cl.p }, sigue = () => { U.presentado(); enRejilla(); };
      U.soltar(); T.Enter = T[" "] = sigue; T.r = () => decir(voz);
      U.poner([el("p", { clase: "rotulo" }, "Cuantificador nuevo"), zh(cl.h, "grande"), pin(cl.h, cl.p, "p", "pinyin"), el("p", { clase: "idea" }, cl.idea), el("p", { clase: "frase gr", lang: "zh" }, d[0], el("mark", {}, cl.h), par.h), pin(d[0] + cl.h + par.h, conPar, "p", "pinyin chico"), el("p", { clase: "sentido" }, enEspanol(d, par)),
        el("div", { clase: "fila", estilo: "justify-content:center" }, boton("Oír", () => decir(voz)), boton("Oír más lento", () => decir(voz, true)))], [boton("Ya lo vi: pregúntame", sigue, "fuerte")]);
      return decir(voz);
    }
    if (!carta || prueba || !puedeHablar(trozo)) return enRejilla();
    const zona = el("div", { clase: "zona-decir" });
    const dicho = (r) => {
      if (r.estado !== "bien") return enRejilla("Algo no coincidió. Elige primero cuál va; luego lo dices leyendo.");
      const t = seg(), sigue = () => U.nota(x, 3, t);
      if (!x.repaso) { N.pieza("q:" + cl.h, true); N.sonar(r.unidades); }
      hueco.textContent = cl.h; hueco.classList.add("lleno");
      const voz = { h: cl.h, p: cl.p };
      U.poner([el("p", { clase: "sentido" }, enEspanol(d, par)), linea, veredicto(true, "Bien, y bien dicho"), pin(d[0] + cl.h + par.h, conPar, "p", "pinyin chico"), el("p", { clase: "idea" }, zh(cl.h), ": " + cl.idea)], [seguir(sigue, true)]);
      T.r = () => decir(voz);
    };
    U.soltar();
    U.poner([el("p", { clase: "rotulo" }, "Di el número y el cuantificador"), el("p", { clase: "sentido" }, enEspanol(d, par)), linea, zona], [boton("Elegir sin hablar", () => { Empalme.desmontar(); enRejilla(); })]);
    Empalme.decir(zona, trozo, { ciego: true, etiqueta: "Decirlo", alResultado: dicho, alPasar: () => enRejilla("El juez no pudo decidir. Elígelo aquí.") });
  }

  // ====================================================================
  // Armar con fichas: la base de los moldes (f) y de las frases propias (x). Nada se marca hasta «Comprobar».
  // ====================================================================
  // fichas: [{ t, trampa }]. alComprobar recibe lo armado, en orden, y cuántas veces se deshizo; si devuelve true, la frase queda abierta para otro intento.
  function armador(fichas, alComprobar) {
    const pozo = el("div", { clase: "fichas", lang: "zh" }), linea = el("div", { clase: "armada", lang: "zh", "aria-label": "Tu frase" }), puestas = [];
    let deshechos = 0, cerrado = false;
    const comprobar = boton("Comprobar", () => { if (puestas.length && !cerrado) { cerrado = true; if (alComprobar(puestas.map((f) => f.dato), deshechos) === true) cerrado = false; } }, "fuerte crece", { disabled: true });
    const quitar = boton("Deshacer ficha", () => sacar(puestas[puestas.length - 1]), "", { disabled: true });
    const pinta = () => { linea.replaceChildren(...puestas.map((f) => f.arriba)); comprobar.disabled = quitar.disabled = !puestas.length; };
    const sacar = (f) => { if (!f || cerrado) return; puestas.splice(puestas.indexOf(f), 1); f.abajo.classList.remove("usada"); f.abajo.disabled = false; deshechos++; pinta(); };
    const meter = (f) => { if (cerrado || puestas.includes(f)) return; puestas.push(f); f.abajo.classList.add("usada"); f.abajo.disabled = true; pinta(); };
    const todas = baraja(fichas).map((dato) => { const f = { dato }; f.abajo = boton(dato.t, () => meter(f)); f.arriba = boton(dato.t, () => sacar(f), "", { "aria-label": "Quitar " + dato.t }); pozo.append(f.abajo); return f; });
    U.soltar(); T.Enter = () => comprobar.click(); T.Backspace = () => quitar.click();
    todas.slice(0, 9).forEach((f, i) => { T[i + 1] = () => meter(f); });
    return { pozo, linea, pie: el("div", { clase: "fila pie-fichas" }, quitar, comprobar), cerrar: () => { cerrado = true; todas.forEach((f) => { f.abajo.disabled = f.arriba.disabled = true; }); } };
  }
  // Lo armado, con lo que no coincide marcado.
  const intento = (dichas, ref) => el("p", { clase: "frase intento", lang: "zh" }, dichas.map((d, i) => el("span", { clase: d.t === ref[i] ? "" : "mal" }, d.t)));

  // ---------- Molde (f) ----------
  const nombreMolde = (x) => "Frase: " + x.u.titulo;
  function elegirFrase(x) {
    const m = x.u, c = x.carta || N.e.cartas[x.k];
    if (x.fr == null || !m.frases[x.fr]) { // la frase queda fija en el ítem: el repaso del mismo bloque corrige la misma
      const sirven = m.frases.map((f, i) => i).filter((i) => N.sirve(m.frases[i].fichas)), de = sirven.length ? sirven : m.frases.map((f, i) => i);
      x.fr = de[(c ? c.r : 0) % de.length];
    }
    return m.frases[x.fr];
  }
  // Qué falló: una pieza cambiada (cuantificador u otra ficha) con el orden bien, o el orden.
  function juzgar(dichas, f) {
    const validas = [f.fichas, ...(f.tambien || [])].map((s) => s.split(" ")), txt = dichas.map((d) => d.t);
    const igual = validas.find((v) => v.join(" ") === txt.join(" "));
    const hueco = (v, i) => esClas.has(v[i]) && i > 0 && CUENTA.has([...v[i - 1]].pop()) ? { cl: v[i], sust: v[i + 1] || null } : null;
    const huecos = (v) => v.map((_, i) => hueco(v, i)).filter(Boolean);
    if (igual) return { bien: true, ref: igual, clasBien: huecos(igual), clasMal: [], fichasMal: [] };
    let mejor = null;
    for (const v of validas) if (v.length === txt.length) { const dif = v.map((t, i) => (t === txt[i] ? -1 : i)).filter((i) => i >= 0); if (!mejor || dif.length < mejor.dif.length) mejor = { v, dif }; }
    const ref = mejor ? mejor.v : validas[0], cambio = !!mejor && mejor.dif.every((i) => dichas[i].trampa);
    const clasMal = cambio ? mejor.dif.map((i) => hueco(ref, i)).filter(Boolean) : huecos(ref).filter((h) => !txt.includes(h.cl));
    const fichasMal = cambio ? mejor.dif.filter((i) => !hueco(ref, i)).map((i) => ({ era: ref[i], puso: txt[i] })) : [];
    return { bien: false, ref, orden: !cambio, clasMal, fichasMal, clasBien: cambio ? huecos(ref).filter((h) => !clasMal.some((c) => c.cl === h.cl)) : [] };
  }
  function verMolde(x) {
    const m = x.u, f = elegirFrase(x); U.senalar({ fr: x.fr }); const fichas = f.fichas.split(" "), p = f.p.split(" "), nuevo = !x.carta && !N.e.cartas[x.k] && !x.repaso;
    const voz = oirFrase(fichas, p), c = x.carta || N.e.cartas[x.k];
    if (voz && (m.oir || (c && c.r % 2 === 1 && !x.repaso))) return U.senalar({ fo: "oida" }), verFraseOida(x, f, voz); // oir: lo dice otra persona; siempre de oído
    // Pinyin de otro orden válido: cada ficha toma su propia lectura, también si sale dos veces (看看: kàn kan).
    const leida = (r) => { if (r.join(" ") === f.fichas) return p; const van = new Set(); return r.map((t) => { let i = fichas.findIndex((x, k) => x === t && !van.has(k)); if (i < 0) i = fichas.indexOf(t); van.add(i); return p[i]; }); };
    // La pieza que todavía no se conoce se presenta sin pinyin: la frase trae, como mucho, una.
    const ajenas = [...new Set(fichas.filter((t) => !N.conocida(t)))].map((t) => { const w = Object.values(N.e.palabras).find((v) => v.h === t), cl = esClas.get(t); return w ? [t, w.usos[0].es] : cl ? [t, "cuantificador de " + cl.idea.split(":")[0]] : null; }).filter(Boolean);
    const aviso = el("div", { clase: "bloque" }), malas = [], anota = (ds) => { malas.push(ds.map((d) => d.t || d).join(" ")); U.senalar({ x: malas }); }; let segunda = false;
    const comprobar = (dichas, deshechos) => {
      const j = juzgar(dichas, f);
      if (!j.bien) anota(dichas); if (deshechos) U.senalar({ de: deshechos });
      if (!j.bien && !segunda && U.otraVez(x)) { segunda = true; aviso.replaceChildren(U.pideOtra()); return true; }
      const t = seg(), n = j.bien ? (deshechos > 2 || segunda ? 2 : 3) : j.orden ? 1 : 2;
      if (!x.repaso) {
        N.pieza("orden:" + m.id, !j.orden);
        j.clasBien.forEach((h) => N.pieza("q:" + h.cl, true));
        // El fallo va a la pieza: el par vuelve hoy a su propia tarjeta y el molde no se castiga.
        j.clasMal.forEach((h) => { N.pieza("q:" + h.cl, false); if (h.sust) N.culpar("q~" + h.cl + "~" + h.sust); });
        j.fichasMal.forEach((h) => { N.pieza("ficha:" + h.era, false); const w = Object.values(N.e.palabras).find((v) => v.h === h.era && N.empezada(v)); if (w) N.culpar("s~" + w.id + "~" + w.usos[0].n); });
      }
      a.cerrar();
      const que = j.bien ? "Bien" : j.orden ? (dichas.length === j.ref.length ? "El orden era otro" : "Sobra o falta una ficha") : j.clasMal.length ? "El orden está bien. El cuantificador era " + j.clasMal.map((h) => h.cl).join(" y ") : "El orden está bien. Era " + j.fichasMal.map((h) => h.era + ", no " + h.puso).join("; ");
      const ideas = j.clasMal.map((h) => el("p", { clase: "idea" }, zh(h.cl), ": " + esClas.get(h.cl).idea));
      U.poner([el("p", { clase: "rotulo" }, m.titulo), el("p", { clase: "sentido" }, f.situacion), veredicto(j.bien, que), j.bien ? null : intento(dichas, j.ref),
        conPinyin(j.ref, leida(j.ref)), el("p", { clase: "suave" }, f.es), ...ideas,
        el("p", { clase: "patron-molde", lang: "zh" }, m.patron), el("p", { clase: "chico suave" }, m.nota),
        voz ? boton(j.ref.join(" ") === f.fichas ? "Oír la frase" : "Oír la forma de la lección", () => decir(voz), "liga") : null,
        hablada(Empalme.frase(j.ref.join(""), leida(j.ref), f.es), { rotulo: "Ahora dila entera", frase: true }) || el("p", { clase: "chico invita" }, "Dila en voz alta.")],
      [seguir(() => U.nota(x, n, t, { olvido: segunda }), true)]);
      if (voz) { if (j.ref.join(" ") === f.fichas) decir(voz); T.r = () => decir(voz); } // otro orden válido no tiene audio propio: no suena solo uno distinto del que se ve
    };
    const a = armador([...fichas.map((t) => ({ t })), ...(f.trampas || "").split(" ").filter(Boolean).map((t) => ({ t, trampa: true }))], comprobar);
    U.poner([el("p", { clase: "rotulo" }, (nuevo ? "Frase nueva · " : "") + m.titulo), el("p", { clase: "sentido" }, f.situacion),
      nuevo ? el("p", { clase: "patron-molde", lang: "zh" }, m.patron) : null,
      ajenas.length ? el("p", { clase: "chico suave" }, "Pieza nueva: ", ajenas.flatMap(([t, es], i) => [i ? "; " : null, zh(t), ", " + es])) : null,
      a.linea, aviso, a.pozo], [a.pie]);
  }
  // Audio de frase → significado. En los moldes con «oir» se dice antes qué situación es: así se practica entender la respuesta.
  function verFraseOida(x, f, voz) {
    const m = x.u, fichas = f.fichas.split(" "), b = boton("", () => decir(voz), "oir", { "aria-label": "Oír la frase" }), lenta = () => boton("Oír más lento", () => decir(voz, true), "liga");
    b.innerHTML = SONIDO; U.soltar(); T.r = () => decir(voz);
    U.poner([el("p", { clase: "rotulo" }, m.oir ? m.titulo : "¿Qué dice?"), m.oir ? el("p", { clase: "sentido" }, f.situacion) : null, b, lenta(), m.oir ? el("p", { clase: "chico suave" }, "¿Qué te dijo?") : null], [U.revelar(() => {
      U.soltar({ r: () => decir(voz) });
      U.poner([conPinyin(fichas, f.p.split(" ")), el("p", { clase: "sentido" }, f.es), el("div", { clase: "fila", estilo: "justify-content:center;gap:4px 20px" }, boton("Oír la frase", () => decir(voz), "liga"), lenta()),
        el("p", { clase: "patron-molde", lang: "zh" }, m.patron), el("p", { clase: "chico suave" }, m.nota)], [U.notas(x)]);
    })]);
    decir(voz);
  }

  // ---------- Encontrar el error (r): una frase como la diría quien piensa en español. Se toca lo que está mal, o el sitio donde falta algo ----------
  const nombreError = (x) => "Regla: " + x.u.regla;
  // La primera vez toca una frase con error: si no, la regla no se vería. Después rotan en un orden barajado y fijo por vuelta, para que no se adivine cuál está bien.
  function elegirError(x) {
    const r = x.u, c = x.carta || N.e.cartas[x.k], veces = c ? c.r : 0;
    if (x.fr == null || !r.frases[x.fr]) {
      const leen = N.legibles(r), de = leen.length ? leen : r.frases, azar = (f) => [...(r.id + Math.floor(veces / de.length) + f.bien)].reduce((h, t) => (h * 31 + t.codePointAt(0)) % 1000003, 7);
      const primera = de.find((f) => f.tipo !== "nada") || de[0], resto = de.filter((f) => f !== primera).sort((a, b) => azar(a) - azar(b)), fila = [primera, ...resto];
      x.fr = r.frases.indexOf(fila[veces % fila.length]);
    }
    return r.frases[x.fr];
  }
  // sitio de lo tocado: { i, hueco }. Devuelve "si", "cerca" (al lado, o un hueco cuando lo que falla es el orden) o "no".
  function acierta(f, t) {
    const sitios = [f.sitio, ...(f.vale || [])];
    if (f.tipo === "nada") return "no";
    if (f.tipo === "falta") return t.hueco ? (t.i === f.sitio ? "si" : "no") : t.i === f.sitio || t.i === f.sitio - 1 ? "cerca" : "no";
    if (!t.hueco) return sitios.includes(t.i) ? "si" : "no";
    return f.tipo === "orden" || sitios.some((s) => t.i === s || t.i === s + 1) ? "cerca" : "no";
  }
  const queFalla = (f, mal, bien) => f.tipo === "falta" ? "Falta " + bien[f.sitio] : f.tipo === "sobra" ? "Sobra " + mal[f.sitio] : f.tipo === "cambia" ? "Va " + bien[f.sitio] + ", no " + mal[f.sitio] : mal[f.sitio] + " va en otro sitio";
  function verError(x) {
    const r = x.u, f = elegirError(x);
    // La primera vez, la regla y una frase bien dicha, distinta de la que se va a preguntar. Después, a buscar.
    if (!x.carta && !N.e.cartas[x.k] && !x.repaso && !x.vista) {
      x.vista = true; const m = r.frases.find((y) => y !== f && y.tipo !== "nada") || r.frases.find((y) => y !== f) || f, fichas = m.bien.split(" "), q = m.p.split(" "), suena = oirFrase(fichas, q), sigue = () => { U.presentado(); verError(x); };
      U.poner([el("p", { clase: "rotulo" }, "Regla nueva"), el("h2", {}, r.regla), el("p", { clase: "idea" }, r.idea), conPinyin(fichas, q), el("p", { clase: "sentido" }, m.es), suena ? boton("Oír la frase", () => decir(suena), "liga") : null], [seguir(sigue)]);
      if (suena) { decir(suena); T.r = () => decir(suena); }
      return;
    }
    U.senalar({ fr: x.fr }); const mal = f.mal.split(" "), bien = f.bien.split(" "), p = f.p.split(" "), hayError = f.tipo !== "nada";
    const voz = oirFrase(bien, p), aviso = el("div", { clase: "bloque", role: "status" }), malas = [], botones = [];
    let elegido = null, segunda = false, cerrado = false;
    const elegir = (t) => { if (cerrado) return; elegido = t; botones.forEach((b) => b.nodo.setAttribute("aria-pressed", b === t)); marcar.disabled = false; };
    const poner = (i, hueco) => {
      const t = { i, hueco };
      t.nodo = boton(hueco ? "" : mal[i], () => elegir(t), hueco ? "entre" : "", { "aria-pressed": "false", "aria-label": hueco ? (i === mal.length ? "Falta algo al final" : "Falta algo antes de " + mal[i]) : null });
      botones.push(t); return t.nodo;
    };
    // Cada hueco va pegado a la pieza que sigue, para que un cambio de línea no lo deje en duda.
    const linea = el("div", { clase: "frase-error", lang: "zh" }, mal.map((_, i) => el("span", {}, poner(i, true), poner(i, false), i === mal.length - 1 ? poner(mal.length, true) : null)));
    const responder = (t) => { // t: lo tocado; null: «Está bien así»
      if (cerrado) return;
      const j = t ? acierta(f, t) : hayError ? "no" : "si", ok = j === "si";
      if (!ok) { malas.push(t ? (t.hueco ? "+" : "") + t.i : "bien"); U.senalar({ x: malas }); }
      if (!ok && !segunda && (j === "cerca" || U.otraVez(x))) {
        segunda = true; elegido = null; marcar.disabled = true; botones.forEach((b) => b.nodo.setAttribute("aria-pressed", "false"));
        return aviso.replaceChildren(j === "cerca" ? el("p", { clase: "otra" }, f.tipo === "orden" ? "Casi. Ahí no falta nada: toca la pieza que está fuera de su sitio." : f.tipo === "falta" ? "Casi. Esa palabra está bien: mira lo que tiene al lado." : "Casi. Ahí no falta nada: mira las palabras de al lado.")
          : t ? U.pideOtra() : el("p", { clase: "otra" }, "Hay un error. Tienes otro intento."));
      }
      cerrado = true;
      const s = seg(), nota = ok ? (segunda ? 2 : 3) : 1;
      if (!x.repaso) N.pieza("regla:" + r.id, ok && !segunda);
      const que = hayError ? queFalla(f, mal, bien) : "Estaba bien así";
      const vista = hayError ? el("p", { clase: "frase intento", lang: "zh", "aria-label": "Con el error" }, mal.flatMap((t, i) => [f.tipo === "falta" && i === f.sitio ? el("span", { clase: "falta" }, "＋") : null, el("span", { clase: f.tipo !== "falta" && i === f.sitio ? "mal" : "" }, t)]), f.tipo === "falta" && f.sitio === mal.length ? el("span", { clase: "falta" }, "＋") : null) : null;
      U.poner([el("p", { clase: "sentido" }, f.es), veredicto(ok, ok ? (hayError ? "Bien. " + que : "Bien: no hay error") : que), vista, conPinyin(bien, p), el("p", { clase: "idea" }, r.idea),
        voz ? boton("Oír la frase", () => decir(voz), "liga") : null,
        hablada(Empalme.frase(bien.join(""), p, f.es), { rotulo: "Ahora dila bien", frase: true }) || el("p", { clase: "chico invita" }, "Dila en voz alta.")],
      [seguir(() => U.nota(x, nota, s, { olvido: segunda }), true)]);
      if (voz) { decir(voz); T.r = () => decir(voz); }
    };
    const marcar = boton("Aquí está el error", () => { if (elegido) responder(elegido); }, "fuerte", { disabled: true });
    U.soltar(); T.Enter = () => marcar.click(); T.b = () => responder(null);
    botones.filter((t) => !t.hueco).slice(0, 9).forEach((t, i) => { T[i + 1] = () => elegir(t); });
    U.poner([el("p", { clase: "rotulo" }, "¿Hay un error en esta frase?"), el("p", { clase: "sentido" }, f.es), linea, aviso,
      el("p", { clase: "chico suave" }, "Toca la pieza equivocada, o el punto donde falta una.")],
    [el("div", { clase: "fila pie-error" }, boton("Está bien así", () => responder(null)), marcar)]);
  }

  // ---------- Frase propia (x): un error de tutoría vuelto tarjeta ----------
  const nombrePropia = (x) => "Frase propia: " + x.u.es;
  const HAN = /\p{Script=Han}/u;
  // Palabras de la frase, en orden. Los espacios que escribió la persona mandan; lo demás, la palabra más larga del diccionario.
  function trocear(texto) {
    const out = [];
    for (const parte of texto.split(/[\s，。！？、,.!?；;：:]+/).filter(Boolean)) {
      const c = [...parte];
      if (/\s/.test(texto.trim()) && c.every((y) => HAN.test(y)) && c.length <= 4) { out.push(parte); continue; }
      for (let i = 0; i < c.length;) {
        let n = 1;
        if (HAN.test(c[i])) { for (let k = Math.min(6, c.length - i); k > 1; k--) if (Diccionario.lecturas(c.slice(i, i + k).join("")).length) { n = k; break; } }
        else while (i + n < c.length && !HAN.test(c[i + n])) n++;
        out.push(c.slice(i, i + n).join("")); i += n;
      }
    }
    return out;
  }
  function verPropia(x) {
    const u = x.u, pide = [el("p", { clase: "rotulo" }, "Tu frase"), el("p", { clase: "sentido" }, u.es)];
    const respuesta = () => [ejemplo(u.zh, { h: "", p: "" }, "", -1, true), u.nota ? el("p", { clase: "chico suave" }, u.nota) : null,
      hablada(leida(), { rotulo: "Ahora dila entera", frase: true }) || el("p", { clase: "chico invita" }, "Dila en voz alta.")];
    const leida = () => Diccionario.filas.length ? Empalme.frase(u.zh, FRASES[u.zh] ? FRASES[u.zh].split(" ") : Diccionario.leer(u.zh), u.es) : null;
    const montar = () => {
      if (U.actual() !== x) return;
      let fichas = trocear(u.zh);
      if (fichas.length < 2) fichas = [...fichas.join("")];
      // Una sola pieza no se puede armar: se recuerda y se califica a mano.
      if (fichas.length < 2) return U.poner(pide, [U.revelar(() => { U.soltar(); U.poner([el("p", { clase: "sentido" }, u.es), ...respuesta()], [U.notas(x)]); })]);
      const aviso = el("div", { clase: "bloque" }), malas = [], anota = (ds) => { malas.push(ds.map((d) => d.t || d).join(" ")); U.senalar({ x: malas }); }; let segunda = false;
      const a = armador(fichas.map((t) => ({ t })), (dichas) => {
        const ok = dichas.map((d) => d.t).join("") === fichas.join(""), t = seg();
        if (!ok) anota(dichas);
        if (!ok && !segunda && U.otraVez(x)) { segunda = true; aviso.replaceChildren(U.pideOtra()); return true; }
        a.cerrar();
        U.poner([...pide, veredicto(ok, ok ? "Bien" : "Era así"), ok ? null : intento(dichas, fichas), ...respuesta()], [seguir(() => U.nota(x, ok ? (segunda ? 2 : 3) : 1, t, { olvido: segunda }), true)]);
      });
      U.poner([...pide, a.linea, aviso, a.pozo], [a.pie]);
    };
    if (Diccionario.filas.length) return montar();
    U.poner([...pide, el("p", { clase: "chico suave" }, "Abriendo el diccionario…")], []);
    Diccionario.cargar().then(montar, montar);
  }

  // ---------- ¿Ya la sabía? (k): una pregunta, fuera del calendario ----------
  // Sin segundo intento ni nota: solo decide si la palabra se enseña o se da por sabida. No se pinta de rojo: no saberla es una respuesta tan útil como saberla.
  function verSabida(x) {
    const w = x.w, oir = x.modo === "oir", ops = Sabidas.opciones(w), caja = el("div", { clase: "opciones de-texto" }), pie = el("div", { clase: "bloque detalle" }), suena = () => decir(w);
    const elegir = (v) => {
      const t = seg(), bien = v === w, sigue = () => { Sabidas.responder(x, bien, seg()); U.pasar(x, null); };
      if (!bien) { U.senalar({ r: +t.toFixed(1) }); U.ensenar(w, !!v); return sigue(); } // no la sabe: lo que sigue es presentársela
      U.senalar({ r: +t.toFixed(1) }); U.soltar({ Enter: sigue, " ": sigue, r: suena }); U.pendiente(sigue);
      [...caja.children].forEach((b, i) => { b.disabled = true; if (ops[i] === w) b.className = "si"; });
      pie.replaceChildren(el("p", { clase: "sentido" }, zh(w.h), " ", pin(w.h, w.p)), el("p", { clase: "suave" }, "Bien.")); if (!oir) suena();
      U.abajo.replaceChildren(boton("Seguir", sigue, "fuerte"));
    };
    U.soltar(oir ? { r: suena } : {}); ops.forEach((v, i) => { caja.append(boton(v.usos[0].es, () => elegir(v))); T[i + 1] = () => elegir(v); });
    U.poner([el("p", { clase: "rotulo" }, oir ? "¿Ya la sabes? ¿Qué oyes?" : "¿Ya la sabes? ¿Qué significa?"), oir ? boton("Oír otra vez", suena) : casillas(w.h), caja, pie], [boton("No la sé", () => elegir(null))]);
    if (oir) suena();
  }
  Practica.registrar("k", verSabida, (x) => [zh(x.w.h), ", " + x.w.usos[0].es]);
  Practica.registrar("m", verOido, nombreOido);
  Practica.registrar("q", verPar, nombrePar);
  Practica.registrar("f", verMolde, nombreMolde);
  Practica.registrar("r", verError, nombreError);
  Practica.registrar("x", verPropia, nombrePropia);
})();
