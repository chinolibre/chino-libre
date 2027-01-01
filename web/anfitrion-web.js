// Lo que la app encuentra en su versión web, fuera de claude.ai. Se carga antes que todo lo demás; la app no sabe que existe.
//   AnfitrionWeb        qué juez hay (solo el ligero) y cuánto pesa.
//   claude.use          «downloads», para guardar la copia del progreso. La nube («db» y «user») solo existe si la web se armó con --servidor y hay sesión: es web/cuenta.js.
//   sin conexión        registra sw.js, descarga todo si se pide y cambia de versión cuando nadie está practicando.
//   pantalla de inicio  el muñequito pide un lugar: en Android y computador, al terminar la primera lección; en iPhone, después del registro, porque lo practicado en Safari no pasa a la app añadida.
// Aquí no hay nada que envíe datos, y la política de conexiones de la página solo deja pedir sus propios archivos y, si hay servidor de cuentas, hablar con él.
"use strict";
(() => {
  const C = __CONFIG__;
  self.AnfitrionWeb = { jueces: { grande: C.juezMB }, version: C.version, cuenta: C.cuenta, mesa: !!C.mesa, copia: { texto: "Se guarda sola al practicar, en tu cuenta. Lleva tus palabras, tu progreso y el detalle de cada respuesta, con qué sonidos te salieron bien. Nunca una grabación ni la altura de tu voz. Quien administra la página podría leerla." } };
  const nota = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
  const nodo = (t, x, clase) => { const n = document.createElement(t); if (x) n.textContent = x; if (clase) n.className = clase; return n; };
  const boton = (x, al, clase) => { const b = nodo("button", x, clase); b.type = "button"; b.addEventListener("click", al); return b; };
  const bloque = (id, titulo, ...xs) => { const s = nodo("section", "", "bloque"); s.id = id; s.append(nodo("h2", titulo), ...xs.filter(Boolean)); return s; };
  const fila = (...xs) => { const d = nodo("div", "", "fila"); d.append(...xs.filter(Boolean)); return d; };
  const enlace = (x, a) => { const n = nodo("a", x); n.href = a; return n; };

  const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), AJENO = /FBAN|FBAV|Instagram|WhatsApp|Line\//.test(UA) || (IOS && !/Safari\//.test(UA));
  const puesta = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

  // ---------- Guardar la copia ----------
  // En iPhone, el menú de compartir es la única forma segura de dejarla en Archivos.
  const downloads = {
    async save({ filename, data }) {
      const f = new File([data], filename, { type: "application/json" });
      if (IOS && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] });
      const a = nodo("a"), u = URL.createObjectURL(f); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    },
  };
  self.claude = { use: async (que) => { if (que === "downloads") return downloads; const c = self.CuentaWeb; if (c && c.dentro() && (que === "db" || que === "user")) return c[que]; throw new Error("«" + que + "» no existe en la versión web"); } };

  // ---------- Sin conexión y versiones ----------
  const sw = navigator.serviceWorker, habia = !!(sw && sw.controller); let reg = null, cambiar = false, instalar = null;
  // Se recarga en Hoy, sin bloque ni ficha abiertos: en otra página se perdería lo que se esté escribiendo. También recién abierta la página, en cualquier parte, si no se ha tocado nada:
  // sin eso, quien recargaba en Ajustes seguía con la versión vieja para siempre.
  let tocado = false; for (const que of ["pointerdown", "keydown", "input"]) addEventListener(que, () => { tocado = true; }, { capture: true, once: true });
  const libre = () => typeof Practica !== "undefined" && !Practica.activa && !document.querySelector("dialog[open]") && (!!document.querySelector("#vista > .portada") || !tocado && !document.querySelector("#vista > .sesion"));
  function versiones() { if (!libre()) return; if (cambiar) return location.reload(); if (habia && reg && reg.waiting) reg.waiting.postMessage("ya"); }
  if (sw) {
    sw.addEventListener("controllerchange", () => { if (habia) { cambiar = true; versiones(); } });
    // Al instalarse se trae toda la app. Espera a que se vea la primera pantalla, para no quitarle la red a lo que esa pantalla necesita.
    const visto = new Promise((si) => addEventListener("load", () => { const v = document.getElementById("vista"), hay = () => v.querySelector(":scope > :not(p)"); if (hay()) return si(); const o = new MutationObserver(() => { if (hay()) { o.disconnect(); si(); } }); o.observe(v, { childList: true }); setTimeout(si, 30000); }));
    visto.then(() => sw.register("sw.js", { updateViaCache: "none" }).then((r) => {
      reg = r; r.addEventListener("updatefound", () => { const w = r.installing; w.addEventListener("statechange", () => { if (w.state === "installed") versiones(); }); }); versiones();
    }).catch((e) => console.warn("sin conexión no disponible: " + e.message)));
    if (C.portada) visto.then(() => sw.register("../sw.js", { updateViaCache: "none" })).catch(() => {}); // para que la dirección principal también abra sin conexión
    document.addEventListener("visibilitychange", () => { if (!document.hidden && reg) { reg.update().catch(() => {}); versiones(); } });
  }
  // El servidor pide una página más nueva que esta: se trae, se activa y se recarga, esté donde esté quien la usa. Lo practicado ya está guardado.
  // Falla con { sin: true } si no hay otra versión: entonces recargar no serviría de nada.
  self.AnfitrionWeb.actualizar = async () => {
    const r = sw && (reg || await sw.getRegistration()); if (!r || !sw.controller) return location.reload(); // sin copia guardada, recargar trae la nueva
    const no = () => Object.assign(new Error("sin versión nueva"), { sin: true }); if (!r.waiting && !r.installing) await r.update();
    const w = r.waiting || r.installing; if (!w) { if (cambiar) return location.reload(); throw no(); }
    await new Promise((si, mal) => {
      const plazo = setTimeout(() => mal(no()), 90000), mira = () => { if (w.state === "installed") w.postMessage("ya"); else if (w.state === "activated") { clearTimeout(plazo); si(); } else if (w.state === "redundant") { clearTimeout(plazo); mal(no()); } };
      w.addEventListener("statechange", mira); mira();
    });
    location.reload();
  };
  addEventListener("beforeinstallprompt", (ev) => { ev.preventDefault(); instalar = ev; });
  // Al cambiar de modelo, el anterior se quedaría ocupando sitio en el navegador.
  addEventListener("load", async () => { try { for (const d of await indexedDB.databases()) if (/^oido-grande-/.test(d.name) && d.name !== C.modelo) indexedDB.deleteDatabase(d.name); } catch (e) {} });

  const caja = () => caches.open("chino-web"), llave = (h) => new URL("guardado/" + h, document.baseURI).href;
  async function faltan() { const c = await caja(), hay = new Set((await c.keys()).map((r) => r.url)); return C.pesados.filter(([, h]) => !hay.has(llave(h))); }
  async function sinConexion() {
    const p = nodo("p", "", "suave"), d = nodo("div"); p.setAttribute("role", "status"); d.append(p); if (!self.caches || !sw) { p.textContent = "Este navegador no permite usarla sin conexión."; return d; }
    const MB = (xs) => Math.max(1, Math.round(xs.reduce((s, x) => s + x[2], 0) / 1e6)), f = await faltan(), juez = Empalme.impide ? 0 : Empalme.porBajar();
    const cuenta = () => { p.textContent = !f.length && !juez ? "Todo está en este dispositivo: funciona sin conexión." : "Funciona sin conexión con lo que ya usaste. Faltan" + (f.length ? " " + MB(f) + " MB de voces y dibujos" : "") + (f.length && juez ? " y" : "") + (juez ? " " + juez + " MB del juez de pronunciación" : "") + "."; }; cuenta();
    if (!f.length && !juez) return d;
    const b = boton("Descargar todo", async () => {
      b.disabled = true; const total = f.length; let i = 0, mal = 0;
      await Promise.all([1, 2, 3, 4].map(async () => { while (i < f.length) { const x = f[i++]; try { if (!(await fetch(x[0])).ok) throw 0; } catch (e) { mal++; } p.textContent = "Descargando: " + Math.round((i - mal) / total * 100) + " %. Deja la página abierta."; } }));
      if (mal) { p.textContent = "No se pudo descargar todo. Lo que llegó ya quedó guardado; toca otra vez para seguir."; b.disabled = false; f.splice(0, f.length, ...await faltan()); return; }
      if (!juez) { p.textContent = "Listo: funciona sin conexión."; return; }
      p.textContent = "Voces y dibujos listos. Ahora el juez de pronunciación…"; Empalme.preparar();
      const r = setInterval(() => { if (!p.isConnected) return clearInterval(r); if (!Empalme.porBajar()) p.textContent = "Listo: funciona sin conexión."; else if (Empalme.impide) p.textContent = "Las voces quedaron. El juez de pronunciación no pudo cargar en este dispositivo."; else return; clearInterval(r); }, 500);
    });
    d.append(fila(b)); return d;
  }

  // ---------- Pantalla de inicio ----------
  const CALLA = "chino-web-inicio-no";
  function inicio() {
    if (puesta() || nota(CALLA) || !(IOS || AJENO)) return null;
    // Dentro de otra app se dice siempre al llegar, porque ahí falla el micrófono.
    const w = self.CuentaWeb; if (w && !AJENO) return null; // con cuentas lo pide el muñequito: «Un lugar en el inicio», más abajo
    const nada = !Nucleo.e.registro.length, ya = boton(nada ? "Seguir aquí" : "Ahora no", () => { nota(CALLA, 1); s.remove(); if (!nota(PASO)) for (const x of document.querySelectorAll("#vista > [hidden]")) x.hidden = false; poner(); });
    const s = AJENO ? bloque("web-inicio", "Ábrela en " + (IOS ? "Safari" : "Chrome"), nodo("p", "La abriste dentro de otra app. Aquí el micrófono puede no funcionar y tu progreso puede perderse. Busca en el menú «Abrir en el navegador»."), fila(ya))
      : bloque("web-inicio", "Ponla en tu pantalla de inicio", nodo("p", nada ? "Hazlo antes de empezar: lo que practiques aquí no pasa después a la app de la pantalla de inicio" + (C.cuenta ? ", salvo que entres con tu correo en las dos." : ".") : "Safari puede borrar tu progreso si pasas siete días usándolo sin entrar aquí. En la pantalla de inicio eso no ocurre."),
        nodo("p", (nada ? "" : "Primero descarga una copia en Ajustes, porque la app añadida empieza de cero y allí la restauras. ") + "Toca Compartir, el cuadro con la flecha hacia arriba, y luego «Añadir a pantalla de inicio».", "suave"), fila(nada ? null : boton("Ir a Ajustes", () => { location.hash = "ajustes"; }), ya));
    return s;
  }

  // ---------- Un lugar en el inicio ----------
  // Dibujado y aprobado por el autor (1-1-2027): diseno/pantalla-inicio. Android y computador: al terminar la primera lección, a pantalla completa; quien no la hizo lo ve en Hoy, tras practicar.
  // iPhone, iPad y Safari de Mac: en Hoy y ya con cuenta, porque la app añadida empieza vacía y el correo le lleva el progreso. Firefox no deja instalar y no se le ofrece nada.
  // LUGAR: [cuántas veces dijo «Ahora no», cuándo]. Se pide otra vez desde el día siguiente, y ninguna más. En Ajustes queda siempre.
  const LUGAR = "chino-web-lugar", MAC = !IOS && /Macintosh/.test(UA) && /Version\/(1[7-9]|[2-9]\d)[\d.]* Safari\//.test(UA), MANO = IOS || MAC, MOVIL = IOS || /Android/.test(UA);
  const veces = () => { try { return JSON.parse(nota(LUGAR)) || [0, 0]; } catch (e) { return [0, 0]; } }, dijo = (n) => nota(LUGAR, JSON.stringify([n === undefined ? veces()[0] + 1 : n, Date.now()]));
  const puede = () => !puesta() && !AJENO && !!self.CuentaWeb && (MANO ? CuentaWeb.dentro() : !!instalar);
  const pide = () => { const [n, t] = veces(); return puede() && (!n || n === 1 && Nucleo.interno.diasEntre(t, Date.now()) > 0); };
  const logo = (clase) => { const s = nodo("span", "", "logo-web " + (clase || "")); s.setAttribute("aria-hidden", "true"); for (const k of ["webkitMask", "mask"]) s.style[k] = "url(web/iconos/logo.svg) center/contain no-repeat"; return s; };
  // true si quedó puesta. El navegador hace su propia pregunta y solo deja hacerla una vez por cada aviso suyo.
  async function instala() { const i = instalar; if (!i) return false; instalar = null; try { await i.prompt(); const si = (await i.userChoice).outcome === "accepted"; if (si) dijo(9); else dijo(); return si; } catch (e) { dijo(); return false; } }
  // Las apps de alrededor son cuadros sin nombre: lo que importa es el hueco.
  function huecos(lleno) {
    const d = nodo("div", "", "huecos" + (MOVIL ? "" : " en-fila")); d.setAttribute("aria-hidden", "true"); for (let i = 0; i < (MOVIL ? 10 : 5); i++) d.append(nodo("i"));
    const m = nodo("div", "", "mio" + (lleno ? " puesto" : "")); m.append(logo()); d.append(m); return d;
  }
  function hoja(id, dibujo, titulo, xs, ...bs) {
    const s = nodo("section", "", "sesion pide-lugar"), t = nodo("div", "", "tarjeta"), a = nodo("div", "", "abajo"), x = nodo("div", "", "dicho-l"); s.id = id; x.append(nodo("h1", titulo), ...xs); t.append(...[dibujo, x].filter(Boolean)); a.append(...bs); s.append(t, a); return s;
  }
  // Encima de p, que queda como estaba; al seguir se hace lo que se había tocado.
  function pideLugar(p, sigue) {
    const fin = () => { s.remove(); p.hidden = false; sigue(); };
    const s = hoja("web-lugar", huecos(), "¿Me haces un lugar?", [nodo("p", MOVIL ? "En tu pantalla de inicio me abres con un toque, también sin conexión." : "Con tus otras apps me abres con un clic, también sin conexión.")],
      boton(MOVIL ? "Ponerlo en mi inicio" : "Instalarlo aquí", async (ev) => { ev.currentTarget.disabled = true; if (!await instala()) return fin(); const ya = hoja("web-lugar", huecos(true), "Aquí me encuentras", [nodo("p", "Ahora, tus primeras palabras.")], boton("Aprender mis primeras palabras", () => { ya.remove(); p.hidden = false; sigue(); }, "fuerte")); s.replaceWith(ya); ya.querySelector("button").focus(); }, "fuerte"),
      boton("Ahora no", () => { dijo(); fin(); }));
    tapa(p, s);
  }
  // Cómo se pone a mano, donde el navegador no tiene botón.
  const TRAZO = (d) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); for (const x of d) { const q = document.createElementNS("http://www.w3.org/2000/svg", "path"); q.setAttribute("d", x); s.append(q); } return s; };
  function comoPonerla() {
    const v = document.getElementById("vista"), p = v.firstElementChild; if (!p || document.getElementById("web-como")) return; const van = [...v.children].filter((x) => !x.hidden), ol = nodo("ol", "", "pasos-l");
    const paso = (d, t, s) => { const li = nodo("li"), i = nodo("span", "", "cuadro"), x = nodo("div"); i.append(d); i.setAttribute("aria-hidden", "true"); x.append(nodo("b", t), ...(s ? [nodo("small", s)] : [])); li.append(i, x); ol.append(li); };
    if (IOS) paso(TRAZO(["M12 3v12M8 6.500 12 3l4 3.500M7 10H5v11h14V10h-2"]), "Toca Compartir", "Si no lo ves, abre antes el menú de la página."); else paso(TRAZO(["M4 6h16M4 12h16M4 18h16"]), "Abre el menú Archivo", "Está arriba, en la barra de Safari.");
    paso(TRAZO(["M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM12 8.500v7M8.500 12h7"]), IOS ? "Elige «Añadir a pantalla de inicio»" : "Elige «Añadir al Dock»", IOS ? "En algunos iPhone dice «Agregar a inicio»." : ""); paso(logo(), "Toca «Añadir»", IOS ? "Deja encendido «Abrir como app web»." : "");
    const s = hoja("web-como", null, IOS ? "Así me pones en tu inicio" : "Así me pones en tu Dock", [ol, nodo("p", "Al abrirme desde " + (IOS ? "el inicio" : "el Dock") + ", entra con tu correo y aparece lo que llevas.", "suave")], boton("Entendido", () => { s.remove(); for (const x of van) x.hidden = false; scrollTo(0, 0); }, "fuerte"));
    for (const x of van) x.hidden = true; p.before(s); scrollTo(0, 0);
  }
  // Al terminar la primera lección, antes de la primera práctica. Solo donde el navegador instala con un botón.
  function trasLeccion(v) {
    const b = v.querySelector("#primeras-palabras"), r = b && b.closest(".primeros"); if (!b || b.dataset.lugar) return; b.dataset.lugar = 1;
    b.parentNode.addEventListener("click", (ev) => { if (!ev.isTrusted || MANO || !ev.target.closest("#primeras-palabras") || !pide() || veces()[0]) return; ev.stopPropagation(); ev.preventDefault(); pideLugar(r, () => b.click()); }, true);
  }
  // En Hoy lo dice el muñequito en su globo, sin tapar «Practicar». Tiene prioridad sobre su propuesta del día, salvo la pregunta que ordena las palabras.
  function enGlobo(p) {
    const caja = p.querySelector("#amigo-hoy .dice"); if (!caja || caja.dataset.lugar || p.hidden || nota(PASO) !== "ya" || !Nucleo.e.registro.length || Examen.faltaMeta() || !pide()) return; caja.dataset.lugar = 1;
    const dice = (t, ...bs) => { const g = nodo("p", t, "globo"); caja.replaceChildren(g, ...(bs.length ? [fila(...bs)] : [])); }, otra = () => Paginas.ver("hoy");
    dice("¿Me haces un lugar " + (MAC ? "en tu Dock?" : MOVIL ? "en tu pantalla de inicio?" : "entre tus apps?"),
      boton(MANO ? "Ver cómo" : MOVIL ? "Ponerlo" : "Instalarlo", async (ev) => { if (MANO) { dijo(); otra(); return comoPonerla(); } ev.currentTarget.disabled = true; if (await instala()) dice(MOVIL ? "Listo. En tu inicio me encuentras." : "Listo. Me encuentras con tus apps."); else otra(); }, "vamos"),
      boton("Ahora no", () => { dijo(); otra(); }, "liga"));
  }
  // La primera vez desde el inicio, en iPhone o Mac: aquí no hay nada guardado, pero casi siempre hay cuenta.
  function llegada(p) {
    const w = self.CuentaWeb; if (!w || !MANO || !puesta() || w.dentro() || nota(PASO)) return false; const sigue = () => { nota(PASO, "practica"); s.remove(); Paginas.ver(Nucleo.e.registro.length ? "hoy" : "nivel"); };
    const s = hoja("web-comienzo", logo("grande"), "Ya estoy aquí", [nodo("p", "Entra con tu correo y seguimos donde ibas.")], boton("Entrar con mi correo", () => w.entrar(sigue), "fuerte"), boton("Empezar de cero aquí", sigue)); s.classList.add("llega"); tapa(p, s); return true;
  }

  // ---------- Ajustes ----------
  async function licencias() {
    const d = nodo("dialog"), x = await (await fetch("web/licencias/indice.json")).json(); d.setAttribute("aria-label", "Licencias"); d.append(boton("Cerrar", () => d.close()), nodo("h2", "Licencias"));
    for (const { pieza, de, licencia, textos } of x) { const s = nodo("details"); s.append(nodo("summary", pieza + ": " + licencia), nodo("p", de));
      s.addEventListener("toggle", async () => { if (!s.open || s.dataset.ya) return; s.dataset.ya = 1; for (const t of textos) { const p = nodo("pre", await (await fetch("web/licencias/" + t)).text()); p.style.cssText = "white-space:pre-wrap;font-size:13px;overflow-wrap:anywhere"; s.append(p); } }); d.append(s); }
    d.addEventListener("close", () => d.remove()); document.body.append(d); d.showModal();
  }
  async function ajustes(zona) {
    if (document.getElementById("web-ajustes")) return; const w = self.CuentaWeb, si = !!(w && w.dentro());
    if (w) zona.before(w.bloque());
    const s = w ? bloque("web-ajustes", "En este navegador") : bloque("web-ajustes", "Tu progreso en este navegador", nodo("p", "Vive solo aquí: nadie más puede verlo. Si borras los datos del navegador, se pierde. Descarga una copia de vez en cuando, con el botón de más abajo.", "suave"));
    if (si) zona.after(s); else zona.replaceWith(s); const n = nodo("h2", "Sin conexión"), lugar = nodo("div"); s.append(n, lugar);
    if (puede()) s.append(fila(boton(MAC ? "Ponerla en el Dock" : MOVIL ? "Ponerla en la pantalla de inicio" : "Instalar en este dispositivo", async (ev) => { if (MANO) return comoPonerla(); ev.currentTarget.disabled = true; await instala(); })));
    const pie = nodo("p", "", "chico suave"); pie.append(enlace("Política de privacidad", "privacidad.html"), " · ", boton("Licencias", licencias, "liga"), ...(C.codigo ? [" · ", enlace("Código abierto", C.codigo)] : []), ...(C.contribuir ? [" · ", enlace("Contribuir", "../contribuir/")] : []), ...(C.mesa ? [" · ", enlace("Mesa de escucha", (C.portada ? "../" : "") + "escucha/")] : []), " · Versión " + C.version); s.append(pie);
    lugar.replaceWith(await sinConexion());
  }
  // ---------- El comienzo ----------
  // Recorrido aprobado por el autor (31-12-2026): cuánto chino sabe, primera práctica, el muñequito, el registro (web/cuenta.js) y Hoy.
  // Con la página de presentación (web/portada), qué es la app se cuenta allí y aquí se empieza por la pregunta; sin ella, hay una presentación corta.
  // PASO: nada, «practica» hasta terminar la primera, «muneco» mientras lo arma y «ya» desde que sigue. Quien ya trae algo en este navegador no pasa por aquí.
  const PASO = "chino-web-comienzo", tapa = (p, s) => { p.hidden = true; p.before(s); scrollTo(0, 0); };
  const seguir = () => Paginas.ver(location.hash.slice(1) || "hoy"); // se dibuja de nuevo: así un doble toque no contesta también lo que sigue
  function comienzo(p) {
    const e = Nucleo.e, paso = nota(PASO); if (paso === "ya" || document.getElementById("web-comienzo")) return;
    if (paso === "muneco") { nota(PASO, "ya"); return; } // salió del muñequito sin tocar nada
    const pregunta = () => { if (p.classList.contains("portada") && Examen.toca()) Paginas.ver("nivel"); }; // también si vuelve sin haberla contestado
    if (paso === "practica") return pregunta();
    if (e.registro.length || e.muneco || e.metas || e.examen || e.primeros) return nota(PASO, "ya");
    if (llegada(p)) return;
    if (C.portada) { nota(PASO, "practica"); return pregunta(); }
    const s = nodo("section", "", "sesion examen"), t = nodo("div", "", "tarjeta"), a = nodo("div", "", "abajo"); s.id = "web-comienzo";
    t.append(Amigo.dice("你好！ Aprendamos chino."), nodo("h1", "Esto es Chino libre"), nodo("p", "Vas a escuchar, decir, leer y escribir chino en ratos cortos. La app te corrige la pronunciación y te repasa cada palabra antes de que se te olvide. Es gratis y para personas mayores de edad."));
    a.append(boton("Empezar", () => { nota(PASO, "practica"); s.remove(); Paginas.ver("nivel"); }, "fuerte")); s.append(t, a); tapa(p, s);
  }
  // «Ya tengo cuenta», debajo de la primera pregunta.
  function conCuenta(p) {
    const w = self.CuentaWeb, pie = w && !w.dentro() && Examen.toca() && nota(PASO) === "practica" && p.classList.contains("examen") && p.querySelector(".abajo"); if (!pie || document.getElementById("web-ya-tengo")) return;
    pie.append(Object.assign(boton("Ya tengo cuenta", () => w.entrar(() => Paginas.ver(Nucleo.e.registro.length ? "hoy" : "nivel")), "liga"), { id: "web-ya-tengo" }));
  }
  // Terminada la primera práctica, antes del registro: el muñequito, con «Después» a la vista.
  const tocaMuneco = () => nota(PASO) === "practica" && !Nucleo.e.muneco && !!(Nucleo.e.registro.length || (Nucleo.e.primeros || {}).hecho), arma = () => { nota(PASO, "muneco"); Paginas.ver("muneco"); };
  const resumen = (v) => !Practica.activa && Nucleo.e.registro.length ? v.querySelector(":scope > .sesion:not(.examen):not(.primeros) .abajo") : null;
  function muneco(v, p) {
    if (!tocaMuneco()) return false; if (p) { if (!p.classList.contains("portada")) return false; arma(); return true; }
    const pie = resumen(v); if (!pie || pie.dataset.muneco) return false; pie.dataset.muneco = 1;
    pie.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!ev.isTrusted || !b || b.classList.contains("liga") || !tocaMuneco()) return; ev.stopImmediatePropagation(); ev.preventDefault(); arma(); }, true); return false;
  }
  // En el resumen del primer bloque el registro espera a que se toque seguir o salir, para no tapar lo logrado; después se hace lo que se tocó. Si salió antes del resumen, sale en Hoy.
  function registro(v, p) {
    if (document.getElementById("cuenta-registro") || document.getElementById("web-comienzo") || p && p.hidden) return;
    if (p) { if (p.classList.contains("portada")) { const s = CuentaWeb.registro(seguir); if (s) { const i = document.getElementById("web-inicio"); if (i) i.parentNode.remove(); tapa(p, s); for (const x of v.children) if (x !== s) x.hidden = true; } } return; } // al seguir, Hoy se dibuja de nuevo entero
    const pie = resumen(v), r = pie && pie.closest(".sesion"); if (!pie || pie.dataset.registro) return; pie.dataset.registro = 1;
    pie.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!ev.isTrusted || !b || b.classList.contains("liga")) return; const s = CuentaWeb.registro(() => b.click()); if (!s) return; ev.stopPropagation(); ev.preventDefault(); tapa(r, s); }, true);
  }
  function poner() {
    const v = document.getElementById("vista"), z = v.querySelector("#zona-nube"), p = v.querySelector(":scope > .portada") || (!Nucleo.e.examen && v.querySelector(":scope > .examen:not(#web-comienzo):not(#cuenta-registro)")); // lo primero que se ve son las preguntas del comienzo
    if (z) return ajustes(z);
    // Al armar el muñequito por primera vez, «Listo» queda siempre a la vista: en un teléfono está al final de una página larga.
    if (v.querySelector(":scope > .taller") && nota(PASO) === "muneco" && !document.getElementById("comienzo-listo")) {
      const desde = Date.now(), sigue = () => { if (Date.now() - desde < 400) return; nota(PASO, "ya"); Paginas.ver("hoy"); }, d = nodo("div", "", "pie-taller"); d.append(Object.assign(boton("Listo", sigue, "fuerte"), { id: "comienzo-listo" }), Object.assign(boton("Después", sigue), { id: "comienzo-despues" }));
      const g = v.querySelector(".taller .globo"); if (g) g.textContent = "Desde hoy te acompaño. ¿Cómo quieres que sea?";
      v.querySelector(".taller").append(d); const x = document.getElementById("a-listo"); if (x) x.style.display = "none";
    }
    trasLeccion(v);
    const hay = (id) => document.getElementById(id); // una cosa a la vez: dentro de otra app, primero dónde abrirla
    if (p && !hay("web-inicio") && !hay("web-comienzo") && !hay("cuenta-registro")) { const i = inicio(); if (i) { const d = nodo("div", "", "cuerpo"); d.append(i); AJENO || !self.CuentaWeb ? p.before(d) : p.after(d); if (!nota(PASO) && !Nucleo.e.registro.length) p.hidden = true; } }
    if (p && !hay("web-inicio")) { comienzo(p); if (p.isConnected && !p.hidden) conCuenta(p); }
    if (p && !p.isConnected) return; // el comienzo cambió de pantalla: esto corre otra vez con la nueva
    if (!hay("web-comienzo") && muneco(v, p)) return;
    if (self.CuentaWeb && !hay("web-comienzo")) {
      registro(v, p);
      if (p && !hay("web-tareas")) { const t = CuentaWeb.tareas(), m = t && p.querySelector(".arranque .mas"); if (m) m.after(t); } // antes de pintar y sin preguntar al servidor: Hoy no se mueve
      if (p && !p.hidden && !hay("cuenta-aviso")) { const a = CuentaWeb.aviso(); if (a) { const d = nodo("div", "", "cuerpo"); d.append(a); CuentaWeb.vencida() ? p.before(d) : p.after(d); } } // una sesión cerrada se dice antes que nada
      if (p && !hay("cuenta-registro")) enGlobo(p);
    }
    versiones();
  }
  document.addEventListener("DOMContentLoaded", () => new MutationObserver(() => poner()).observe(document.getElementById("vista"), { childList: true }));
})();
