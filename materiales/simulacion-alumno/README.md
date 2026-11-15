# Simulación de alumno — 13 nov 2026

Seis simulaciones, una por sesión, con la misma rúbrica (`RUBRICA.md`). El alumno
simulado sabe JS, Node y Express básico, y anda flojo en TypeScript. Recorre las 50
slides en orden, teclea cada comando en un clon limpio de `academia-api` y compara
slide ↔ doc ↔ repo. El detalle de cada sesión (diario de 50 filas, hallazgos con
evidencia y ledger) está en `s1.md` … `s6.md`.

| Sesión | Hallazgos | Bloqueantes | Confusos | Menores |
|---|---|---|---|---|
| S1 | 14 | 0 | 7 | 7 |
| S2 | 15 | 3 | 6 | 6 |
| S3 | 14 | 0 | 6 | 8 |
| S4 | 16 | 1 | 5 | 10 |
| S5 | 11 | 1 | 3 | 7 |
| S6 | 10 | 0 | 6 | 4 |
| **Total** | **80** | **5** | **33** | **42** |

**Lo que funciona:** con el código del repo, todo da lo que dicen las slides:
- La instalación desde cero de la S1.
- La carrera de plazas (2/1 → 1/1) y el N+1 (4 → 2 → 1).
- Los checks de la S3 (8/9 → 17/0), la S4 (12/7 → 19/0) y la S5 (14/2 → 16/0).
- Los 5 minilaboratorios de la S5, que no se habían ejecutado nunca.
- La suite de la S6 (14 verdes) y la mutación: los tests de la IA siguen en verde y la referencia falla.

**El problema está en el camino:** el material funciona para quien ya sabe dónde va
cada pieza. El alumno que solo ve la versión de alumnos se queda sin información.

---

## 1. Problemas que se repiten en varias sesiones (cruce de ledgers)

| # | Problema | Sesiones | Arreglo |
|---|---|---|---|
| T1 | **Ramas que solo existen en remoto.** En un clon recién hecho, `git checkout -b x sN-start` y `git checkout sN-checkpoint -- ruta` fallan (`not a commit` / `invalid reference`). Rompe todas las vías de rescate | S2, S4, S5 (y S3, S6 por el doc) | Usar `origin/sN-…` en todas las slides, los docs y las notas |
| T2 | **Información solo en las notas del profesor o en el doc.** Falta en la slide visible: imports, el fichero donde va cada fragmento, los `npm install` de dependencias, el cambio de `db.ts`, `app.use(errorHandler)`, los pasos del minilab 4 y la línea base de los checks | S2, S3, S4, S5, S6 | Cada slide de código lleva la ruta del fichero y sus imports. Una slide "Ficheros de hoy" al principio de cada práctica |
| T3 | **`class="solucion"` en slides que hacen falta para seguir.** S1 #36: la instrucción de crear `crud.ia.ts`. S2 #35: el concepto central (atomicidad ≠ aislamiento). S4: `requireAuth`, que define `AuthPayload`/`currentUserId` y que la práctica importa | S1, S2, S4 | Marcar solo las respuestas. En la S4, entregar `requireAuth` en el checkpoint o enseñarlo visible |
| T4 | **`npm run seed` no es coherente.** La S1 no lo crea, la S2 lo da por hecho y la S3 dice que "aún no existe" (cuando existe desde `s1-end`) | S1–S3 | Crearlo en la práctica de la S1 y quitar la frase de la S3 |
| T5 | **Cambiar de rama sin una receta completa.** Falta `npm install` (S2, S6) y el commit o stash previo (S6). Sin `npm install` sale `vitest: command not found` | S2, S6 | Una única receta "cambiar de rama", repetida igual en todas las sesiones: commit → checkout origin/… → `npm install` → `generate` |
| T6 | **TypeScript que nunca se enseña:** `import type`/`verbatimModuleSyntax` (sin ellos el servidor no arranca en S3), `declare global`, `!`, `Awaited<ReturnType<…>>`, `as never`, la API de mocks de Vitest | S3, S4, S6 | Depende de lo que confirme Miguel sobre TypeScript. Como mínimo, una slide sobre `import type` en S3 |
| T7 | **Dónde está el cliente de Prisma 7.** Solo aparece en las notas de la S1, así que el alumno no puede detectar el fallo nº 1 de la IA. Con `@prisma/client`, el errorHandler de la S3 no arranca | S1, S3 | Una slide visible en la S1 sobre `generated/prisma` antes de la revisión de la IA |
| T8 | **Shell y curl que nunca se enseñan:** flags de curl, variables `TOKEN=`/`API=`, el bucle `for`, `&&` en PowerShell 5.1 | S3–S5 | Una chuleta de curl/shell (bash y PowerShell) en la S3. Avisar de que los checks leen `API` |
| T9 | **La clave del profesor está desactualizada:** cita `checks/s3.sh`, `s4.sh` y `s5.sh`, que ahora son `.ts` | S3, S5 | Actualizar `CLAVE-PROFESOR.md` |

## 2. Fallos de código o de datos (comprobados)

