// Tu nombre chino: a las cien palabras aprendidas la persona arma el suyo. Apellido delante y uno o dos caracteres de nombre, cada uno con lo que quiere decir.
// No es el del muñequito (e.muneco.h). Se guarda en e.nombre = { t cuándo se cambió, h caracteres, p pinyin, no: 1 si dijo «ahora no» }.
// Lo que se escribe para buscar parecidos (el nombre de siempre) solo ordena las listas: no se guarda, no entra en las copias y no sale del dispositivo.
// Caracteres, significados y avisos los escribió Claude, sin revisión de un hablante nativo: la página lo dice.
"use strict";
const Nombre = (() => {
  const N = Nucleo;
  // Apellidos reales y frecuentes: caracter, lectura como apellido, qué quiere decir hoy (vacío: ya casi solo es apellido).
  const APELLIDOS = `王 Wáng rey|李 Lǐ ciruelo|张 Zhāng extender; hoja (de papel)|刘 Liú|陈 Chén exponer; antiguo|杨 Yáng álamo|黄 Huáng amarillo|赵 Zhào un reino antiguo|吴 Wú un reino antiguo|周 Zhōu vuelta completa; semana|徐 Xú despacio|孙 Sūn nieto|马 Mǎ caballo|朱 Zhū bermellón|胡 Hú|郭 Guō muralla exterior|何 Hé qué, cuál|高 Gāo alto|林 Lín bosque|罗 Luó red|郑 Zhèng un reino antiguo|梁 Liáng viga|谢 Xiè agradecer|宋 Sòng una dinastía|唐 Táng una dinastía|许 Xǔ permitir|韩 Hán un reino antiguo|冯 Féng|邓 Dèng|曹 Cáo|彭 Péng|曾 Zēng|萧 Xiāo|田 Tián campo de cultivo|董 Dǒng|潘 Pān|袁 Yuán|于 Yú en, desde|蒋 Jiǎng|蔡 Cài|余 Yú lo que sobra, abundancia|杜 Dù|叶 Yè hoja|程 Chéng recorrido|苏 Sū revivir|魏 Wèi un reino antiguo|吕 Lǚ|丁 Dīng|任 Rén|沈 Shěn|姚 Yáo|卢 Lú|姜 Jiāng jengibre|崔 Cuī|钟 Zhōng campana; reloj|谭 Tán|陆 Lù tierra firme|汪 Wāng agua extensa|范 Fàn modelo|金 Jīn oro|石 Shí piedra|廖 Liào|韦 Wéi|夏 Xià verano|付 Fù entregar|方 Fāng cuadrado; rumbo|白 Bái blanco|邹 Zōu|孟 Mèng|熊 Xióng oso|秦 Qín una dinastía|邱 Qiū|江 Jiāng río grande|尹 Yǐn|薛 Xuē|段 Duàn tramo|雷 Léi trueno|龙 Lóng dragón|陶 Táo cerámica|毛 Máo pelo, pluma|贺 Hè felicitar|顾 Gù mirar por alguien|龚 Gōng|邵 Shào|万 Wàn diez mil|钱 Qián dinero|武 Wǔ marcial|戴 Dài llevar puesto|莫 Mò|孔 Kǒng|向 Xiàng hacia|汤 Tāng sopa|温 Wēn tibio|康 Kāng salud|施 Shī|文 Wén letras|牛 Niú buey|葛 Gě|安 Ān paz|齐 Qí parejo|易 Yì fácil; cambio|乔 Qiáo|庞 Páng|欧 Ōu Europa|鲁 Lǔ|关 Guān paso fortificado|柯 Kē|梅 Méi ciruelo en flor|裴 Péi|包 Bāo envolver|童 Tóng niño|艾 Ài artemisa|费 Fèi|宁 Níng serenidad|倪 Ní|米 Mǐ arroz|狄 Dí|骆 Luò camello|洪 Hóng crecida del río|管 Guǎn|荣 Róng gloria|古 Gǔ antiguo|简 Jiǎn sencillo|华 Huà|季 Jì estación del año|冷 Lěng frío|常 Cháng constante|车 Chē`
    .split("|").map((x) => { const [h, p, ...es] = x.split(" "); return { h, p, es: es.join(" ") }; });
  // Caracteres para el nombre: caracter, lectura, para quién suele usarse (n cualquiera, h hombre, m mujer), sitio (1 solo primero, 2 solo último, 0 los dos), significado.
  const TEMAS = { luz: "Luz y cielo", tierra: "Naturaleza", calma: "Calma", saber: "Letras y saber", valor: "Carácter", alegria: "Alegría y suerte", camino: "Viaje", joya: "Belleza y valor" };
  const CARACTERES = {
    luz: "明 míng n0 luminoso|晨 chén n0 la mañana|曦 xī n2 primera luz|晓 xiǎo n1 amanecer|阳 yáng n2 sol|晴 qíng m0 cielo despejado|星 xīng n0 estrella|辰 chén n2 astros|光 guāng h2 luz|辉 huī h2 resplandor|月 yuè m0 luna|昕 xīn n0 alba|旭 xù h0 sol que sale|天 tiān n1 cielo|云 yún n0 nube",
    tierra: "林 lín n0 bosque|雨 yǔ n0 lluvia|雪 xuě m0 nieve|海 hǎi h0 mar|山 shān h2 montaña|川 chuān h2 río|溪 xī n2 arroyo|竹 zhú n0 bambú|松 sōng h2 pino|兰 lán m2 orquídea|莲 lián m2 loto|桐 tóng n2 paulonia, árbol de sombra|禾 hé n0 cereal|树 shù h2 árbol|江 jiāng h0 río grande|岚 lán n2 bruma de la montaña|枫 fēng n2 arce|泽 zé h0 agua que da vida|石 shí h0 piedra|鹿 lù n2 ciervo|鸣 míng n2 canto de ave|叶 yè m2 hoja",
    calma: "安 ān n0 paz|宁 níng n2 serenidad|静 jìng m0 calma|和 hé n0 armonía|平 píng h0 sereno, parejo|清 qīng n0 claro, limpio|然 rán n2 así, con naturalidad|泰 tài h0 gran tranquilidad|悠 yōu n1 sin prisa|恬 tián m0 sosiego|若 ruò n1 como, igual que|如 rú n1 como, según|水 shuǐ n2 agua",
    saber: "文 wén n0 letras, cultura|思 sī n1 pensar|言 yán n0 palabra|语 yǔ m0 lenguaje|诗 shī m0 poesía|书 shū n0 libro|墨 mò n0 tinta|知 zhī n1 saber|慧 huì m0 sabiduría|智 zhì h0 inteligencia|博 bó h0 saber amplio|学 xué n1 estudiar|哲 zhé h0 sabio|睿 ruì n0 perspicaz|琴 qín m2 cítara|子 zǐ n1 persona de letras (uso antiguo)|之 zhī n1 partícula clásica, da aire literario",
    valor: "诚 chéng n0 sinceridad|信 xìn h0 palabra cumplida|真 zhēn n0 verdadero|仁 rén h0 bondad humana|善 shàn n0 bondad|勇 yǒng h0 valentía|志 zhì h0 propósito|毅 yì h0 firmeza|恒 héng h0 constancia|立 lì h0 mantenerse en pie|德 dé h0 virtud|正 zhèng h0 recto|谦 qiān n0 humildad|维 wéi h1 sostener, unir|达 dá h0 llegar, comprender|诺 nuò n2 promesa|可 kě n1 poder; que vale la pena",
    alegria: "乐 lè n0 alegría|欣 xīn n0 alegría que brota|怡 yí m0 contento|悦 yuè n0 gozo|欢 huān n2 júbilo|笑 xiào n1 sonrisa|瑞 ruì n0 buen augurio|祥 xiáng h2 buena suerte|嘉 jiā n1 excelente, dichoso|福 fú h0 felicidad|爱 ài n0 amor|梦 mèng m0 sueño|歌 gē n2 canción|凯 kǎi h0 triunfo",
    camino: "远 yuǎn n0 lejos|行 xíng n2 andar|航 háng h2 navegar|帆 fān h2 vela|舟 zhōu n2 barca|飞 fēi h0 volar|翔 xiáng h2 planear en el aire|越 yuè h0 cruzar, superar|路 lù n2 camino|迪 dí n0 abrir camino, guiar|洛 luò n0 el río Luo|新 xīn n0 nuevo|卓 zhuó h0 que sobresale",
    joya: "雅 yǎ m0 elegante|美 měi m0 belleza|玉 yù m0 jade|琳 lín m2 jade fino|瑶 yáo m0 jade precioso|珍 zhēn m0 precioso|宝 bǎo n0 tesoro|华 huá n0 esplendor|龙 lóng h0 dragón|凤 fèng m0 fénix (suena a otra generación)|英 yīng n0 flor; persona admirable|伟 wěi h0 grande|杰 jié h0 sobresaliente|强 qiáng h2 fuerte|丽 lì m2 hermosa (suena a otra generación)|娜 nà m2 grácil; se usa en nombres traducidos|莉 lì m2 jazmín|丹 dān n0 rojo vivo|菲 fēi m0 fragante|芳 fāng m2 aroma (suena a otra generación)|佩 pèi m0 jade que se lleva colgado|灵 líng m0 espíritu despierto",
  };
  const BANCO = Object.entries(CARACTERES).flatMap(([tema, t]) => t.split("|").map((x) => { const [, h, p, de, en, es] = x.match(/^(\S+) (\S+) ([nhm])([012]) (.+)$/); return { h, p, de, en: +en, es, tema }; }));
  const porH = new Map(BANCO.map((x) => [x.h, x]));

  // ---------- Que suene parecido ----------
  // De cómo se escribe en español a con qué consonantes del pinyin se parece, en orden. Es una aproximación por letras, no por fonética.
  const PRIMERA = [[/^(ch)/, ["ch", "q", "zh"]], [/^(ll|y)/, ["y", "j"]], [/^(gu[ao]|hu[aeio])/, ["w", "g", "h"]], [/^(j|g[ei])/, ["h", "x"]], [/^(qu|c[aourl]|k)/, ["k", "g"]], [/^(s|z|c[ei])/, ["s", "x", "sh"]], [/^(rr?)/, ["l", "r"]], [/^[vb]/, ["b", "w"]], [/^p/, ["p", "b"]], [/^t/, ["t", "d"]], [/^d/, ["d", "t"]], [/^g/, ["g", "k"]], [/^n|^ñ/, ["n"]], [/^m/, ["m"]], [/^l/, ["l"]], [/^f/, ["f"]], [/^w/, ["w"]], [/^x/, ["x", "h"]], [/^h?i/, ["y"]], [/^h?u/, ["w", "y"]], [/^h?[aeo]/, [""]]];
  const llano = (t) => t.normalize("NFD").replace(/[\u0300-\u0302\u0304-\u036f]/g, "").toLowerCase().replace(/[^a-zñ\u0303]/g, "");
  function parecido(escrito, pinyin) {
    const t = llano(escrito); if (!t) return 0; const r = PRIMERA.find(([re]) => re.test(t)); if (!r) return 0;
    const { i, f } = Pinyin.partes(Pinyin.silaba(pinyin).letras), en = r[1].indexOf(i); if (en < 0) return 0;
    const nucleo = f.replace(/^[iuü](?=[aeo])/, ""), v = (t.replace(/^(ch|ll|qu|gu(?=[ei])|[^aeiou])+/, "") || t).replace(/^[iu](?=[aeo])/, "");
    return 10 - en * 3 + (nucleo[0] === v[0] ? 4 : 0) + (/^[aeiou]n/.test(v) && /n/.test(nucleo) ? 2 : 0) + (/^[aeiou][^n]/.test(v) && !/n/.test(nucleo) ? 1 : 0);
  }
  const porParecido = (xs, escrito) => llano(escrito) ? xs.map((x) => [parecido(escrito, x.p), x]).sort((a, b) => b[0] - a[0]).filter(([n], i) => n || i < 12).map((x) => x[1]) : xs;

  // ---------- Avisos ----------
  // Lo que un oído chino notaría. Sin tono: basta con que se acerque.
  const FEAS = { siwang: "muerte", sile: "se murió", shiti: "cadáver", baichi: "idiota", shagua: "tonto", bendan: "tonto", feiwu: "inútil", laji: "basura", pianzi: "estafador", xiaotou: "ladrón", zuiren: "criminal", fanren: "criminal", liumang: "gamberro", biantai: "pervertido", yangwei: "impotencia", shibai: "fracaso", mafan: "molestia", wangba: "un insulto", hutu: "atontado", kelian: "digno de lástima", daomei: "mala suerte", pigu: "trasero", duzi: "barriga", feizhu: "cerdo gordo", zhutou: "cabeza de cerdo", wuneng: "incapaz", wuzhi: "ignorante", wuli: "sin fuerza o sin educación", wuliao: "aburrido", shengbing: "enfermarse", youbing: "enfermo", tufei: "bandido", bense: "torpe", hanjian: "traidor", jinü: "prostituta", yaojing: "demonio", choulou: "feo", fengzi: "loco", shaizi: "dado", tuzi: "conejo", yazi: "pato" };
  const junto = (p) => p.toLowerCase().replace(/[\s'’]/g, "");
  function avisos(ap, cs) {
    const xs = [ap, ...cs].filter(Boolean), out = [], h = xs.map((x) => x.h).join(""), t = xs.map((x) => Pinyin.silaba(x.p).tono), ls = xs.map((x) => Pinyin.partes(Pinyin.silaba(x.p).letras));
    if (!ap || !cs.length) return out;
    if (new Set([...h]).size < xs.length) out.push("El mismo carácter sale dos veces.");
    if (xs.length === 3 && t.every((x) => x === t[0])) out.push("Los tres van en tono " + t[0] + (t[0] === 3 ? ": es la cadena más difícil de decir." : ": suena plano. Cambiar uno ayuda.")); else if (xs.length === 2 && t[0] === 3 && t[1] === 3) out.push("Dos terceros tonos seguidos: el primero se dice como tono 2.");
    if (xs.length === 3 && ls[0].i && ls.every((x) => x.i === ls[0].i)) out.push("Las tres sílabas empiezan por " + ls[0].i + ": parece un trabalenguas.");
    if (xs.length === 3 && ls.every((x) => x.f === ls[0].f)) out.push("Las tres sílabas riman.");
    if (ap.h === "吴") out.push("Ojo: 吴 suena igual que 无, «sin». Con un nombre como 德, «virtud», se oye «sin virtud».");
    if (ap.h === "梅") out.push("Ojo: 梅 suena igual que 没, «no tiene». Con un nombre como 福, «felicidad», se oye «no tiene felicidad».");
    const es = (f) => f.es || f.en + " (en inglés)", mira = (ys, cual) => {
      const p = ys.map((x) => x.p), l = p.map((x) => Pinyin.silaba(x).letras).join(""), z = ys.map((x) => x.h).join(""); if (Object.hasOwn(FEAS, l)) return void out.push("Se parece a " + l + ", «" + FEAS[l] + "». Mejor cámbialo.");
      if (ys.length < 2) return; const ya = Diccionario.lecturas(z)[0]; if (ya) return void out.push(z + " ya es una palabra: «" + es(ya) + "». " + (cual ? "Hay nombres así, pero se nota." : "Con apellido y nombre se nota mucho."));
      const son = Diccionario.filas.find((f) => [...f.h].length === ys.length && junto(f.p) === junto(p.join(""))); if (son) out.push(z + " suena igual que " + son.h + ", «" + es(son) + "».");
    };
    if (cs.length === 2) mira(cs, true); mira(xs, false); if (xs.length === 3) mira(xs.slice(0, 2), true);
    return [...new Set(out)];
  }
  const mayus = (p) => p[0].toUpperCase() + p.slice(1);
  // 安宁 → Ānníng; 子安 → Zǐ'ān: el apóstrofo separa cuando la segunda sílaba empieza por vocal.
  const escrito = (ap, cs) => [ap && ap.p, cs.length ? mayus(cs.map((x, i) => (i && /^[aāáǎàoōóǒòeēéěè]/.test(x.p) ? "'" : "") + x.p).join("")) : ""].filter(Boolean).join(" ");

  // ---------- Estado ----------
  const mio = () => { const n = N.e.nombre; return n && n.h ? n : null; };
  const guardar = (x) => { N.e.nombre = { h: "", p: "", ...N.e.nombre, ...x, t: Date.now() }; N.guardar({}); };
  // Los caracteres guardados se vuelven a buscar en las listas; lo escrito a mano se queda como está.
  function piezas(n) {
    if (!n) return null; const cs = [...n.h], ap = APELLIDOS.find((x) => x.h === cs[0]), gs = cs.slice(1).map((c) => porH.get(c)); return ap && gs.length && gs.length < 3 && gs.every(Boolean) && escrito(ap, gs) === n.p ? { ap, cs: gs } : null;
  }
  // Suena sílaba por sílaba, con las grabaciones que ya trae la app: ningún nombre está grabado entero.
  const sonable = (xs) => xs.length > 0 && xs.every((x) => Voz.tiene(x.h, x.p.toLowerCase()));
  let turno = 0, dicho = "";
  // Volver a oír el mismo nombre no cambia de voz.
  async function oir(xs) { const mia = ++turno, cual = xs.map((x) => x.h + x.p).join(); if (cual !== dicho) { dicho = cual; Voz.intento(xs.map((x) => ({ h: x.h, p: x.p.toLowerCase() }))); } for (const x of xs) { await Voz.decir(x.h, x.p.toLowerCase()).catch(() => false); await new Promise((si) => setTimeout(si, Math.max(250, Voz.queda() + 60))); if (mia !== turno) return; } }

  // ---------- La página ----------
  let ap = null, cs = [], tema = "luz", paso = 0, dice = { a: "", n: "" }, quien = "";
  function pagina({ ver }) {
    if (!N.cien()) return cerrada(ver);
    const n = mio(), ya = piezas(n); if (ya && !ap) { ap = ya.ap; cs = ya.cs; paso = 2; }
    const g = Amigo.mio().o.sexo; if (!quien) quien = g; if (n && n.no) guardar({ no: 0 });
    const cab = el("div", { clase: "sello", "aria-live": "polite" }), menu = el("div", { clase: "menu-m", role: "group", "aria-label": "Pasos" }), zona = el("div", { clase: "bloque", estilo: "gap:16px" });
    const cabeza = () => {
      const xs = [ap, ...cs], hueco = (x, t) => el("span", { clase: x ? "" : "falta" }, el("b", { clase: "han", lang: "zh" }, x ? x.h : "？"), el("small", {}, x ? x.p.toLowerCase() : t));
      cab.replaceChildren(el("div", { clase: "casas" }, hueco(ap, "apellido"), hueco(cs[0], "nombre"), cs[0] ? hueco(cs[1], cs.length > 1 ? "" : "si quieres") : null),
        el("p", {}, ap && cs.length ? el("b", {}, escrito(ap, cs)) : paso === 0 ? "En chino el apellido va delante." : "Elige uno o dos caracteres.", ap && cs.length ? " · " + cs.map((x) => x.es.split(/[;,(]/)[0].trim()).join(" + ") : null));
    };
    const pasos = [["apellido", "1. Apellido"], ["dado", "2. Nombre"], ["fin", "3. Tu nombre"]];
    const ir = (i) => { paso = i; dibuja("paso-" + pasos[i][0]); scrollTo(0, 0); };
    const buscador = (k, etiqueta, pista) => { const c = el("input", { id: "parece-" + k, value: dice[k], autocomplete: "off", spellcheck: false, placeholder: pista, maxLength: 30 }); c.addEventListener("input", () => { dice[k] = c.value; lista(); }); return el("label", {}, etiqueta, c); };
    const caja = el("div", { clase: "bloque", estilo: "gap:12px" });
    const ficha1 = (x, puesto, al, id) => el("button", { type: "button", id, "aria-pressed": String(puesto), al }, el("b", { clase: "han", lang: "zh" }, x.h), el("span", {}, x.p), el("small", {}, x.es || "hoy solo es apellido"));
    function lista(foco) {
      if (paso === 0) { const xs = porParecido(APELLIDOS, dice.a), corta = llano(dice.a) ? xs.slice(0, 12) : xs; caja.replaceChildren(el("div", { clase: "nombres sueltos" }, corta.map((x) => ficha1(x, ap === x, () => { ap = x; cabeza(); if (cs.length) lista("a-" + x.h); else ir(1); }, "a-" + x.h)))); }
      else {
        const sirve = (x) => (x.de === "n" || quien === "n" || x.de === quien), vale = (x) => cs.includes(x) || (cs.length === 0 ? true : cs.length === 1 ? x.en !== 1 && cs[0].en !== 2 : false);
        const van = llano(dice.n) ? porParecido(BANCO.filter(sirve), dice.n).slice(0, 18) : BANCO.filter((x) => sirve(x) && x.tema === tema);
        caja.replaceChildren(llano(dice.n) ? "" : el("div", { clase: "menu-m chicos", role: "group", "aria-label": "Tema" }, Object.entries(TEMAS).map(([k, t]) => boton(t, () => { tema = k; lista("tema-" + k); }, "", { id: "tema-" + k, "aria-pressed": String(tema === k) }))),
          el("p", { clase: "suave", role: "status" }, cs.length === 0 ? "Toca el primer carácter." : cs.length === 1 ? (cs[0].en === 2 ? cs[0].h + " va al final: tócalo otra vez para quitarlo y pon otro delante, o déjalo solo." : cs[0].en === 1 ? cs[0].h + " pide compañía: elige el segundo." : "Puedes dejarlo así o tocar un segundo carácter.") : "Toca uno de los dos para quitarlo."),
          el("div", { clase: "nombres sueltos" }, van.map((x) => { const b = ficha1(x, cs.includes(x), () => { cs = cs.includes(x) ? cs.filter((y) => y !== x) : [...cs, x]; cabeza(); lista("c-" + x.h); }, "c-" + x.h); b.disabled = !vale(x); return b; })),
          el("div", { clase: "fila" }, boton("Ver mi nombre", () => ir(2), "fuerte", { id: "a-fin", disabled: !cs.length || (cs.length === 1 && cs[0].en === 1) }), boton("Sorpréndeme", () => { const xs = BANCO.filter((x) => sirve(x)), uno = xs.filter((x) => x.en !== 2), dos = xs.filter((x) => x.en !== 1); for (let i = 0; i < 40; i++) { cs = [uno[Math.floor(Math.random() * uno.length)], dos[Math.floor(Math.random() * dos.length)]]; if (cs[0] !== cs[1] && cs[0].tema !== cs[1].tema && !avisos(ap, cs).length) break; } cabeza(); lista("sorpresa"); }, "", { id: "sorpresa" }), cs.length ? boton("Quitar", () => { cs = []; cabeza(); lista(); }, "liga") : null));
      }
      const f = foco && document.getElementById(foco); if (f) f.focus({ preventScroll: true });
    }
    function dibuja(foco) {
      cabeza(); if (paso === 1 && !ap) paso = 0; if (paso === 2 && !(ap && cs.length)) paso = ap ? 1 : 0;
      menu.replaceChildren(...pasos.map(([id, t], i) => boton(t, () => ir(i), "", { id: "paso-" + id, "aria-pressed": String(paso === i), disabled: (i > 0 && !ap) || (i > 1 && !cs.length) })));
      if (paso === 0) { zona.replaceChildren(el("p", {}, "Elige uno que se parezca al tuyo o cuyo significado te guste."), buscador("a", "Tu apellido, para buscar parecidos (si quieres)", "Escríbelo aquí"), el("p", { clase: "chico suave" }, "Lo que escribas solo ordena la lista: no se guarda ni se envía."), caja); lista(); }
      else if (paso === 1) {
        const s = el("select", { id: "n-quien" }, [["n", "De cualquiera"], ["h", "Más usados por hombres"], ["m", "Más usados por mujeres"]].map(([v, t]) => el("option", { value: v, selected: quien === v }, t))); s.addEventListener("change", () => { quien = s.value; lista(); });
        zona.replaceChildren(el("p", {}, "Uno o dos caracteres. No se traduce tu nombre: se eligen por lo que quieren decir y por cómo suenan juntos."), el("div", { clase: "dos", estilo: "gap:14px" }, buscador("n", "Tu nombre, para buscar parecidos (si quieres)", "Escríbelo aquí"), el("label", {}, "Qué caracteres mostrar", s)), caja); lista();
      } else final();
      const f = foco && document.getElementById(foco); if (f) f.focus({ preventScroll: true });
    }
    function final() {
      const xs = [ap, ...cs], h = xs.map((x) => x.h).join(""), p = escrito(ap, cs), es = mio() && mio().h === h && mio().p === p, avisa = el("div", { clase: "bloque", estilo: "gap:8px" }), trazo = el("div", { clase: "calco" });
      const pinta = () => { const a = avisos(ap, cs); avisa.replaceChildren(...(a.length ? [el("h2", {}, "Antes de quedarte con él"), ...a.map((t) => el("p", {}, t))] : [el("p", { clase: "suave" }, "No encontré palabras feas ni choques de tono.")])); };
      avisa.replaceChildren(el("p", { clase: "suave" }, "Mirando si suena a otra cosa…")); Diccionario.cargar().then(pinta, () => avisa.replaceChildren(el("p", {}, "No se abrió el diccionario: no pude comprobar si suena a otra cosa.")));
      const queda = boton(es ? "Este es tu nombre" : mio() ? "Cambiar a este" : "Este es mi nombre", () => { guardar({ h, p }); avisar(""); dibuja(); }, es ? "" : "fuerte", { id: "a-nombre", disabled: es });
      zona.replaceChildren(el("dl", { clase: "partes-n" }, xs.flatMap((x, i) => [el("dt", {}, el("b", { clase: "han", lang: "zh" }, x.h), " " + x.p.toLowerCase()), el("dd", {}, (i ? "" : "Apellido. ") + (x.es ? mayus(x.es) + "." : "Hoy solo es apellido."))])),
        avisa, el("div", { clase: "fila" }, queda, sonable(xs) ? boton("Oírlo", () => oir(xs)) : null, xs.some((x) => Trazos.tiene(x.h)) ? boton("Escribirlo con el dedo", () => calcar(trazo, xs)) : null), trazo,
        es ? el("section", { clase: "bloque" }, el("h2", {}, "Para presentarte"), el("p", { clase: "presenta", lang: "zh" }, "我叫" + h + "。"), el("p", {}, "Wǒ jiào " + p + ". Me llamo " + p + "."), el("div", { clase: "fila" }, boton("Volver a Hoy", () => ver("hoy")), boton("Vestir al muñequito con lo nuevo", () => ver("muneco")))) : null,
        el("p", { clase: "chico suave" }, (sonable(xs) ? "Se oye sílaba por sílaba, porque ningún nombre está grabado entero. " : "Alguna de estas sílabas todavía no tiene grabación, así que no puedo hacerlo sonar. ") + "Los significados y los avisos los escribió Claude y no los ha revisado un hablante nativo: antes de usarlo en China, pregúntale a tu profesor o a un amigo chino cómo les suena."));
    }
    async function calcar(caja, xs) {
      const vive = () => caja.isConnected, estado = el("p", { clase: "rotulo", role: "status" });
      try { for (const x of xs.filter((y) => Trazos.tiene(y.h))) {
        const l = el("div", { clase: "lienzo" }); caja.replaceChildren(l, estado); caja.scrollIntoView({ block: "center" }); estado.textContent = x.h + ": mira el orden de los trazos"; await Trazos.datos(x.h); if (!vive()) return;
        const z = Trazos.crear(l, x.h, { showCharacter: false, showOutline: true }); await z.animateCharacter(); if (!vive()) return; await z.hideCharacter(); if (!vive()) return;
        estado.textContent = "Ahora cálcalo"; await new Promise((si) => z.quiz({ leniency: 1.3, showHintAfterMisses: 2, onComplete: si })); if (!vive()) return; await new Promise((si) => setTimeout(si, 500)); if (!vive()) return;
      } caja.replaceChildren(el("p", { clase: "veredicto si", role: "status" }, "Así se escribe tu nombre")); } catch (x) { caja.replaceChildren(el("p", {}, "No cargaron los trazos.")); }
    }
    pintar(el("div", { clase: "cuerpo nombre" }, el("h1", {}, "Tu nombre chino"), cab, menu, zona)); dibuja();
  }
  function cerrada(ver) {
    const n = N.aprendidas().total;
    pintar(el("div", { clase: "cuerpo nombre" }, el("h1", {}, "Tu nombre chino"), el("p", {}, "Se arma al llegar a " + N.CIEN + " palabras aprendidas. Llevas " + n + "."), avance(n),
      el("p", { clase: "suave" }, "Ese día se abren también piezas nuevas para tu muñequito."), el("p", { clase: "chico suave" }, "Una palabra cuenta cuando la aciertas en un día distinto al que la viste."), el("div", { clase: "fila" }, boton("Volver a Hoy", () => ver("hoy"), "fuerte"))));
  }
  const avance = (n) => el("div", { clase: "barra meta", role: "progressbar", "aria-label": "Palabras aprendidas", "aria-valuemax": N.CIEN, "aria-valuenow": Math.min(n, N.CIEN) }, el("i", { estilo: "width:" + Math.min(100, n / N.CIEN * 100) + "%" }));

  // ---------- Dónde se ofrece ----------
  const texto = () => "Ya aprendiste " + N.CIEN + " palabras. Arma tu nombre chino: apellido, nombre y lo que quiere decir cada carácter.";
  function enHoy(ver) {
    if (!N.cien() || mio()) return null; const n = N.e.nombre; if (n && n.no) return null;
    return el("section", { clase: "bloque", id: "h-nombre" }, el("h2", {}, "Tu nombre chino"), el("p", {}, texto()), el("div", { clase: "fila" }, boton("Armar mi nombre", () => ver("nombre"), "fuerte"), boton("Ahora no", () => { guardar({ no: 1 }); ver("hoy"); avisar("Queda en Ajustes, por si cambias de idea."); })));
  }
  // Al terminar un bloque, una sola vez.
  function alTerminar() {
    if (N.e.nombre || !N.cien()) return null; guardar({});
    return el("section", { clase: "bloque invita", id: "f-nombre" }, el("p", {}, texto() + " También se abrieron piezas nuevas para tu muñequito."), boton("Armar mi nombre", () => Paginas.ver("nombre")));
  }
  const enAjustes = (ver) => { const n = mio(), k = N.cien(); return [el("h2", { estilo: "margin-top:10px" }, "Tu nombre chino"), n ? el("p", {}, el("b", { clase: "han", lang: "zh", estilo: "font-size:26px" }, n.h), " " + n.p) : el("p", { clase: "suave" }, k ? "Todavía no lo armas." : "Se arma a las " + N.CIEN + " palabras aprendidas. Llevas " + N.aprendidas().total + "."), el("div", { clase: "fila" }, boton(n ? "Verlo o cambiarlo" : k ? "Armarlo" : "Ver cómo se consigue", () => ver("nombre")), n ? boton("Quitarlo", () => { guardar({ h: "", p: "", no: 1 }); ap = null; cs = []; paso = 0; ver("ajustes"); }, "liga") : null)]; };
  // En la portada de Hoy, junto al muñequito.
  const placa = (ver) => { const n = mio(); return n ? el("button", { type: "button", clase: "mi-nombre", "aria-label": "Tu nombre chino: " + n.h + " " + n.p, al: () => ver("nombre") }, el("small", {}, "Tu nombre"), el("b", { clase: "han", lang: "zh" }, n.h), " " + n.p) : null; };
  return { pagina, enHoy, placa, alTerminar, enAjustes, mio, avance, avisos, escrito, parecido, porParecido, APELLIDOS, BANCO, porH };
})();
