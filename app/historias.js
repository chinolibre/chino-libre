// Historias a la medida: la app arma un encargo con las palabras de la persona, cualquier IA escribe la historia y aquí se trae, se mide y se lee.
// Del dispositivo solo salen palabras del mazo y el tema que la persona escriba, y salen cuando ella las copia. La app no se conecta con ninguna IA.
// Lo que llega es texto ajeno: se parte en líneas y se pinta siempre como texto (nunca innerHTML).
// Leer no mueve el calendario: nadie comprueba la respuesta.
"use strict";
const Historias = (() => {
  const N = Nucleo, HAN = /\p{Script=Han}/u, TOPE = 20000, MAX_LINEAS = 400, MAX = 60;
  // Desafío: qué parte de las palabras del texto son del todo nuevas. Con cerca del 98 % conocido se lee sin ayuda y hacia el 95 % hace falta un apoyo,
  // que aquí es tocar la palabra (Hu y Nation, 2000; Schmitt, Jiang y Grabe, 2011; medido en inglés, no en chino).
  const DESAFIOS = { comodo: ["Cómodo: 2 de cada 100 palabras son nuevas", .02], punto: ["En su punto: 5 de cada 100", .05], exigente: ["Exigente: 10 de cada 100", .1] };
  const LARGOS = { corta: ["Corta, unos 150 caracteres", 150], media: ["Media, unos 300", 300], larga: ["Larga, unos 600", 600] };
  const VECES = 3; // cada palabra nueva se repite: una sola aparición enseña poco

  // ---------- Qué palabras conoce ----------
  // Conocida: ya no es nueva (vista, oída, dicha y repasada) o declarada. En estudio: abierta y con pasos por cerrar.
  function mazo() {
    return N.foto(() => {
      const m = { conocidas: [], estudio: [], por: new Map() };
      for (const w of Object.values(N.e.palabras)) {
        const g = !N.empezada(w) ? "nueva" : N.paso(w).pasada ? "conocida" : "estudio", antes = m.por.get(w.h);
        if (g === "conocida") m.conocidas.push(w); else if (g === "estudio") m.estudio.push(w);
        if (!antes || antes.g === "nueva" || (antes.g === "estudio" && g === "conocida")) m.por.set(w.h, { w, g });
      }
      m.estudio = m.estudio.map((w) => [w, (N.indice(w) || { puntos: 0 }).puntos]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
      return m;
    });
  }
  const sentido = (w) => w.usos.map((u) => u.es).slice(0, 2).join("; ");
  const unicas = (ws) => [...new Set(ws.map((w) => w.h))];
  // Las nuevas son las próximas de su fila: lo que la historia adelanta es lo que la app iba a enseñar de todos modos.
  function proximas(n, m) {
    const out = [], ya = new Set();
    for (const i of N.e.cola) { const w = N.e.palabras[i]; if (out.length >= n) break; if (!w || w.pausa || w.tipo === "gramatical" || ya.has(w.h) || (m.por.get(w.h) || {}).g !== "nueva") continue; ya.add(w.h); out.push(w); }
    return out;
  }
  function encargo({ desafio, largo, tema }) {
    const m = mazo(), letras = LARGOS[largo][1], parte = DESAFIOS[desafio][1], total = letras / 1.5;
    const nuevas = proximas(Math.max(1, Math.round(total * parte / VECES)), m), estudio = m.estudio.filter((w) => w.tipo !== "gramatical").slice(0, Math.round(6 + letras / 60)), con = unicas(m.conocidas);
    const fila = (w) => w.h + " (" + w.p + "): " + sentido(w);
    const t = ["Escribe una historia corta en chino mandarín, con caracteres simplificados, para una persona hispanohablante que está aprendiendo.", "",
      "Que valga la pena leerla: un personaje que quiere algo, un tropiezo y un final que no se vea venir. Nada de moralejas ni de frases sueltas de manual." + (tema ? " Tema: " + tema + "." : ""), "",
      "REGLAS DE VOCABULARIO (lo más importante)",
      "1. Usa casi solo las palabras de las listas de abajo. Antes de responder, revisa la historia palabra por palabra y cambia toda palabra que no esté en ellas.",
      nuevas.length ? (nuevas.length === 1 ? "2. Usa la PALABRA NUEVA " : "2. Usa las " + nuevas.length + " PALABRAS NUEVAS, cada una ") + VECES + " veces o más, en frases distintas donde el contexto deje adivinar su significado." : "2. No metas palabras fuera de las listas.",
      estudio.length ? "3. Usa tantas PALABRAS EN ESTUDIO como quepan con naturalidad." : "3. Repite sin miedo las palabras conocidas.",
      con.length < 120 ? "4. Las listas son cortas. Si una frase no se sostiene, puedes usar las palabras más básicas (的, 了, 是, 不, 有, 在, 很, 这, 那, 他, 她), lo menos posible. Frases muy cortas y repetidas están bien." : "4. Si una palabra de fuera es inevitable, que sean muy pocas y básicas.",
      "5. Los nombres propios pueden ser nuevos: dos como mucho, de dos caracteres.",
      "6. Extensión: cerca de " + letras + " caracteres. Frases cortas y chino natural, como lo diría un hablante nativo.", "",
      "FORMATO DE LA RESPUESTA (una aplicación lo va a leer: solo texto plano dentro de un bloque de código, sin pinyin ni comentarios)",
      "T | título en chino | título en español", "N | nombre propio | quién es", "frase en chino | traducción al español", "frase en chino | traducción al español",
      "V | palabra que no estaba en las listas | pinyin | significado en español", "P | pregunta en chino sobre la historia | respuesta en español", "",
      "Una frase por línea y una línea en blanco entre párrafos. Al final, las líneas V que hagan falta y tres líneas P que se respondan solo si se entendió la historia.", ""];
    if (nuevas.length) t.push("PALABRAS NUEVAS", ...nuevas.map(fila), "");
    if (estudio.length) t.push("PALABRAS EN ESTUDIO", ...estudio.map(fila), "");
    t.push("PALABRAS CONOCIDAS", con.length ? con.join("、") : "(todavía ninguna)");
    return { texto: t.join("\n"), nuevas, estudio, conocidas: con.length };
  }

  // ---------- Leer lo que llega ----------
  const PINYIN = /[āēīōūǖǎěǐǒǔǚǘǜàèìòù]/i; // el español no lleva estas marcas
  function entender(crudo) {
    const s = { titulo: "", tes: "", lineas: [], nombres: [], voces: [], preguntas: [] }; let corte = false;
    const poner = (zh, es) => { if (s.lineas.length >= MAX_LINEAS) return; if (corte && s.lineas.length) s.lineas.push(0); corte = false; s.lineas.push([zh, es]); };
    for (let l of String(crudo).slice(0, TOPE).replace(/\r/g, "").split("\n")) {
      l = l.replace(/\*\*|__|`/g, "").replace(/^\s*(?:[#>•*-]+|\d+[.)])\s+/, "").trim();
      if (!l) { corte = true; continue; }
      if (/^[\s|:\-–—=]+$/.test(l)) continue;
      const c = l.replace(/^[|｜]/, "").replace(/[|｜]$/, "").split(/[|｜]/).map((x) => x.trim()), marca = c.length > 1 && /^[TNVP]$/i.test(c[0]) ? c.shift().toUpperCase() : "", chino = HAN.test(c[0]);
      if (marca && !chino) continue;
      if (marca === "N" || marca === "V") c[0] = c[0].replace(/\s*[(（][^)）]*[)）]?/g, "").trim(); // «小明 (Xiǎo Míng)»: el pinyin sobra
      if (marca === "T") { s.titulo = c[0].slice(0, 80); s.tes = (c[1] || "").slice(0, 160); }
      else if (marca === "N") s.nombres.push([c[0].slice(0, 12), (c[1] || "nombre propio").slice(0, 120)]);
      else if (marca === "V") s.voces.push([c[0].replace(/\s/g, "").slice(0, 12), (c[1] || "").slice(0, 60), (c[2] || "").slice(0, 200)]);
      else if (marca === "P") s.preguntas.push([c[0].slice(0, 200), c.slice(1).join(" ").slice(0, 300)]);
      else if (chino) {
        const es = c.slice(1).filter((x) => !PINYIN.test(x)).join(" ").slice(0, 600);
        if (es) poner(c[0], es); else for (const f of c[0].match(/[^。！？!?]+[。！？!?…]*[”’"」』）)]*/gu) || [c[0]]) if (HAN.test(f)) poner(f.trim(), "");
      } else { const u = s.lineas[s.lineas.length - 1]; if (u && !u[1] && !PINYIN.test(l)) u[1] = l.slice(0, 600); } // la traducción venía en la línea de abajo
    }
    if (!s.lineas.length) return null;
    if (!s.titulo) s.titulo = [...s.lineas[0][0].replace(/[。！？!?，,]/g, "")].slice(0, 12).join("");
    return s;
  }
  // Parte una frase en palabras con el menor número de piezas; a igual número, prefiere las que la persona ya conoce. Lo que no está en ninguna lista queda junto.
  function partir(texto, tiene, peso) {
    const c = [...texto], n = c.length, mejor = [[0, 0, 0]], de = [0];
    for (let j = 1; j <= n; j++) {
      mejor[j] = null;
      for (let k = 1; k <= Math.min(8, j); k++) {
        const h = c.slice(j - k, j).join(""), esta = HAN.test(c[j - 1]) && tiene(h); if (k > 1 && !esta) continue;
        const a = mejor[j - k], x = [a[0] + (esta || !HAN.test(h) ? 0 : 1), a[1] + 1, a[2] + (esta ? peso(h) : 0)], b = mejor[j];
        if (!b || x[0] < b[0] || (x[0] === b[0] && (x[1] < b[1] || (x[1] === b[1] && x[2] < b[2])))) { mejor[j] = x; de[j] = j - k; }
      }
    }
    const out = []; for (let j = n; j > 0; j = de[j]) out.unshift(c.slice(de[j], j).join(""));
    const juntas = [];
    for (const h of out) { const han = HAN.test(h), suelta = han && !tiene(h), u = juntas[juntas.length - 1]; if (suelta && u && u.suelta) u.h += h; else juntas.push({ h, han, suelta }); }
    return juntas;
  }
  // Cada palabra con su estado: conocida, estudio, nueva o nombre. La medida cuenta apariciones, sin nombres, cifras ni signos.
  function medir(s) {
    const m = mazo(), nombres = new Map(s.nombres), voces = new Map(s.voces.map((v) => [v[0], v]));
    // Un compuesto que no está en su mazo y se arma con palabras que ya conoce (地铁 + 站) se cuenta por partes; hace falta una pieza de dos caracteres,
    // porque con sueltos el sentido puede no salir de las partes.
    const sabe = (h) => (m.por.get(h) || {}).g === "conocida", armado = new Map();
    const porPartes = (h, larga = false) => { const c = [...h]; for (let k = 1; k <= c.length; k++) if (sabe(c.slice(0, k).join("")) && (k === c.length ? larga || k > 1 : porPartes(c.slice(k).join(""), larga || k > 1))) return true; return false; };
    const compuesta = (h) => { if (!armado.has(h)) armado.set(h, [...h].length > 2 && porPartes(h)); return armado.get(h); };
    const tiene = (h) => nombres.has(h) || voces.has(h) || m.por.has(h) || (Diccionario.lecturas(h).length > 0 && !compuesta(h)), peso = (h) => { const x = m.por.get(h); return x && x.g === "conocida" ? 0 : x && x.g === "estudio" ? 1 : 2; };
    const datos = (h, otra) => {
      if (otra) { const w = N.e.palabras[N.id(h, otra)], f = Diccionario.lecturas(h).find((y) => y.p === otra); if (w && w.tipo !== "gramatical") return { h, g: !N.empezada(w) ? "nueva" : N.paso(w).pasada ? "conocida" : "estudio", w, p: otra, es: sentido(w) }; if (f) return { h, g: "nueva", f, p: otra, es: f.es || f.en + " (en inglés)" }; }
      if (nombres.has(h)) return { h, g: "nombre", p: Diccionario.leer(h).join(" ").replace(/-/g, " "), es: nombres.get(h) };
      const x = m.por.get(h); if (x) return { h, g: x.g, w: x.w, p: x.w.p, es: sentido(x.w) };
      const f = Diccionario.lecturas(h)[0], v = voces.get(h), n = [...h].length, pv = v && Pinyin.escribir(v[1]);
      if (f) return { h, g: "nueva", f, p: f.p, es: f.es || (v && v[2]) || f.en + " (en inglés)" };
      return { h, g: "nueva", p: pv && pv.split(" ").length === n ? pv : Diccionario.leer(h).join(" ").replace(/-/g, " "), es: v && v[2] ? v[2] + " (según la IA que la escribió)" : "No está en el diccionario.", v: v && v[2] && pv.split(" ").length === n ? v : null };
    };
    const visto = new Map(), una = (h, otra) => { const k = otra ? h + "|" + otra : h; if (!visto.has(k)) visto.set(k, datos(h, otra)); return visto.get(k); };
    // Un carácter suelto con dos lecturas se lee según sus vecinos: 一只猫 lleva zhī, el cuantificador, y no zhǐ, «solamente».
    const trozos = (t) => { const xs = partir(t, tiene, peso); return xs.map((x, i) => { if (!x.han) return x.h; const p = nombres.has(x.h) || voces.has(x.h) ? null : Diccionario.segun(x.h, [...((xs[i - 1] || {}).h || "")].pop(), [...((xs[i + 1] || {}).h || "")][0]), y = una(x.h); return p && p !== y.p ? una(x.h, p) : y; }); };
    const cuenta = { conocida: 0, estudio: 0, nueva: 0, nombre: 0 }, nuevas = new Map();
    const lineas = s.lineas.map((l) => l ? trozos(l[0]) : 0);
    for (const l of lineas) if (l) for (const x of l) if (x.g) { cuenta[x.g]++; if (x.g === "nueva") nuevas.set(x.h, (nuevas.get(x.h) || 0) + 1); }
    const total = cuenta.conocida + cuenta.estudio + cuenta.nueva, pc = (n) => total ? Math.round(n / total * 100) : 0;
    const estudio = pc(cuenta.estudio), nueva = total && cuenta.nueva ? Math.max(1, pc(cuenta.nueva)) : 0;
    return { lineas, trozos, total, nuevas, una, conocida: total ? Math.max(0, 100 - estudio - nueva) : 0, estudio, nueva, parte: total ? cuenta.nueva / total : 0 };
  }
  const juicio = (r) => r.parte <= .025 ? ["Cómoda", "casi no trae nada nuevo."] : r.parte <= .07 ? ["En su punto", "lo nuevo se puede adivinar por el resto."] : r.parte <= .13 ? ["Exigente", "vas a tocar varias palabras."] : ["Demasiado difícil", "con tantas palabras nuevas leerás traduciendo, no entendiendo."];
  function correccion(r) {
    const m = mazo(), orden = new Map(N.e.cola.map((i, n) => [(N.e.palabras[i] || {}).h, n])), xs = [...r.nuevas.keys()].sort((a, b) => (orden.has(a) ? orden.get(a) : 1e9) - (orden.has(b) ? orden.get(b) : 1e9));
    const deja = Math.max(1, Math.round(r.total * .05 / VECES)), fuera = xs.slice(deja);
    return "La historia quedó demasiado difícil: el " + r.nueva + " % de sus palabras son nuevas para mí y buscaba cerca del 5 %. Reescríbela con el mismo formato.\nConserva solo estas palabras nuevas, cada una " + VECES + " veces o más: " + xs.slice(0, deja).join("、") + "." + (fuera.length ? "\nCambia todas estas por palabras de mis listas, o quita la frase: " + fuera.join("、") + "." : "\nRepítelas menos y pon más frases con palabras de mis listas.") + (m.conocidas.length < 120 ? "\nSi hace falta, que sea más corta y con frases más simples." : "");
  }

  // ---------- Guardar ----------
  const lista = () => N.e.historias || (N.e.historias = []);
  function guardar(s) { const t = Date.now(), h = { id: "h" + t.toString(36) + Math.random().toString(36).slice(2, 5), t, leida: 0, ...s }; lista().unshift(h); if (lista().length > MAX) lista().length = MAX; N.guardar(); return h; }
  function quitar(id) { N.e.historias = lista().filter((h) => h.id !== id); (N.e.quitadas || (N.e.quitadas = {}))["h:" + id] = Date.now(); N.guardar(); }

  // ---------- Pantallas ----------
  let abierta = null, borrador = "", opciones = { desafio: "punto", largo: "", tema: "" };
  async function copiar(texto, msj, area, hecho) {
    try { await navigator.clipboard.writeText(texto); msj.textContent = hecho; }
    catch (x) { if (area.closest("details")) area.closest("details").open = true; area.hidden = false; area.value = texto; area.focus(); area.select(); msj.textContent = "El navegador no dejó copiar solo. El texto quedó seleccionado: cópialo desde ahí."; }
  }
  const barraMedida = (r) => el("div", { clase: "reparto", role: "img", "aria-label": "Conocidas " + r.conocida + " %, en estudio " + r.estudio + " %, nuevas " + r.nueva + " %" }, el("i", { clase: "con", estilo: "flex:" + r.conocida }), el("i", { clase: "est", estilo: "flex:" + r.estudio }), el("i", { clase: "nue", estilo: "flex:" + r.nueva }));
  function resumen(r) {
    const [t, q] = juicio(r);
    return [el("p", { clase: "sentido" }, "Conoces el " + r.conocida + " % de sus palabras"), barraMedida(r),
      el("p", { clase: "suave" }, [r.estudio ? "Otro " + r.estudio + " % lo estás aprendiendo." : "", r.nueva ? "El " + r.nueva + " % son nuevas: " + cuantos(r.nuevas.size, "palabra distinta", "palabras distintas") + "." : "No trae palabras nuevas."].filter(Boolean).join(" ")), el("p", {}, el("b", {}, t), ": " + q)];
  }
  const conDiccionario = (nodo, f) => { if (Diccionario.filas.length) return f(); nodo.replaceChildren(el("p", { clase: "suave" }, "Abriendo el diccionario…")); Diccionario.cargar().then(() => nodo.isConnected && f(), () => nodo.replaceChildren(el("p", {}, "No se pudo abrir el diccionario. Revisa la conexión y vuelve a entrar."))); };

  function pagina(ctx) {
    const h = abierta && lista().find((x) => x.id === abierta);
    if (h) return leer(h, ctx);
    abierta = null;
    const m = mazo(), n = unicas(m.conocidas).length; if (!opciones.largo) opciones.largo = n < 200 ? "corta" : "media";
    const elige = (id, t, ops, k) => { const s = el("select", { id }, Object.entries(ops).map(([v, x]) => el("option", { value: v, selected: opciones[k] === v }, x[0]))); s.addEventListener("change", () => { opciones[k] = s.value; armar(); }); return el("label", {}, t, s); };
    const tema = el("input", { id: "h-tema", value: opciones.tema, maxLength: 120, placeholder: "un viaje en tren, un misterio en el mercado…" });
    const area = el("textarea", { id: "h-encargo", "aria-label": "Encargo para la IA", rows: 9, readOnly: true, spellcheck: false }), que = el("p", { clase: "suave" }), msj = el("p", { role: "status" });
    let enc = null;
    const armar = () => { opciones.tema = tema.value.replace(/\s+/g, " ").trim(); enc = encargo(opciones); area.value = enc.texto; que.textContent = "Lleva " + cuantos(enc.conocidas, "palabra que ya conoces", "palabras que ya conoces") + ", " + enc.estudio.length + " en estudio y " + cuantos(enc.nuevas.length, "nueva, la próxima", "nuevas, las próximas") + " de tu fila."; msj.textContent = ""; };
    tema.addEventListener("input", armar); armar();
    // Traer
    const campo = el("textarea", { id: "h-texto", rows: 5, value: borrador, placeholder: "Pega aquí la respuesta de la IA", spellcheck: false, maxLength: TOPE }), sale = el("div", { clase: "bloque" }), arch = el("input", { id: "h-archivo", type: "file", accept: ".txt,.md,text/plain", hidden: true });
    let espera = 0;
    const mirar = () => {
      borrador = campo.value; if (!borrador.trim()) return sale.replaceChildren();
      conDiccionario(sale, () => {
        const s = entender(borrador); if (!s) return sale.replaceChildren(el("p", {}, "En ese texto no hay frases en chino."));
        const vieja = lista().length >= MAX ? lista()[MAX - 1] : null, r = medir(s), aviso = el("p", { role: "status" }), otra = el("textarea", { "aria-label": "Corrección para la IA", rows: 5, readOnly: true, hidden: true });
        sale.replaceChildren(el("h3", {}, el("span", { lang: "zh", clase: "han" }, s.titulo), s.tes ? el("span", { clase: "suave" }, " · " + s.tes) : null), ...resumen(r),
          el("div", { clase: "fila" }, boton("Guardar y leer", () => { borrador = ""; abierta = guardar(s).id; ctx.ver("historias"); }, r.parte > .13 ? "" : "fuerte"),
            r.parte > .1 && r.nuevas.size > 1 ? boton("Copiar corrección para la IA", () => copiar(correccion(r), aviso, otra, "Copiada. Pégala en la misma conversación y trae aquí la nueva versión."), r.parte > .13 ? "fuerte" : "") : null), vieja ? el("p", { clase: "nota" }, "Ya tienes " + MAX + " historias, que es el tope. Al guardar esta se borra la más vieja: ", el("span", { lang: "zh", clase: "han" }, vieja.titulo), ". Si la quieres conservar, elimina antes otra.") : "", aviso, otra);
      });
    };
    campo.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(mirar, 250); });
    arch.addEventListener("change", async () => { const f = arch.files[0]; arch.value = ""; if (!f) return; campo.value = (await f.slice(0, TOPE * 4).text()).slice(0, TOPE); mirar(); });
    const mias = el("ul", { clase: "lista" }), zona = el("section", { clase: "bloque" }, el("h2", {}, "Tus historias"), mias);
    pintar(el("div", { clase: "cuerpo" }, boton("Volver a Hoy", () => ctx.ver("hoy"), "liga"), el("div", { clase: "bloque", estilo: "gap:6px" }, el("h1", {}, "Historias a tu medida"), el("p", { clase: "suave" }, "Las escribe la IA que uses, con tus palabras y unas pocas nuevas.")),
      lista().length ? zona : null,
      el("div", { clase: "dos" },
        el("section", { clase: "bloque" }, el("h2", {}, "Pedir una"), elige("h-desafio", "Desafío", DESAFIOS, "desafio"), elige("h-largo", "Extensión", LARGOS, "largo"), el("label", {}, "Tema, si quieres", tema), que,
          n < 60 ? el("p", { clase: "nota" }, "Con tan pocas palabras conocidas, puede traer más nuevas de las pedidas.") : null,
          boton("Copiar el encargo", () => copiar(enc.texto, msj, area, "Copiado. Pégalo en la IA que uses y trae aquí su respuesta."), "fuerte"), msj,
          el("details", {}, el("summary", {}, "Ver lo que se copia"), el("p", { clase: "chico suave" }, "Solo esto sale de aquí, y solo si lo pegas en otra parte: palabras chinas, su significado y el tema que escribas."), area)),
        el("section", { clase: "bloque" }, el("h2", {}, "Traer la respuesta"), el("label", {}, "Texto de la historia", campo), el("div", { clase: "fila" }, boton("Elegir un archivo de texto", () => arch.click())), arch, sale))));
    if (lista().length) conDiccionario(mias, () => mias.replaceChildren(...lista().map((x) => { const r = medir(x); return el("li", {}, el("button", { type: "button", clase: "abrir", al: () => { abierta = x.id; ctx.ver("historias"); } }, el("span", { clase: "d" }, el("b", { lang: "zh", clase: "han titulo-h" }, x.titulo), x.tes ? el("span", {}, x.tes) : null, el("small", { clase: "suave" }, "Conoces el " + r.conocida + " %" + (x.leida ? " · leída" : " · sin leer"))))); })));
    if (borrador) mirar();
  }

  function leer(h, ctx) {
    let conPinyin = false; const caja = el("div", { clase: "cuento", lang: "zh" }), panel = el("div", { clase: "panel-h", role: "status" }), cab = el("div", { clase: "bloque" }), pie = el("div", { clase: "bloque" }), tocadas = new Map();
    const volver = () => { Voz.callar(); abierta = null; ctx.ver("historias"); };
    pintar(el("div", { clase: "cuerpo cuerpo-h" }, boton("Todas las historias", volver, "liga"), el("h1", { lang: "zh", clase: "han" }, h.titulo), cab, caja, pie, panel));
    conDiccionario(cab, () => {
      const r = medir(h);
      const enMazo = (x) => { let w = x.w; if (!w) { w = x.f ? ctx.deFila(x.f) : x.v ? N.hacer(x.h, x.p, "", [{ es: x.v[2], f: "", t: "" }]) : null; if (!w || !N.agregar(w)) return false; } else { w.pausa = false; N.adelantar(w.id); } return true; };
      const mostrar = (x, l, nodo) => {
        caja.querySelectorAll(".toca").forEach((n) => n.classList.remove("toca")); if (nodo) nodo.classList.add("toca");
        if (x.g === "nueva") tocadas.set(x.h, x);
        const tra = el("p", { hidden: true }, l && l[1] || ""), acc = el("div", { clase: "fila" }), marca = { conocida: "La conoces", estudio: "En estudio", nueva: "Nueva", nombre: "Nombre propio" }[x.g];
        acc.append(...[Voz.tiene(x.h, x.p) ? boton("Oír", () => decir(x, false)) : null,
          x.g === "nueva" && (x.w || x.f || x.v) ? boton(x.w ? "Que sea de las próximas" : "Añadir a mis palabras", (ev) => { const b = ev.currentTarget; if (enMazo(x)) { b.disabled = true; b.textContent = "Entra pronto"; } }) : x.w ? boton("Ficha", () => ctx.ficha(x.w.id, () => {})) : null,
          l && l[1] ? boton("Traducir la frase", (ev) => { tra.hidden = false; ev.currentTarget.hidden = true; }) : null].filter(Boolean));
        panel.replaceChildren(el("p", {}, el("span", { clase: "han", lang: "zh", estilo: "font-size:28px" }, x.h), " ", pin(x.h, x.p, "b"), el("span", { clase: "suave chico" }, " · " + marca)), el("p", {}, x.es), tra, acc);
      };
      const palabra = (x, l) => typeof x === "string" ? x : el("button", { type: "button", clase: "pal " + x.g, al: (ev) => mostrar(x, l, ev.currentTarget) }, conPinyin && [...x.h].length === x.p.split(/\s+/).length ? el("ruby", {}, x.h, el("rt", { lang: "zh-Latn" }, pin(x.h, x.p))) : x.h);
      const dibujar = () => {
        const ps = [[]]; h.lineas.forEach((l, i) => l ? ps[ps.length - 1].push(...r.lineas[i].map((x) => palabra(x, l))) : ps.push([]));
        caja.classList.toggle("con-pinyin", conPinyin); caja.replaceChildren(...ps.filter((p) => p.length).map((p) => el("p", {}, p)));
      };
      cab.replaceChildren(h.tes ? el("p", { clase: "suave" }, h.tes) : "", ...resumen(r), el("p", { clase: "chico suave" }, "Lee primero sin ayuda. Toca una palabra para ver qué significa: las ", el("span", { clase: "pal nueva" }, "nuevas"), " y las que ", el("span", { clase: "pal estudio" }, "estás aprendiendo"), " van subrayadas."),
        boton("Ver el pinyin", (ev) => { conPinyin = !conPinyin; ev.currentTarget.textContent = conPinyin ? "Ocultar el pinyin" : "Ver el pinyin"; dibujar(); }, "liga"));
      panel.replaceChildren(el("p", { clase: "suave" }, "Toca una palabra."));
      dibujar();
      const final = () => {
        const qs = h.preguntas || [], nue = [...tocadas.values()].filter((x) => x.w || x.f || x.v), fin = el("div", { clase: "fila" }), quita = el("div", { clase: "fila" });
        const pedir = boton("Eliminar la historia", () => quita.replaceChildren(el("p", {}, "¿La elimino?"), boton("Sí, eliminar", () => { quitar(h.id); volver(); }), boton("No", () => quita.replaceChildren(pedir))), "liga"); quita.append(pedir);
        if (h.leida && nue.length) fin.append(boton(nue.length === 1 ? "Adelantar la palabra nueva que tocaste" : "Adelantar las " + nue.length + " nuevas que tocaste", (ev) => { const b = ev.currentTarget; [...nue].reverse().forEach(enMazo); b.disabled = true; b.textContent = "Pasaron al frente de la fila"; }, "fuerte"));
        pie.replaceChildren(...[qs.length ? el("section", { clase: "bloque" }, el("h2", {}, "¿La entendiste?"), el("p", { clase: "suave" }, "Responde en voz alta antes de mirar."), qs.map(([q, a]) => { const res = el("p", { hidden: true }, a || "Sin respuesta escrita."), t = r.trozos(q); return el("div", { clase: "pregunta" }, el("p", { clase: "cuento", lang: "zh" }, t.map((x) => palabra(x, null))), boton("Ver respuesta", (ev) => { res.hidden = false; ev.currentTarget.hidden = true; }, "liga"), res); })) : null,
          h.leida ? el("p", { clase: "suave" }, "Leída.") : boton("Terminé de leerla", () => { h.leida = (lista().find((x) => x.id === h.id) || h).leida = Date.now(); N.guardar(); Formas.hecha("historias"); final(); }), fin, quita].filter(Boolean));
      };
      final();
    });
  }
  return { pagina, encargo, entender, medir, correccion, lista, guardar, quitar, partir };
})();