| # | Dónde | Qué pasa | Comprobado |
|---|---|---|---|
| C1 | `checks/s3.ts:27` | Si el POST del curso no devuelve 201, `id` queda `undefined` y `deleteMany({ where: { courseId: undefined } })` **borra todas las inscripciones**. Le pasa justo al alumno en el checkpoint (3 → 0) | ✓ código releído |
| C2 | `src/schemas/auth.schema.ts:3` (s4+) | `z.email().trim()` valida antes de recortar: `" Ana@X.com "` → 400, al contrario de lo que dice el comentario. Arreglo: `z.string().trim().toLowerCase().pipe(z.email())` | ✓ ejecutado |
| C3 | S2 slide 38 | "Un reintento que solo mire P2034 no reintenta nunca" es falso. Según dónde aborte Postgres llega `P2034` (en una sentencia) o `DriverAdapterError` (en el COMMIT): 1 de 4 frente a 3 de 4. El código cubre los dos casos; la slide no. **Corrige un dato que dábamos por verificado** | ✓ simulación + código |
| C4 | S1 slide 20 | `npm run typecheck` falla nada más crear el tsconfig (`Cannot find name 'process'`). Falta `"types": ["node"]` | simulación |
| C5 | S1 slides 15/17 | `prisma init` crea `.claude/`, `.agents/`, `.windsurf/` y `skills-lock.json`, y con `git add .` se suben 98 ficheros | simulación |
| C6 | S4 slide 20 | Según la slide, `.env.example` trae el comando del secreto; en `s4-start` solo tiene `DATABASE_URL` | simulación |
| C7 | S4 (notas) | Si el alumno no cambia `CreateCourseInput`, los checks dan 19/0 pero `typecheck` falla | simulación |
| C8 | S3 notas #45 / doc §8 | Dicen que `updateCourseSchema` viene escrito en `s3-checkpoint`, y no viene | simulación |
| C9 | S5 `checks/s5.ts` | Solo se puede ejecutar una vez por arranque de la API: la segunda vez el limitador da 429 y el mensaje dice "ejecuta npm run seed", que no lo arregla | simulación |
| C10 | S6 slides 39/40/46 | Siguiendo las slides salen 13 tests, no 14 (el login correcto solo está en el doc). La mutación de la slide 45 da 3 fallos, no 2 | simulación |
| C11 | S6 slide 12 | La URL de `.env.test` está recortada (`…@…`); copiada tal cual pasa la guarda y luego falla con un error de SASL | simulación |

## 3. Problemas didácticos

- **S2, pieza de la IA:** sin transacción, sobrevende 9 de cada 10 veces incluso sin
  latencia; la versión ingenua con `$transaction` solo sobrevende con latencia. Un alumno
  puede concluir que "la transacción sí ayuda", que es lo contrario del mensaje. Hay que
  decirlo de forma explícita al comparar las dos.
- **S2:** el `n-plus-one.ts` que se trae antes de la práctica ya contiene la solución
  (`include`, `_count`, 4/2/1).
- **S2:** el seed del code-along (slides 15–17) está en fragmentos con `PLACEHOLDER`,
  `students` y `prismaAdv` sin definir, y no asigna `categoryId`. En la slide 24, el
  filtro `Backend` devuelve `[]`.
- **S4:** `requireAuth` no se puede teclear a la vez que el profesor (se proyecta 5 min,
  sin imports). **El 64 % de "manos en el teclado" de la revisión pedagógica no se
  sostiene: es más bien un 35 %**, salvo que se arregle T3.
- **S1:** la práctica del seed pide `upsert`, `deleteMany` y `createMany`, que no se han
  enseñado, y `course.upsert` por título falla (`title` no es `@unique`).

## 4. Pendiente de una máquina limpia

- Plan B (`npx prisma dev`): dos instancias dieron P3005 porque `template1` tenía tablas.
  Probablemente son restos de esta máquina; hay que probarlo en una limpia.

---

## Segunda pasada — 15 nov 2026 (`segunda-pasada/`)

Tras corregir el material, otros seis alumnos simulados repitieron el curso con la
**versión de alumnos**. Siguieron las recetas al pie de la letra y escribieron el código
desde las slides. En la S4, `requireAuth` se escribió solo a partir del contrato; en la
S5, los minilabs se escribieron sin copiarlos de `s5-end`.

| Sesión | 1.ª pasada resueltos / parciales | Nuevos (bloq. / conf. / men.) |
|---|---|---|
| S1 | 11 / 3 | 0 / 2 / 0 |
| S2 | 15 / 0 | 0 / 1 / 3 |
| S3 | 12 / 1 (+1 en el repo) | 0 / 2 / 3 |
| S4 | 14 / 2 | 0 / 1 / 3 |
| S5 | 11 / 0 | 0 / 0 / 4 |
| S6 | 10 / 0 | 0 / 1 / 5 |

Se han corregido todos los hallazgos nuevos. Decisiones comunes que se aplicaron:
- **Windows:** Git Bash como única terminal.
- **Puerto de la API:** `PORT=… npm run dev` y `export API=…`, y todos los curl usan `$API`.
- **Punto de control:** se entra siempre con la rama `mi-sN-cp`.
- **S2:** el seed se pega desde el canal.

Pendiente fuera del material:
- `<URL-del-repo>`, que depende de coordinación.
- Probar el plan B (`npx prisma dev`) en una máquina limpia.
- Probar Windows / Git Bash en una máquina real.
- Un recorrido continuo de un mismo alumno por las seis sesiones con su propio código.
  En las dos pasadas, cada sesión empezó desde su rama `sN-start`.
