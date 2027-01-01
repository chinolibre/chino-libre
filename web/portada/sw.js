// La entrada, sin conexión. Este servicio solo atiende la dirección principal: si no hay red, lleva a la app, que tiene su propio servicio en app/sw.js y sí está guardada. No guarda nada.
// También releva al de cuando la app vivía en esta misma dirección, que seguiría sirviéndola vieja para siempre. El progreso no se toca: es de la dirección entera, no de la carpeta. Espera su turno como cualquier versión nueva: no interrumpe un bloque.
"use strict";
const BASE = new URL("./", self.location.href).href;
self.addEventListener("message", (ev) => { if (ev.data === "ya") self.skipWaiting(); });
self.addEventListener("activate", (ev) => ev.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (ev) => {
  const q = ev.request; if (q.mode !== "navigate" || q.method !== "GET" || q.url.split(/[?#]/)[0] !== BASE) return;
  ev.respondWith(fetch(q).catch(() => Response.redirect(BASE + "app/", 302)));
});
