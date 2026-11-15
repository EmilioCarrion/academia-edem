# Segunda pasada — cambios respecto a RUBRICA.md

Sigue `RUBRICA.md` (misma carpeta) con estos cambios:

- **Objetivo:** el material se ha corregido tras la primera pasada. Comprueba que los
  hallazgos de la primera pasada (`/Users/emcarrio/orca/workspaces/edem-2026/shearwater/materiales/simulacion-alumno/sN.md`,
  sección B) están resueltos, y busca hallazgos NUEVOS (incluidos los que hayan
  introducido los arreglos). No repitas el diario de 50 filas: basta una tabla con las
  slides donde algo falla o te hace dudar.
- **Trabaja con la versión de alumnos**, como la recibe el alumno: las slides con
  `class="solucion"` no existen para ti (sí puedes leerlas al final para comprobar que la
  solución coincide con lo que hiciste).
- **Clon:** `git clone /Users/emcarrio/orca/workspaces/edem-2026/shearwater/academia-api <tu-carpeta>/repo`
  donde la slide diga `<URL-del-repo>`. Sigue las recetas de rama **literalmente**
  (con `origin/…`), incluida la de ir al checkpoint.
- **Carpeta:** `/private/tmp/claude-504/-Users-emcarrio-orca-workspaces-edem-2026-shearwater/6c75af0c-4d31-4048-96ea-a2b2a6a7aeb1/scratchpad/sim2/work-sN/`.
  **Base:** `academia_sim2_sN` (y `_test`, o con otro sufijo si necesitas empezar de cero).
  **Puerto:** `31N0` (si la slide usa 3000, cámbialo con `PORT` y `API` como explique el material; si el material no lo explica, es un hallazgo).
  Para parar tu servidor, mata solo tu PID.
- **Ejecuta todo lo que se pueda teclear**, también los fragmentos nuevos (imports, ficheros
  completos, recetas, curl de bash). PowerShell no lo puedes ejecutar: revísalo leyendo.

## Entrega
`/private/tmp/claude-504/-Users-emcarrio-orca-workspaces-edem-2026-shearwater/6c75af0c-4d31-4048-96ea-a2b2a6a7aeb1/scratchpad/sim2/sN.md` con:
A. Tabla "hallazgo de la 1.ª pasada → resuelto / parcial / no resuelto" (una línea cada uno, con evidencia si no está resuelto).
B. Hallazgos nuevos con el mismo formato que en RUBRICA.md (ID `SN-2xx`).
C. Ledger actualizado (breve).
Respuesta final: nº de resueltos/parciales/no resueltos, nº de nuevos por severidad, y los 5 más graves en una línea cada uno.
