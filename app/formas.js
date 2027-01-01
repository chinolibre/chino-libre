// Las otras formas de estudiar. Se llega por tres lados (decidido por el autor, 31-12-2026): «Practicar más», en Hoy, abre un panel con todas; el muñequito propone una al día; y al terminar una práctica presenta tres.
// Cada una vive en su archivo; aquí solo está cuándo se ofrece, qué se dice de ella y cuándo se usó por última vez.
// localStorage["chino-formas"] = { id: cuándo }: por dispositivo. No entra en las copias ni mueve el calendario.
"use strict";
const Formas = (() => {
  const N = Nucleo, CLAVE = "chino-formas", CLA = typeof CLASIFICADORES === "undefined" ? [] : CLASIFICADORES;
  let ver = () => {};
  const usos = () => { try { const x = JSON.parse(localStorage.getItem(CLAVE) || "{}"); return x && typeof x === "object" ? x : {}; } catch (e) { return {}; } };
  const deHoy = (t, ahora = Date.now()) => !!t && diaEstudio(t) === diaEstudio(ahora);
  const sinLeer = () => Historias.lista().filter((h) => !h.leida);

  // hay: existe en este dispositivo. lista: ya se le puede sacar provecho; si no, se ve con lo que falta. propone: puede ser la del día.
  // breve: qué se hace, en una línea. invita: cómo lo pregunta el muñequito. min: minutos que toma.
  const LISTA = [
    { id: "numeros", breve: "Oyes un precio o una hora y escribes la cifra", invita: "¿Oímos precios y horas?", signo: "数", nombre: "Números, precios y horas", corto: "Números", min: 3, propone: true, hay: () => Viaje.hayNumeros(), lista: () => true,
      abre: () => Viaje.tandaNumeros() },
    { id: "carteles", breve: "Lees letreros con letra de calle", invita: "¿Leemos letreros?", signo: "牌", nombre: "Carteles", corto: "Carteles", min: 3, propone: true, hay: () => true, lista: () => true,
      abre: () => ver("carteles") },
    { id: "sombra", breve: "Hablas encima de la voz", invita: "¿Hacemos sombra, hablar encima de la voz?", signo: "影", nombre: "Sombra", corto: "Sombra", min: 5, propone: true, hay: () => true, lista: () => true,
      abre: () => ver("sombra") },
    { id: "historias", breve: "Lees una historia con tus palabras", invita: "¿Leemos una historia?", signo: "书", nombre: "Historias a tu medida", corto: "Historias", min: 6, propone: true, hay: () => true, lista: () => true,
      abre: () => ver("historias") },
    { id: "rutas", breve: "Te dicen el camino y lo buscas en el mapa", invita: "¿Buscamos cómo llegar?", signo: "路", nombre: "Entender cómo llegar", corto: "Cómo llegar", min: 4, propone: true, hay: () => Viaje.hayRutas(), lista: () => N.nivelRuta() > 0, falta: "Se abre cuando hayas oído «derecho», «izquierda» y «derecha»",
      abre: () => Viaje.tandaRutas() },
    { id: "caminar", breve: "Repasas solo de oído", invita: "¿Repasamos caminando, solo de oído?", signo: "走", nombre: "Repasar caminando", corto: "Caminando", min: 10, hay: () => Caminar.hay(), lista: () => true,
      abre: () => ver("caminar") },
    { id: "cuantificadores", breve: "Por qué «un perro» y «un libro» no usan el mismo «un»", invita: "¿Vemos por qué «un perro» y «un libro» no usan el mismo «un»?", signo: "个", nombre: "Cuantificadores", corto: "Cuantificar", min: 4, hay: () => CLA.length > 0, lista: () => true,
      abre: () => ver("cuantificadores") },
  ];
  const todas = () => LISTA.filter((x) => x.hay());
  const de = (id) => LISTA.find((x) => x.id === id);
  // Quien la usa avisa al terminarla, no al abrirla: abrirla por curiosidad no gasta la propuesta del día.
  function hecha(id, ahora = Date.now()) { const u = usos(); u[id] = ahora; try { localStorage.setItem(CLAVE, JSON.stringify(u)); } catch (e) {} }
  const hizoHoy = (ahora = Date.now()) => { const u = usos(); return LISTA.filter((x) => deHoy(u[x.id], ahora)); };
  // La del día (decidido por el autor, 31-12-2026): lo que entrena lo que más se falla; si no hay un fallo claro, lo que no se ha probado. Siempre se dice por qué.
  // Una al día. «Hoy no» la quita hasta mañana; dos seguidos a la misma, y calla una semana.
  const NO = "chino-formas-no", nos = () => { try { const x = JSON.parse(localStorage.getItem(NO) || "{}"); return x && typeof x === "object" ? x : {}; } catch (e) { return {}; } };
  function hoyNo(id, ahora = Date.now()) { const x = nos(), c = x[id] || [0, 0]; x.hoy = ahora; x[id] = c[0] + 1 >= 2 ? [0, ahora + 7 * 86400000] : [c[0] + 1, 0]; try { localStorage.setItem(NO, JSON.stringify(x)); } catch (e) {} }
  // El fallo claro lo saca Nucleo.propone del diario, que se lee aparte: al abrir la app y al acabar un bloque. Si cambia lo propuesto con Hoy a la vista, el muñequito lo dice.
  let falla = null;
  async function mira(ahora = Date.now()) {
    const antes = falla, calla = nos(); let r = null;
    try { r = N.novato() || !N.propone ? null : N.propone(await Diario.leer(), { usos: usos(), hay: todas().filter((f) => f.lista() && !((calla[f.id] || [])[1] > ahora)).map((f) => f.id) }, ahora); } catch (e) { console.warn("propone: " + e.message); }
    falla = r && r.por === "falla" ? r : null; const n = $("amigo-hoy");
    if (n && n.querySelector("[data-propone]") && (antes && antes.funcion) !== (falla && falla.funcion)) { const nuevo = Amigo.enHoy(ver); if (nuevo) n.replaceWith(nuevo); }
    return falla;
  }
  const porque = (t) => t[0].toUpperCase() + t.slice(1) + ".";
  // En orden: la señal de los fallos, la historia que espera, las nunca usadas y las que llevan más tiempo sin usarse. Cada una con su porqué.
  function candidatas(ahora = Date.now()) {
    const u = usos(), x = nos(), espera = sinLeer().length ? "historias" : "";
    const xs = todas().filter((f) => f.lista() && !((x[f.id] || [])[1] > ahora)).sort((a, b) => (u[a.id] || 0) - (u[b.id] || 0));
    const puesto = (f) => falla && falla.funcion === f.id ? 0 : f.id === espera ? 1 : 2, dias = (t) => N.interno.diasEntre(t, ahora);
    return xs.sort((a, b) => puesto(a) - puesto(b)).map((f) => ({ x: f, por: puesto(f) === 0 ? porque(falla.dato.dice) : puesto(f) === 1 ? "Tienes una sin leer." : !u[f.id] ? "Esto no lo has probado." : dias(u[f.id]) > 1 ? "Hace " + dias(u[f.id]) + " días que no lo haces." : "" }));
  }
  function propuesta(ahora = Date.now()) {
    if (N.novato() || hizoHoy(ahora).length || deHoy(nos().hoy, ahora)) return null;
    const c = candidatas(ahora).find((y) => y.x.propone); return c ? c.x : null;
  }
  // Lo que dice el muñequito: por qué, qué y cuánto dura.
  const frase = ({ x, por }) => (por ? por + " " : "") + x.invita + " Son " + x.min + " minutos.";
  const abrir = (x) => { x.abre(); };
  const fila = (signo, nombre, breve, min, al, mas = {}) => el("li", {}, el("button", { type: "button", al, ...mas }, el("span", { clase: "signo-f", lang: "zh", "aria-hidden": "true" }, signo), el("span", {}, el("b", {}, nombre), el("small", {}, breve)), min ? el("i", {}, min + " min") : null));
  const filaDe = (x, al) => fila(x.signo, x.nombre, x.lista() ? x.breve : x.falta, x.lista() ? x.min : 0, al, { "data-forma": x.id, disabled: !x.lista() });

  // Para el muñequito, en Hoy: null si hoy no propone nada.
  function enHoy(ir) { ver = ir; const p = propuesta(); return p ? candidatas().find((c) => c.x === p) : null; }
  // Al terminar una práctica: tres, con la que más conviene primero. A quien empieza, ninguna.
  function alTerminar(ir) {
    ver = ir || Paginas.ver; const xs = N.novato() ? [] : candidatas().slice(0, 3); if (!xs.length) return null;
    return el("div", { clase: "bloque otras" }, el("ul", { clase: "formas" }, xs.map(({ x }) => filaDe(x, () => abrir(x)))), todas().length > 3 ? boton("Ver todas", () => panel(ver), "liga") : null);
  }
  // Para volver a las tarjetas al acabar una de estas, si queda algo que rinda.
  const seguir = () => N.foto(() => Sesion.plan().queda) ? boton("Seguir con mis palabras", () => Practica.empezar(), "fuerte crece") : null;

  // «Practicar más»: todas, en un panel que sube desde abajo sin salir de Hoy. Se cierra con la ✕, tocando fuera, con Escape o arrastrándolo.
  function panel(ir) {
    ver = ir; const d = el("dialog", { clase: "panel", "aria-label": "Practicar más" }), y = (x) => () => { d.remove(); x(); };
    const cierra = () => { if (!d.open) return; d.close(); setTimeout(() => d.remove(), 400); }, asa = el("div", { clase: "asa" }, el("h2", {}, "Practicar más"), el("button", { type: "button", "aria-label": "Cerrar", al: cierra }, "✕"));
    d.append(asa, el("ul", { clase: "formas" }, N.foto(() => Sesion.plan().queda) ? fila("续", "Sin parar", "Tus palabras, hasta que tú quieras", 0, y(() => Practica.empezar({ seguido: true })), { clase: "seguido" }) : null, todas().map((x) => filaDe(x, y(() => abrir(x))))));
    d.addEventListener("click", (e) => { if (e.target === d) cierra(); }); d.addEventListener("cancel", (e) => { e.preventDefault(); cierra(); });
    let desde = null, baja = 0, t = 0;
    asa.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; desde = e.clientY; baja = 0; t = e.timeStamp; asa.setPointerCapture(e.pointerId); d.classList.add("tira"); });
    asa.addEventListener("pointermove", (e) => { if (desde !== null) d.style.translate = "0 " + (baja = Math.max(0, e.clientY - desde)) + "px"; });
    const suelta = (e) => { if (desde === null) return; desde = null; d.classList.remove("tira"); d.offsetHeight; d.style.translate = ""; if (baja > d.offsetHeight * .28 || baja / (e.timeStamp - t) > .55) cierra(); };
    asa.addEventListener("pointerup", suelta); asa.addEventListener("pointercancel", suelta);
    document.querySelectorAll("dialog.panel").forEach((x) => x.remove()); document.body.append(d); d.showModal();
  }
  return { LISTA, todas, propuesta, candidatas, frase, hoyNo, abrir, hecha, hizoHoy, mira, enHoy, alTerminar, seguir, panel, olvidar: () => { try { localStorage.removeItem(CLAVE); localStorage.removeItem(NO); } catch (e) {} } };
})();
