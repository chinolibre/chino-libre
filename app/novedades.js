// Qué cambió en cada versión, dicho para quien estudia. Va dentro de la app: siempre cuenta la versión que se está usando, sin pedir nada a internet.
// La más nueva, arriba. Cada versión que llegue a la gente añade la suya (CONTRIBUIR.md); lo que solo se nota por dentro no va aquí.
"use strict";
const Novedades = (() => {
  const LISTA = [
    ["0.10", [
      "Al conocer una palabra, calcas cada carácter con el dedo antes de seguir. En computador es opcional.",
      "Escribir a mano se puede apagar aquí, en Ajustes, por separado en cada tipo de aparato.",
      "Los tonos se corrigen apenas los marcas, sílaba por sílaba. Vuelve la que fallaste.",
      "Para que una palabra llegue a «dominada» hay que escribirla tres veces seguidas sin pistas, en días distintos.",
      "Las palabras que el juez no te acepta salen en una lista, en Progreso.",
      "Quien llega nuevo empieza por treinta palabras básicas. Si va a viajar, después se mezclan las del viaje con las más comunes.",
      "El fondo es negro. Lo que aciertas sale en verde y lo que fallas, en un rojo suave, cada uno con su signo. En Ajustes puedes volver al blanco.",
      "Una palabra nueva empieza por lo que significa. Al lado de cada frase puedes oírla, decirla o ver su pinyin.",
      "Hoy tiene un solo botón grande. «Practicar más» abre todas las funciones ahí mismo, y al terminar tu muñequito te propone otras.",
      "Al hablar ves qué sonido falló: la consonante, la vocal o el tono. Y si recuperas una palabra que habías fallado, te lo dice.",
      "Los ejercicios de gramática solo usan palabras que ya recuerdas.",
      "Tus palabras y tu progreso se abren desde Ajustes.",
      "En Ajustes puedes proponer una idea y ver qué cambió."]],
    ["0.9", [
      "Cada carácter nuevo se aprende por partes antes de escribirlo de memoria.",
      "Al escribir puedes pedir pistas. Una cuenta como «Costó»; dos o más, como fallo.",
      "Tienen voz 187 palabras y 769 frases que estaban mudas.",
      "La descarga pesa unos 60 MB menos.",
      "La app se llama «Chino libre»."]],
    ["0.8", [
      "Todo lo nuevo se te presenta antes de preguntártelo.",
      "La página «Explorar» reúne las otras formas de estudiar: historias, caminando, sombra, carteles y más.",
      "Con cien palabras aprendidas armas tu nombre chino.",
      "Modo oscuro.",
      "Si el juez de pronunciación no carga en tu dispositivo, puedes seguir estudiando lo demás."]],
    ["0.7", [
      "Un muñequito que armas tú te recibe en Hoy.",
      "Una primera lección para quien empieza de cero."]]];
  return { LISTA };
})();
