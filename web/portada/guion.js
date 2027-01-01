(() => { // Quien ya usa la app en este navegador, o la abre desde su pantalla de inicio, entra directo. Con # y un apartado de esta página se queda, para poder volver a leerla; otro # (#hoy) es de la app.
  if (/^#(inicio|pronunciacion|algoritmo|que-es|empezar|apoyar)$/.test(location.hash)) return; let usa = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  try { for (let i = 0; i < localStorage.length && !usa; i++) usa = /^chino(?!-web-mesa)/.test(localStorage.key(i)); } // la Mesa de escucha no es la app
  catch (e) {}
  if (usa) location.replace("app/" + location.search + location.hash);
})();
