// Escribir por partes: la pregunta «¿qué partes lleva?» y las pistas. Aquí las reglas; la pantalla la dibuja practica.js.
// La pregunta:
// Sale solo cuando lo que se escriba después no mide la memoria: la primera vez, recién calcado, y en la vuelta del mismo día de uno que se falló.
// En un repaso de verdad se escribe primero y sin ella: decir las partes ya es media respuesta, y el calendario creería que se recordó entero.
// Así se retira sola en cuanto se escribe sin fallarlo, y vuelve si se olvida. No guarda nada en el progreso.
"use strict";
const Partes = (() => {
  const TOTAL = 6, MAXIMO = 4; // opciones a la vista; con más de cuatro partes distintas no se pregunta
  // La misma pieza escrita de otra forma: ofrecerla como error sería una trampa.
  const IGUALES = ["心忄⺗", "水氵", "手扌", "人亻", "言讠", "玉王", "金钅", "食饣", "衣衤", "示礻", "火灬", "刀刂", "犬犭", "竹⺮", "糸纟", "肉⺼月", "爪爫", "网罒", "卩㔾", "口囗", "小⺌", "攵攴", "彐⺕"];
  // Piezas distintas que se confunden al escribir: son los errores que más enseñan. 口 y 囗, o 已 y 巳, no van: en un botón se ven iguales.
  const PARECIDAS = ["亻彳", "氵冫", "日目白", "土士工", "广厂疒", "宀冖穴", "礻衤", "木禾米", "大犬天夫", "贝见页", "力刀", "攵夂又", "己已", "王主", "牛午", "阝卩", "辶廴走", "讠纟", "艹⺮", "忄扌", "田由甲", "千干", "小少", "子了", "女母", "车东", "隹佳", "戈弋", "马鸟", "钅饣", "尸户"];
  // Un trazo o dos sueltos se ven dentro de casi cualquier pieza: nunca se ofrecen como error.
  const MINIMAS = new Set([..."一丨丶丿乚亅乙丷亠八十二乂"]);
  let datos = null, carga = null, comunes = null;
  const cargar = () => carga || (carga = Promise.all([Componentes.cargar(), fetch("datos/partes.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })]).then(([, d]) => { datos = d; }).catch((x) => { carga = null; throw x; }));

  const de = (c) => { const l = Componentes.lineas(c)[0]; return l ? l : null; };
  const nombre = (c, p) => datos ? (datos.otros[c] || {})[p] || datos.nombres[p] || null : null;
  // Todo lo que de verdad hay dentro, también las partes de las partes.
  function dentro(c, van = new Set()) { const l = de(c); if (l) for (const p of l.partes) if (!van.has(p)) { van.add(p); dentro(p, van); } return van; }
  const grupo = (lista, p) => lista.filter((g) => g.includes(p)).flatMap((g) => [...g]).filter((y) => y !== p);
  function mezclar(xs, azar) { const y = [...xs]; for (let i = y.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [y[i], y[j]] = [y[j], y[i]]; } return y; }
  // Las piezas que más se repiten en los caracteres del mazo.
  function frecuentes() {
    if (comunes) return comunes;
    const n = new Map(); for (const c of new Set(Object.values(Nucleo.e.palabras).flatMap((w) => [...w.h]))) { const l = de(c); if (l) for (const p of new Set(l.partes)) n.set(p, (n.get(p) || 0) + 1); }
    return (comunes = [...n].sort((a, b) => b[1] - a[1]).slice(0, 60).map((x) => x[0]));
  }

  // null: no se parte en dos o más piezas distintas, alguna no tiene nombre o no hay datos. Entonces se escribe sin pregunta.
  function pregunta(c, azar = Math.random) {
    const l = datos && de(c); if (!l) return null;
    const van = [...new Set(l.partes)]; if (van.length < 2 || van.length > MAXIMO || van.some((p) => !nombre(c, p))) return null;
    const hay = dentro(c), fuera = new Set([c, ...hay, ...MINIMAS, ...van.flatMap((p) => grupo(IGUALES, p))]), otras = [];
    const poner = (xs, tope) => { for (const p of xs) { if (otras.length >= tope) return; if (fuera.has(p) || !datos.nombres[p] || van.some((v) => dentro(p).has(v))) continue; otras.push(p); fuera.add(p); for (const y of grupo(IGUALES, p)) fuera.add(y); } };
    const caben = TOTAL - van.length;
    poner(mezclar(van.flatMap((p) => grupo(PARECIDAS, p)), azar), Math.min(2, caben));
    // Luego, piezas de lo que ya escribe: reconocerlas no basta para descartarlas.
    poner(mezclar([...new Set(Object.keys(Nucleo.e.cartas).filter((k) => k[0] === "c").flatMap((k) => { const y = de(k.slice(2)); return y ? y.partes : []; }))], azar), Math.min(caben, otras.length + 2));
    poner(mezclar(frecuentes(), azar), caben);
    const papel = (p) => p === l.sem ? "sentido" : p === l.fon ? "sonido" : null;
    return { c, n: van.length, partes: van.map((h) => ({ h, nombre: nombre(c, h), papel: papel(h) })),
      opciones: mezclar([...van.map((h) => ({ h, nombre: nombre(c, h), va: true })), ...otras.map((h) => ({ h, nombre: datos.nombres[h], va: false }))], azar) };
  }
  // x: la tarjeta de carácter que va a salir. Se mira antes de calificarla.
  const toca = (x) => !!datos && x.dim === "c" && (!Nucleo.e.cartas[x.k] || !!x.cierre);
  function juzgar(q, elegidas) {
    const van = new Set(q.partes.map((p) => p.h)), e = new Set(elegidas);
    const faltan = [...van].filter((p) => !e.has(p)), sobran = [...e].filter((p) => !van.has(p));
    return { ok: !faltan.length && !sobran.length, faltan, sobran };
  }
  // Para el diario. No cambia la nota ni el calendario.
  const senal = (q, elegidas, segundos) => { const r = juzgar(q, elegidas); return { pa: [r.ok ? 1 : 0, +(+segundos).toFixed(1), r.sobran.join("")] }; };

  // ---------- Pistas al escribir ----------
  // Decidido por el autor (30 de diciembre): una pista vale «Costó»; dos o más, fallo. Una pista es una parte del carácter enseñada entera, con todos sus trazos;
  // en el que no se parte, cada trazo. Enseñarlos todos es fallo aunque fueran uno.
  const FIRME = 21, PRONTO = 2, TARDE = 3; // días de memoria; fallos en un trazo antes de ayudar. Con uno solo, el dedo que resbala contaba como olvido
  // De qué parte es cada trazo: [0, 0, 1, 1, 1], o null si el carácter se enseña entero.
  function deTrazo(c) { const t = datos && datos.trazos[c]; return !t ? null : t[0] === ":" ? [...t.slice(1)].map((n) => parseInt(n, 36)) : [...t].flatMap((n, i) => Array(parseInt(n, 36)).fill(i)); }
  // La ayuda se retira con el dominio: a los 2 fallos, a los 3 si ya es firme, y ninguna sola (0) si está aprendido: ahí solo la que se pida.
  function tras(x) { const k = Nucleo.e.cartas[x.k]; return !k || x.cierre || k.v || k.q || k.s < FIRME ? PRONTO : k.s < Nucleo.e.ajustes.dominio ? TARDE : 0; }
  // La cuenta de una tarjeta. dar(trazo) devuelve los trazos que hay que enseñar; la misma parte no se cobra dos veces.
  function pistas(x, trazos) {
    const mapa = deTrazo(x.c), va = mapa && mapa.length === trazos ? mapa : [...Array(trazos).keys()], total = new Set(va).size, dadas = new Set(); let pedidas = 0;
    return {
      tras: tras(x), total, get gastadas() { return dadas.size; },
      dar(trazo, pedida = false) { const p = va[trazo]; if (!dadas.has(p)) { dadas.add(p); if (pedida) pedidas++; } return va.flatMap((y, i) => y === p && i >= trazo ? [i] : []); },
      // Sin pistas, la nota de siempre: «Bien», o «Costó» si hizo falta corregir muchos trazos.
      nota: (errores) => dadas.size >= 2 || dadas.size >= total ? 1 : dadas.size || errores > 1 + trazos / 6 ? 2 : 3,
      senal: () => ({ ps: [dadas.size, pedidas, total] }),
    };
  }
  return { cargar, pregunta, toca, juzgar, senal, nombre, deTrazo, pistas };
})();
