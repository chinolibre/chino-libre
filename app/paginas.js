// Páginas: Hoy, Palabras, Añadir, Progreso y Ajustes. El examen de nivel (examen.js) se abre solo si no hay progreso.
"use strict";
const Paginas = (() => {
  const N = Nucleo;
  let vista = "hoy", descargas = null;

  // Cuadrícula de cuatro casillas: cada una se llena según su dimensión.
  function mini(w) {
    const pos = { p: [0, 0], e: [12, 0], c: [0, 12], s: [12, 12] }, fz = N.fuerzas(w);
    const partes = DIMENSIONES.map((d) => { const f = fz[d.id], [x, y] = pos[d.id]; return f ? `<rect x="${x}" y="${(y + 12 - 12 * Math.max(.12, f)).toFixed(1)}" width="12" height="${(12 * Math.max(.12, f)).toFixed(1)}" fill="var(--tinta)"/>` : ""; }).join("");
    const s = el("span", { clase: "mini", role: "img", "aria-label": DIMENSIONES.map((d) => { const f = fz[d.id]; return d.nombre + ": " + (f === null ? "no aplica" : Math.round(f * 100) + " %"); }).join(", ") });
    s.innerHTML = `<svg viewBox="-1 -1 26 26">${partes}<path d="M0 0h24v24H0zM12 0v24M0 12h24" fill="none" stroke="var(--suave)" stroke-width="1.3"/></svg>`;
    return s;
  }

  // ---------- Hoy ----------
  // Cero decisiones: un botón. La duración se fijó una vez en Ajustes y lo atrasado se reparte solo, así que aquí no hay cuentas de pendientes.
  const CLA = typeof CLASIFICADORES === "undefined" ? [] : CLASIFICADORES, MOL = typeof MOLDES === "undefined" ? [] : MOLDES;
  const minutos = (s) => Math.max(1, Math.round(s / 60));
  const coma = (n) => String(+(+n).toFixed(1)).replace(".", ",");
  const hayCola = () => N.e.cola.some((i) => N.e.palabras[i] && !N.e.palabras[i].pausa && !N.empezada(N.e.palabras[i]));
  const hora = (t) => new Date(t).toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
  // La franja del día: dónde cayeron los ratos y cuándo hay cierres listos. Va de 4 a. m. a 4 a. m., como el día de estudio.
  function franja(r, ahora) {
    const ini = new Date(ahora - HORA_DIA * 3600000).setHours(HORA_DIA, 0, 0, 0), pos = (t) => Math.max(0, Math.min(100, (t - ini) / DIA * 100)), total = r.hechos.reduce((s, x) => s + x.minutos, 0);
    const vuelta = r.desde ? ahora + r.desde * 60000 : null;
    return el("div", { clase: "bloque", estilo: "gap:8px" },
      el("p", {}, r.hechos.length ? cuantos(r.hechos.length, "rato", "ratos") + " hoy, " + cuantos(minutos(total * 60), "minuto", "minutos") + " en total." : "Todavía no hay ratos hoy."),
      el("div", { clase: "franja", role: "img", "aria-label": (r.hechos.length ? "Ratos de hoy: " + r.hechos.map((x) => hora(x.inicio) + ", " + cuantos(minutos(x.minutos * 60), "minuto", "minutos")).join("; ") : "Sin ratos hoy") + (vuelta ? ". Próximos cierres: " + hora(vuelta) : "") },
        r.hechos.map((x) => el("i", { estilo: "left:" + pos(x.inicio) + "%;width:max(6px," + x.minutos / 1440 * 100 + "%)" })), el("i", { clase: "ahora", estilo: "left:" + pos(ahora) + "%" }), vuelta ? el("i", { clase: "vuelta", estilo: "left:" + pos(vuelta) + "%" }) : null),
      el("div", { clase: "horas chico suave", "aria-hidden": "true" }, [8, 12, 16, 20, 24].map((h) => el("span", { estilo: "left:" + (h - HORA_DIA) / 24 * 100 + "%" }, h === 24 ? "0 h" : h + " h"))));
  }
  // De nueva a repasada: vista, oída, dicha, repasada.
  function pasos(p) {
    const xs = [["Vista", p.vista], ["Oída", p.oida], ["Dicha", p.dicha], ["Repasada", p.repasada]].filter((x) => x[1] !== null);
    return el("span", { clase: "pasos" }, xs.map(([t, ok]) => el("span", { clase: ok ? "hecho" : "" }, t, el("span", { clase: "oculto" }, ok ? ": sí" : ": falta"))));
  }
  const METAS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240].map((n) => [n, n < 60 ? n + " minutos" : n === 90 ? "1 hora y media" : cuantos(n / 60, "hora", "horas")]);
  const EN_HOY = 6; let todasHoy = false;
  function camino(ahora) {
    const xs = N.enPaso(ahora); if (!xs.length) return null;
    const faltan = xs.filter((x) => !x.pasada).length, ver1 = todasHoy ? xs : xs.slice(0, EN_HOY);
    return el("section", { clase: "bloque" }, el("h2", {}, faltan ? cuantos(faltan, "palabra todavía es nueva", "palabras todavía son nuevas") : "Las de hoy ya no son nuevas"),
      el("p", { clase: "suave" }, "Deja de ser nueva cuando completa los cuatro pasos."),
      el("ul", { clase: "lista camino" }, ver1.map((x) => el("li", {}, el("button", { type: "button", clase: "abrir", al: () => ficha(x.w.id, () => ver("progreso")) }, el("span", { clase: "h", lang: "zh" }, x.w.h), el("span", { clase: "d" }, el("span", {}, x.w.usos[0].es), pasos(x), !x.pasada && x.listo > ahora ? el("small", { clase: "suave" }, "Se cierra desde las " + hora(x.listo)) : null))))),
      xs.length > ver1.length ? boton("Ver las " + xs.length, () => { todasHoy = true; const y = scrollY; ver("progreso"); scrollTo(0, y); }, "liga") : null);
  }
  // La meta se cambia aquí mismo, donde se ve cuánto falta. Es una meta, no un techo.
  function metaDelDia(pl) {
    const a = N.e.ajustes, s = el("select", { id: "h-meta" }, (METAS.some((m) => m[0] === a.presupuesto) ? METAS : [[a.presupuesto, a.presupuesto + " minutos"], ...METAS]).map(([v, t]) => el("option", { value: v, selected: v === a.presupuesto }, t)));
    s.addEventListener("change", () => { N.ajustar("presupuesto", +s.value); const y = scrollY; ver("progreso"); scrollTo(0, y); $("h-meta").focus(); });
    return el("div", { clase: "bloque", estilo: "gap:10px" }, el("div", { clase: "barra meta", role: "progressbar", "aria-label": "Avance de la meta de hoy", "aria-valuemax": 100, "aria-valuenow": Math.min(100, Math.round(pl.hecho / pl.presupuesto * 100)) }, el("i", { estilo: "width:" + Math.min(100, pl.hecho / pl.presupuesto * 100) + "%" })),
      el("label", { clase: "enlinea" }, "Meta por día", s));
  }
  let reloj = 0;
  const enPortada = () => vista === "hoy" && !enSesion(); // ni en la pregunta de la voz ni en el resumen
  const cifra = (n, uno, varios, sub) => el("div", { clase: "cifra" }, el("b", {}, String(n)), el("span", {}, n === 1 ? uno : varios), sub ? el("small", {}, sub) : null);
  const hoy = () => N.foto(dibujarHoy);
  function dibujarHoy() {
    const ahora = Date.now(), pl = Sesion.plan(), ra = pl.rato, vuelta = ra.desde ? ahora + ra.desde * 60000 : null;
    const cierran = ra.cierran === 1 ? "vuelve una tarjeta de hoy" : "vuelven " + ra.cierran + " tarjetas de hoy";
    const aviso = vuelta ? " A las " + hora(vuelta) + " " + cierran + "." : "";
    // Un botón para lo de hoy y otro, que se ve distinto, para todo lo demás.
    let titulo, texto, principal, otro = boton("Practicar más", () => Formas.panel(ver), "mas");
    if (!pl.queda) {
      titulo = pl.fase === "espera" && vuelta ? "Vuelve a las " + hora(vuelta) : pl.cumplido ? "Lo de ahora está hecho" : "Por hoy estás al día";
      texto = pl.fase === "espera" && vuelta ? "A esa hora " + cierran + "."
        : (pl.fase === "adelanto" ? "Quedan " + cuantos(pl.adelantos, "repaso que se puede adelantar", "repasos que se pueden adelantar") + ": rinden menos que a su tiempo." : pl.fase === "ampliar" ? "Cada palabra nueva pide unos " + cuantos(minutos(pl.ampliar.segundos), "minuto", "minutos") + " en su primera semana. Para mañana ya hay unos " + cuantos(minutos(pl.ampliar.manana), "minuto", "minutos") + " de repaso; tu promedio es de " + cuantos(minutos(pl.ampliar.suele), "minuto", "minutos") + " al día." : pl.fase === "espera" ? "Quedan tarjetas de hoy por cerrar." : proximo()) + aviso;
      principal = pl.fase === "ampliar" ? boton("Seguir con nuevas", () => Practica.empezar({ ampliar: true })) : pl.fase === "adelanto" ? boton("Adelantar repasos", () => Practica.empezar()) : pl.fase === "espera" && !vuelta ? boton("Cerrar lo de hoy", () => Practica.empezar(), "fuerte") : null;
    }
    else {
      const faltan = Math.max(1, minutos(pl.presupuesto - pl.hecho)), rato = "Este rato toma unos " + cuantos(minutos(pl.piso), "minuto", "minutos") + ".";
      titulo = pl.rendido || pl.hecho >= pl.presupuesto ? "Meta de hoy cumplida" : (faltan === 1 ? "Falta 1 minuto" : "Faltan " + faltan + " minutos") + " para tu meta";
      texto = (pl.rendido ? "Cada minuto de más suma memoria." : rato) + (pl.fase === "adelanto" ? " Lo que sigue son repasos adelantados: rinden menos." : "") + aviso;
      if (!N.e.registro.length) { titulo = "Empieza con un rato corto"; texto = "Son unos " + cuantos(minutos(pl.piso), "minuto", "minutos") + "."; }
      principal = boton("Practicar", () => Practica.empezar(), "fuerte");
    }
    const primera = Primeros.enHoy(ver); if (primera) ({ titulo, texto, principal, otro } = primera);
    // Con la página abierta, el aviso de que ya hay algo que cerrar llega solo.
    clearTimeout(reloj); if (vuelta) reloj = setTimeout(() => { if (enPortada() && !document.hidden && !$("ficha").open) ver("hoy"); }, vuelta - ahora + 1000);
    // Una sola cosa que hacer. Debajo, tres datos; y lo que pide atención, solo si existe. El detalle vive en Progreso.
    pintar(el("div", { clase: "portada" }, el("div", { clase: "cuerpo" }, Amigo.enHoy(ver, !primera),
      el("div", { clase: "arranque" }, el("h1", {}, titulo), el("p", { clase: "suave" }, texto), principal, otro),
      primera ? null : tresDatos(pl))),
    el("div", { clase: "cuerpo atender" }, sinJuez(), Nombre.enHoy(ver), Examen.enHoy(ver), respaldoPendiente()));
  }
  // Firmes, minutos y lo que más falla. Los tres llevan a Progreso.
  function tresDatos(pl) {
    const firmes = N.aprendizaje().firmes, m = N.mapa(), van = N.e.registro.length, flojo = van < 20 ? null : DIMENSIONES.filter((d) => (d.id !== "p" || Empalme.activo) && (d.id !== "c" || N.escribe()) && Object.keys(N.e.cartas).some((k) => k.startsWith(d.id + "~"))).sort((a, b) => m[a.id] - m[b.id])[0];
    const dato = (n, t) => el("span", {}, el("b", {}, n), el("small", {}, t));
    return el("button", { type: "button", clase: "datos-hoy", "aria-label": "Ver todo tu progreso", al: () => ver("progreso") }, dato(String(firmes), firmes === 1 ? "palabra firme" : "palabras firmes"), dato(minutos(pl.hecho) + "/" + Math.round(pl.presupuesto / 60), "minutos hoy"), flojo ? dato({ s: "Leer", e: "Oír", p: "Decir", c: "Escribir" }[flojo.id] || flojo.nombre, "te cuesta más") : dato(String(N.aprendizaje().enCurso), "en curso"));
  }
  // Lo del día, dentro de Progreso: ratos y meta, las palabras nuevas de hoy, lo que ya se sostiene y lo que falla.
  function delDia() {
    const ahora = Date.now(), pl = Sesion.plan(), ap = N.aprendizaje();
    const flojas = Object.values(N.e.palabras).filter((w) => !w.pausa && N.empezada(w)).map((w) => ({ w, i: N.indice(w) })).filter((x) => x.i).sort((a, b) => a.i.puntos - b.i.puntos).slice(0, 5);
    const nombreDim = (d) => (DIMENSIONES.find((x) => x.id === d) || {}).nombre || d;
    return [el("section", { clase: "bloque" }, el("h2", {}, "Tu día"), franja(pl.rato, ahora), metaDelDia(pl)), camino(ahora),
      !(ap.firmes + ap.oido.firmes + ap.clas.dominados + ap.moldes.firmes) ? null : el("section", { clase: "bloque" }, el("h2", {}, "Lo que ya sostienes"),
        el("div", { clase: "cifras" },
          cifra(ap.firmes, "palabra firme", "palabras firmes", ap.firmesSemana ? "+" + ap.firmesSemana + " esta semana" : cuantos(ap.enCurso, "en curso", "en curso")),
          cifra(ap.oido.firmes, "sonido que ya distingues", "sonidos que ya distingues", "de " + ap.oido.total + " contrastes"),
          cifra(ap.clas.dominados, "cuantificador dominado", "cuantificadores dominados", "de " + ap.clas.total),
          cifra(ap.moldes.firmes, "molde de frase firme", "moldes de frase firmes", "de " + ap.moldes.total)),
        el("p", { clase: "chico suave" }, "Firme: aguanta tres semanas sin repaso.")),
      enComun(),
      flojas.length ? el("section", { clase: "bloque" }, el("h2", {}, "Lo más débil ahora"),
        el("div", { clase: "bloque", estilo: "gap:6px" }, flojas.map((x) => el("p", {}, el("span", { clase: "han", lang: "zh", estilo: "font-size:22px" }, x.w.h), " ", el("b", {}, x.i.puntos + " puntos"), el("span", { clase: "suave" }, ", " + nombreDim(x.i.dim).toLowerCase() + ": " + x.w.usos[0].es)))),
        el("p", { clase: "chico suave" }, "Los puntos van de 0 a 100 y bajan con el tiempo." + (pl.fila ? "" : " Ya no quedan palabras nuevas en la fila: añade más en «Añadir»."))) : null,
      Viaje.enHoy(ver)];
  }
  // El juez no carga en este dispositivo: se dice qué se practica, qué queda pendiente y cómo volver a probar. Nunca se reintenta solo.
  const POR_QUE = { descanso: "El juez de pronunciación no pudo arrancar en este dispositivo: suele ser falta de memoria.", red: "El juez de pronunciación no se pudo descargar: parece que no hay conexión.", error: "El juez de pronunciación no arrancó esta vez." };
  function sinJuez() {
    const por = Empalme.impide; if (!por) return null;
    const otra = boton("Volver a intentar", () => { Empalme.reintentar(); ver(vista); avisar("Se intentará en tu próximo bloque. Si la página se cierra sola, ábrela otra vez: tu progreso se guarda en cada respuesta."); });
    return el("section", { clase: "bloque", id: "sin-juez" }, el("h2", {}, "Por ahora, sin la parte hablada"),
      el("p", {}, POR_QUE[por]),
      el("p", { clase: "chico suave" }, "Decirlas queda pendiente y no frena lo demás."), el("div", { clase: "fila" }, otra));
  }
  // La escritura a mano se puede apagar por tipo de aparato. Apagada, se dice en Progreso y en la ficha de cada palabra.
  const DONDE = { escribeRaton: "en computador", escribeDedo: "en teléfono y tableta" };
  const esperanMano = () => { const n = N.sinPracticar(); return n ? cuantos(n, "carácter espera", "caracteres esperan") + " a que lo" + (n === 1 ? "" : "s") + " escribas." : "Aún no espera ningún carácter."; };
  function proximo() {
    const ahora = Date.now(); let t = Infinity;
    for (const k in N.e.cartas) { const d = N.e.cartas[k].due; if (d > ahora && d < t) t = d; }
    if (t === Infinity) return "Añade palabras para seguir.";
    const h = Math.round((t - Date.now()) / 3600000);
    return "El próximo repaso llega en " + (h < 1 ? "menos de una hora" : h < 24 ? cuantos(h, "hora", "horas") : cuantos(Math.round(h / 24), "día", "días")) + ".";
  }
  function porDia() { const m = new Map(); for (const r of N.e.registro) { const d = diaEstudio(r[0]); m.set(d, (m.get(d) || 0) + 1); } return m; }
  function semana(n) {
    const m = porDia(), hoyD = new Date(Date.now() - HORA_DIA * 3600000), dias = [];
    const ini = new Date(hoyD.getFullYear(), hoyD.getMonth(), hoyD.getDate() - (n === 7 ? 6 : ((hoyD.getDay() + 6) % 7) + 7 * (n / 7 - 1)));
    for (let i = 0; i < n; i++) dias.push(new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i));
    const hechos = dias.filter((d) => m.has(diaLocal(d))).length;
    return el("section", { clase: "bloque" }, el("h2", {}, hechos ? cuantos(hechos, "día", "días") + " de práctica en " + (n === 7 ? "la última semana" : "cinco semanas") : "Tu primera semana empieza hoy"),
      el("div", { clase: "dias" }, dias.map((d, i) => { const k = diaLocal(d), c = m.get(k); return el("div", { title: c ? cuantos(c, "tarjeta", "tarjetas") : "" }, i < 7 ? ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][d.getDay()] : "", el("i", { clase: (c ? "hecho " : "") + (k === diaEstudio(Date.now()) ? "hoy" : "") }, d.getDate())); })));
  }
  function respaldoPendiente() {
    const n = N.e.registro.filter((r) => r[0] > N.e.respaldo).length;
    return n >= 150 && !Nube.alDia ? el("div", { clase: "fila" }, el("p", { estilo: "flex:1 1 260px" }, "Tienes " + n + " respuestas sin respaldar. Todo vive solo en este dispositivo."), boton("Hacer copia", () => ver("ajustes"))) : null;
  }

  // ---------- Palabras ----------
  let filtro = "", texto = "";
  const verEstudio = () => { filtro = "estudio"; texto = ""; ver("palabras"); };
  const FILTROS = { estudio: "En estudio", todas: "Todas", cola: "En espera", confirmar: "Por confirmar", dominada: "Dominadas", gramatical: "Gramaticales", pausada: "Pausadas" };
  function filaPalabra(w) {
    return el("li", {}, el("button", { type: "button", clase: "abrir", al: () => ficha(w.id, vista === "linea" ? () => { const y = scrollY; ver("linea"); scrollTo(0, y); } : null) }, el("span", { clase: "h", lang: "zh" }, w.h), el("span", { clase: "d" }, pin(w.h, w.p, "b"), el("span", {}, w.tipo === "gramatical" ? w.usos.map((u) => u.patron).join("; ") : w.usos.map((u) => u.es).join("; "))), mini(w)));
  }
  // Lo que hoy está en marcha: lo que se está aprendiendo, lo que ya va en repasos y lo declarado que falta confirmar. En cada grupo, primero lo que toca antes.
  const enEstudio = () => Object.values(N.e.palabras).filter((w) => { const s = N.estadoDe(w); return s === "curso" || s === "confirmar"; });
  function gruposEstudio(ws) {
    const ahora = Date.now(), g = { nuevas: [], repaso: [], confirmar: [] };
    for (const w of ws) {
      const cs = N.claves(w).map((x) => N.e.cartas[x.k]).filter(Boolean), p = N.paso(w, ahora);
      g[N.estadoDe(w) === "confirmar" ? "confirmar" : p.pasada ? "repaso" : "nuevas"].push({ w, p, due: Math.min(...cs.map((c) => c.due)), i: N.indice(w, ahora) });
    }
    return [["Aprendiendo", "Les falta algún paso para dejar de ser nuevas.", g.nuevas], ["En repaso", "Ya no son nuevas: vuelven cuando empiezan a olvidarse.", g.repaso], ["Por confirmar", "Dijiste que las conocías y la app lo comprueba.", g.confirmar]]
      .map(([t, que, xs]) => ({ t, que, xs: xs.sort((a, b) => a.due - b.due) }));
  }
  const cuandoToca = (due) => { const d = N.interno.diasEntre(Date.now(), due); return d <= 0 ? "toca hoy" : d === 1 ? "toca mañana" : "toca en " + enDias(d); };
  function filaEstudio({ w, p, due, i }, grupo) {
    const floja = i && DIMENSIONES.find((d) => d.id === i.dim);
    return el("li", {}, el("button", { type: "button", clase: "abrir", al: () => ficha(w.id) }, el("span", { clase: "h", lang: "zh" }, w.h), el("span", { clase: "d" }, pin(w.h, w.p, "b"), el("span", {}, w.usos.map((u) => u.es).join("; ")),
      grupo === "Aprendiendo" ? pasos(p) : null, el("small", { clase: "suave" }, cuandoToca(due) + (floja && grupo !== "Por confirmar" ? " · lo más débil: " + floja.nombre.toLowerCase() + ", " + cuantos(i.puntos, "punto", "puntos") : ""))), mini(w)));
  }
  const TANDA = 40; let puestas = 0, volver = 0, traer = () => {};
  const vigia = new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting)) { traer(); const f = xs[0].target; if (f.isConnected) { vigia.unobserve(f); vigia.observe(f); } } }, { rootMargin: "900px" });
  function palabras() {
    filtro = filtro || (enEstudio().length ? "estudio" : "todas");
    const fin = el("li", { clase: "suave" }, "Cargando más…"), lista = el("ul", { clase: "lista larga" }), cuenta = el("p", { clase: "suave" });
    const orden = new Map(N.e.cola.map((x, i) => [x, i]));
    const llenar = () => {
      const q = texto.trim(), pl = Pinyin.plano(q), ql = q.toLowerCase(), coincide = (w) => !q || w.h.includes(q) || (pl && Pinyin.plano(w.p).startsWith(pl)) || w.usos.some((u) => u.es.toLowerCase().includes(ql));
      if (filtro === "estudio") {
        const mias = enEstudio(), gs = N.foto(() => gruposEstudio(mias.filter(coincide))).filter((g) => g.xs.length), esta = new Set(mias);
        // Al buscar, lo que no está en estudio también aparece: si no, parecería que la palabra no existe.
        const otras = q ? Object.values(N.e.palabras).filter((w) => !esta.has(w) && coincide(w)) : [];
        const n = gs.reduce((s, g) => s + g.xs.length, 0), filas = gs.flatMap((g) => [() => el("li", { clase: "titulo" }, el("h2", {}, g.t + ": " + g.xs.length), el("p", { clase: "chico suave" }, g.que)), ...g.xs.map((x) => () => filaEstudio(x, g.t))]);
        if (otras.length) filas.push(() => el("li", { clase: "titulo" }, el("h2", {}, "Fuera de estudio: " + otras.length)), ...otras.map((w) => () => filaPalabra(w)));
        cuenta.textContent = cuantos(n, "palabra", "palabras") + " en estudio";
        return dibujar(filas, (f) => f(), q ? "Nada coincide. Puedes buscarla en Añadir." : "Todavía no hay palabras en estudio. Empieza un rato en Hoy.");
      }
      const empezo = new Map();
      const ws = Object.values(N.e.palabras).filter((w) => (filtro === "todas" || (filtro === "gramatical" ? w.tipo === "gramatical" : N.estadoDe(w) === filtro)) && coincide(w))
        .map((w) => (empezo.set(w.id, N.empezada(w)), w)).sort((a, b) => empezo.get(b.id) - empezo.get(a.id) || (orden.get(a.id) ?? 1e6) - (orden.get(b.id) ?? 1e6));
      cuenta.textContent = cuantos(ws.length, "palabra", "palabras");
      dibujar(ws, filaPalabra, q ? "Nada coincide. Puedes buscarla en Añadir." : "Aquí no hay palabras todavía.");
    };
    const dibujar = (ws, fila, vacio) => {
      // De a tandas: dibujar miles de filas de una vez congela el teléfono. Las siguientes se añaden al acercarse al final.
      puestas = 0; vigia.disconnect();
      const mas = () => { const t = ws.slice(puestas, puestas + TANDA); puestas += t.length; fin.before(...t.map(fila)); if (puestas >= ws.length) { vigia.disconnect(); fin.remove(); } };
      lista.replaceChildren(fin); traer = mas;
      const quiero = Math.max(TANDA, volver); volver = 0; do mas(); while (puestas < Math.min(quiero, ws.length));
      if (fin.isConnected || puestas < ws.length) vigia.observe(fin);
      if (!ws.length) { vigia.disconnect(); lista.replaceChildren(el("li", { clase: "suave" }, vacio)); }
    };
    const campo = el("input", { id: "filtro", type: "search", placeholder: "Carácter, pinyin o español", "aria-label": "Buscar en mis palabras", value: texto });
    campo.addEventListener("input", () => { texto = campo.value; llenar(); });
    const chips = el("div", { clase: "chips", role: "group", "aria-label": "Filtro" }, Object.entries(FILTROS).map(([k, t]) => boton(t, (ev) => { filtro = k; [...chips.children].forEach((b) => b.setAttribute("aria-pressed", String(b === ev.currentTarget))); llenar(); }, "", { "aria-pressed": String(k === filtro) })));
    pintar(el("div", { clase: "cuerpo" }, el("h1", {}, "Palabras"), boton("Añadir palabras", () => ver("anadir"), "fuerte"), campo, chips, el("div", {}, cuenta, lista), el("p", { clase: "chico suave" }, "En cada cuadrícula, arriba van pronunciación y escucha; abajo, carácter y significado."))); llenar();
  }

  // ---------- Ficha ----------
  function ficha(i, alCerrar) {
    const w = N.e.palabras[i]; if (!w) return;
    const d = $("ficha"), gram = w.tipo === "gramatical";
    const usosBox = el("div", { clase: "bloque" }), masBox = el("details", {}, el("summary", {}, "Más frases y usos"));
    masBox.addEventListener("toggle", () => { if (masBox.open && masBox.childElementCount === 1) masBox.append(Amplia.nodo(w, { ir: (x) => N.e.palabras[x.id] ? ficha(x.id, alCerrar) : Amplia.abrir(x, w) })); });
    const campoUso = (u) => {
      const f = (k, t, extra = {}) => { const n = el(k === "es" ? "input" : "textarea", { id: "uso-" + u.n + "-" + k, value: u[k] || "", rows: 1, ...extra }); n.addEventListener("change", () => { const v = n.value.trim(); if (k === "es" && !v) { n.value = u.es; return; } u[k] = v; u.mio = 1; N.tocar(w); if (k === "f") muestra(); }); return el("label", {}, t, n); };
      const quita = el("div", { clase: "fila" }), ofrece = () => quita.replaceChildren(boton("Quitar este uso", () => quita.replaceChildren(el("p", { estilo: "flex:1 1 200px" }, "Se pierde el progreso de este uso."), boton("Sí, quitar", () => { w.usos = w.usos.filter((x) => x !== u); delete N.e.cartas["s~" + w.id + "~" + u.n]; N.tocar(w); dibujar(); }, "fuerte"), boton("No", ofrece)), "liga")); ofrece();
      const ver = el("div", {}), muestra = () => ver.replaceChildren(...(u.f ? [ejemplo(u.f, w)] : []));
      muestra();
      return el("fieldset", {}, el("legend", {}, w.usos.length > 1 ? "Uso " + (w.usos.indexOf(u) + 1) + (N.e.cartas["s~" + w.id + "~" + u.n] ? "" : ", sin abrir") : "Significado"), f("es", "En español"), f("f", "Frase de ejemplo", { lang: "zh" }), ver, f("t", "Traducción de la frase"),
        w.usos.length > 1 ? quita : null);
    };
    const dibujar = () => {
      usosBox.replaceChildren(...(gram ? w.usos.map((u) => el("fieldset", {}, el("legend", {}, el("span", { lang: "zh" }, u.patron)), el("p", {}, u.es), u.frases.map(([f, t]) => el("div", {}, ejemplo(f.replace("□", w.h), w, "", f.indexOf("□")), el("p", { clase: "chico suave" }, t))))) : [...w.usos.map(campoUso), boton("Añadir otro uso", () => { w.usos.push({ n: Math.max(...w.usos.map((u) => u.n)) + 1, es: "otro significado", f: "", t: "", mio: 1 }); N.tocar(w); dibujar(); })]));
    };
    dibujar();
    const emoji = el("input", { id: "ficha-emoji", value: w.emoji, maxLength: 16, estilo: "max-width:110px;text-align:center" });
    emoji.addEventListener("change", () => { w.emoji = emoji.value.trim(); N.tocar(w); });
    const ks = N.claves(w), estado = DIMENSIONES.map((dm) => {
      const xs = ks.filter((x) => x.dim === dm.id), cs = xs.map((x) => N.e.cartas[x.k]).filter(Boolean), f = N.fuerza(w, dm.id);
      const t = f === null ? (dm.id === "p" && !gram && !Empalme.activo ? "por empalmar" : dm.id === "e" && !gram ? "sin voz" : "no aplica") : !cs.length ? (dm.id === "c" ? "sin practicar" + (N.escribe() ? "" : "; aquí está apagada") : "sin abrir") : (() => { const m = Math.min(...cs.map((c) => c.due)); return Math.round(Math.min(...cs.map((c) => N.puntos(c)))) + " puntos · " + (m <= Date.now() ? "en cola" : "toca en " + enDias(Math.ceil((m - Date.now()) / DIA))); })();
      return el("div", { clase: "medida" }, el("span", {}, dm.nombre), el("div", { clase: "barra" }, el("i", { estilo: "width:" + Math.round((f || 0) * 100) + "%" })), el("span", { clase: "suave chico" }, t));
    });
    // Lo que falta de escritura para darla por dominada, carácter por carácter. Una pista vuelve la cuenta a cero.
    const faltan = (w) => {
      const xs = N.faltanLimpias(w).map((x) => [x.de - x.van, x.c]); if (!xs.length) return null; const zh = (c) => el("span", { lang: "zh" }, c);
      return el("p", { clase: "suave", id: "faltan-limpias" }, xs.length === 1 ? ["Para dominarla te " + (xs[0][0] === 1 ? "falta 1 escritura" : "faltan " + xs[0][0] + " escrituras seguidas") + " de ", zh(xs[0][1]), " sin pistas" + (xs[0][0] === 1 ? "." : ", en días distintos.")]
        : ["Para dominarla te faltan escrituras seguidas sin pistas, en días distintos: ", ...xs.flatMap(([n, c], i) => [(i ? i === xs.length - 1 ? " y " : ", " : "") + n + " de ", zh(c)]), "."]);
    };
    const vec = listaVecinos(w), pide = el("div", { clase: "fila" });
    const cerrar = () => d.close();
    const borrar = boton("Eliminar", () => pide.replaceChildren(el("p", { estilo: "flex:1 1 200px" }, "Se pierde su progreso."), boton("Sí, eliminar", () => { N.quitar(w.id); cerrar(); }, "fuerte"), boton("No", () => pide.replaceChildren(...acciones))));
    const acciones = [boton(w.pausa ? "Reanudar" : "Pausar", (ev) => { w.pausa = !w.pausa; N.tocar(w); ev.currentTarget.textContent = w.pausa ? "Reanudar" : "Pausar"; }), N.empezada(w) || w.pausa ? null : boton("Que entre primero", (ev) => { const b = ev.currentTarget; N.adelantar(w.id); b.disabled = true; const x = N.interno.frena(w); b.textContent = "Pasó al frente de la fila"; if (x) pide.append(el("p", { clase: "chico suave" }, "Espera un poco: se parece a ", el("span", { clase: "han", lang: "zh" }, x.h), ", que todavía estás aprendiendo.")); }), borrar].filter(Boolean);
    pide.replaceChildren(...acciones);
    d.replaceChildren(el("div", {}, el("div", { clase: "tarjeta" }, casillas(w.h, w.p), sonido(w), reporte(w)),
      w.escena ? el("p", { clase: "suave" }, "Tema: " + w.escena + ".") : null,
      // Lo que dijo antes que conocía y todavía no ha confirmado se puede desdecir; lo que no ha empezado se puede dar por sabido, solo en su significado.
      !N.empezada(w) && !gram ? boton("Ya la sabía", () => { Sabidas.yaSabia(w); ficha(i, alCerrar); }) : N.clasificable(w) && N.empezada(w) ? boton("En realidad no la sé", () => { N.declarar(w, "nueva"); ficha(i, alCerrar); }) : null,
      !N.empezada(w) || w.nivel === "conocida" || w.nivel === "dominada" ? null : el("div", {}, pasos(N.paso(w))),
      el("div", { clase: "bloque" }, estado), faltan(w), vec.length ? el("p", { clase: "suave" }, "Parientes: ", vec, ".") : null, masBox, usosBox, gram ? null : el("label", {}, "Emoji (aparece con la respuesta)", emoji), pide, boton("Listo", cerrar, "fuerte")));
    Voz.aparte(true, [w]); d.onclose = () => { Voz.callar(); Voz.aparte(false); Empalme.desmontar(); if (alCerrar) alCerrar(); else if (vista === "palabras") { const y = scrollY; volver = puestas; palabras(); scrollTo(0, y); } };
    if (!d.open) d.showModal(); d.scrollTop = 0;
  }

  // ---------- Añadir ----------
  let consulta = "";
  try { consulta = sessionStorage.getItem("chino-consulta") || ""; } catch (e) {}
  const deFila = (f) => N.preparada(f.h, f.p) || N.hacer(f.h, f.p, "", [{ es: f.es || f.en, f: "", t: "" }]);
  function anadir() {
    const res = el("div", { clase: "bloque" }), campo = el("textarea", { id: "buscar", rows: 2, placeholder: "nihao, ni3 hao3, café, 咖啡…", value: consulta, spellcheck: false });
    const filaDic = (f) => {
      const i = N.id(f.h, f.p), b = el("div", { clase: "fila", estilo: "flex:none" });
      const pon = () => b.replaceChildren(N.e.palabras[i] ? boton("Ver", () => ficha(i, pon)) : boton("Añadir", () => { N.agregar(deFila(f)); pon(); if (!f.es) ficha(i, pon); }, "fuerte"));
      pon();
      return el("li", {}, el("span", { clase: "h", lang: "zh" }, f.h), el("span", { clase: "d" }, pin(f.h, f.p, "b"), el("span", {}, f.es || f.en + " (en inglés)")), b);
    };
    const llenar = () => {
      const q = consulta.trim();
      if (!q) return res.replaceChildren(el("p", { clase: "suave" }, "Lo que añadas entra antes que las demás palabras nuevas."));
      const han = [...q].filter((c) => /\p{Script=Han}/u.test(c)).length, partes = han > 1 ? Diccionario.separar(q) : [];
      if (partes.length > 1 && !Diccionario.lecturas(q).length) {
        const filas = partes.map((h) => Diccionario.lecturas(h)[0]), mias = new Set(Object.values(N.e.palabras).map((w) => w.h)), faltan = filas.filter((f) => !mias.has(f.h));
        return res.replaceChildren(el("h2", {}, faltan.length ? (faltan.length === 1 ? "Te falta 1" : "Te faltan " + faltan.length) + " de " + filas.length + " palabras" : "Ya tienes todas estas palabras"),
          faltan.length > 1 ? boton("Añadir las " + faltan.length, () => { [...faltan].reverse().forEach((f) => N.agregar(deFila(f))); llenar(); }, "fuerte") : "", el("ul", { clase: "lista" }, (faltan.length ? faltan : filas).slice(0, 200).map(filaDic)));
      }
      const l = Diccionario.buscar(q);
      res.replaceChildren(l.length ? el("ul", { clase: "lista" }, l.map(filaDic)) : el("p", {}, "No está en el diccionario. Puedes escribirla a mano aquí abajo."));
    };
    campo.addEventListener("input", () => { consulta = campo.value; try { sessionStorage.setItem("chino-consulta", consulta); } catch (e) {} llenar(); });
    const v = (id, t, extra = {}) => el("label", {}, t, el("input", { id, ...extra })), msj = el("p", { role: "status" });
    const forma = el("form", { clase: "bloque" }, el("h2", {}, "Añadir a mano"), el("div", { clase: "dos", estilo: "gap:14px" }, v("m-h", "Caracteres", { lang: "zh" }), v("m-p", "Pinyin, separado por sílabas (ni3 hao3)"), v("m-es", "Significado"), v("m-em", "Emoji, si quieres"), v("m-f", "Frase de ejemplo, si quieres", { lang: "zh" }), v("m-t", "Traducción de la frase")), msj, el("button", { type: "submit" }, "Añadir"));
    forma.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const g = (x) => $("m-" + x).value.trim(), crudo = g("p"), h = g("h").replace(/\s/g, ""), p = Pinyin.escribir(g("p")), n = N.han(h).length ? [...h].filter((c) => /\p{Script=Han}/u.test(c)).length : 0;
      if (!n) return void (msj.textContent = "Escribe la palabra en caracteres chinos.");
      if (p.split(" ").length !== n) return void (msj.textContent = "El pinyin necesita " + cuantos(n, "sílaba separada", "sílabas separadas") + " por espacios.");
      const rara = p.split(" ").find((s) => !Diccionario.esSilaba(s)); if (rara) return void (msj.textContent = "«" + rara + "» no es una sílaba del chino. Revisa cómo se escribe.");
      if (!/[1-5āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(crudo) && !Diccionario.lecturas(h).some((f) => f.p === p)) return void (msj.textContent = "Faltan los tonos: ponlos con números, como ni3 hao3. El 5 es el tono neutro.");
      if (!g("es")) return void (msj.textContent = "Falta el significado.");
      const ok = N.agregar(N.hacer(h, p, g("em"), [{ es: g("es"), f: g("f"), t: g("t") }]));
      msj.textContent = ok ? h + " entró a la lista de espera." : h + " (" + p + ") ya estaba.";
      if (ok) forma.reset();
    });
    // Errores de tutoría y frases propias: vuelven como tarjeta de armar la frase.
    const lasMias = el("ul", { clase: "lista" }), msjP = el("p", { role: "status" });
    const listar = () => lasMias.replaceChildren(...N.e.propias.map((x) => el("li", {}, el("span", { clase: "d" }, el("span", { clase: "han propia", lang: "zh" }, x.zh), el("span", {}, x.es + (x.nota ? " (" + x.nota + ")" : ""))), boton("Quitar", () => { N.quitarPropia(x.id); listar(); msjP.textContent = "Quitada."; }))));
    const propia = el("form", { clase: "bloque" }, el("h2", {}, "Error de tutoría o frase propia"),
      el("p", { clase: "suave" }, "Vuelve como tarjeta, para armarla con fichas."),
      el("div", { clase: "dos", estilo: "gap:14px" }, v("x-zh", "La frase correcta, en chino", { lang: "zh" }), v("x-es", "Qué significa"), v("x-nota", "Nota, si quieres (qué dije mal)")), msjP, el("button", { type: "submit" }, "Guardar la frase"), lasMias);
    propia.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const zh = $("x-zh").value.trim(), es = $("x-es").value.trim();
      if (N.han(zh).length < 2) return void (msjP.textContent = "Escribe la frase en caracteres chinos (dos o más).");
      if (!es) return void (msjP.textContent = "Falta el significado.");
      if (N.e.propias.some((x) => x.zh === zh)) return void (msjP.textContent = "Esa frase ya estaba.");
      N.propia({ zh, es, nota: $("x-nota").value }); propia.reset(); listar(); msjP.textContent = "Guardada. Entra en tus rondas de estos días, a su turno.";
    });
    listar();
    pintar(el("div", { clase: "cuerpo" }, el("h1", {}, "Añadir palabras"), el("div", { clase: "fila nota" }, boton("Añadir una historia", () => ver("historias"))), el("label", {}, "Busca en pinyin, español o caracteres, o pega un texto", campo), res, propia, forma));
    res.append(el("p", {}, "Abriendo el diccionario…"));
    Diccionario.cargar().then(() => vista === "anadir" && llenar()).catch(() => res.replaceChildren(el("p", {}, "No se pudo abrir el diccionario. Revisa la conexión."), boton("Reintentar", anadir)));
  }

  // ---------- Progreso ----------
  const TIPOS = [...DIMENSIONES, { id: "m", nombre: "Oído" }, { id: "t", nombre: "Tono de una sílaba" }, { id: "q", nombre: "Cuantificadores" }, { id: "f", nombre: "Frases" }, { id: "r", nombre: "Encontrar el error" }, { id: "x", nombre: "Frases propias" }];
  const tono = (t) => t === "0" ? "neutro" : "tono " + t;
  const vuelve = (c) => { const d = Math.ceil((c.due - Date.now()) / DIA); return d <= 0 ? "toca hoy" : d <= 1 ? "vuelve mañana" : "vuelve en " + enDias(d); };
  const estadoCl = (x) => x.dominado ? "dominado" : x.prueba ? "falló la prueba; vuelve con otro sustantivo" : !x.abiertos ? "sin abrir" : x.estables >= Math.min(3, x.total) ? "listo para la prueba" : x.abiertos + " de " + cuantos(x.total, "par abierto", "pares abiertos") + (x.estables ? ", " + cuantos(x.estables, "estable", "estables") : "");
  const medida = (t, v, r, clase = "") => el("div", { clase: "medida " + clase }, el("span", {}, t), el("div", { clase: "barra" }, el("i", { estilo: "width:" + Math.round(v * 100) + "%" })), el("span", {}, r));
  const pct = (a, b) => Math.round(a / (a + b) * 100) + " %";
  function tiempoOptimo() {
    const a = N.e.ajustes;
    if (!a.auto) return [el("p", { clase: "suave" }, "Está apagado. Se enciende en Ajustes, con «Variar el tiempo y sugerir mi duración óptima».")];
    const o = Sesion.optimo();
    if (!o.listo) return [el("p", {}, "Faltan " + cuantos(o.faltan, "día", "días") + " de práctica para sugerirla (van " + o.dias + " de " + (o.dias + o.faltan) + ")."),
      el("p", { clase: "chico suave" }, "Mientras tanto, el tiempo de cada día varía hasta un 20 %.")];
    return [el("p", { clase: "grande" }, coma(o.min) + " min"),
      el("p", {}, (o.fatiga === null ? "Fatiga: todavía no hay un minuto en que tu acierto caiga frente a lo previsto." : "Fatiga: tu acierto cae frente a lo previsto hacia el minuto " + o.fatiga + ".") + " " + (o.retorno === null ? "Retorno: faltan días para compararlo." : "Retorno: tras días de hasta " + o.retorno + " minutos vuelves al día siguiente igual que tras los cortos.")),
      el("p", { clase: "chico suave" }, "Es una sugerencia: tu meta sigue en " + a.presupuesto + " minutos, que puedes cambiar en Ajustes.")];
  }
  // Con menos de cien repasos por tanda la cifra baila demasiado para leer algo en ella.
  function quedan() {
    const xs = N.primerRepaso().filter((x) => x.n >= 100); if (!xs.length) return null;
    const cual = (x) => x.hasta === 30 ? "hasta 30 palabras nuevas" : x.hasta === 80 ? "de 31 a 80" : "más de 80";
    return el("p", { clase: "chico suave" }, "Primer repaso de lo nuevo, según cuántas entraron ese día: " + xs.map((x) => cual(x) + ", " + Math.round(x.real * 100) + " % (previsto " + Math.round(x.previsto * 100) + " %)").join("; ") + ".");
  }
  // Palabras que el juez lleva cinco intentos seguidos o más sin aceptar. Se dice qué sonido no pasa y si en otras palabras sí: orienta, no dictamina, porque puede equivocarse el juez.
  function noAcepta() {
    const xs = N.sinAceptar(); if (!xs.length) return null;
    const lista = el("ul", { clase: "lista" }), dia = (t) => new Date(t).toLocaleDateString("es", { day: "numeric", month: "long" });
    const porQue = (x) => x.pista === "juez" ? (x.otras[0] > x.otras[1] ? "en otras palabras sí te lo acepta, así que puede ser el juez" : "el juez también se lo rechaza a muchos nativos") : x.pista === "practica" ? "en otras palabras tampoco te lo acepta: practícalo aparte" : "";
    const sonido = (x) => el("span", { clase: "chico suave" }, x.nombre[0].toUpperCase() + x.nombre.slice(1) + (porQue(x) ? ": " + porQue(x) : "") + ".");
    const fila = (y) => el("li", {}, el("span", { clase: "d" }, el("b", {}, el("span", { clase: "han", lang: "zh" }, y.w.h), " ", pin(y.w.h, y.w.p)), el("span", {}, y.veces + " intentos seguidos" + (y.desde ? ", desde el " + dia(y.desde) : "") + "."), (y.sonidos || []).slice(0, 2).map(sonido)));
    const pone = (ys) => lista.replaceChildren(...ys.map(fila));
    pone(xs); Diario.leer().then((d) => { if (lista.isConnected) pone(Causas.sinAceptar(d, xs)); }).catch(() => {}); // el detalle llega después: sin él, la lista vale igual
    return el("section", { clase: "bloque", id: "sin-aceptar" }, el("h2", {}, "Palabras que el juez no te acepta"), lista, el("p", { clase: "chico suave" }, "Vuelven cada siete días y no frenan lo demás. Compara tu voz con la de la app: si suenan igual, puede que se equivoque el juez."));
  }
  const progreso = () => N.foto(dibujarProgreso);
  function dibujarProgreso() {
    const ws = Object.values(N.e.palabras), estados = {}, n = (s) => estados[s] || 0, m = N.mapa(), reg = N.e.registro, mes = Date.now() - 30 * DIA, e = N.e;
    for (const w of ws) { const x = N.estadoDe(w); estados[x] = (estados[x] || 0) + 1; }
    // Aciertos del mes y, debajo de cada uno, lo que el calendario preveía: la diferencia es lo que corrige los intervalos de esa dimensión.
    const cal = new Map(Sesion.calibracion().map((c) => [c.dim, c]));
    const acierto = TIPOS.flatMap((d) => {
      const rs = reg.filter((r) => r[0] > mes && r[1][0] === d.id && r[1][1] === "~" && r[2]), c = cal.get(d.id);
      if (!rs.length && !c) return DIMENSIONES.includes(d) ? [medida(d.nombre, 0, "sin datos")] : [];
      const b = rs.filter((r) => r[2] > 1).length;
      return [medida(d.nombre, rs.length ? b / rs.length : 0, rs.length ? Math.round(b / rs.length * 100) + " % de " + rs.length : "sin datos"),
        c ? el("p", { clase: "chico suave sub" }, "Previsto " + Math.round(c.predicho * 100) + " %, real " + Math.round(c.real * 100) + " % en " + cuantos(c.n, "repaso", "repasos") + ". " + (c.n < 150 ? "Aún son pocos para comparar." : Math.abs(c.predicho - c.real) < 0.05 ? "Coincide." : c.real < c.predicho ? "Fallas más de lo previsto." : "Aciertas más de lo previsto.")) : null];
    });
    // Lo que viene, sin lo atrasado: eso se reparte solo y no es una deuda que mirar.
    // Por días de estudio, que cambian a las 4 a. m.: pasada la medianoche, «hoy» sigue siendo el mismo.
    const ahora = Date.now(), base = new Date(ahora - HORA_DIA * 3600000), cu = Array(7).fill(0);
    for (const c of Object.values(e.cartas)) { const d = c.due > ahora + 8 * DIA ? 9 : N.interno.diasEntre(ahora, c.due); if (d >= 0 && d < 7) cu[d]++; }
    const mx = Math.max(1, ...cu);
    const fallas = new Map(); // fallos de cada palabra: una sola pasada por el registro
    for (const r of reg) if (r[2] <= 1) { const i = r[1].split("~")[1]; fallas.set(i, (fallas.get(i) || 0) + 1); }
    const dificiles = ws.map((w) => [N.claves(w).reduce((s, x) => s + (e.cartas[x.k] ? e.cartas[x.k].l : 0), 0) + (fallas.get(w.id) || 0), w]).filter((x) => x[0] > 1).sort((a, b) => b[0] - a[0]).slice(0, 8);
    const son = Object.entries(e.sonidos).map(([k, [a, b]]) => [k, a, b]).filter((x) => x[1] + x[2] > 2).sort((a, b) => a[1] / (a[1] + a[2]) - b[1] / (b[1] + b[2])).slice(0, 10);
    // Oír y decir, por sonido.
    const cuadro = N.cuadro(), clases = [...new Set(cuadro.map((x) => x.clase))], rondas = {};
    for (const r of reg) if (r[1][0] === "m" && r[1][1] === "~" && r[2]) { const c = rondas[r[1].slice(2)] || (rondas[r[1].slice(2)] = [0, 0]); c[r[2] > 1 ? 0 : 1]++; }
    const celda = (v, falta, de = " de ") => v && v[0] + v[1] ? el("span", {}, pct(v[0], v[1]), el("small", { clase: de === " de " ? "" : "abajo" }, de + (v[0] + v[1]) + (de === " de " ? "" : v[0] + v[1] === 1 ? " ronda" : " rondas"))) : el("span", { clase: "suave" }, falta);
    const tablaOido = cuadro.some((x) => x.carta || x.oir || x.decir) ? el("div", { clase: "tabla", role: "table", "aria-label": "Acierto al oír y al decir cada sonido" },
      el("div", { clase: "cabeza", role: "row" }, el("span", { role: "columnheader" }, "Sonido"), el("span", { role: "columnheader" }, "Oír"), el("span", { role: "columnheader" }, "Decir")),
      clases.flatMap((cl) => [el("div", { clase: "clase", role: "row" }, el("span", { role: "cell" }, cl[0].toUpperCase() + cl.slice(1))),
        ...cuadro.filter((x) => x.clase === cl).map((x) => el("div", { role: "row" }, el("span", { role: "cell" }, x.nombre, x.carta && !x.carta.v && x.carta.s >= N.FIRME ? el("small", { clase: "sello" }, " firme") : null), x.oir ? celda(x.oir) : celda(rondas[x.id], x.carta ? "sin datos" : "sin abrir", " en "), celda(x.decir, Empalme.activo ? "sin datos" : "al empalmar")))]))
      : el("p", { clase: "suave" }, "Se llena con los ejercicios de oído: un contraste nuevo de vez en cuando, empezando por la aspiración.");
    // Cuantificadores y moldes.
    const ec = N.estadoClas(), abiertos = ec.filter((x) => x.abiertos || x.prueba), ap = N.aprendizaje();
    const grupoCl = (t, xs) => xs.length ? el("div", { clase: "grupo-cl" }, el("span", {}, t), el("p", { clase: "han", lang: "zh" }, xs.map((x) => x.cl.h).join(" "))) : null;
    const esFirme = (c) => !c.v && c.s >= N.FIRME;
    const moldes = MOL.map((mo) => [mo, e.cartas["f~" + mo.id]]).filter((x) => x[1]);
    const reglas = Object.keys(e.cartas).filter((k) => k.startsWith("r~")).map((k) => [N.unidad(k), e.cartas[k]]).filter((x) => x[0]);
    // Piezas: lo que falló dentro de una frase o al recordar un tono se anota a la pieza, no a la tarjeta entera.
    const porTono = {};
    for (const [k, [b, f]] of Object.entries(e.piezas)) if (k.startsWith("tono:")) { const x = k.slice(5).split(">")[0]; porTono[x] = (porTono[x] || 0) + b + f; }
    const piezas = Object.entries(e.piezas).map(([k, [b, f]]) => {
      const i = k.indexOf(":"), t = k.slice(0, i), a = k.slice(i + 1);
      if (!f) return null;
      if (t === "q") return [f, b + f, "cuantificador " + a];
      if (t === "orden") { const mo = MOL.find((x) => x.id === a); return [f, b + f, "orden en «" + (mo ? mo.titulo : a) + "»"]; }
      if (t === "regla") { const r = N.unidad("r~" + a); return r ? [f, b + f, "regla «" + r.regla + "»"] : null; }
      if (t === "tono") { const [x, y] = a.split(">"); return x === y ? null : [f, porTono[x], tono(x) + " dicho como " + (y === "0" ? "neutro" : y)]; }
      return null;
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 10);
    pintar(el("div", { clase: "cuerpo" }, el("h1", {}, cuantos(n("dominada"), "palabra dominada", "palabras dominadas")), el("p", { clase: "suave" }, cuantos(n("curso") + n("confirmar"), "palabra en curso", "palabras en curso") + " y " + n("cola") + " en espera. Dominada: aguanta " + e.ajustes.dominio + " días sin repaso" + (e.ajustes.caracter === "escribir" ? " y escribiste cada carácter tres veces seguidas sin pistas, en días distintos." : ".")),
      el("div", { clase: "dos" }, delDia(),
        el("section", { clase: "bloque" }, el("h2", {}, "Qué tan firme está cada dimensión"), DIMENSIONES.map((d) => medida(d.nombre, m[d.id], d.id === "p" && !Empalme.activo ? "por empalmar" : Math.round(m[d.id] * 100) + " %")),
          N.escribe() ? (N.sinPracticar() < 20 ? null : el("p", { clase: "suave", id: "por-escribir" }, "Tienes " + N.sinPracticar() + " caracteres por escribir. Te llegan de a pocos, para que sigas viendo palabras nuevas.")) : el("p", { clase: "suave", id: "sin-practicar" }, "La escritura está apagada " + DONDE[N.llaveEscribe()] + ". " + esperanMano() + " Sin escribirla, ninguna palabra llega a dominada."),
          e.ruido && e.ruido.t ? el("p", { clase: "suave" }, "Con ruido de fondo entiendes hasta el nivel " + (e.ruido.n + 1) + " de " + Ruido.NIVELES.length + ": " + (Ruido.NIVELES[e.ruido.n] > 0 ? "la voz suena más fuerte que el ruido." : Ruido.NIVELES[e.ruido.n] === 0 ? "la voz y el ruido suenan igual de fuertes." : "el ruido suena más fuerte que la voz.")) : null),
        el("section", { clase: "bloque" }, el("h2", {}, "Aciertos en 30 días"), acierto, el("p", { clase: "chico suave" }, "El calendario busca que aciertes cerca del " + Math.round(e.ajustes.retencion * 100) + " %. " + (e.memoria && e.memoria.dims ? "Los plazos ya salen de tus propios repasos (" + e.memoria.n + ")." : "Por ahora los plazos salen del promedio de mucha gente. Pasarán a salir de tus repasos cuando predigan mejor tu memoria; suele pedir más de mil.")), quedan()),
        el("section", { clase: "bloque" }, el("h2", {}, "Tu duración óptima"), tiempoOptimo()), Viaje.examenes(),
        el("section", { clase: "bloque" }, el("h2", {}, "Repasos que vienen"), el("div", { clase: "prevision" }, cu.map((c, i) => el("div", {}, String(c), el("i", { estilo: "height:" + Math.round(c / mx * 110) + "px" }), i === 0 ? "hoy" : ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][(base.getDay() + i) % 7]))), el("p", { clase: "chico suave" }, "No cuenta lo atrasado.")),
        semana(35),
        el("section", { clase: "bloque" }, el("h2", {}, "Oír y decir"), tablaOido),
        el("section", { clase: "bloque" }, el("h2", {}, cuantos(ap.clas.dominados, "cuantificador dominado", "cuantificadores dominados") + " de " + ap.clas.total),
          abiertos.length ? [grupoCl("Dominados", ec.filter((x) => x.dominado)), grupoCl("Listos para la prueba con un sustantivo nuevo", ec.filter((x) => !x.prueba && x.abiertos && x.estables >= Math.min(3, x.total))),
            grupoCl("Fallaron la prueba y vuelven con otro sustantivo", ec.filter((x) => x.prueba && !x.dominado)), grupoCl("En curso", ec.filter((x) => !x.prueba && x.abiertos && x.estables < Math.min(3, x.total))),
            abiertos.length < ec.length ? el("p", { clase: "chico suave" }, "Faltan " + (ec.length - abiertos.length) + " por abrir.") : null]
            : el("p", { clase: "suave" }, "Se llena cuando conozcas el primer sustantivo de un par, como 咖啡 para 杯."),
          CLA.length ? boton("Ver el capítulo de cuantificadores", () => ver("cuantificadores")) : null),
        el("section", { clase: "bloque" }, el("h2", {}, cuantos(ap.moldes.firmes, "molde de frase firme", "moldes de frase firmes") + " de " + ap.moldes.total),
          moldes.some((x) => !esFirme(x[1])) ? el("ul", { clase: "lista" }, moldes.filter((x) => !esFirme(x[1])).map(([mo, c]) => el("li", {}, el("span", { clase: "d" }, el("b", {}, mo.titulo), el("span", { lang: "zh" }, mo.patron)), el("span", { clase: "chico suave fin" }, vuelve(c))))) : null,
          moldes.some((x) => esFirme(x[1])) ? el("p", {}, "Firmes: " + moldes.filter((x) => esFirme(x[1])).map((x) => x[0].titulo).join(", ") + ".") : null,
          moldes.length ? (moldes.length < MOL.length ? el("p", { clase: "chico suave" }, "Faltan " + (MOL.length - moldes.length) + " por abrir.") : null) : el("p", { clase: "suave" }, "Un molde abre cuando al menos dos de sus frases traen, como mucho, una palabra que no conoces.")),
        reglas.length ? el("section", { clase: "bloque" }, el("h2", {}, cuantos(ap.reglas.firmes, "regla firme", "reglas firmes") + " de " + ap.reglas.total),
          el("ul", { clase: "lista" }, reglas.filter((x) => !esFirme(x[1])).map(([r, c]) => el("li", {}, el("span", { clase: "d" }, el("b", {}, r.regla), el("span", {}, r.idea)), el("span", { clase: "chico suave fin" }, vuelve(c))))),
          reglas.some((x) => esFirme(x[1])) ? el("p", {}, "Firmes: " + reglas.filter((x) => esFirme(x[1])).map((x) => x[0].regla).join(", ") + ".") : null) : null,
        el("section", { clase: "bloque" }, el("h2", {}, "Piezas que más fallan"), piezas.length ? piezas.map(([f, t, nombre]) => medida(nombre, 1 - f / t, f + " de " + t, "ancha")) : el("p", { clase: "suave" }, "Aquí saldrán el cuantificador, el orden o el tono que falle dentro de una frase o al leer un carácter."),
          piezas.length ? el("p", { clase: "chico suave" }, "La barra es el acierto; el número, las veces que falló.") : null),
        el("section", { clase: "bloque" }, el("h2", {}, "Las que más fallas"), dificiles.length ? el("ul", { clase: "lista" }, dificiles.map(([, w]) => filaPalabra(w))) : el("p", { clase: "suave" }, "Aparecerán aquí cuando una palabra falle más de una vez.")),
        noAcepta(),
        el("section", { clase: "bloque" }, el("h2", {}, "Sonidos y tonos al pronunciar"), son.length ? son.map(([k, a, b]) => medida(({ i: "consonante ", f: "vocal ", t: "tono " })[k[0]] + (k === "t:0" ? "neutro" : k.slice(2).replace(/^-i+$/, "i")), a / (a + b), a + " de " + (a + b))) : el("p", { clase: "suave" }, Empalme.activo ? "Se llena al hablar en las tarjetas: cuenta el primer intento de cada sonido, y nunca los que el juez dejó en duda." : "Consonantes, vocales y tonos se contarán aquí cuando se empalme la pronunciación.")))));
  }

  // ---------- Cuantificadores: el capítulo corto y el estado de cada uno ----------
  const GRUPOS = { forma: "Por la forma", recipiente: "Recipientes", general: "De uso general", persona: "Personas", vez: "Comidas y veces", medida: "Medidas" };
  function cuantificadores() {
    const cap = typeof CAPITULO_CLASIFICADORES === "undefined" ? [] : CAPITULO_CLASIFICADORES, del = typeof DELANTE === "undefined" ? [] : DELANTE;
    // Leerlo cuenta una vez: Hoy deja de invitar.
    const ahora = Date.now(); let hubo = false;
    for (const cl of CLA) { const c = N.e.clas[cl.h] || (N.e.clas[cl.h] = {}); if (!c.vio) { c.vio = ahora; hubo = true; } }
    if (hubo) N.guardar({}); Formas.hecha("cuantificadores");
    const est = new Map(N.estadoClas().map((x) => [x.cl.h, x]));
    // Ejemplos solo con pares que se enseñan (los de reserva son la prueba) y con números, que no piden género en español.
    const ejemplos = (cl) => cl.pares.slice(0, 3).map((par, i) => {
      const vale = (par.delante || cl.delante || "").split(" ").filter(Boolean), nums = del.filter((d) => /\{pl\}/.test(d[2]) && !/[¿?]/.test(d[2]) && (!vale.length || vale.includes(d[0])));
      const d = nums[i % Math.max(1, nums.length)]; if (!d) return null;
      return el("span", { clase: "ej" }, el("span", { clase: "han", lang: "zh" }, d[0] + cl.h + par.h), " ", pin(d[0] + cl.h + par.h, d[1] + " " + cl.p + " " + par.p), ", " + d[2].replace("{pl}", par.pl).replace("{s}", par.es));
    }).filter(Boolean);
    const fila = (cl) => { const x = est.get(cl.h); return el("li", { clase: "cl" }, el("span", { clase: "h", lang: "zh" }, cl.h), el("div", { clase: "d" }, el("p", {}, pin(cl.h, cl.p, "b"), " ", el("span", { clase: "sello " + (x && x.dominado ? "si" : "") }, x ? estadoCl(x) : "sin abrir")), el("p", {}, cl.idea), el("p", { clase: "ejs" }, ejemplos(cl)))); };
    const grupos = [...new Set(CLA.map((c) => c.grupo))];
    pintar(el("div", { clase: "cuerpo" }, el("h1", {}, "Cuantificadores"),
      el("div", { clase: "capitulo" }, cap.map((c) => el("section", { clase: "bloque" }, el("h2", {}, c.titulo), el("p", { lang: "es" }, c.texto)))),
      grupos.map((g) => el("section", { clase: "bloque" }, el("h2", {}, GRUPOS[g] || g), el("ul", { clase: "lista" }, CLA.filter((c) => c.grupo === g).map(fila)))),
      el("div", { clase: "fila" }, boton("Practicar más", () => ver("explorar")), boton("Ver tu progreso", () => ver("progreso")))));
  }

  // ---------- Copia en la nube ----------
  const hace = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "hace un momento" : m < 60 ? "hace " + cuantos(m, "minuto", "minutos") : m < 1440 ? "hace " + cuantos(Math.round(m / 60), "hora", "horas") : "hace " + cuantos(Math.round(m / 1440), "día", "días"); };
  // Fuera de claude.ai, quien aloja la app dice cómo es su copia (AnfitrionWeb.copia: { texto }) y pone sus propios botones de cuenta.
  function zonaNube() {
    const suya = self.AnfitrionWeb && self.AnfitrionWeb.copia;
    const linea = el("p", { role: "status" }), botones = el("div", { clase: "fila" }), caja = el("section", { clase: "bloque", id: "zona-nube" }, el("h2", {}, "Copia en la nube"),
      el("p", { clase: "suave" }, suya ? suya.texto : "Se guarda sola al practicar, en tu cuenta de Claude. Solo tu cuenta puede verla, aunque compartas la página. Lleva tus palabras, tu progreso y el detalle de cada respuesta, con qué sonidos te salieron bien. Nunca una grabación ni la altura de tu voz."), linea, botones);
    let pide = false;
    const pregunta = (texto, si, al) => { pide = true; botones.replaceChildren(el("p", { estilo: "flex:1 1 220px" }, texto), boton(si, al, "fuerte"), boton("Cancelar", () => { pide = false; llenar(); })); };
    const volver = (id, texto, t) => boton(texto, () => pregunta("Vuelve a como estaba " + hace(t) + ". Lo de ahora queda guardado aquí 30 días.", "Volver", async () => { try { await Nube.volver(id); ver("ajustes"); avisar("Listo: volviste a esa copia."); } catch (x) { pide = false; llenar(); linea.textContent = "No se pudo traer esa copia. No cambié nada."; } }));
    const llenar = () => {
      const s = Nube.estado, t = Nube.cuando;
      linea.textContent = s === "no disponible" ? "Aquí no hay nube: abre la página en claude.ai con tu sesión iniciada." : s === "apagada" ? "Está apagada" + (Nube.detalle ? " porque " + Nube.detalle : "") + ": el progreso queda solo en este navegador."
        : s === "buscando" ? "Buscando tu copia…" : s === "guardando" ? "Guardando…" : (t ? "Última copia: " + hace(t) + "." : "Todavía no hay copia: se crea con tu primera respuesta.") + (s === "falló" ? " El último intento no salió" + (Nube.detalle ? " (" + Nube.detalle + ")" : "") + "; lo repito solo." : s === "en pausa" ? " Desde China no guardamos copias. Lo que practiques queda en este navegador y se copia cuando salgas del país." : s === "sin conexión" ? " Sin conexión: se guarda aquí y sube al volver." : Nube.detalle ? " Ahora " + Nube.detalle + "." : "");
      if (pide) return;
      botones.replaceChildren(...(!Nube.hay ? [] : Nube.apagada ? [boton("Encender la copia", () => Nube.encender(true))] : [
        boton("Guardar ahora", () => Nube.sincronizar()),
        Nube.ayer ? volver("ayer", "Volver a la copia anterior", Nube.ayer) : null,
        Nube.aparte ? volver("aparte", "Volver a lo que tenías antes de empezar de cero (" + cuantos(Nube.aparte.filas, "respuesta", "respuestas") + ")", Nube.aparte.t) : null,
        suya ? null : boton("Quitar de la nube", () => pregunta("Se borra la copia de la nube y se apaga en todos tus dispositivos. Lo que hay en cada uno queda intacto.", "Quitar", async () => { pide = false; try { await Nube.borrar(); } catch (x) { llenar(); linea.textContent = "No se pudo borrar todo. Intenta de nuevo."; } })),
      ].filter(Boolean)));
    };
    llenar(); alNube = () => { if (caja.isConnected) llenar(); };
    return caja;
  }
  let alNube = () => {};
  Nube.alCambiar(() => alNube());
  Nube.alLlegar((t) => { ver(vista); avisar(t); });

  // ---------- Ajustes ----------
  // La app no envía la idea: abre el correo de la persona con el mensaje empezado. La dirección queda a la vista porque hay sitios donde el enlace no abre nada.
  const CORREO = "contacto@chinolibre.org";
  function proponer() {
    const msj = el("p", { role: "status", clase: "chico" }), cuerpo = "Mi idea:\n\n\nPara qué me serviría:\n\n\n(Versión " + Novedades.LISTA[0][0] + ")\n";
    return el("section", { clase: "bloque", id: "proponer" }, el("h2", {}, "Proponer una idea"),
      el("p", {}, "Dinos qué cambiarías, qué te falta o qué te estorba. Las lee una sola persona, que no alcanza a contestar cada una."),
      el("div", { clase: "fila" }, el("a", { clase: "boton", href: "mailto:" + CORREO + "?subject=" + encodeURIComponent("Una idea para Chino libre") + "&body=" + encodeURIComponent(cuerpo) }, "Escribir un correo"),
        boton("Copiar la dirección", async () => { try { await navigator.clipboard.writeText(CORREO); msj.textContent = "Dirección copiada."; } catch (e) { msj.textContent = "No se pudo copiar. La dirección es " + CORREO; } })), msj,
      el("p", { clase: "chico suave" }, "Si no se abre tu correo, escribe a ", el("b", { estilo: "user-select:all;overflow-wrap:anywhere" }, CORREO), ". El mensaje lo envías tú desde tu cuenta: tu progreso no va en él, y quien lo recibe ve tu dirección."));
  }
  const novedades = () => el("section", { clase: "bloque", id: "novedades" }, el("h2", {}, "Novedades"),
    Novedades.LISTA.map(([v, xs], i) => el("details", { open: !i }, el("summary", {}, "Versión " + v + (i ? "" : ", la que tienes")), el("ul", {}, xs.map((x) => el("li", {}, x))))));

  function ajustes() {
    const a = N.e.ajustes, msj = el("p", { role: "status" });
    const elige = (id, t, ops, k) => { const s = el("select", { id }, ops.map(([v, n]) => el("option", { value: String(v), selected: String(a[k]) === String(v) }, n))); s.addEventListener("change", () => { const v = s.value; N.ajustar(k, isNaN(v) ? v : +v); }); return el("label", {}, t, s); };
    const marca = (id, t, k, al) => { const c = el("input", { id, type: "checkbox", checked: a[k] }); c.addEventListener("change", () => { N.ajustar(k, c.checked); if (al) al(); }); return el("label", { clase: "marca" }, c, t); };
    const colores = el("select", { id: "a-tema" }, [["oscuro", "Fondo negro"], ["claro", "Fondo blanco"], ["auto", "Como el dispositivo"]].map(([v, n]) => el("option", { value: v, selected: Tema.elegido === v }, n))), tono = el("label", {}, "Fondo de la app, en este dispositivo", colores); colores.addEventListener("change", () => Tema.poner(colores.value));
    const area = el("textarea", { id: "copia", rows: 4, placeholder: "Pega aquí una copia para restaurarla", spellcheck: false }), arch = el("input", { id: "archivo", type: "file", accept: ".json,application/json", hidden: true }), conf = el("div", { clase: "fila" });
    const pone = (txt, junta, dice) => () => { try { N.importar(txt, junta); if (!junta) Nube.manda(); ajustes(); avisar(""); $("estado-copia").textContent = dice + cuantos(Object.keys(N.e.palabras).length, "palabra", "palabras") + "."; } catch (e) { conf.replaceChildren(); msj.textContent = "Ese texto no es una copia válida. No cambié nada."; } };
    const restaurar = (txt) => conf.replaceChildren(el("p", { estilo: "flex:1 1 100%" }, "«Reemplazar» deja solo lo de la copia" + (Nube.hay && !Nube.apagada ? ", aquí y en tus otros dispositivos" : " en este dispositivo") + "; lo de ahora se guarda aquí 30 días. «Sumar» le añade la copia a lo que ya tienes."), boton("Reemplazar", pone(txt, false, "Copia restaurada: "), "fuerte"), boton("Sumar", pone(txt, true, "Copia sumada: ")), boton("Cancelar", () => conf.replaceChildren()));
    arch.addEventListener("change", async () => { const f = arch.files[0]; arch.value = ""; if (f) restaurar(await f.text()); });
    const zonaVoz = el("div", { clase: "zona-decir menor" }), pideVoz = boton(Number.isFinite(a.centroVoz) ? "Ajustar de nuevo a mi voz" : "Ajustar a mi voz", () => Empalme.calibrar(zonaVoz, () => { Empalme.desmontar(); zonaVoz.replaceChildren(el("p", { role: "status" }, "Listo: ajustado a tu voz.")); }));
    zonaVoz.append(pideVoz); msj.id = "estado-copia";
    const borra = el("div", { clase: "fila" }), pedir = boton("Empezar de cero", () => borra.replaceChildren(el("p", { estilo: "flex:1 1 220px" }, "La app queda como nueva, también en tus otros dispositivos. Lo que tienes hoy se guarda aquí 30 días por si te arrepientes."), boton("Empezar de cero", () => { N.borrarTodo(); Formas.olvidar(); Nube.manda(true); ver(Examen.toca() ? "nivel" : "hoy"); }, "fuerte"), boton("Cancelar", () => borra.replaceChildren(pedir))));
    borra.append(pedir);
    // Lo que se apartó al empezar de cero o al restaurar una copia. Recuperarlo aparta lo de ahora: se puede volver.
    const recupera = (texto, n, txt) => borra.append(boton(texto + " (" + cuantos(n, "respuesta", "respuestas") + ")", async () => { restaurar(await txt()); conf.scrollIntoView({ block: "center" }); }));
    Almacen.borrados().then(async (xs) => {
      for (const { nombre, t, n } of xs) recupera("Recuperar lo de " + hace(t), n, () => Almacen.apartada(nombre));
      const txt = await Almacen.apartada("anterior"); let n = 0; try { n = JSON.parse(txt).registro.length; } catch (x) {} if (n) recupera("Recuperar lo anterior", n, () => txt); // lo que había antes de que llegara algo de la nube
    });
    const van = enEstudio().length, puerta = (t, sub, v) => el("li", {}, el("button", { type: "button", clase: "puerta", "data-va": v, al: () => ver(v) }, el("b", {}, t), sub ? el("small", {}, sub) : null));
    pintar(el("div", { clase: "cuerpo" }, el("h1", {}, "Ajustes"),
      el("ul", { clase: "puertas" }, puerta("Mis palabras", van ? van + " en estudio" : null, "palabras"), puerta("Tu progreso", null, "progreso"), self.AnfitrionWeb && self.AnfitrionWeb.preguntas ? el("li", {}, el("a", { clase: "puerta", href: self.AnfitrionWeb.preguntas }, el("b", {}, "Preguntas y respuestas"))) : null),
      el("div", { clase: "dos" },
      el("section", { clase: "bloque" }, el("h2", {}, "Apariencia"), tono, el("h2", { estilo: "margin-top:10px" }, "Práctica"),
        elige("a-pres", "Meta de minutos por día", METAS.some((m) => m[0] === a.presupuesto) ? METAS : [[a.presupuesto, a.presupuesto + " minutos"], ...METAS], "presupuesto"),
        el("p", { clase: "chico suave" }, "Es una meta, no un límite. Si estudias más, caben más palabras nuevas."),
        elige("a-nivel", "Ritmo de palabras nuevas esta semana", [["fondo", "A fondo: todas las que quepan"], ["suave", "Semana suave: menos, para descansar"], ["mantener", "Solo mantener: ninguna nueva"]], "nivel"),
        el("p", { clase: "chico suave" }, "Con «suave» entran menos. Dura hasta que lo cambies."),
        elige("a-pila", "Palabras nuevas abiertas a la vez", [6, 12, 16, 20].map((n) => [n, n + " palabras"]), "pila"),
        el("p", { clase: "chico suave" }, "No limita el día: al cerrar una palabra entra otra."),
        marca("a-auto", "Variar el tiempo y sugerir mi duración óptima", "auto"),
        el("p", { clase: "chico suave" }, "El tiempo de cada día cambia hasta un 20 %. La sugerencia sale en Progreso."),
        elige("a-ret", "Cuánto quieres recordar al repasar", [[0.84, "84 %: más palabras, más esfuerzo"], [0.9, "90 %: menos palabras, más firmes"], [0.95, "95 %: muchos más repasos"]], "retencion"),
        elige("a-car", "Tarjeta de carácter", [["escribir", "Escribirlo trazo a trazo"], ["elegir", "Elegirlo entre parecidos"]], "caracter"),
        marca("a-mano", "Practicar la escritura a mano " + DONDE[N.llaveEscribe()], N.llaveEscribe()),
        el("p", { clase: "chico suave" }, "Si la apagas, ninguna palabra llega a dominada hasta que la escribas. Vale solo para este tipo de aparato."),
        marca("a-ruido", "Escuchar algunas con ruido de fondo", "ruido"),
        el("p", { clase: "chico suave" }, "Solo palabras que ya entiendes en silencio. Fallar con ruido no las baja."),
        elige("a-dom", "Una palabra está dominada si aguanta", [[30, "30 días"], [60, "60 días"], [90, "90 días"], [180, "180 días"]], "dominio"),
        marca("a-retirar", "Dejar de repasar las dominadas", "retirar"),
        Examen.enAjustes(ver),
        Nombre.enAjustes(ver),
        el("h2", { estilo: "margin-top:10px" }, "Tu muñequito"), marca("a-muneco", "Que me reciba en Hoy y al terminar un bloque", "muneco"), el("div", { clase: "fila" }, boton("Cambiarlo", () => ver("muneco"))),
        Empalme.impide ? sinJuez() : Empalme.dice ? [el("h2", { estilo: "margin-top:10px" }, "Tu voz"),
          el("p", { clase: "suave" }, (Number.isFinite(a.centroVoz) ? "Ya está ajustado. Repítelo si cambia quien practica o si los tonos salen mal siempre. " : "Se ajusta al hablar por primera vez, o aquí. ") + "Tu voz se analiza en este dispositivo: no se envía ni se guarda."),
          zonaVoz] : null,
        el("h2", { estilo: "margin-top:10px" }, "Tonos"),
        el("p", { clase: "muestra-tonos", lang: "zh-Latn" }, ["mā", "má", "mǎ", "mà", "ma"].map((s, i) => el("span", { clase: "t" + (i + 1) % 5 }, s, el("small", {}, ["1.º", "2.º", "3.º", "4.º", "neutro"][i])))),
        el("div", { clase: "fila" }, Primeros.enAjustes(ver)),
        el("p", { clase: "suave" }, "Un subrayado punteado avisa que al hablar el tono cambia, y su color es el del tono que se oye: ", pin("你好", "nǐ hǎo"), "."),
        marca("a-colores", "Pintar cada tono de su color", "colores", pintarTonos),
        marca("a-pinyin", "Mostrar el pinyin de las frases de ejemplo", "pinyinFrase")),
      zonaNube(),
      el("section", { clase: "bloque" }, el("h2", {}, "Copia de seguridad"), el("p", { clase: "suave" }, "Un archivo que guardas tú. Sirve aunque pierdas tu cuenta."),
        el("div", { clase: "fila" }, descargas ? boton("Descargar copia", async () => { try { await descargas.save({ filename: "chino-" + diaLocal(Date.now()) + ".json", data: await N.exportarTodo() }); N.marcarRespaldo(); msj.textContent = "Copia descargada."; } catch (e) { msj.textContent = "La descarga no se completó. Usa Copiar."; } }, "crece") : null,
          boton("Copiar al portapapeles", async () => { try { await navigator.clipboard.writeText(await N.exportarTodo()); N.marcarRespaldo(); msj.textContent = "Copiado. Pégalo en una nota o un archivo."; } catch (e) { area.value = await N.exportarTodo(); area.select(); msj.textContent = "Cópialo del cuadro de abajo."; } }, "crece")),
        msj, area, el("div", { clase: "fila" }, boton("Restaurar lo pegado", () => area.value.trim() ? restaurar(area.value) : (msj.textContent = "Primero pega una copia."), "crece"), boton("Elegir archivo", () => arch.click(), "crece")), arch, conf, borra)),
      el("div", { clase: "dos" }, proponer(), novedades()),
      el("details", { clase: "bloque chico suave", id: "creditos" }, el("summary", { estilo: "color:var(--tinta);font-weight:700;font-size:18px" }, "De dónde viene todo"),
        el("p", {}, "Tu voz se analiza en este dispositivo, no se envía a nadie y no queda grabada. Tu progreso vive aquí y" + (Nube.hay ? ", si la dejas encendida, en la copia de la nube." : " en las copias que guardes desde Ajustes.")),
        el("p", {}, "Voces: las sílabas sueltas y las palabras de una sílaba, del conjunto 5961 de data.gov.tw, modificadas (Open Government Data License 1.0). Muchas palabras, de Audio-CMN (CC BY-SA 4.0, 2015): Yue Tan, Chen Wang, Nicolas Vion, Hugo Pierre Lopez. Unas pocas de dos sílabas son de Yue Tan, llevadas a una voz más grave (CC BY-SA); 你好 y 中国, sintéticas de Kokoro (Apache 2.0). Las frases y las palabras sin grabación suenan con dos voces sintéticas, de hombre y de mujer, Qwen3-TTS (Apache 2.0); cada audio se comparó con su texto por reconocimiento automático, no por un oído nativo."),
        el("p", {}, "Juez de pronunciación, todo en el dispositivo con ONNX Runtime (MIT): el detector de pinyin de sherpa-onnx (Apache 2.0), un oído de consonantes y vocales afinado con AISHELL-3 (Apache 2.0) y Audio-CMN (CC BY-SA 4.0) a partir de chinese-hubert-base, de TencentGameMate (MIT), y un oído de tonos propio entrenado con AISHELL-3 (Apache 2.0) y Audio-CMN (CC BY-SA 4.0), ajustado con las notas de profesores del corpus OMPAL (CC BY 4.0). El modelo ya ajustado no se ofrece por ahora con licencia abierta. Mide palabras de una o dos sílabas; en frases solo orienta."),
        el("p", {}, "Diccionario y niveles HSK: Complete HSK Vocabulary (MIT), con definiciones en inglés de CC-CEDICT (CC BY-SA 4.0). La lista HSK 3.0 oficial de 2025, del paquete hsk30 (MIT). El español de los niveles 1 a 3 y las frases los escribió Claude. El orden de entrada usa la frecuencia de uso de wordfreq (Robyn Speer) y FrequencyWords (Hermit Dave), CC BY-SA 4.0."),
        el("p", {}, "Las frases de las escenas, las que traen un error, los moldes, los cuantificadores con sus pares y los contrastes de oído los escribió Claude, sin revisión de un hablante nativo. Si un tutor corrige alguno, vale más su palabra."),
        el("p", {}, "En los ejercicios de tono solo suenan grabaciones cuya curva se midió; las dudosas se descartaron. El tono 3 en segunda sílaba y el neutro no se pudieron medir."),
        el("p", {}, "Ruido de fondo: DEMAND, de Joachim Thiemann, Nobutaka Ito y Emmanuel Vincent (CC BY 4.0), en fragmentos de SPARCO-project; recortado y ajustado de volumen."),
        el("p", {}, "Voz en español de «Repasar caminando»: sintética, Kokoro (Apache 2.0); cada audio se comparó con su texto por reconocimiento automático."),
        el("p", {}, "Trazos y componentes de los caracteres: Hanzi Writer (MIT) y Make Me a Hanzi (licencia pública Arphic y LGPL). Calendario: ts-fsrs (MIT). Letra china de la app: «Trazo Kai», hecha con esos mismos trazos (Arphic). Otras letras: Encode Sans, LXGW WenKai, Noto Sans SC, Ma Shan Zheng y ZCOOL QingKe HuangYou (OFL)."))));
  }

  // ---------- Moverse ----------
  const pintarTonos = () => { document.documentElement.dataset.colores = N.e.ajustes.colores ? "si" : "no"; };
  const historias = () => Historias.pagina({ ver, ficha, deFila }), linea = () => Viaje.pagina({ ver, filaPalabra }), caminar = () => Caminar.pagina({ ver }), sombra = () => Sombra.pagina({ ver, ficha }), carteles = () => Carteles.pagina({ ver });
  // Un bloque en curso, su pregunta inicial o su resumen: no se vuelve a pintar Hoy encima.
  const enSesion = () => Practica.activa || !!document.querySelector("#vista > .sesion");
  const PAGINAS = { hoy, explorar: () => { hoy(); Formas.panel(ver); }, palabras, anadir, progreso, cuantificadores, historias, linea, caminar, sombra, carteles, ajustes, nivel: () => Examen.pagina({ ver }), primeros: () => Primeros.pagina({ ver }), muneco: () => Amigo.pagina({ ver }), nombre: () => Nombre.pagina({ ver }) };
  let entro = false;
  function ver(v) {
    vista = Object.hasOwn(PAGINAS, v) ? v : "hoy"; $("marco").hidden = false; Voz.callar(); Voz.intento(null); pintarTonos(); Empalme.desmontar(); if (Caminar.activa) Caminar.detener(); if (Sombra.activa) Sombra.cerrar(); if (Carteles.activa) Carteles.cerrar();
    // Arriba, dos enlaces: Hoy y Ajustes. Fuera de Hoy, el primero es la salida.
    const casa = $("a-hoy"), en = vista === "hoy" || vista === "explorar"; casa.textContent = en ? "Chino Libre" : "✕"; if (en) casa.removeAttribute("aria-label"); else casa.setAttribute("aria-label", "Volver a Hoy");
    for (const [a, si] of [[casa, en], [$("a-ajustes"), vista === "ajustes"]]) if (si) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    if (location.hash.slice(1) !== vista) history[entro ? "pushState" : "replaceState"](null, "", "#" + vista); entro = true;
    if (N.porAnalizar()) prontoMemoria(); // al abrir, al traer progreso de otro dispositivo y para quien empezó a practicar antes de que se leyera el diario
    PAGINAS[vista](); scrollTo(0, 0); Nube.pronto(); // lo que esperaba a que se soltara el audio o la tanda
  }
  // Antes de que cargue el progreso no hay nada que dibujar: arrancar() ya lee la dirección y pinta al terminar.
  addEventListener("hashchange", () => { if (!N.e) return; const v = location.hash.slice(1), d = $("ficha"); if (d.open) { d.onclose = null; d.close(); Voz.callar(); Empalme.desmontar(); } if (Practica.activa) history.replaceState(null, "", "#hoy"); else if (v !== vista) ver(v); });
  // Se practicó en otra pestaña: manda lo más reciente. Cada respuesta ya quedó guardada, así que recargar no pierde nada; un bloque a medias se cierra.
  Almacen.alCambiar(async () => {
    const enBloque = Practica.activa;
    if (enBloque) Practica.soltar();
    if ($("ficha").open) $("ficha").close();
    await N.abrir(); ver(vista);
    if (enBloque) avisar("Practicaste en otra pestaña. Cargué lo más reciente y cerré el bloque que estaba aquí.");
  });
  document.addEventListener("visibilitychange", () => { if (N.e && !document.hidden && enPortada() && !$("ficha").open) ver("hoy"); });
  Empalme.alActivar(() => { if (N.e && !Practica.activa) ver(vista); });

  // Lo que une varios fallos: el sonido, las palabras que lo delatan y qué se hace con él.
  function enComun() {
    const x = N.causa(), a = x && x.abierta; if (!a) return null;
    const van = a.van && a.van.n ? "Desde que lo trabajas: " + cuantos(a.van.mal, "fallo", "fallos") + " en " + a.van.n + "; sin el problema serían unos " + Math.max(1, Math.round(a.van.esperado)) + "." : null;
    return el("section", { clase: "bloque" }, el("h2", {}, "Lo que une tus fallos"),
      el("p", {}, "Parece un solo problema: ", el("b", {}, a.nombre), ". Lo delatan ", el("span", { clase: "han", lang: "zh", estilo: "font-size:22px" }, a.palabras.slice(0, 5).map((w) => w.h).join(" ")), "."),
      el("p", { clase: "suave" }, "Las palabras que lo llevan fallaron " + Math.round(a.mal) + " veces, cuando se esperaban " + Math.max(1, Math.round(a.esperado)) + ". " + (a.contrastes.length ? "Mientras dure, salen rondas de oído de " + a.contrastes.slice(0, 4).join("; ") + ". Llevas " + (a.hechas || 0) + " de unas " + a.curso + "." : "Cada día vuelves a oír esas palabras.")),
      van ? el("p", { clase: "suave" }, van) : null,
      a.terca ? el("p", {}, "Terminaste las rondas y no cede. Oírlo no basta: pide a alguien que hable bien chino que te mire la boca al decirlo.") : null);
  }
  // La memoria personal se ajusta al abrir y al traer progreso de otro dispositivo, nunca con un bloque en marcha. Sin diario, sigue el promedio.
  let plazoMemoria = 0; const prontoMemoria = () => { clearTimeout(plazoMemoria); plazoMemoria = setTimeout(ajustarMemoria, 1500); };
  async function ajustarMemoria() {
    if (N.perdido || !N.porAnalizar()) return; // ya se hizo hoy: leer el diario entero en cada apertura cuesta segundos en un teléfono
    try { const filas = (await Diario.leer()).filter((f) => Array.isArray(f) && Number.isFinite(f[0]) && typeof f[1] === "string"); if (enSesion() || !N.e) return; 
      // El ajuste va en otro hilo; si el navegador no lo deja, se hace aquí. Las causas, después de un respiro para que la página pinte y responda.
      const d = N.paraAjustar(filas), hecho = d && await Memoria.aparte(d).catch(() => null); if (enSesion()) return; const a = N.aprender(filas, Date.now(), hecho); await new Promise((si) => setTimeout(si, 60)); if (enSesion()) return void (a && Almacen.asegurar());
      const c = N.causas(filas); if ((a || c) && (vista === "hoy" || vista === "progreso")) ver(vista); } catch (x) {}
  }

  async function arrancar() {
    await Promise.all([Voz.listo, Trazos.listo]); // las tarjetas de cada palabra dependen de qué voces hay
    await N.abrir(); ver(location.hash.slice(1) || (Examen.toca() ? "nivel" : "hoy")); if (N.danos) avisar(N.danos); else if (Voz.falta) avisar("No cargó la lista de voces: por ahora no hay audio ni tarjetas de oído. Lo sigo intentando; revisa la conexión.");
    Voz.alLlegar(() => { avisar(""); if (!enSesion() && !$("ficha").open) ver(vista); });
    // El diccionario pesa: se abre cuando la página ya respondió.
    (self.requestIdleCallback || setTimeout)(() => Diccionario.cargar().catch(() => {}).then(() => N.perdido || Almacen.limpiar()).catch(() => {}));
    Nube.iniciar(); Formas.mira();
    try { navigator.storage.persist().catch(() => {}); } catch (e) {}
    try { if (self.claude && claude.use) claude.use("downloads").then((d) => { descargas = d; if (d && vista === "ajustes" && !Practica.activa) ajustes(); }).catch(() => {}); } catch (e) {}
  }
  arrancar();
  // Una página más, puesta desde fuera de la app (quien la aloja). Nada de app/ la usa.
  const registrar = (nombre, dibuja) => { PAGINAS[nombre] = dibuja; };
  return { ver, registrar };
})();
