"use strict";
// Diario de intentos: todo lo que se sabe de cada respuesta, para aprender después qué hace difícil un intento. No decide nada: solo guarda.
// Vive en su propia base (IndexedDB) y no se lee al abrir, así que puede crecer sin frenar la página. El registro del progreso sigue siendo el que mueve el calendario.
// Nada de la voz: del juez solo entra qué sonidos salieron bien o mal. Ni audio ni la altura medida.
//
// Una fila: [cuándo, tarjeta, nota, segundos en total, probabilidad prevista en %, clase, duración de la memoria antes (días), dificultad antes, días desde el último repaso, señales]
//   nota: 0 falló la habilidad de pronunciar, 1 fallé, 2 costó, 3 bien, 4 fácil. clase: «n» primer intento, «r» repaso, «a» repaso adelantado, «q» en duda o declarado, «z» repetición del mismo día.
//   señales, solo las que haya:
//     r  segundos hasta responder              i  intentos antes de ver la respuesta (si fueron más de uno)
//     x  lo que eligió por error               pz piezas: tono elegido, lado del contraste, cuantificador…  { nombre: 1 bien, 0 mal }
//     tr [trazos, errores, trazos enseñados con pistas, { trazo: errores }]          fo «elegir» si no se escribió a mano
//     pa [1 si dijo bien qué partes lleva o 0 si no, segundos, las que puso de más], cuando se preguntó antes de escribir
//     ps [pistas gastadas al escribir, cuántas pidió, partes que tiene el carácter]
//     o  veces que oyó la palabra antes de responder                       su nota que sugirió la página, si la persona puso otra
//     de fichas que quitó antes de comprobar    du rondas del duelo: [tipo, cuál ganaba, 1 bien o 0 mal]
//     v  { sonido: 1 bien, 0 mal } en cualquier tarjeta con parte hablada; si se repite en la palabra, manda el que salió mal      v1 lo mismo, del primer intento sin pinyin, si falló
//     f  segundos con la página tapada o fuera: el tiempo de respuesta no vale
//     j  [segundos entre callar y el veredicto, la espera más larga de la tarjeta; versión del juez que respondió: «hub1»; hasta el 30 de diciembre de 2026, «grande», que era el mismo]
//     ds { sonido: en cuántas grabaciones de la tarjeta no pudo decidir el juez }
//     ru [nivel de ruido de fondo, 1 si la entendió con ruido o 0 si no]     era 1: creyó entenderla con ruido y era otra
//     en ronda de oído, ensayo por ensayo: [[lado que sonó, 1 bien o 0 mal]]  fr qué frase del molde o de la regla salió (fo «oida»: de oído)
//     pi 1: duelo ganado o perdido justo después de ver qué separa a las dos
//     fa qué entendió mal en rutas y números («ruta:doble»: tocó junto al lugar repetido)    ns 1: dijo «No lo sé»
//     vz voz que habló en rutas y números       ex 1: prueba con un sustantivo nunca enseñado
//     h  tarjetas hechas hoy hasta esta
// Filas sin tarjeta («~»): ~sabida { id, bien, m modo, p probabilidad que se le daba, dos si era la segunda pregunta }, si ya sabía una palabra; ~duda { k; j, ds y v1 como arriba; ay 1 si la dijo bien después de oírla }, el juez no pudo decidir; ~cartel, ~caminar, ~sombra.
// Borrar el progreso pone una marca «~corte»: lo anterior deja de contar enseguida y se elimina a los 30 días, por si se restaura la copia.
const Diario = (() => {
  const BASE = "chino-diario", CAJON = "filas", CORTE = "~corte";
  let base = null, muda = 0, cola = [], reloj = 0, ultima = 0, ok = true;
  // Si la base no contesta, no se vuelve a intentar en cinco minutos: cada espera frenaría la copia en la nube.
  const abrir = () => base || (base = new Promise((si, no) => {
    if (Date.now() - muda < 300000) return no(new Error("el diario no responde"));
    if (typeof indexedDB === "undefined") return no(new Error("sin IndexedDB"));
    const r = indexedDB.open(BASE, 1);
    const plazo = setTimeout(() => { muda = Date.now(); no(new Error("el diario no respondió")); }, 8000); // sin plazo, la copia en la nube se quedaba esperándolo
    r.onupgradeneeded = () => r.result.createObjectStore(CAJON);
    r.onsuccess = () => { clearTimeout(plazo); r.result.onversionchange = () => { r.result.close(); base = null; }; r.result.onclose = () => { base = null; }; si(r.result); };
    r.onerror = () => { clearTimeout(plazo); no(r.error); };
  }).catch((x) => { ok = false; base = null; throw x; }));
  // Las filas se juntan medio segundo y se escriben de una vez; al esconder la página se escriben ya.
  function volcar() {
    clearTimeout(reloj); reloj = 0; const van = cola; cola = [];
    if (!van.length) return Promise.resolve();
    return abrir().then((db) => new Promise((si, no) => {
      const t = db.transaction(CAJON, "readwrite"), c = t.objectStore(CAJON);
      for (const [k, v] of van) v ? c.put(v, k) : c.delete(k);
      t.oncomplete = () => { ok = true; si(); }; t.onerror = t.onabort = () => no(t.error);
    })).catch(() => { ok = false; cola = [...van, ...cola].slice(-5000); }); // se reintenta con la siguiente fila; sin diario la práctica sigue igual: es información de más, no el progreso
  }
  const luego = () => { if (!reloj) reloj = setTimeout(volcar, 500); };
  // Devuelve la llave de la fila, para poder quitarla con «Deshacer».
  function apuntar(fila) { ultima = Math.max(ultima + 1, fila[0]); cola.push([ultima, fila]); luego(); return ultima; }
  function quitar(llave) { const i = cola.findIndex((x) => x[0] === llave); if (i >= 0) cola.splice(i, 1); else { cola.push([llave, null]); luego(); } }
  // Un corte que llega de otro dispositivo se pone en su hora, no al final: lo que se practicó aquí después sigue contando.
  function cortar(t) { if (!t) return apuntar([Date.now(), CORTE]); cola.push([t - 0.5, [t, CORTE]]); luego(); }
  // Filas desde una fecha, en orden. Las anteriores al último corte no cuentan; las que ya cumplieron 30 días tras él se eliminan.
  async function leer(desde = 0, max = Infinity) {
    await volcar(); const db = await abrir(), pedir = (r) => new Promise((si, no) => { r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); }); let out = [], corte = 0, tras = null; const limite = Date.now() - 30 * 86400000;
    for (;;) { // de a trozos: fila por fila, sesenta mil tardan más de tres segundos
      const c = db.transaction(CAJON).objectStore(CAJON), van = tras === null ? null : IDBKeyRange.lowerBound(tras, true), [ks, vs] = await Promise.all([pedir(c.getAllKeys(van, 4000)), pedir(c.getAll(van, 4000))]);
      vs.forEach((v, i) => { if (v[1] === CORTE) { if (ks[i] < limite) corte = ks[i]; out = []; } else if (ks[i] >= desde) out.push(v); });
      if (ks.length < 4000) break; tras = ks[ks.length - 1];
    }
    if (corte) db.transaction(CAJON, "readwrite").objectStore(CAJON).delete(IDBKeyRange.upperBound(corte, true));
    return out.length > max ? out.slice(-max) : out;
  }
  async function cuantas() { await volcar(); const db = await abrir(); return new Promise((si, no) => { const r = db.transaction(CAJON).objectStore(CAJON).count(); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); }); }
  // Para unir otra copia. Cada fila se reconoce por su hora en milisegundos y su tarjeta: las que ya están no se repiten.
  // restaurar: la persona recupera un progreso borrado; se quitan los cortes y lo anterior vuelve a contar.
  async function sumar(filas, { restaurar = false } = {}) {
    await volcar(); const db = await abrir();
    return new Promise((si, no) => {
      const t = db.transaction(CAJON, "readwrite"), c = t.objectStore(CAJON), hay = new Set(); let n = 0;
      c.openCursor().onsuccess = (ev) => {
        const x = ev.target.result;
        if (x) { if (x.value[1] !== CORTE) hay.add(x.value[0] + x.value[1]); else if (restaurar) x.delete(); return x.continue(); }
        for (const f of filas) { const id = f[0] + f[1]; if (f[1] === CORTE || hay.has(id)) continue; hay.add(id); n++; c.put(f, f[0] + (n % 1000 + 1) / 1002); }
      };
      t.oncomplete = () => si(n); t.onerror = () => no(t.error);
    });
  }
  // Quien usa el dispositivo pasa a ser otra persona: el diario empieza vacío, sin cortes. Antes hay que haberlo apartado (Nucleo.otraPersona).
  async function vaciar() { await volcar(); const db = await abrir(); return new Promise((si, no) => { const t = db.transaction(CAJON, "readwrite"); t.objectStore(CAJON).clear(); t.oncomplete = () => si(); t.onerror = t.onabort = () => no(t.error); }); }
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (document.hidden) volcar(); });
  return { apuntar, quitar, cortar, leer, cuantas, sumar, vaciar, volcar, get ok() { return ok; } };
})();
