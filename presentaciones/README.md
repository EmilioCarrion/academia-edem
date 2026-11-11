# Presentaciones AcademIA — Reveal.js (tema Blueprint)

Slides para las 6 sesiones del bloque **ORMs, APIs REST y Seguridad + Testing Backend**
(EDEM). Reveal.js corre 100% en local — nada de CDN — para no depender del
wifi del aula el día de la clase.

Dirección visual: **Blueprint** — papel de plano técnico, marcas de registro
en las esquinas, titleblock inferior, tipografía condensada industrial.
(Explorada junto a otras dos alternativas — editorial y terminal — en un
canvas de diseño; ver el enlace que se compartió en su momento si quieres
revisar por qué se descartaron.)

## Puesta en marcha (una vez, o tras clonar en otra máquina)

```bash
cd presentaciones
npm install
```

Esto descarga Reveal.js, highlight.js y las fuentes (Archivo, Big Shoulders
Display, Space Mono) a `node_modules/`. Se hace una sola vez; los `.html` de
las slides referencian esos archivos localmente.

## Ver una presentación

Los navegadores bloquean algunos recursos al abrir un `.html` directamente
con doble clic (`file://`), así que lo más fiable es levantar un servidor
estático local:

```bash
npm start
# → sirve en http://localhost:4173
```

Abre `http://localhost:4173/plantilla-base.html` (o el fichero de la sesión
que toque) en el navegador que vayas a proyectar.

**Atajos útiles en clase:**

- `→` / `←` o flechas: avanzar/retroceder slide
- `s`: abre la **vista de orador** en una ventana aparte — ahí ves las notas
  🧑‍🏫 y el timing, mientras el proyector solo muestra la slide limpia
- `f`: pantalla completa
- `Esc`: vista general de todas las slides (para saltar directamente a una)

## Estructura

```
presentaciones/
├── package.json
├── theme/
│   └── academia-theme.css   ← tema compartido por TODAS las sesiones
├── plantilla-base.html      ← catálogo de los 9 tipos de slide (ejemplo)
├── sesion-01-....html       ← (siguiente fase) una por sesión
├── sesion-02-....html
└── ...
```

Todas las sesiones comparten el mismo `theme/academia-theme.css` — si se
ajusta un color o un tamaño ahí, se actualiza en las 6 sesiones a la vez.

## Catálogo de tipos de slide

`plantilla-base.html` es la referencia: cada tipo está comentado en el HTML
con su nombre. Para crear una sesión nueva, duplica ese archivo y sustituye
el contenido de cada `<section>`, manteniendo las clases y badges.

| Tipo | Clase / patrón | Cuándo usarlo |
|---|---|---|
| Portada de sesión | `section.slide-title` | Primera slide de cada sesión |
| Separador de sección | `section.slide-section` | Al empezar un bloque temático nuevo |
| Concepto | `badge-concepto` | Idea clave, máx. 3 líneas — tú desarrollas hablando |
| Código | `badge-codigo` + `<pre><code>` | Un snippet, con `data-line-numbers` si conviene resaltar líneas |
| Código comparativo | `.compare-grid.compare-2` + `.callout-bad` / `.callout-good` | Patrón ✗ mal / ✓ bien |
| Comparativa en tarjetas | `.compare-grid.compare-3` + `.card` | Sustituye a las tablas densas de los documentos |
| Demo en vivo | `section.slide-demo` + `badge-demo` | Aviso para cambiar a terminal/editor (franja de aviso a rayas) |
| Pregunta a clase | `section.slide-question` + `badge-pregunta` | Las preguntas ya marcadas en las notas de profesor de los `.md` |
| Práctica | `badge-practica` + `.done-criteria` | Enunciado + criterio de "hecho" |

## Notas de orador

El contenido `🧑‍🏫 Profesor` de los documentos Markdown va dentro de
`<aside class="notes">...</aside>`, como último elemento de cada `<section>`.
No se ve en el proyector, solo en la vista de orador (`s`).

## Convenciones de contenido

- **Minimalista**: título + idea clave + máximo 3 bullets o un snippet corto.
  Si un bloque de código de los documentos `.md` es largo, recórtalo a lo
  esencial para la slide — el resto se explica hablando o se muestra en vivo
  en el editor, no se pega entero en la slide.
- Las tablas de los documentos se convierten en `.compare-grid` de tarjetas,
  nunca en `<table>` completas (ilegibles proyectadas).
- **Sin emoji decorativo**: los estados ❌/✅ de los documentos `.md` se
  escriben en las slides como `✗`/`✓` (caracteres de texto), no como emoji
  — así heredan el color naranja/verde del tema en vez de venir con su
  propio color de plataforma fijo. Mismo criterio para cualquier icono: si
  hace falta un símbolo, texto o SVG de línea, nunca un emoji de color.
- El nombre del proyecto se escribe `Academ<span class="brand-ia">IA</span>`
  para que la "I" no se confunda con una "l" minúscula en Big Shoulders
  Display, y de paso queda resaltado en el acento naranja.
- El **titleblock** inferior y las 4 **marcas de registro** de las esquinas
  son chrome fijo del deck (viven en `plantilla-base.html`, fuera de
  `.slides`) — no se repiten a mano en cada sesión, solo se actualiza el
  texto "PROYECTO" del titleblock si cambia el título de la sesión.

## Actualizar el tema

Todo el look compartido vive en `theme/academia-theme.css`, organizado en
secciones numeradas con comentarios (paleta, base del tema, código, badges,
portada/sección, callouts/tarjetas, demo/pregunta, práctica, titleblock,
marcas de registro, responsive). Para cambiar la paleta, edita solo el
bloque `--bp-*` del principio del archivo.

## Slides obligatorias EDEM

Cada sesión abre y cierra con las slides institucionales que pide EDEM
(plantilla `Plantilla_Profesores_EDEM_MDES.pptx`), adaptadas al tema Blueprint:

| Posición | Slide |
|---|---|
| 1 | Portada (logo EDEM, máster, bloque, sesión, profesor) |
| 2 | Hoja de ruta del bloque Backend, con la fase actual marcada |
| 3 | Profesor |
| 4 | Objetivos de la sesión |
| penúltima | Objetivos (repaso, misma lista) |
| última | QR de valoración |

Recursos en `theme/edem/`: `edem-logo.png`, `qr-orm-api-seguridad.png`
(sesiones 1–5) y `qr-testing.png` (sesión 6).

## PDF para el campus virtual

`pdf/` contiene la exportación de cada sesión (una slide por página, sin
notas del profesor). Para regenerarla: `npm start`, abrir
`http://localhost:4173/<sesion>?view=print` en Chrome → Imprimir → Guardar
como PDF, márgenes «Ninguno», con «Gráficos de fondo» activado.
Ojo: `serve` redirige `*.html` a la URL sin extensión y pierde los
parámetros, así que usa la URL sin `.html`.

## Versión para alumnos (sin soluciones)

Las slides que dan la solución de un ejercicio de clase llevan
`class="solucion"` en su `<section>`. Añadiendo `?alumno` a la URL se quitan:

- En vivo: `http://localhost:4173/sesion-04-autenticacion-autorizacion?alumno`
- PDF: `pdf/alumnos/*-alumnos.pdf` (se generan igual que los completos, con
  `?view=print&alumno`)

Publicación acordada: la versión de alumnos de las 6 sesiones desde el primer
día; la versión completa de cada sesión (`pdf/*.pdf`) al terminar esa clase.
Si añades un ejercicio nuevo, marca su slide de solución con `solucion`.
