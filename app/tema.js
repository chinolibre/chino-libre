// Negro de fábrica, claro o el del dispositivo. Va en la cabecera, antes de pintar nada, para que la página no destelle al abrir.
// Vale solo para este dispositivo: no entra en el progreso ni en sus copias. Quien nos contiene (claude.ai) puede poner su propio data-theme; con «auto» se respeta.
"use strict";
const Tema = (() => {
  const CLAVE = "chino-tema", raiz = document.documentElement, PONE = { claro: "light", oscuro: "dark" };
  let elegido = "oscuro", suyo = raiz.getAttribute("data-theme");
  try { const v = localStorage.getItem(CLAVE); if (v === "auto" || Object.hasOwn(PONE, v)) elegido = v; } catch (x) {}
  const aplicar = () => { const v = PONE[elegido] || suyo; if (v === raiz.getAttribute("data-theme")) return; if (v) raiz.setAttribute("data-theme", v); else raiz.removeAttribute("data-theme"); };
  aplicar();
  new MutationObserver(() => { const v = raiz.getAttribute("data-theme"); if (elegido === "auto") suyo = v; else if (v !== PONE[elegido]) { suyo = v; aplicar(); } }).observe(raiz, { attributes: true, attributeFilter: ["data-theme"] });
  function poner(v) { elegido = Object.hasOwn(PONE, v) ? v : "auto"; try { localStorage.setItem(CLAVE, elegido); } catch (x) {} aplicar(); }
  return { poner, get elegido() { return elegido; } };
})();
