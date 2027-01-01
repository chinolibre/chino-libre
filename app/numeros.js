// Números, precios y horas: oír una frase y escribir la cifra. Sin DOM. Datos en datos/numeros.js (NUMEROS), generado por gen/construir-numeros.js.
const Numeros = (() => {
  const azar = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const USA = { 1: "一 二 两 三 四 五 六 七 八 九 十 点 半 分钟 这个", 2: "零 百 号 几", 3: "千 月 公里" };
  const crudo = (id) => /^n~\d+$/.test(id) ? NUMEROS.practica[+id.slice(2)] : /^numexamen\d+$/.test(id) ? NUMEROS.examen[+id.slice(9)] : null;
  function repetir(id) {
    const x = crudo(id); if (!x) return null;
    return { id, nivel: x.nivel, tipo: x.tipo, voz: x.voz, audio: "num:" + x.id, dura: x.dura, situacion: x.situacion, pide: { ...x.pide }, hanzi: x.hanzi, pinyin: x.pinyin, es: x.es, respuesta: x.acepta[0] };
  }
  // evita: ids recientes. Si ya no queda ninguna sin oír en ese nivel, vuelve la que hace más tiempo salió (evita va de la más vieja a la más nueva).
  function generar({ nivel = 1, semilla = Math.floor(Math.random() * 2 ** 31), tipo = null, evita = [] } = {}) {
    const van = NUMEROS.practica.map((x, i) => ({ x, id: "n~" + i })).filter(({ x }) => x.nivel === nivel && (!tipo || x.tipo === tipo)); if (!van.length) return null;
    const ya = new Map(evita.map((id, i) => [id, i])), libres = van.filter((v) => !ya.has(v.id)), r = azar(semilla);
    if (!libres.length) return repetir(van.sort((a, b) => ya.get(a.id) - ya.get(b.id))[0].id);
    const tipos = [...new Set(libres.map((v) => v.x.tipo))], t = tipos[Math.floor(r() * tipos.length)], a = libres.filter((v) => v.x.tipo === t);
    return repetir(a[Math.floor(r() * a.length)].id);
  }
  // Deja lo escrito como en los datos: 12,50 → 12.5; 08:05 → 8:05; 830 → 8:30; 09/07 → 9/7.
  function limpia(clase, s) {
    s = String(s).trim().replace(/\s+/g, "");
    if (clase === "hora") { const m = s.match(/^(\d{1,2})[:.,h]?(\d{2})?$/); return m ? (m[1] === "24" ? 0 : +m[1]) + ":" + (m[2] || "00") : s; }
    if (clase === "fecha") { const m = s.match(/^(\d{1,2})[/\-.](\d{1,2})$/); if (!m) return s; const [a, b] = [+m[1], +m[2]]; return b > 12 && a <= 12 ? b + "/" + a : a + "/" + b; } // 9/24 solo puede ser el 24 de septiembre
    if (clase === "cifras") return s.replace(/\D/g, "");
    if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(s)) s = s.replace(/[.,]/, ""); // 4,751 y 4.751 son miles: ningún precio lleva tres decimales
    s = s.replace(",", "."); return /^\d+(\.\d+)?$/.test(s) ? String(+s) : s;
  }
  function corrige(id, escrito) {
    const x = crudo(id); if (!x) return null;
    const c = x.pide.clase, s = limpia(c, escrito); if (x.acepta.includes(s)) return { bien: true, falla: null };
    const m = c === "hora" && s.match(/^(\d+):(\d+)$/), claves = m ? [s, ((+m[1] + 11) % 12 + 1) + ":" + m[2]] : [s], t = claves.map((k) => x.trampas[k]).find(Boolean);
    if (t) return { bien: false, falla: { clave: "num:" + t[0], es: t[1] } };
    // La hora está bien y falló el momento del día.
    if (m && +m[2] < 60 && +m[1] < 24 && x.acepta.some((a) => { const [h, n] = a.split(":"); return n === m[2] && (+h - +m[1]) % 12 === 0; })) return { bien: false, falla: { clave: "num:franja", es: "La hora es esa, pero no el momento del día: 早上 y 上午 son la mañana, 下午 la tarde y 晚上 la noche." } };
    return { bien: false, falla: null };
  }
  // ¿Se puede calificar sin esperar a «Comprobar»? «si»: lo escrito ya es una respuesta buena. «no»: tiene tantas cifras como la más larga de las buenas y no lo es.
  // «falta»: puede que siga escribiendo. Un cero delante (08:30) no cuenta como cifra de más.
  function basta(id, escrito) {
    const x = crudo(id); if (!x || !/\d/.test(escrito)) return "falta";
    if (/[.,:/]$/.test(escrito)) return "falta";
    if (x.acepta.includes(limpia(x.pide.clase, escrito))) return "si";
    const cifras = (s) => s.replace(/\D/g, "").length, tope = Math.max(...x.acepta.map(cifras)) + (x.pide.clase === "hora" || x.pide.clase === "fecha" ? (escrito.match(/(^|[/:])0\d/g) || []).length : 0);
    return cifras(escrito) >= tope ? "no" : "falta";
  }
  const examen = (n) => repetir("numexamen" + n);
  // Palabras del mazo que conviene haber oído para abrir el nivel, como «hanzi|pinyin».
  const usa = (nivel, orden = typeof ORDEN_FILA === "undefined" ? [] : ORDEN_FILA) => [1, 2, 3].filter((n) => n <= nivel).flatMap((n) => USA[n].split(" ")).map((h) => orden.find((k) => k.split("|")[0] === h)).filter(Boolean);
  const tieneVoz = (indice) => NUMEROS.practica.every((x) => indice["num:" + x.id]);
  const cuantas = (nivel) => NUMEROS.practica.filter((x) => !nivel || x.nivel === nivel).length;
  return { generar, repetir, corrige, basta, examen, cuantasExamen: () => NUMEROS.examen.length, usa, tieneVoz, cuantas };
})();
