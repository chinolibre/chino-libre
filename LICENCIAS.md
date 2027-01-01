# Licencias

**Lo nuestro, bajo MIT** (archivo `LICENSE`): el código de `app/`, `web/` y `herramientas/`, y las frases y explicaciones en español escritas para esta app. Quedan fuera los archivos de otros que viven en esas carpetas: `app/lib/`, `app/fuentes/`, las voces y lo que dice la tabla.

**Lo ajeno conserva su licencia.** MIT no lo cubre ni la cambia. Estar en el mismo repositorio no obliga al código a tomar esas licencias, pero quien redistribuya la app debe cumplirlas todas:

| Qué | Licencia | A qué obliga |
|---|---|---|
| `app/datos/diccionario.json` (CC-CEDICT) y las frecuencias de uso (wordfreq, FrequencyWords) | CC BY-SA 4.0 | Citar, decir qué se cambió y mantener la misma licencia |
| Voces de Audio-CMN | CC BY-SA 4.0 | Lo mismo |
| `app/datos/componentes.json` (diccionario de Make Me a Hanzi) | LGPL 3 o posterior | Mantenerla en ese archivo y en sus cambios |
| `app/datos/trazos/` (dibujos de Make Me a Hanzi) | Arphic | Mantenerla y señalar los cambios |
| Letras | OFL 1.1 | Incluir el texto; no venderlas sueltas |
| DEMAND | CC BY 4.0 | Citar y decir qué se cambió |
| Sílabas de data.gov.tw (conjunto 5961) | Open Government Data License 1.0, de Taiwán | Citar la fuente |
| Bibliotecas y voces sintéticas | MIT y Apache 2.0 | Incluir los avisos |

El texto de la GPL 3 está en `apk/licencias/textos/` porque la LGPL 3 se apoya en él. Ninguna pieza del inventario está bajo GPL.

**El modelo de pronunciación no está incluido**, ni sus ajustes ni su motor, y este repositorio no da licencia sobre él. Falta aclarar si los datos con que se entrenó permiten repartirlo.

## Inventario

Inventario al 27 de diciembre de 2026. «Comprobada» quiere decir vista en la fuente; no es consejo legal. Los textos completos están en [apk/licencias/](apk/licencias/).

| Pieza | Dónde | Licencia | Al abrir el repositorio |
|---|---|---|---|
| 你好 y 中国 | paquetes `voces` y `muestras` | Sintéticas de Kokoro, Apache 2.0 | Sí |
| Audio-CMN | paquetes `voces` (palabras; de las sílabas sueltas, solo a3, ne2 y o4 siguen en uso) y `muestras` | CC BY-SA 4.0 según su página; 879 archivos dicen 3.0 por dentro | Sí, citando y con la misma licencia |
| Sílabas de data.gov.tw | paquete `muestras` y sílabas sueltas de `voces`, 878 en voz de hombre y 879 de mujer (volumen igualado, silencios; paquetes 169 a 182) | Open Government Data License 1.0 (data.gov.tw/license) | Sí, citando |
| Qwen3-TTS y Kokoro | frases, poemas y algunas palabras, en voz de hombre (Uncle_Fu) y de mujer (Serena); dos sílabas de hombre (chao2 y o4) | Apache 2.0 | Sí |
| ts-fsrs, Hanzi Writer | `app/lib/` | MIT (ts-fsrs, de memoria) | Sí |
| Make Me a Hanzi | `app/datos/trazos/` (paquete `trazos`), `componentes.json`, `partes.json` | Arphic y LGPL | Sí; textos incluidos |
| CC-CEDICT, FrequencyWords, wordfreq | `diccionario.json` y el orden de las palabras | CC BY-SA 4.0 | Sí, citando y con la misma licencia |
| Listas HSK | `app/datos/` | MIT | Sí |
| Encode Sans | `app/fuentes/encode-*` | OFL 1.1 | Sí; texto incluido |
| «Trazo Kai», hecha con los trazos de Make Me a Hanzi | `app/fuentes/trazo-*`, `web/portada/kai-700.woff2` | Arphic | Sí, con la misma licencia y señalando los cambios |
| LXGW WenKai, solo los caracteres sin trazos | `app/fuentes/resto-*` | OFL 1.1 | Sí; texto incluido |
| Noto Sans SC, Ma Shan Zheng, ZCOOL QingKe HuangYou (letreros) | `app/fuentes/letrero*.woff2` | OFL, texto en `app/fuentes/OFL-letreros.txt` | Sí |
| DEMAND, de Thiemann, Ito y Vincent, en fragmentos de SPARCO-project (`ruidos.mp3`) | paquete `muestras` | CC BY 4.0, según Ajustes de la app; recortado y ajustado de volumen | Sí, con el crédito |

**Solo para medir; sus datos no están aquí:** Maimemo (CC BY-NC) para ajustar `memoria.js`, resultados de srs-benchmark (Anki) y conteos de páginas de allenai/c4.

