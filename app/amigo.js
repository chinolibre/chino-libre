// El muñequito dentro de la app: quien te espera. Se arma por piezas (muneco.js), se le pone nombre chino y cada día recibe con una cara y una frase distintas.
// Todo sale de la fecha y de lo practicado: el mismo día dice lo mismo, dos días seguidos no repiten cara y no se guarda nada aparte de cómo es.
// e.muneco = { t cuándo se cambió, o piezas, h nombre, p su pinyin }. Las frases no dicen si quien estudia es hombre o mujer, ni si lo es el muñequito.
"use strict";
const Amigo = (() => {
  const N = Nucleo, P = Muneco.PIEZAS;
  const FRASES = {
    primera: ["Todavía no nos conocemos. Tócame y me armas a tu gusto.", "Aquí empieza todo. Tócame y ponme un nombre."],
    contento: ["¿Empezamos? Un rato corto y ya cuenta.", "Te guardé el puesto.", "Un rato corto y te dejo en paz. Mentira, dos.", "Traje té. Tú pon la voz.", "Hoy hay palabras maduras. Vamos a recogerlas.", "Vine por ti. Y por el té, pero sobre todo por ti.",
      "Si dices 你好 con sus tonos, te hago una reverencia.", "Amanecí con ganas de tonos. Qué raro.", "Las palabras de ayer quieren saber si te acuerdas."],
    sigue: ["Lo de hoy ya cuenta. Lo que venga suma.", "¿Otro rato? Pregunto sin presión. Bueno, con un poco.", "Vuelves el mismo día. Así se queda la memoria.", "Yo descansé un minuto. ¿Tú?", "Hay palabras que ya te esperan otra vez.", "Buen momento para otro rato: ya se te olvidó un poquito, y eso ayuda."],
    cumplida: ["Meta de hoy cumplida. Que se entere el barrio.", "Hoy cenamos empanadillas. Imaginarias, pero cenamos.", "Hoy cumpliste. Mañana te lo recuerdo por si acaso.", "Cumplido. Voy a presumir de ti con la tetera.", "Lo de hoy está hecho. 加油 para mañana."],
    chiste: ["买 mǎi es comprar y 卖 mài es vender. Por un tono casi vendo la casa.", "Quise decir 睡觉 (shuìjiào, dormir) y dije 水饺 (shuǐjiǎo, empanadillas). Me trajeron doce.", "Quise 糖 (táng, azúcar) y pedí 汤 (tāng, sopa). El café quedó raro.",
      "木 es un árbol, 林 un bosque y 森 una selva. El chino cobra por árbol.", "囚: una persona, 人, encerrada en un cuadro. Significa preso. No se complicaron.", "休: una persona recostada en un árbol. Significa descansar. Hoy no.",
      "Quise decir 妈 (mā, mamá) y dije 马 (mǎ, caballo). La llamada fue corta.", "Quise decir 问 (wèn, preguntar) y dije 吻 (wěn, besar). Así aprendí los tonos.", "¿Por qué el 口 nunca se calla? Porque es una boca.", "¿Qué le dijo el 一 al 二? «Te veo doble».", "En China muchos edificios se saltan el piso 4: 四 (sì) suena casi como 死 (sǐ), morir. Yo vivo en el 5."],
    sospecha: ["¿«Más tarde»? Anotado. Tengo memoria.", "Te miro a ti, miro el reloj, te miro a ti.", "El botón rojo no muerde. Ya lo revisé.", "Dijiste «cinco minutos». ¿De qué planeta?", "Queda poco día y mucho 汉字."],
    bravo: ["Ayer te esperé con el té servido. Se enfrió. Yo también.", "No es rabia, es mi cara. Bueno, sí es rabia.", "El 了 y yo hablamos de ti. Nada bueno.", "Hoy solo hablo en cuarto tono. Adivina por qué.", "Ayer practiqué contra la pared. La pared contestó.", "Ayer: cero ratos. Lo anoté con tinta."],
    drama: ["¡Un día entero! ¡Mis tonos se marchitan!", "Mi tercer tono bajó y ya no quiso subir.", "Ayer 我 y 你 se quedaron sin verbo. Fue triste.", "Dile al 你好 que lo quise mucho.", "De la tristeza se me cayó un trazo."],
    extrana: ["我想你 (wǒ xiǎng nǐ) significa «te extraño». No lo digo por nada.", "Te extrañé. Ya le puse nombre a la tetera.", "Conté los ladrillos de la Gran Muralla. Perdí la cuenta y volví a empezar.", "Finjamos que no lloré. ¿Un rato corto?", "Las palabras preguntaron por ti. Algunas ya no recuerdan tu cara.", "Lo que faltó, faltó. Hoy basta con un rato corto."],
    dormido: ["Shhh. Las palabras se guardan mientras duermes.", "Cinco minutos más… 五分钟…", "Hoy ya practicaste. A dormir, que eso también es estudiar."],
    tarde: ["Es tarde. Un rato corto, o mañana sin culpa.", "Si vas a dormir, duerme. Yo cuido los caracteres.", "Bostezo en segundo tono: áaah."],
  };
  // Cara de cada lista de frases.
  const CARA = { primera: "contento", sigue: "contento", cumplida: "celebra", tarde: "dormido" };
  const NOMBRES = [ // caracteres, pinyin, qué quiere decir y para quién: n cualquiera, h hombre, m mujer
    ["小满", "Xiǎomǎn", "grano casi lleno: lo suficiente, sin exceso (época del calendario agrícola)", "n"],
    ["小禾", "Xiǎohé", "brotecito de cereal que empieza a crecer", "n"],
    ["小舟", "Xiǎozhōu", "barquito que viaja ligero", "n"],
    ["小溪", "Xiǎoxī", "arroyito que no deja de correr", "n"],
    ["小雨", "Xiǎoyǔ", "lluvia fina", "n"],
    ["小鹿", "Xiǎolù", "venadito curioso y ágil", "n"],
    ["安宁", "Ānníng", "paz y tranquilidad", "n"],
    ["子安", "Zǐ'ān", "persona serena, a salvo", "n"],
    ["嘉言", "Jiāyán", "buenas palabras", "n"],
    ["思齐", "Sīqí", "querer igualar a quien es mejor (frase de Confucio)", "n"],
    ["思源", "Sīyuán", "recordar de dónde viene uno", "n"],
    ["晨曦", "Chénxī", "primera luz de la mañana", "n"],
    ["若水", "Ruòshuǐ", "ser como el agua (idea de Laozi)", "n"],
    ["清和", "Qīnghé", "claro y apacible", "n"],
    ["星辰", "Xīngchén", "las estrellas", "n"],
    ["子墨", "Zǐmò", "tinta: gusto por leer y escribir", "n"],
    ["静远", "Jìngyuǎn", "con calma se llega lejos", "n"],
    ["嘉宁", "Jiāníng", "bondad y calma", "n"],
    ["怡然", "Yírán", "contento y en calma", "n"],
    ["云帆", "Yúnfān", "vela que cruza el mar (verso de Li Bai)", "h"],
    ["嘉树", "Jiāshù", "árbol hermoso (poesía antigua)", "h"],
    ["思远", "Sīyuǎn", "pensar a lo lejos", "h"],
    ["文博", "Wénbó", "culto y de saber amplio", "h"],
    ["志远", "Zhìyuǎn", "metas que llegan lejos", "h"],
    ["雨晴", "Yǔqíng", "cielo despejado después de la lluvia", "m"],
    ["欣然", "Xīnrán", "con alegría, de buena gana", "m"],
    ["雅文", "Yǎwén", "elegancia y letras", "m"],
    ["心怡", "Xīnyí", "corazón alegre", "m"],
    ["语桐", "Yǔtóng", "palabra y árbol de sombra", "m"],
    ["许安宁", "Xǔ Ānníng", "paz y tranquilidad", "n"],
    ["叶思源", "Yè Sīyuán", "hoja que recuerda su raíz", "n"],
    ["徐晨曦", "Xú Chénxī", "primera luz de la mañana", "n"],
    ["方静远", "Fāng Jìngyuǎn", "con calma se llega lejos", "n"],
    ["林子安", "Lín Zǐ'ān", "persona serena, a salvo", "n"],
    ["罗云帆", "Luó Yúnfān", "vela que cruza el mar", "h"],
    ["陈思远", "Chén Sīyuǎn", "pensar a lo lejos", "h"],
    ["唐雨晴", "Táng Yǔqíng", "cielo despejado después de la lluvia", "m"],
    ["苏雅文", "Sū Yǎwén", "elegancia y letras", "m"],
    ["杨欣然", "Yáng Xīnrán", "con alegría, de buena gana", "m"],
    ["林乐怡", "Lín Lèyí", "contento y alegría", "m"],
    ["程志远", "Chéng Zhìyuǎn", "metas que llegan lejos", "h"],
  ];
  const DE_SEXO = { h: "corto", m: "monos", n: "raya" }; // peinado con que empieza cada uno

  const deFabrica = (o) => o.peinado === DE_SEXO[o.sexo]; // nadie lo eligió: cambia con el sexo

  // ---------- Quién es ----------
  const limpias = (o) => { const r = { ...Muneco.BASE }; for (const k in r) if (P[k] && o && Object.hasOwn(P[k], o[k])) r[k] = o[k]; if (r.quien === "persona" && r.ropa === "nada") r.ropa = "hanfu"; return r; };
  const mio = () => { const m = N.e.muneco; return { o: limpias(m && m.o), h: m && m.h || "", p: m && m.p || "", hecho: !!m }; };
  function guardar(cambio) { const m = mio(); N.e.muneco = { o: m.o, h: m.h, p: m.p, ...cambio, t: Date.now() }; N.guardar({}); }
  const visto = () => N.e.ajustes.muneco !== false;
  const dibujo = (o, titulo = "", recorte = "") => { const s = el("span", { clase: "muneco" }); s.innerHTML = Muneco.svg(o, titulo, recorte); return s; };

  // ---------- Qué cara trae hoy ----------
  // dias: de estudio desde la última vez (0 hoy, null nunca). dia: número del día, para turnar. Con dos listas o más se alternan: dos días seguidos no repiten.
  function animo({ dias, cumplida = false, hora = 12, dia = 0, hecho = true }) {
    const noche = hora >= 23 || hora < 4;
    const van = !hecho ? ["primera"] : dias === null ? ["contento"] : dias <= 0 ? (noche ? ["dormido"] : cumplida ? ["cumplida"] : ["sigue"]) : noche ? ["tarde"] : ["contento", "chiste"]; // ni un día ni un mes de ausencia se reprochan (recorrido aprobado por el autor, 31-12-2026)
    const lista = van[dia % van.length], fs = FRASES[lista]; return { lista, cara: CARA[lista] || lista, frase: fs[Math.floor(dia / van.length) % fs.length] };
  }
  function hoy(ahora = Date.now()) {
    const reg = N.e.registro, dif = N.interno.diasEntre, u = reg.length ? reg[reg.length - 1][0] : null;
    return animo({ dias: u === null ? null : Math.max(0, dif(u, ahora)), cumplida: Sesion.plan(ahora).rendido, hora: new Date(ahora).getHours(), dia: Math.abs(dif(0, ahora)), hecho: mio().hecho });
  }
  // Los caracteres dentro de una frase en español llevan su letra y su idioma.
  const conHan = (t) => t.split(/(\p{Script=Han}+)/u).map((x, i) => i % 2 ? el("span", { clase: "han", lang: "zh" }, x) : x);
  const globo = (t) => el("p", { clase: "globo" }, conHan(t));

  // En Hoy: si hay algo que proponer, lo pregunta; si no, saluda. Al tocarlo se cambia de ropa.
  // Apagado en Ajustes, la propuesta sigue: sale sin dibujo.
  function enHoy(ver, propone = true) {
    const m = mio(), a = hoy(), del = propone ? Formas.enHoy(ver) : null, caja = el("div", { clase: "amigo", id: "amigo-hoy" }), dice = el("div", { clase: "dice" });
    if (!visto() && !del && !Examen.faltaMeta()) return null;
        const saluda = () => dice.replaceChildren(globo(a.frase));
    const proponer = () => dice.replaceChildren(globo(Formas.frase(del)), el("div", { clase: "fila" }, boton("Vamos", () => Formas.abrir(del.x), "vamos", { "data-propone": del.x.id }), boton("Hoy no", () => { Formas.hoyNo(del.x.id); saluda(); }, "liga")));
    if (Examen.faltaMeta()) dice.replaceChildren(globo("Ya viste las básicas. ¿Para qué aprendes chino? Así elijo las que siguen."), el("div", { clase: "fila" }, boton("Responder", () => ver("nivel"), "vamos"))); // manda sobre la propuesta del día
    else if (del) proponer(); else saluda();
    if (visto()) caja.append(el("button", { type: "button", clase: "suyo", "aria-label": m.hecho ? "Cambiar tu muñequito" : "Armar tu muñequito", al: () => ver("muneco") }, dibujo({ ...m.o, cara: a.cara }), m.h ? el("span", { clase: "placa" }, el("b", { clase: "han", lang: "zh" }, m.h)) : null)); else caja.classList.add("solo");
    caja.append(dice); return caja;
  }
  // Al terminar un bloque: algo concreto de lo que pasó, no un elogio cualquiera.
  function alTerminar({ aciertos = 0, fallos = 0, dejaron = [], cumplida = false, otras = null, invita = "¿Cambiamos de ejercicio?" }, ahora = Date.now()) {
    if (!visto()) return otras && el("div", { clase: "bloque" }, el("h2", {}, invita), otras);
    const hora = new Date(ahora).getHours(), w = dejaron[dejaron.length - 1], noche = hora >= 23 || hora < 4;
    const [cara, frase] = w ? ["celebra", w.h + " ya no es nueva. Le hice sitio en la repisa."] : noche ? ["dormido", "Es tarde. Dormir también fija las palabras."] : cumplida ? ["celebra", FRASES.cumplida[aciertos % FRASES.cumplida.length]]
      : fallos > aciertos ? ["contento", "Bloque duro. Lo que falló hoy vuelve pronto, y ahí es donde se aprende."] : !fallos && aciertos > 4 ? ["celebra", "Ni un fallo. Sospechoso, pero lo acepto."] : ["contento", "Hecho. " + (fallos ? "Las que fallaron ya tienen cita." : "Uno más y me sirvo otro té.")];
    return [el("div", { clase: "amigo fin" }, dibujo({ ...mio().o, cara }, "Tu muñequito"), globo(frase + (otras ? " " + invita : ""))), otras];
  }

  // ---------- Armarlo ----------
  const PARTES = [["quien", "Quién es", ["sexo", "quien", "piel"]], ["pelo", "Pelo", ["peinado", "pelo"]], ["sombrero", "Sombrero", ["cabeza", "gafas"]], ["ropa", "Ropa", ["ropa", "color"]], ["mano", "En la mano", ["mano"]], ["nombre", "Nombre", []]];
  const TITULO = { sexo: "Sexo", quien: "Personaje", piel: "Piel", peinado: "Peinado", pelo: "Color de pelo", cabeza: "En la cabeza", gafas: "Gafas", ropa: "Ropa", color: "Color", mano: "En la mano" };
  const COLOR = { piel: ["muy clara", "clara", "media", "morena", "oscura"], pelo: ["negro", "castaño", "miel", "rojo", "azul", "blanco"], color: ["rojo", "azul", "amarillo", "verde", "morado", "rosado", "tinta", "turquesa"] };
  const CORTE = { sexo: "cabeza", quien: "cabeza", peinado: "cabeza", cabeza: "cabeza", gafas: "cabeza", ropa: "cuerpo", mano: "" }, CARAS = ["contento", "chiste", "bravo", "extrana", "celebra", "sospecha", "drama", "dormido"];
  let parte = "quien", cara = 0, tanda = 0, propio = false;
  const SALTO = 420; // milisegundos: se alcanza a ver lo elegido antes de pasar a la siguiente categoría
  function pagina({ ver }) {
    if (!mio().hecho) guardar({}); // entrar ya lo hace suyo: puede quedarse con el de fábrica
    const abiertas = N.cien(), cerrada = (k, v) => !abiertas && Muneco.deCien(k, v) && mio().o[k] !== v;
    // Al elegir en el último grupo de una categoría se pasa sola a la siguiente, una vez por visita y nunca en la que se abrió a mano: volver a corregir algo no debe sacar a nadie de ahí.
    const quietas = new Set(); let salto = 0; parte = "quien";
    const partes = () => PARTES.filter(([id]) => !(mio().o.quien !== "persona" && id === "pelo")), grupos = (id) => PARTES.find((x) => x[0] === id)[2].filter((k) => !(mio().o.quien !== "persona" && k === "piel") && !(mio().o.ropa === "nada" && k === "color"));
    const otra = () => { const van = partes(), i = van.findIndex(([id]) => id === parte); return van[i + 1] || null; };
    const pasa = (id) => { clearTimeout(salto); parte = id; opciones("p-" + id); if (escena.getBoundingClientRect().top <= 0) scrollTo(0, 0); };
    const escena = el("div", { clase: "escena" }), menu = el("div", { clase: "menu-m", role: "group", "aria-label": "Qué cambiar" }), zona = el("div", { clase: "bloque" });
    const muestra = () => {
      const m = mio(), c = CARAS[cara % CARAS.length], fs = FRASES[c], b = el("button", { type: "button", clase: "suyo", "aria-label": "Ver otra cara", al: () => { cara++; muestra(); } }, dibujo({ ...m.o, cara: c }, "Tu muñequito"));
      escena.replaceChildren(b, globo(fs[Math.floor(cara / CARAS.length) % fs.length]), el("p", { clase: "placa", "aria-live": "polite" }, m.h ? [el("b", { clase: "han", lang: "zh" }, m.h), " " + m.p] : "Sin nombre"));
    };
    const pone = (k, v) => { const o = limpias({ ...mio().o, [k]: v }); if (k === "sexo" && deFabrica(mio().o)) o.peinado = DE_SEXO[v]; guardar({ o }); muestra(); opciones("m-" + k + "-" + v); clearTimeout(salto);
      const ks = grupos(parte), sig = otra(); if (k === ks[ks.length - 1] && sig && !quietas.has(parte)) { quietas.add(parte); salto = setTimeout(() => { if (zona.isConnected) pasa(sig[0]); }, SALTO); } };
    const grupo = (k) => {
      const o = mio().o, todas = Object.keys(P[k]).filter((v) => !(k === "ropa" && v === "nada" && o.quien === "persona")), vs = todas.filter((v) => !cerrada(k, v)), faltan = todas.length - vs.length, gota = !!COLOR[k];
      return el("section", { clase: "bloque", estilo: "gap:8px" }, el("h2", {}, TITULO[k]), el("div", { clase: gota ? "gotas" : "piezas", role: "group", "aria-label": TITULO[k] }, vs.map((v, i) => {
        const b = el("button", { type: "button", id: "m-" + k + "-" + v, "aria-pressed": String(o[k] === v), al: () => pone(k, v) }, gota ? null : dibujo({ ...o, [k]: v, ...(k === "sexo" && deFabrica(o) ? { peinado: DE_SEXO[v] } : k === "quien" ? { cabeza: "nada", gafas: "nada" } : k === "peinado" && Muneco.TAPAN.has(o.cabeza) ? { cabeza: "nada" } : {}), cara: "contento" }, " ", CORTE[k]), gota ? null : P[k][v]);
        if (gota) { b.style.background = P[k][v]; b.setAttribute("aria-label", TITULO[k] + ": " + COLOR[k][Object.keys(P[k]).indexOf(v)]); } return b;
      })), faltan ? el("div", { clase: gota ? "gotas" : "piezas" }, Object.keys(P[k]).filter((v) => cerrada(k, v)).map((v) => gota ? el("span", { clase: "bajo-llave", estilo: "background:" + P[k][v], role: "img", "aria-label": COLOR[k][Object.keys(P[k]).indexOf(v)] + ": a las " + N.CIEN + " palabras" }) : el("div", { clase: "bajo-llave" }, dibujo({ ...o, ...(k === "quien" ? { cabeza: "nada", gafas: "nada" } : {}), [k]: v, cara: "contento" }, " ", CORTE[k]), el("span", {}, P[k][v])))) : null,
        faltan ? el("p", { clase: "chico suave" }, (faltan === 1 ? "Se abre" : "Se abren") + " a las " + N.CIEN + " palabras aprendidas. Llevas " + N.aprendidas().total + ".") : null);
    };
    const llamar = (h, p) => { guardar({ h, p }); muestra(); opciones("n-" + h); };
    function nombres() {
      const m = mio(), van = NOMBRES.filter((x) => x[3] === "n" || x[3] === m.o.sexo).sort((a, b) => (a[3] === "n") - (b[3] === "n")), n = Math.ceil(van.length / 6), seis = van.slice(tanda % n * 6, tanda % n * 6 + 6);
      const h = el("input", { id: "su-nombre", lang: "zh", maxLength: 8, value: propio ? m.h : "" }), p = el("input", { id: "su-pinyin", maxLength: 40, value: propio ? m.p : "" }), msj = el("p", { clase: "chico suave", role: "status" });
      h.addEventListener("change", () => { const t = h.value.trim(); if (/^\p{Script=Han}{1,4}$/u.test(t) && !p.value.trim()) Diccionario.cargar().then(() => { if (!p.value.trim()) { const l = Diccionario.leer(t).join(" "); p.value = l[0].toUpperCase() + l.slice(1); msj.textContent = "Así se lee cada carácter en el diccionario. En un nombre puede cambiar: corrígelo si hace falta."; } }, () => {}); });
      const forma = el("form", { clase: "bloque", estilo: "gap:12px" }, el("label", {}, "Caracteres (de uno a cuatro)", h), el("label", {}, "Pinyin", p), msj, el("button", { clase: "fuerte" }, "Ponerle este nombre"));
      forma.addEventListener("submit", (ev) => { ev.preventDefault(); const t = h.value.trim(); if (!/^\p{Script=Han}{1,4}$/u.test(t)) return void (msj.textContent = "Escribe de uno a cuatro caracteres chinos."); propio = true; llamar(t, p.value.trim().slice(0, 40)); });
      return [el("section", { clase: "bloque" }, el("h2", {}, "Su nombre chino"), el("div", { clase: "nombres" }, seis.map((x) => el("button", { type: "button", id: "n-" + x[0], "aria-pressed": String(m.h === x[0]), al: () => { propio = false; llamar(x[0], x[1]); } }, el("b", { clase: "han", lang: "zh" }, x[0]), el("span", {}, x[1]), el("small", {}, x[2])))),
        el("div", { clase: "fila" }, boton("Ver otros nombres", () => { tanda++; opciones(); }), m.h ? boton("Quitar el nombre", () => { propio = false; guardar({ h: "", p: "" }); muestra(); opciones(); }, "liga") : null)),
        el("details", { open: propio }, el("summary", {}, "Escribirlo yo"), forma)];
    }
    function opciones(foco) {
      const van = partes(); if (!van.some(([id]) => id === parte)) parte = "quien";
      menu.replaceChildren(...van.map(([id, t]) => boton(t, () => { clearTimeout(salto); quietas.add(id); parte = id; opciones("p-" + id); }, "", { id: "p-" + id, "aria-pressed": String(parte === id) })));
      const sig = otra(); zona.replaceChildren(...(parte === "nombre" ? nombres() : grupos(parte).map(grupo)), ...(sig ? [el("div", { clase: "fila" }, boton("Siguiente: " + sig[1].toLowerCase(), () => pasa(sig[0]), "", { id: "p-sigue" }))] : []));
      const f = foco && document.getElementById(foco); if (f) f.focus({ preventScroll: true });
    }
    const azar = () => { clearTimeout(salto); const antes = mio(), o = { ...Muneco.azar(Math.random, abiertas), sexo: antes.o.sexo }; delete o.cara; guardar({ o }); muestra(); opciones(); };
    muestra(); opciones();
    pintar(el("div", { clase: "taller" }, escena, el("div", { clase: "cuerpo" }, el("h1", { clase: "oculto" }, "Tu muñequito"), menu, zona, el("div", { clase: "fila" }, el("button", { type: "button", clase: "fuerte", id: "a-listo", al: () => ver("hoy") }, "Listo"), boton("Sorpréndeme", azar)),
      el("p", { clase: "chico suave" }, "Si prefieres estudiar sin él, se esconde en Ajustes."))));
  }
  // El muñequito dice algo dentro de una lección o de una tarjeta. null si la persona prefiere no verlo.
  const dice = (t, cara = "contento") => visto() ? el("div", { clase: "amigo dicho" }, dibujo({ ...mio().o, cara }, "", "cabeza"), globo(t)) : null;
  return { pagina, dice, enHoy, alTerminar, animo, hoy, mio, FRASES, NOMBRES };
})();
