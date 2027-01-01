// Primera lección de quien dijo «Empiezo de cero», y las guías que explican cada ejercicio las primeras veces. Meta (28 de diciembre de 2026):
// al terminar los primeros diez minutos, decir hola, reconocer los cuatro tonos y entender un poco, de manera amena, cómo funciona el chino.
//
// Nucleo.e.primeros = { t, n, hecho, salto }: n es el paso por el que va; se guarda en cada uno para poder cerrarla y seguir (el permiso del micrófono puede recargar la página).
// Aquí nada mueve el calendario ni cuenta como aprendido. Qué cambia después en los ejercicios lo decide Nucleo.novato().
"use strict";
const Primeros = (() => {
  const N = Nucleo, zh = (t) => el("span", { clase: "han", lang: "zh" }, t), TOQUE = 300;
  let ver = () => {}, repite = -1; // repite: paso a la vista cuando se vuelve a ver desde Ajustes, sin tocar lo guardado
  const est = () => N.e.primeros || null, cero = () => !!(N.e.examen && N.e.examen.cero);
  const poner = (x) => { N.e.primeros = { ...est(), ...x, t: Date.now() }; N.guardar({}); };
  const falta = () => { const x = est(); return cero() && !(x && (x.hecho || x.salto)) && !N.e.registro.length; };
  const silaba = (clave) => ({ h: "字", p: Pinyin.escribir(clave) }), HOLA = { h: "你好", p: "nǐ hǎo" };
  const texto = (...t) => el("p", {}, t), suave = (...t) => el("p", { clase: "suave" }, t);

  // ---------- Los cuatro tonos ----------
  // La línea es la melodía: arriba, voz aguda; abajo, voz grave.
  const LINEA = { 1: "M8 12H92", 2: "M8 38C40 36 70 24 92 8", 3: "M8 28C24 50 52 58 64 46C72 38 80 30 88 24", 4: "M8 8C34 14 66 34 92 54" };
  const COMO = { 1: "Alto y plano, como una nota sostenida.", 2: "Sube, como cuando preguntas «¿sí?».", 3: "Baja hasta el fondo de la voz y, al final, rebota un poco.", 4: "Cae de golpe, como un «¡no!»." };
  const curva = (t) => { const s = el("span", { clase: "curva t" + t }); s.innerHTML = '<svg viewBox="0 0 100 60" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="' + LINEA[t] + '"/></svg>'; return s; };
  const MA = [["ma1", "妈", "mamá"], ["ma2", "麻", "cáñamo"], ["ma3", "马", "caballo"], ["ma4", "骂", "regañar"]];
  const SILABAS = "ma ba da hai qing tang tu shu yi wu xie bai lao jia fan qian".split(" ");
  // De lo más distinto a lo más parecido; al final, los cuatro a la vez.
  const PARES = [[1, 4], [1, 4], [2, 4], [2, 4], [1, 3]];
  const baraja = (xs) => xs.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const suenan = () => SILABAS.filter((s) => [1, 2, 3, 4].every((t) => { const x = silaba(s + t); return Voz.tiene(x.h, x.p); }));

  // ---------- Dibujo ----------
  const PASOS = [saludo, caracteres, bosque, descanso, pinyin, tonos, oido, hola, comoSigue];
  const paso = () => repite >= 0 ? repite : Math.min(PASOS.length - 1, Math.max(0, (est() || {}).n || 0));
  function ir(n) { Voz.callar(); Empalme.desmontar(); if (repite >= 0) repite = n; else poner({ n }); dibuja(); }
  const sigue = () => ir(paso() + 1);
  function salir() { Voz.callar(); Empalme.desmontar(); const v = repite >= 0 ? "ajustes" : "hoy"; repite = -1; ver(v); }
  function pantalla(cuerpo, abajo) {
    const n = paso(), desde = Date.now(), pie = el("div", { clase: "abajo" }, abajo);
    // Un doble toque no se salta la pantalla que acaba de aparecer.
    pie.addEventListener("click", (e) => { if (e.isTrusted && Date.now() - desde < TOQUE) { e.stopPropagation(); e.preventDefault(); } }, true);
    pintar(el("section", { clase: "sesion primeros" },
      el("div", { clase: "avance" }, boton("Salir", salir, "sale"), el("div", { clase: "barra", role: "progressbar", "aria-label": "Primera lección", "aria-valuemax": PASOS.length, "aria-valuenow": n }, el("i", { estilo: "width:" + Math.round(n / PASOS.length * 100) + "%" }))),
      el("div", { clase: "tarjeta" }, cuerpo), pie));
    $("marco").hidden = true; scrollTo(0, 0); return pie;
  }
  const alPie = () => scrollTo(0, document.documentElement.scrollHeight); // en un teléfono bajo, la explicación queda debajo de los botones
  const dibuja = () => PASOS[paso()]();
  const titulo = (t) => el("h1", {}, t), dice = (t, cara) => Amigo.dice(t, cara) || el("p", { clase: "sentido" }, t);
  const oir = (al, nombre = "Oír otra vez") => { const b = boton("", al, "oir", { "aria-label": nombre }); b.innerHTML = SONIDO; return b; };

  function saludo() {
    Voz.intento([HOLA]);
    pantalla([dice("你好！"), casillas(HOLA.h), boton("Oír", () => decir(HOLA)), texto("Eso fue «hola»."), suave("En unos cinco minutos lo vas a decir tú.")],
      [boton("Empezar", sigue, "fuerte"), falta() ? boton("Ya sé esto: saltar la lección", saltar, "liga") : null]);
    decir(HOLA);
  }
  function caracteres() {
    Voz.intento([silaba("ni3"), silaba("hao3")]);
    const ficha = (h, p, es) => el("button", { type: "button", clase: "ficha-p", al: () => decir(silaba(p)) }, el("span", { clase: "han", lang: "zh" }, h), el("b", {}, es));
    pantalla([titulo("Cada dibujo es una sílaba"), el("div", { clase: "par-p" }, ficha("你", "ni3", "tú"), ficha("好", "hao3", "bien")), suave("Tócalos para oírlos."),
      texto("El chino no tiene letras: tiene caracteres, y casi todos significan algo por sí solos.")], [boton("Seguir", sigue, "fuerte")]);
  }
  // Adivinar antes de que se lo digan: fallar aquí no se anota en ninguna parte.
  function adivina({ sabe, junta, buena, malas, luego }) {
    const caja = el("div", { clase: "opciones de-texto" }), abajo = el("div", { clase: "bloque detalle" });
    const pie = pantalla([titulo("Adivina este"), el("div", { clase: "suma" }, sabe.flatMap(([h, es], i) => [i ? el("span", {}, "+") : null, el("span", {}, zh(h), el("small", {}, es))])), casillas(junta), caja, abajo], []);
    const elegir = (o) => {
      [...caja.children].forEach((b) => { b.disabled = true; b.className = b.textContent === buena ? "si" : b.textContent === o ? "no" : ""; });
      abajo.replaceChildren(el("p", { clase: "sentido" }, (o === buena ? "Eso es: " : "Es ") + buena + "."), ...luego);
      pie.replaceChildren(boton("Seguir", sigue, "fuerte")); alPie();
    };
    baraja([buena, ...malas]).forEach((o) => caja.append(boton(o, () => elegir(o))));
  }
  function bosque() { adivina({ sabe: [["木", "árbol"], ["木", "árbol"]], junta: "林", buena: "bosque", malas: ["mesa", "lluvia"], luego: [] }); }
  function descanso() {
    adivina({ sabe: [["人", "persona"], ["木", "árbol"]], junta: "休", buena: "descansar", malas: ["correr", "cortar"],
      luego: [suave("Una persona junto a un árbol; de lado, ", zh("人"), " se vuelve ", zh("亻"), ". No todos se dejan adivinar así.")] });
  }
  function pinyin() {
    const fila = (h, p, es) => el("button", { type: "button", clase: "fila-p", al: () => decir({ h, p }) }, zh(h), pin(h, p, "b", "pinyin"), el("span", {}, es));
    Voz.intento([{ h: "谢谢", p: "xiè xie" }, { h: "再见", p: "zài jiàn" }, HOLA]);
    pantalla([titulo("¿Y cómo sabes cómo suena?"), texto("Para eso está el pinyin: el sonido, escrito con nuestras letras."),
      el("div", { clase: "lista-p" }, fila("谢谢", "xiè xie", "gracias"), fila("再见", "zài jiàn", "adiós"), fila("你好", "nǐ hǎo", "hola")), suave("Tócalos. Algunas letras suenan distinto: la x no es la nuestra.")], [boton("Seguir", sigue, "fuerte")]);
  }
  function tonos() {
    Voz.intento(MA.map(([k]) => silaba(k)));
    const oidos = new Set(), va = boton("Oye los cuatro", sigue, "fuerte", { disabled: true });
    const listo = () => { va.disabled = false; va.textContent = "Seguir"; };
    pantalla([titulo("La misma sílaba, cuatro melodías"), texto("En español, subir la voz convierte la frase en pregunta. En chino cambia la palabra."),
      el("div", { clase: "par-p" }, MA.map(([k, h, es], i) => { const s = silaba(k); return el("button", { type: "button", clase: "ficha-p tono", al: (ev) => { decir(s); oidos.add(k); ev.currentTarget.classList.add("oida"); if (oidos.size === 4) listo(); } }, curva(i + 1), pin("字", s.p, "b", "pinyin"), el("small", {}, es + " ", zh(h))); })),
      suave("La rayita sobre la vocal dibuja la melodía. A cada una la llaman tono: 1, 2, 3 y 4.")], [va]);
    if (Voz.falta) listo();
  }

  // Ensayos: dos opciones al principio y las cuatro al final. Cada sílaba tiene grabados sus cuatro tonos, así que solo cambia la melodía.
  function oido(soloCuatro = false) {
    const hay = baraja(suenan()); if (hay.length < 4) return sigue();
    const todos = baraja([1, 2, 3, 4]).map((t) => [t, [1, 2, 3, 4]]), ens = [...(soloCuatro ? [] : PARES.map((p) => [p[Math.floor(Math.random() * 2)], p])), ...todos].map(([t, ops], i) => ({ t, ops, s: hay[i % hay.length] }));
    let n = 0, bien = 0;
    const ensayo = () => {
      const { t, ops, s } = ens[n], caja = el("div", { clase: "par-p" }), abajo = el("div", { clase: "bloque detalle" }), suena = () => decir(silaba(s + t)); let ya = false; Voz.intento(ops.map((o) => silaba(s + o)));
      const pie = pantalla([el("p", { clase: "sentido" }, "¿Qué melodía oyes?"), oir(suena), caja, abajo, el("p", { clase: "chico suave" }, (n + 1) + " de " + ens.length)], []);
      const elegir = (o) => {
        if (ya) return void decir(silaba(s + o)); // ya respondió: tocar compara
        ya = true; const ok = o === t; if (ok && ops.length === 4) bien++;
        [...caja.children].forEach((b, j) => { b.classList.add(ops[j] === t ? "si" : ops[j] === o ? "no" : "otro"); });
        abajo.replaceChildren(el("p", { clase: "veredicto " + (ok ? "si" : "no") }, ok ? "Bien" : "Era el tono " + t), suave(COMO[t]), ok ? "" : el("p", { clase: "chico suave" }, "Toca las opciones para compararlas."));
        pie.replaceChildren(boton("Seguir", () => { n++; if (n < ens.length) ensayo(); else cierre(); }, "fuerte")); alPie();
      };
      ops.forEach((o) => { const p = Pinyin.escribir(s + o); caja.append(el("button", { type: "button", clase: "ficha-p tono", al: () => elegir(o) }, curva(o), pin("字", p, "b", "pinyin"))); });
      suena();
    };
    // Una ronda buena con las cuatro a la vez son tres de cuatro. No es una puerta: se puede seguir con menos.
    const cierre = () => pantalla([titulo(bien === 4 ? "Los cuatro, sin fallar" : "Reconociste " + bien + " de 4"), suave(bien >= 3 ? "La app te los seguirá preguntando." : "Es normal al principio, sobre todo entre el 2 y el 3.")],
      bien >= 3 ? [boton("Seguir", sigue, "fuerte"), boton("Otra vuelta", () => oido(true))] : [boton("Otra vuelta", () => oido(true), "fuerte"), boton("Seguir así", sigue)]);
    ensayo();
  }

  function hola() {
    Voz.intento([HOLA]);
    const zona = el("div", { clase: "zona-decir" }), juez = Empalme.dice && !Empalme.impide, mb = juez ? Empalme.porBajar() : 0, o = juez ? Empalme.objetivo(HOLA.h, HOLA.p) : null;
    const escucha = o && Empalme.puedeDecir(o) && navigator.mediaDevices ? boton("Que la app me escuche" + (mb ? " (baja " + mb + " MB)" : ""), (ev) => { ev.currentTarget.hidden = true; Voz.callar(); Empalme.preparar(); Empalme.decir(zona, o, { libre: true }); }) : null;
    pantalla([titulo("Ahora dilo tú"), casillas(HOLA.h), pin(HOLA.h, HOLA.p, "p", "pinyin"), el("div", { clase: "fila", estilo: "justify-content:center" }, boton("Oír", () => decir(HOLA)), boton("Oír más lento", () => decir(HOLA, true))),
      texto("Óyelo y repítelo en voz alta, encima de la voz, tres veces."), suave("Se escribe nǐ, pero aquí suena ní: copia lo que oyes."), escucha, zona, escucha ? el("p", { clase: "chico suave" }, "Tu voz se analiza en este dispositivo: no se envía ni se guarda.") : null],
      [boton("Ya lo dije", sigue, "fuerte")]);
    decir(HOLA);
  }
  function comoSigue() {
    const linea = (h, t) => el("li", {}, zh(h), el("span", {}, t));
    pantalla([dice("Ya sabes decir hola. Lo demás es repetir esto muchas veces.", "celebra"), el("h2", {}, "Con cada palabra harás cuatro cosas"),
      el("ul", { clase: "cuatro-p" }, linea("意", "Verla y recordar qué significa"), linea("听", "Reconocerla al oírla"), linea("说", "Decirla en voz alta"), linea("写", N.escribe() ? "Escribirla: primero la calcas" : "Escribirla, en el teléfono o la tableta")),
      texto("Cada palabra vuelve cuando estás por olvidarla. Si no te acuerdas, toca «Fallé»: así vuelve antes.")],
      repite >= 0 ? [boton("Terminar", salir, "fuerte")] : [boton("Aprender mis primeras palabras", () => { terminar(); Practica.empezar(); }, "fuerte", { id: "primeras-palabras" }), boton("Ir a Hoy", () => { terminar(); ver("hoy"); })]);
  }
  // Lo que acaba de decir es lo primero que entra a sus repasos.
  function terminar() { poner({ hecho: Date.now() }); const i = N.id(HOLA.h, HOLA.p), w = N.e.palabras[i]; if (w && !N.empezada(w)) N.adelantar(i); }
  function saltar() { poner({ salto: Date.now() }); salir(); }

  function pagina(op) { ver = op.ver; if (repite < 0 && !falta()) return ver("hoy"); dibuja(); }
  // En Hoy, mientras no la termine ni la salte, es lo primero.
  const enHoy = (irA) => !falta() ? null : { titulo: "Empieza por aquí", texto: "Cinco minutos: cómo funciona el chino, sus cuatro tonos y tu primer hola.", principal: boton((est() || {}).n ? "Seguir la primera lección" : "Primera lección", () => irA("primeros"), "fuerte"), otro: boton("Saltarla y estudiar", () => { poner({ salto: Date.now() }); Practica.empezar(); }) };
  const enAjustes = (irA) => boton("Ver la primera lección", () => { repite = 0; irA("primeros"); });

  // ---------- Guías ----------
  // Las dos primeras veces de cada ejercicio, una frase dice qué se hace. No pide tocar nada: se lee o se ignora.
  const GUIAS = {
    get nueva() { return (Trazos.conRaton() ? "Mírala, óyela y cálcala si quieres." : "Mírala, óyela y cálcala con el dedo.") + " No hace falta memorizarla ahora."; },
    s: "Trata de recordar antes de mirar. Marcar los tonos es opcional.",
    p: "La app te escucha en este aparato y no envía tu voz.",
    m: "Fallar al principio es normal.",
    f: "Toca las piezas en orden. Puede sobrar alguna.",
    q: "Entre el número y la cosa, el chino pone otra palabra, como en «dos hojas de papel».",
  };
  const VECES = 2;
  function guia(x) {
    if (!cero() || x.repaso || x.cierre || (x.w && x.w.tipo === "gramatical") || !Object.hasOwn(GUIAS, x.dim)) return null;
    const d = x.dim === "nueva" ? "s" : x.dim; let n = 0;
    for (const r of N.e.registro) if (r[1][0] === d && r[1][1] === "~" && ++n >= VECES) return null;
    return Amigo.dice(GUIAS[x.dim]) || el("p", { clase: "nota guia" }, GUIAS[x.dim]);
  }

  return { pagina, enHoy, enAjustes, guia, falta, get activo() { return !!document.querySelector("#vista > .primeros"); } };
})();
