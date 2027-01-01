# Chino libre, la página

App de repetición espaciada, en español, para aprender chino mandarín: escuchar, decir, leer y escribir. Aquí está lo que se ve: la presentación y la app.

**Aquí se reciben mejoras de diseño, problemas del código y funciones nuevas.** El autor revisa y prueba cada cambio antes de incluirlo. Cómo proponer uno, y dónde avisar de una palabra o una frase mal: [CONTRIBUTING.md](CONTRIBUTING.md).

## Abrirla en tu computador

Hace falta Git y Python 3.10 o más nuevo. No hay nada que compilar.

```bash
git clone --single-branch https://github.com/chinolibre/chino-libre.git && cd chino-libre
python3 herramientas/pesados.py traer   # voces y dibujos de los trazos: unos 154 MB, una sola vez
python3 web/ver.py                      # http://localhost:8000
```

Cambia un archivo, guarda y recarga.

## Dónde está cada cosa

| Carpeta | Qué es |
|---|---|
| `web/portada/` | La presentación (`index.html`, `entrada.css`) y la página «Contribuir» (`contribuir.html`, `contribuir.css`) |
| `app/comun.css` | Letras, colores y espacios de todo el sitio. Se definen aquí y en ningún otro lado |
| `app/estilo.css`, `app/tarjetas.css`, `app/pronunciacion/modulo.css` | La app, las tarjetas y la parte hablada |
| `app/*.js` | Las pantallas. El HTML de la app lo dibuja el JavaScript: sobre todo `paginas.js`, `practica.js` y `tarjetas.js` |
| `app/datos/` | El contenido. Se genera en otro repositorio: no se edita aquí |

## Qué no está

- **El modelo de pronunciación.** Funciona en chinolibre.org, pero por ahora no es abierto. En su lugar, `web/ver.py` pone respuestas inventadas para revisar esa pantalla: una franja amarilla lo dice y deja elegir cuál ver. Tu voz no se analiza.
- **Las cuentas, el servidor y la Mesa de escucha.** «Iniciar sesión» abre la app sin pedir nada, y los enlaces a la Mesa y a la política de privacidad muestran un aviso.
- **La app de Android.** Se pone al día cuando termine el diseño.

## Licencia

El código y los textos propios, [MIT](LICENSE). Las voces, las letras, los dibujos y los datos de otros conservan la suya: [LICENCIAS.md](LICENCIAS.md).
