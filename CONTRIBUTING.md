# Cómo ayudar con la página

Aquí se reciben tres cosas:

- **Diseño de la página:** letras, colores, espacios, orden, movimiento, textos de la interfaz, accesibilidad y cómo se ve en cada pantalla.
- **Problemas del código de la página:** algo se traba, no responde o se ve roto.
- **Funciones nuevas** que quieras proponer o construir. Cuéntalas antes de programar: no todas entran.

**Una palabra, una frase, una traducción o un audio está mal:** eso no va en GitHub. En la app, toca «Avisar de un error», en la propia tarjeta o en la palabra dentro de «Mis palabras». Si todavía no puedes entrar a la app, escribe a contacto@chinolibre.org con la palabra o la frase y qué está mal.

Tampoco se reciben aquí, por ahora, cambios de código de la pronunciación, el servidor ni las cuentas, porque ese código no está en este repositorio.

## Proponer un cambio

1. **Si es grande o es una función nueva, cuéntalo antes** en una incidencia (Issues): qué cuesta ver, entender o tocar, y qué propones.
2. Abre la página en tu computador como dice el [README](README.md) y haz el cambio. Uno por propuesta.
3. Míralo en un teléfono (390 px de ancho) y en un computador, en oscuro y en claro, y recórrelo solo con el teclado.
4. Envía la propuesta (pull request) con una captura de antes y otra de después.

Los colores, las letras y los espacios se cambian en `app/comun.css`. No edites `app/datos/` ni `app/lib/`, y no añadas bibliotecas ni nada que se descargue de otro sitio: la app funciona sin conexión.

El autor revisa y prueba cada cambio antes de incluirlo, y decide qué entra. Lo hace una sola persona, así que no hay un plazo de respuesta. Lo aceptado queda bajo la licencia [MIT](LICENSE).
