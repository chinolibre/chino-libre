// Si alguna vez la app vivió en esta misma dirección, sin app/, su servicio sin conexión seguiría sirviéndola vieja para siempre. Este lo releva y se retira.
// El progreso no se toca: es de la dirección entera, no de la carpeta. Espera su turno como cualquier versión nueva: no interrumpe un bloque.
"use strict";
self.addEventListener("message", (ev) => { if (ev.data === "ya") self.skipWaiting(); });
self.addEventListener("activate", (ev) => ev.waitUntil(self.clients.claim().then(() => self.registration.unregister())));
