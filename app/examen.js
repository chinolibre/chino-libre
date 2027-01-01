// Examen de nivel: la primera pantalla de quien no tiene progreso, y una opción de Ajustes para los demás. Diseño y medidas: docs/examen-nivel.
// Las cuentas están en nivel.js; lo que cree que la persona ya sabe se entrega a Sabidas, que lo comprueba con preguntas cortas. Aquí nada cuenta como aprendido.
//
// Nucleo.e.examen = { t, paso, … }, guardado tras cada respuesta para poder cerrarlo y seguir otro día.
//   paso: "para" (para qué aprende) | "hsk" | "preguntas" | "voz" | "resultado" a medias; "hecho"; "luego" (dijo «Ahora no»).
//   A medias: e (Nivel), q (la pregunta a la vista), mudo, voz { ks, n, leidas, otra, m, dichas }, soloVoz, senales, mueve (-1, 0 o 1).
//   Hecho: hecho (cuándo), cero (dijo que empezaba de cero) o nivel, conoce, mueve, hechas; y senales [{ familia, causa, sonidos }].
// Privacidad: la parte hablada recibe del juez solo veredictos (Empalme.leer). No pasa por el diario, el registro de sonidos ni ningún otro módulo.
"use strict";
const Examen = (() => {
  const N = Nucleo, FACIL = 75, TOQUE = 300; // con menos palabras conocidas se empieza por el principio; un doble toque no contesta la pregunta siguiente
  let ver = () => {}, banco = null, niveles = null;
  const est = () => N.e.examen, zh = (t) => el("span", { clase: "han", lang: "zh" }, t);
  // nuevo: llegó sin haber practicado nunca. Ordena sus palabras (metas.js) y se conserva aunque repita el examen.
  const poner = (x) => { const antes = !!(est() || {}).nuevo, nuevo = antes || (!est() && estrena()); N.e.examen = { ...x, ...(nuevo ? { nuevo } : {}), t: Date.now() }; if (nuevo && !antes) N.reordenar(); N.guardar({}); };
  const paso = (cambios) => { poner({ ...est(), ...cambios }); dibuja(); };
  const estrena = () => { const e = N.e; return !N.perdido && !e.sabidas && !e.registro.length && !Object.keys(e.cartas).length && !Object.values(e.palabras).some((w) => w.nivel); };
  const toca = () => !est() && estrena();
  const enMarcha = () => { const x = est(); return !!x && x.paso !== "hecho" && x.paso !== "luego"; };
  const aMedias = () => enMarcha() && !est().soloVoz; // «Revisar mis sonidos» no es un examen a medias

  // ---------- Banco ----------
  // Nivel HSK y uso de cada palabra: las tablas con que metas.js ordena la fila. El 8 es jerga de economía: aquí cuenta como lo más difícil.
  const nivelDe = (i) => { if (!niveles) niveles = new Map(ORDEN_FILA.map((k, n) => [k, [Math.min(7, +NIVEL_FILA[n]), USO_FILA[n]]])); return niveles.get(i); };
  function preguntas() {
    if (!banco) banco = Nivel.preparar(Object.values(N.e.palabras).filter((w) => w.tipo !== "gramatical" && nivelDe(w.id)).map((w) => { const [nivel, uso] = nivelDe(w.id); return { k: w.id, h: w.h, p: w.p, es: w.usos[0].es, nivel, uso, voz: Voz.tiene(w.h, w.p) }; }));
    return banco;
  }
  // Para leer en voz alta: dos sílabas, de los dos primeros niveles, con voz, sin tono neutro y sin las vocales que el juez le rechaza a un nativo.
  const DEBIL = ["f:in", "f:ua", "f:uai", "f:a", "f:üe", "f:o"];
  function paraLeer() {
    const out = [];
    for (const w of Object.values(N.e.palabras)) {
      const n = nivelDe(w.id); if (!n || n[0] > 2 || w.tipo === "gramatical" || w.p.split(" ").length !== 2 || !Voz.tiene(w.h, w.p)) continue;
      const o = Empalme.palabra(w), sonidos = o.silabas.flatMap((s) => { const [i, f] = Juez.canon(s.i, s.f); return [i && "i:" + i, "f:" + f, "t:" + s.t].filter(Boolean); });
      if (!sonidos.includes("t:0") && !sonidos.some((x) => DEBIL.includes(x)) && Empalme.puedeDecir(o)) out.push({ k: w.id, sonidos, nivel: n[0] });
    }
    return out;
  }
  const hayVoz = () => Empalme.lee && !Empalme.impide && !!navigator.mediaDevices;

  // ---------- Dibujo ----------
  // salir: qué dice el botón de arriba. avance: de 0 a 1, o null.
  function pantalla(cuerpo, abajo = [], { salir = "Seguir después", avance = null, rotulo = "", al = () => ver("hoy") } = {}) {
    const desde = Date.now(), cuida = (b) => { if (b instanceof HTMLElement) b.addEventListener("click", (e) => { if (e.isTrusted && Date.now() - desde < TOQUE) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); };
    const s = el("section", { clase: "sesion examen" }, el("div", { clase: "avance" }, boton(salir, al), avance === null ? null : el("div", { clase: "barra", role: "progressbar", "aria-label": rotulo, "aria-valuemax": 100, "aria-valuenow": Math.round(avance * 100) }, el("i", { estilo: "width:" + avance * 100 + "%" }))),
      el("div", { clase: "tarjeta" }, cuerpo), abajo.length ? el("div", { clase: "abajo" }, abajo) : null);
    cuida(s); pintar(s); scrollTo(0, 0);
  }
  const titulo = (t) => el("h1", {}, t), texto = (t, clase = "suave") => el("p", { clase }, t);
  const dejar = () => { poner({ paso: "luego" }); ver("hoy"); };

  // Para qué aprende: ordena las palabras nuevas (metas.js). Con fecha, el viaje va primero si además tiene otra meta, y un mes antes sale la otra mitad de los exámenes del viaje.
  const PARA = [["viajar", "Viajar", ""], ["conversar", "Conversar", ""], ["hsk", "El HSK", "el examen oficial de chino"], ["economia", "Economía", ""]];
  function campos(alCambiar, siempre = false) {
    const m = N.e.metas || {}, van = new Set(m.metas || []), dia = el("input", { id: "ex-fecha", type: "date", min: diaLocal(Date.now()), value: m.fecha ? diaLocal(m.fecha) : "" }), cuando = el("label", {}, "¿Cuándo viajas a China? (opcional)", dia);
    const manda = () => { muestra(); alCambiar({ metas: [...van], fecha: dia.value ? dia.value + "T12:00" : 0 }); }, muestra = () => { cuando.hidden = !(siempre || dia.value || van.has("viajar")); };
    dia.addEventListener("change", manda); muestra();
    return el("div", { clase: "bloque datos", estilo: "gap:8px" }, PARA.map(([id, t, que]) => { const c = el("input", { type: "checkbox", checked: van.has(id) }); c.addEventListener("change", () => { if (c.checked) van.add(id); else van.delete(id); manda(); }); return el("label", { clase: "marca" }, c, el("span", {}, t, que ? el("small", { clase: "suave" }, " · " + que) : null)); }), cuando);
  }
  // Cuándo se pregunta (decidido por el autor, 31-12-2026): a quien ya sabe algo, al comienzo, junto con el nivel; a quien empieza de cero, cuando se acaban las básicas (Metas.BASICO), que son iguales para todos.
  const faltaMeta = () => { const x = est(); return !!x && !!x.nuevo && !N.e.metas && !enMarcha() && [...Metas.BASICO.keys()].every((i) => { const w = N.e.palabras[i]; return !w || w.pausa || N.empezada(w); }); };
  function metas() {
    const sigue = () => { if (enMarcha()) { poner({ paso: "hsk" }); dibuja(); } else ver("hoy"); };
    let elegidas = {}; const b = boton("Seguir", () => { N.priorizar(elegidas); sigue(); }, "fuerte"); b.disabled = true;
    pantalla([titulo("¿Para qué aprendes chino?"), texto("Puedes marcar varias y cambiarlo después."), campos((x) => { elegidas = x; b.disabled = !x.metas.length; })], [b, boton("Ahora no", () => { N.priorizar({}); sigue(); })]);
  }
  function inicio() {
    pantalla([titulo("¿Ya sabes algo de chino?"), texto("Si sabes algo, busco dónde empezar en unos tres minutos.")],
      [boton("Sí, algo sé", () => { poner({ paso: N.e.metas ? "hsk" : "para" }); dibuja(); }, "fuerte"), boton("Empiezo de cero", () => { poner({ paso: "hecho", hecho: Date.now(), cero: true }); ver("primeros"); })], { salir: "Ahora no", al: dejar });
  }
  // El HSK solo elige por dónde empiezan las preguntas. No se guarda ni se convierte en palabras sabidas.
  function hsk() {
    const lista = (id, rotulo, ops) => { const s = el("select", { id }, ops.map(([v, t]) => el("option", { value: String(v) }, t))); return [el("label", {}, rotulo, s), s]; };
    const [a, nivel] = lista("ex-nivel", "Nivel", [...[1, 2, 3, 4, 5, 6].map((n) => [n, "HSK " + n]), [7, "HSK 7 a 9"]]), [c, hace] = lista("ex-hace", "¿Hace cuánto?", [[0, "Este año"], [1, "Un año"], [2, "Dos años"], [4, "Tres años o más"]]);
    const puntos = el("input", { id: "ex-puntos", type: "number", inputMode: "numeric", min: 0, max: 300, placeholder: "Opcional" });
    const { antes } = est(), empieza = (x) => { poner({ paso: "preguntas", e: Nivel.nuevo(x), ...(antes ? { antes } : {}) }); sigue(); };
    pantalla([titulo("¿Presentaste el HSK?"), texto("Solo me dice por dónde empezar a preguntar."), el("div", { clase: "bloque datos" }, a, el("label", {}, "Puntaje", puntos), c)],
      [boton("Empezar con este nivel", () => { const n = +nivel.value, max = n < 3 ? 200 : 300, p = +puntos.value; empieza({ nivel: n, parte: p > 0 ? Math.min(1, p / max) : 0.75, hace: +hace.value }); }, "fuerte"), boton("No lo presenté", () => empieza(null))], antes ? { salir: "Cancelar", al: () => cancela(ver) } : {});
  }

  // ---------- Preguntas ----------
  function sigue() {
    const x = est(), q = Nivel.siguiente(x.e, preguntas(), Math.random, !x.mudo);
    if (q) paso({ q }); else paso({ q: undefined, paso: hayVoz() && !Nivel.empieza(x.e) ? "voz" : "resultado" });
  }
  function pregunta() {
    const x = est(), q = x.q; if (!q) return sigue();
    const n = x.e.hechas.length, w = { h: q.h, p: q.p }, oir = q.modo === "oir"; let ya = false; Voz.intento([w]);
    const contesta = (i) => { if (ya) return; ya = true; Nivel.responder(x.e, q, i); sigue(); };
    pantalla([oir ? el("button", { type: "button", clase: "oir", "aria-label": "Oír otra vez", al: () => decir(w), innerHTML: SONIDO }) : casillas(q.h), el("p", { clase: "sentido" }, oir ? "¿Qué oyes?" : "¿Qué significa?"),
      el("div", { clase: "opciones de-texto" }, q.opciones.map((t, i) => boton(t, () => contesta(i))), boton("No la sé", () => contesta(null))),
      n < 3 ? texto("Si no la sabes, dilo: adivinar te pondría palabras demasiado difíciles.", "chico suave") : null,
      oir ? boton("Ahora no puedo oír", () => { poner({ ...x, mudo: true, q: undefined }); sigue(); }, "liga") : null], [], { avance: n / Nivel.MAXIMO, rotulo: "Pregunta " + (n + 1) + " de " + Nivel.MAXIMO + " como mucho" });
    if (oir) decir(w);
  }

  // ---------- Parte hablada ----------
  function hablada() {
    const x = est(), v = x.voz;
    if (!hayVoz()) return x.soloVoz ? cierraVoz() : callada(); // el juez dejó de poder a mitad de camino
    if (!v) return entrada(x);
    if (!Number.isFinite(N.e.ajustes.centroVoz)) { const zona = el("div", { clase: "zona-decir" }); pantalla([zona], [boton("Ahora no puedo hablar", callada)]); return Empalme.calibrar(zona, dibuja); }
    if (v.n < v.ks.length) return leer(v.ks[v.n], (r) => { const z = { ...v, n: v.n + 1, leidas: r ? [...v.leidas, r] : v.leidas }; if (z.n === z.ks.length) z.otra = VozNivel.paraRepetir(z.leidas); paso({ voz: z }); }, v.n / v.ks.length, false);
    if (v.m < v.otra.length) return leer(v.otra[v.m], (r) => paso({ voz: { ...v, m: v.m + 1, dichas: r ? [...v.dichas, r] : v.dichas } }), v.m / v.otra.length, true);
    const orden = ["sonido", "lectura"], senales = VozNivel.resultado(v.leidas, v.dichas).filter((s) => orden.includes(s.causa)).slice(0, 2);
    paso({ paso: "resultado", voz: undefined, senales: v.leidas.length ? senales : undefined });
  }
  const callada = () => paso({ paso: "resultado", voz: undefined });
  function entrada(x) {
    const aviso = el("p", { clase: "chico aviso-voz", role: "status" }), megas = Empalme.porBajar();
    const b = boton("Empezar", async () => {
      b.disabled = true; try { await Empalme.permiso(); } catch (e) { if (b.isConnected) { b.disabled = false; aviso.textContent = e.message; } return; }
      if (!b.isConnected) return; const ks = VozNivel.elegir(paraLeer()).map((w) => w.k); paso({ voz: { ks, n: 0, leidas: [], otra: [], m: 0, dichas: [] } });
    }, "fuerte");
    pantalla([titulo("Ahora di ocho palabras"), texto("Así sé qué sonidos cuidar primero. Tu voz no se guarda ni se envía."),
      megas ? texto("Esta vez se descargan unos " + megas + " MB. Mejor con wifi.", "chico suave") : null, aviso], [b, boton("Ahora no puedo hablar", x.soloVoz ? cierraVoz : callada)], x.soloVoz ? { salir: "Volver", al: cierraVoz } : {});
  }
  // alFin recibe { k, partes }, o null si se pasó. Sin decir si salió bien. Si no se oyó hay un segundo intento; después se pasa y no cuenta como fallo.
  function leer(k, alFin, avance, repite) {
    const w = N.e.palabras[k]; if (!w) return alFin(null); Voz.intento([w]);
    const zona = el("div", { clase: "zona-decir" }); let sordas = 0;
    pantalla([el("p", { clase: "rotulo" }, repite ? "Óyela y repítela" : "Léela en voz alta"), casillas(w.h), pin(w.h, w.p, "p", "pinyin"), texto(w.usos[0].es, "sentido"), repite ? boton("Oír", () => decir(w)) : null, zona],
      [boton("Pasar esta", () => alFin(null)), boton("Ahora no puedo hablar", est().soloVoz ? cierraVoz : callada, "liga")], { avance, rotulo: repite ? "Palabras repetidas" : "Palabras leídas" });
    Empalme.leer(zona, Empalme.palabra(w), (r) => { if (r.sinJuez) return est().soloVoz ? cierraVoz() : callada(); if (!r.problema) alFin({ k, partes: r.partes }); else if (++sordas === 2) alFin(null); });
    if (repite) decir(w);
  }

  // ---------- Resultado ----------
  const letra = (x) => x.slice(2), TONO = ["neutro", "primer tono", "segundo tono", "tercer tono", "cuarto tono"];
  const SONIDOS = {
    soplo: ["El soplo de p, t, k, c, ch y q", "Estas letras llevan un soplo de aire que en español no existe. Sin el soplo, quien te oye entiende otra letra: b, d, g, z, zh o j."],
    atras: ["zh, ch, sh y r", "Se leen con la punta de la lengua levantada y un poco hacia atrás. La h no es muda: cambia el sonido. Y la r no es la española."],
    plana: ["j, q y x", "No se leen como en español. Las tres se hacen con la lengua plana y los labios estirados: la j se parece a nuestra ch, la q es igual con un soplo de aire y la x se acerca a una s."],
    ts: ["z y c", "La z se lee «ts» de un solo golpe, y la c también, con un soplo de aire. Ninguna suena como en español."],
    ü: ["La ü", "Se dice «i» con los labios redondos de la «u». Después de j, q, x e y se escribe «u», pero se lee así."],
  };
  for (const n of [1, 2, 3, 4]) SONIDOS["tono" + n] = ["El " + TONO[n], CONSEJOS.tonos[n]];
  // «lectura»: al oírla le salió, falta saber cómo se lee. «sonido»: tampoco le salió repitiendo, falta saber cómo se hace.
  function consejo(s) {
    const [nombre, lee] = SONIDOS[s.familia], hace = s.causa === "sonido" && !s.familia.startsWith("tono") ? s.sonidos.slice(0, 2).map((x) => [letra(x), (x[0] === "i" ? CONSEJOS.iniciales : CONSEJOS.finales)[letra(x)]]).filter((x) => x[1]) : [];
    return el("div", { clase: "bloque consejo-ex" }, el("h2", {}, nombre), hace.length ? hace.map(([l, t]) => el("p", {}, el("b", {}, l), ": ", t)) : el("p", {}, lee), el("p", { clase: "chico suave" }, s.causa === "lectura" ? "Al oírla te salió. Lo que engaña es cómo se escribe." : "Costó también al repetirla. Es cuestión de aprender el gesto."));
  }
  const sonidos = (ss) => !ss ? null : ss.length ? [el("p", { clase: "sentido" }, ss.length > 1 ? "Empecemos por estos sonidos" : "Empecemos por este sonido"), ...ss.map(consejo)] : texto("No encontré un sonido que cuidar primero; lo iremos viendo.");
  const redondo = (n) => Math.max(100, Math.round(n / 100) * 100).toLocaleString("es");
  function cierraVoz() { const { soloVoz, voz, paso: p, ...queda } = est(); poner({ ...queda, paso: queda.hecho ? "hecho" : "luego" }); ver("ajustes"); }
  function resultado() {
    const x = est(); if (x.soloVoz) return pantalla([titulo("Tus sonidos"), ...[sonidos(x.senales) || texto("No alcancé a oírte.")].flat()], [boton("Listo", cierraVoz, "fuerte")], { salir: "Volver", al: cierraVoz });
    const m = x.mueve || 0, r = Nivel.resultado(m ? Nivel.mover(x.e, m) : x.e, preguntas()), poco = r.conoce < FACIL || (!m && Nivel.empieza(x.e) && r.conoce < FACIL * 4); // declaró un HSK alto y falló las primeras: el cálculo sigue siendo alto y manda
    const nuevas = N.e.cola.map((i) => N.e.palabras[i]).filter((w) => w && w.tipo !== "gramatical" && !w.pausa && !N.empezada(w) && !(r.palabras.get(w.id) >= 0.8)).slice(0, 5);
    const acepta = () => { poner({ paso: "hecho", hecho: Date.now(), nivel: +r.nivel.toFixed(2), conoce: r.conoce, mueve: m, hechas: x.e.hechas, senales: x.senales }); Sabidas.recibir(r.palabras); banco = null; ver("hoy"); };
    pantalla([titulo(poco ? "Empezamos por el principio" : "Empezamos por aquí"), texto(poco ? "Si quizá conoces una palabra, te la pregunto antes de enseñártela." : "Creo que ya conoces unas " + redondo(r.conoce) + " palabras; las iré comprobando contigo.", ""),
      nuevas.length ? el("p", { clase: "suave" }, "Las primeras nuevas: ", nuevas.map((w, i) => [i ? ", " : "", zh(w.h), " (" + w.usos[0].es.split(/[;,]/)[0] + ")"]).flat(), ".") : null, ...[sonidos(x.senales)].flat(),
      m ? el("p", { clase: "suave" }, m > 0 ? "Subí un nivel. " : "Bajé un nivel. ", boton("Dejarlo como estaba", () => paso({ mueve: 0 }), "liga")) : null],
      [boton("Está bien", acepta, "fuerte"), m ? null : el("div", { clase: "pareja" }, boton("Muy fácil", () => paso({ mueve: 1 })), poco ? null : boton("Muy difícil", () => paso({ mueve: -1 })))].filter(Boolean));
  }

  // ---------- Entrada ----------
  function dibuja() {
    Voz.callar(); Empalme.desmontar(); $("marco").hidden = true; avisar("");
    (enMarcha() ? { para: metas, hsk, preguntas: pregunta, voz: hablada, resultado }[est().paso] || inicio : inicio)();
  }
  // Se abre sola solo si no hay progreso. Si mientras tanto llega el de otro dispositivo, ya no hace falta.
  function pagina(op) { ver = op.ver; if (faltaMeta()) { $("marco").hidden = true; return metas(); } if (!enMarcha() && !toca()) return ver("hoy"); dibuja(); }
  // Repetir guarda el resultado que había hasta que se acepte otro: se puede cancelar.
  function repetir(irA) { banco = null; const x = est(); poner({ paso: "hsk", ...(x && x.paso === "hecho" ? { antes: x } : {}) }); irA("nivel"); }
  const cancela = (irA) => { const { t, ...x } = est().antes; poner(x); irA("ajustes"); };

  // En Hoy, solo si quedó a medias o si alguien sin progreso se la saltó con el enlace de otra página.
  function enHoy(irA) {
    if (!aMedias() && !toca()) return null;
    return el("div", { clase: "fila nota" }, el("p", { estilo: "flex:1 1 240px" }, aMedias() ? "El examen de nivel quedó a medias." : "Si ya sabes algo de chino, puedo buscar dónde empezar."), boton(aMedias() ? "Seguir el examen" : "Buscar mi nivel", () => irA("nivel")));
  }
  function enAjustes(irA) {
    const x = est() || {}, s = Sabidas.estado(), hecho = (x.paso === "hecho" || (x.soloVoz && !!x.hecho)) && !x.cero;
    return [el("h2", { estilo: "margin-top:10px" }, "Para qué aprendes"), el("p", { clase: "chico suave" }, "Decide qué palabras nuevas llegan primero. Lo que ya estudias no cambia."), campos((x) => N.priorizar(x), true), el("h2", { estilo: "margin-top:10px" }, "Tu nivel"),
      el("p", { clase: "suave" }, aMedias() ? "El examen quedó a medias." : hecho && s && x.conoce >= FACIL ? "Creo que al llegar ya conocías unas " + redondo(x.conoce) + " palabras. " + (s.sabidas ? cuantos(s.sabidas, "ya la comprobaste", "ya las comprobaste") + " y quedan " : "Quedan ") + s.porComprobar + " por comprobar, contando las dudosas." : "Hasta veinte preguntas para saber qué palabras ya conoces. No borra nada de lo que llevas."),
      el("div", { clase: "fila" }, aMedias() ? [boton("Seguir el examen", () => irA("nivel")), x.antes ? boton("Dejar el resultado anterior", () => cancela(irA)) : null] : boton(hecho ? "Repetir el examen de nivel" : "Hacer el examen de nivel", () => repetir(irA)),
        hayVoz() && !aMedias() ? boton("Revisar mis sonidos", () => { poner({ ...x, paso: "voz", soloVoz: true, voz: undefined }); irA("nivel"); }) : null),
      ...(x.senales && x.senales.length ? sonidos(x.senales) : [])];
  }
  return { pagina, toca, faltaMeta, enHoy, enAjustes, get activo() { return enMarcha() && !!document.querySelector("#vista > .examen"); } };
})();
