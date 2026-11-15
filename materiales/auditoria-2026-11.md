# Auditoría del material — noviembre 2026

Auditoría del bloque **ORMs, APIs REST y Seguridad + Testing Backend** (6 sesiones)
hecha el 11 nov 2026, antes del envío a coordinación (16 nov).

**Método:** 6 revisores independientes (uno por sesión, leyendo también las
sesiones vecinas para continuidad) + una verificación de versiones contra
npm, changelogs y documentación oficial. Los críticos se verificaron contra
los documentos antes de registrarlos.

**Estado:** `pendiente` · `corregido` · `descartado` (con motivo).

**Resultado (11 nov 2026):** todos los hallazgos corregidos en los documentos y en el repo de referencia [`academia-api`](https://github.com/EmilioCarrion/academia-api) salvo S1-8 y D5, que dependen de coordinación. Verificación: `checks/s3.sh` 17/17 (rama `s3-end`), `checks/s4.sh` 19/19 (`s4-end`), `checks/s5.sh` 16/16 (`s5-end`), `npm test` 14/14 (`s6-end`); todas las ramas compilan.

## Decisiones tomadas

| # | Decisión |
|---|---|
| D1 | Auditar corrección técnica, actualidad, coherencia entre sesiones y pedagogía (en ese orden de prioridad) |
| D2 | Los documentos `.md` son la fuente de verdad; slides y PDF se regeneran desde ellos |
| D3 | IA como hilo transversal: el alumno usa IA para generar y **audita** lo generado, más seguridad del código generado por IA. Construir features con LLMs queda fuera (lo cubre el bloque IA Aplicada) |
| D4 | El contenido de IA **sustituye** minutos, no los añade |
| D5 | Se mantiene TypeScript con un mini-intro de 10 min en S1. **Pendiente de confirmar** con coordinación/profesor del bloque Node si han visto TS |
| D6 | Se construye un **repo de referencia real** `academia-api` (código que compila y corre, tests) con ramas `sN-start` / `sN-end`; los snippets de los documentos salen de ahí |
| D7 | Prisma **7 fijado** (`prisma@7`). No Prisma 8 (RC, sin nested writes) |
| D8 | Modernizar: Express 5 sin `asyncHandler`, Argon2id principal (bcrypt como legado), Zod 4, express-rate-limit `limit`/`draft-8`, `algorithms` en `jwt.verify`, Node ≥ 24 |
| D9 | Carrera de aforo de S2: demo `Promise.all` → fix con `Serializable` + reintento `P2034`; contar solo `ACTIVE` |
| D10 | Rebalanceo de tiempos: prácticas ≥ 30 min (S3 45, S5 35), recortando exposición |
| D11 | Patrón IA por sesión con código "generado por IA" **congelado** con fallos elegidos (no generación en vivo) |
| D12 | Repo `academia-api` aparte y privado; se publican solo ramas `sN-start` a alumnos; las `sN-end` se destapan al cierre de cada sesión |
| D13 | Orden: repo S1–S5 → documentos S1–S5 → slides/PDF S1–S5 → S6. Si S6 no llega al 16, se avisa de versión revisada antes del 7 dic |

## Versiones (estado a 11 nov 2026)

| ID | Sev. | Qué | Fix | Estado |
|---|---|---|---|---|
| V1 | crítico | `npm install prisma` sin pin instala hoy `8.0.0-rc.33` junto a `@prisma/client` 7.10 | Pin `prisma@7` y `@prisma/client@7` | corregido |
| V2 | crítico | Prisma 7: generator `prisma-client` con `output`; `url` sale del schema a `prisma.config.ts`; `.env` no se carga solo (`dotenv/config`); driver adapter obligatorio (`@prisma/adapter-pg`); ESM; import desde el output generado | Reescribir setup S1 §4–§7 e imports de S3 | corregido |
| V3 | crítico | `migrate dev` ya no ejecuta `prisma generate` (la nota de S1 §8 lo afirma) | `generate` explícito tras cada migración | corregido |
| V4 | importante | Express 5 reenvía errores async a `next`: `asyncHandler` sobra (S3 §7.3, S4) | Quitarlo; mencionar como "si estás en Express 4" | corregido |
| V5 | importante | OWASP: Argon2id primero, bcrypt "solo legado" (S4 §3, checklists S4/S5) | Argon2id principal | corregido |
| V6 | menor | Zod 4: `.flatten()`, `z.string().email()`, `.passthrough()`, `ZodSchema` deprecados | `z.flattenError`, `z.email()`, `z.looseObject`, `z.ZodType` | corregido |
| V7 | menor | express-rate-limit: `max` → `limit`, `standardHeaders: 'draft-8'` | Actualizar S5 §5 | corregido |
| V8 | menor | `jwt.verify` sin `algorithms` | `{ algorithms: ['HS256'] }` | corregido |
| V9 | menor | Node no fijado; LTS activa = 26, Vitest 5 pide ≥ 22.12 | Requisito Node ≥ 24 | corregido |
| V10 | menor | `postgres:16` funciona; actual 18 (cambia la ruta del volumen) | Mantener 16 o subir a 18 con `/var/lib/postgresql` | corregido |
| V11 | menor | OWASP Top 10 LLM 2026 y Agentic 2026 publicados | Mención en S5 | corregido |
| V12 | menor | Vitest 5: `clearMocks: true` por defecto | Mención en S6 | corregido |

## Sesión 1 — Fundamentos ORM + Prisma

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S1-1 | crítico | `User` no tiene el campo inverso de `Course.instructor` → `migrate dev` falla | `coursesTaught Course[]` en `User` | corregido |
| S1-2 | crítico | TypeScript/`tsx`/`@types/node`/`tsconfig` nunca se instalan; "lo que tengáis configurado en el máster" no existe | Instalar en §4.2 + mini-intro TS | corregido |
| S1-3 | importante | Snippets con top-level `await` sin `main()` ni `$disconnect()`; no se dice en qué archivo va el CRUD | Plantilla `main().finally(...)`, `src/crud.ts` | corregido |
| S1-4 | importante | `level` es "extensión opcional" pero S2 y S3 lo dan por existente | Hacerlo obligatorio | corregido |
| S1-5 | importante | Seed no repetible (`@unique` de email/categoría) | `upsert` o limpieza inicial; criterio "corre dos veces" | corregido |
| S1-6 | menor | "mañana/miércoles … N:M" — Category→Course es 1:N y la siguiente es el miércoles | Corregir frase | corregido |
| S1-7 | menor | "healthy" sin `healthcheck` en compose | Añadir `pg_isready` | corregido |
| S1-8 | menor | "MongoDB desde el driver nativo" vs "Mongoose, el que ya conocéis" | Confirmar con el bloque Node | pendiente (redactado neutro; confirmar con el profesor del bloque Node) |
| S1-9 | menor | `cat .gitignore` sin `git init` ni `.gitignore` creados | Pasos explícitos | corregido |
| S1-10 | menor | Setup de 30 min ajustado (descarga de imagen por wifi) | `docker pull` en el mensaje previo; recortar §3 a 10 min | corregido |

## Sesión 2 — Prisma avanzado

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S2-1 | crítico | `enrollStudent`: con READ COMMITTED dos inscripciones concurrentes sobrevenden; cuenta también `CANCELLED`; la nota afirma lo contrario | D9 | corregido |
| S2-2 | crítico | Demo "seed dos veces → error de `@@unique` en enrollment" falla antes en `user.create` (email único) | Seed con `upsert` salvo enrollment | corregido |
| S2-3 | importante | "`include` = 1 sola query con JOIN": Prisma lanza 2 queries (`IN (...)`) salvo `relationLoadStrategy: 'join'` | "2 queries fijas en vez de N+1"; `_count` para contar | corregido |
| S2-4 | importante | `connect` de §5.4 sobre un par ya sembrado → `P2002`; sin archivo definido | `src/playground.ts` | corregido |
| S2-5 | importante | "clave foránea compuesta" + `ALTER TABLE … UNIQUE`: son 2 FK simples y Prisma genera `CREATE UNIQUE INDEX` | Proyectar el SQL real del repo | corregido |
| S2-6 | importante | Timing: 90 min a modelado, 25 a transacciones + N+1, práctica 20 | D10 | corregido |
| S2-7 | importante | `enrollStudent` lanza `Error` genérico → 500 en S3 | `ConflictError` (409) | corregido |
| S2-8 | menor | Práctica "3 estados" con 1 alumno y `@@unique` | Seed con ≥ 3 alumnos | corregido |
| S2-9 | menor | Paginación: `orderBy` sin desempate; no se muestra la primera página | `[{ createdAt: 'desc' }, { id: 'desc' }]` | corregido |

## Sesión 3 — APIs REST

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S3-1 | crítico | `createCourseSchema` sin `instructorId` (obligatorio en el modelo) → POST da 500 | Temporal en el body; S4 lo mueve a `req.user` | corregido |
| S3-2 | crítico | Solo se mapea `P2002`: `P2025` (no existe) y FK (`P2003`) dan 500; borrar un curso con inscripciones pasa seguro | Mapear 404 / 409 | corregido |
| S3-3 | crítico | Listado filtra `published: true` pero el schema de creación no tiene `published` → lo creado nunca aparece | `published` opcional en el schema | corregido |
| S3-4 | importante | `params`/`query` sin validar (`NaN` → 500), sin tope de `pageSize` ni `orderBy` | `z.coerce`, `.max(50)`, `orderBy` | corregido |
| S3-5 | importante | Endpoints de enrollments diseñados pero no implementados (S5 los usa) | Implementar en el repo | corregido |
| S3-6 | importante | El enunciado no fija nombres/firmas que S4 y S6 asumen | Firmas fijas en el enunciado | corregido |
| S3-7 | importante | Práctica de 25 min para ~16 piezas | 45 min (D10) + `.http` con los casos | corregido |
| S3-8 | menor | JSON mal formado → 500 | Mapear `entity.parse.failed` a 400 | corregido |
| S3-9 | menor | `coursesController = { create }` pisa `list` | Objeto completo | corregido |
| S3-10 | menor | DELETE idempotente vs 404 en el segundo: explicar que es sobre el estado | Nota | corregido |
| S3-11 | menor | `Decimal` se serializa como string en JSON | Mención | corregido |

## Sesión 4 — Autenticación y autorización

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S4-1 | crítico | Seeds con contraseñas en claro → login nunca funciona; no hay forma de obtener tokens de INSTRUCTOR/ADMIN | Re-seed con hash: 2 INSTRUCTOR, 1 STUDENT, 1 ADMIN | corregido |
| S4-2 | crítico | `createCourse` no recibe `instructorId` de `req.user`; no se muestran controllers con `req.user` ni `deleteCourse` | Mostrar controllers | corregido |
| S4-3 | crítico | `sub: user.id` (número) tipado como `string` → comparaciones de ownership fallan en silencio | `sub: String(user.id)` + `Number(req.user.sub)` | corregido |
| S4-4 | importante | "register y login devuelven el mismo mensaje" es falso (409 en register); login sin usuario no ejecuta hash → timing de enumeración | Hash ficticio; reconocer el oráculo de register | corregido |
| S4-5 | importante | `jwt.verify` sin `algorithms`; `JWT_SECRET!` sin `dotenv` ni validación | `config.ts` que falla al arrancar | corregido |
| S4-6 | importante | `authRouter` no se monta; rutas `/auth` vs `/api/v1/auth` | `app.ts` actualizado | corregido |
| S4-7 | importante | `curl` sin `Content-Type`; `requireRole` devuelve 403 sin `req.user` (debería 401) | Corregir | corregido |
| S4-8 | importante | No queda claro qué es live-coding; práctica corta | Declararlo; reducir práctica a ownership + pruebas | corregido |
| S4-9 | importante | Inscripciones abiertas: cualquiera inscribe/desinscribe a otro | `userId` desde `req.user` | corregido |
| S4-10 | menor | Sin `.max(72)` (bcrypt), sin normalizar email, rol desfasado en el JWT, refresh token en body, "rompería los rainbow tables" | Ajustes | corregido |

## Sesión 5 — OWASP y hardening

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S5-1 | crítico | Práctica protege `GET /users/:id/enrollments`, que nunca se construye | Darlo hecho en `s5-start` | corregido |
| S5-2 | crítico | `req.user.sub === req.params.id` falla siempre (número vs string) | Ver S4-3 | corregido |
| S5-3 | importante | "CORS protege contra peticiones no autorizadas": falso; CORS no es auth ni anti-CSRF | Reescribir la nota | corregido |
| S5-4 | importante | Promesa rota de S4: "XSS y CSRF en profundidad" no aparece | 10 min cookie `httpOnly` + `SameSite` vs `localStorage` | corregido |
| S5-5 | importante | Orden de middlewares no indicado; sin `trust proxy` | `app.ts` completo con orden | corregido |
| S5-6 | importante | `.passthrough()` es un hombre de paja (`z.object` ya descarta claves); `unrecognized_keys` va a `formErrors`; el schema nuevo pierde `level`/`categoryId` | `createCourseSchema.partial().strict()` | corregido |
| S5-7 | importante | "✅ Corregido" pierde el bypass de ADMIN; `findUniqueOrThrow` → 500 | Reutilizar el código de S4 | corregido |
| S5-8 | menor | Helmet: clickjacking/HSTS poco relevantes en API JSON local; CSP rompe Swagger UI | Matizar | corregido |
| S5-9 | menor | Identificadores dinámicos: whitelist + `Prisma.sql`, no `$queryRawUnsafe` | Corregir | corregido |
| S5-10 | menor | 175 min de exposición antes de 25 de práctica | D10 | corregido |
| S5-11 | menor | Rate limiter en memoria interfiere con tests | `skip` en test o factoría | corregido |

## Sesión 6 — Testing backend

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S6-1 | crítico | Nada carga `.env.test` → los `deleteMany` irían contra la DB de desarrollo | `setupFiles` con `dotenv` + guarda `_test` | corregido |
| S6-2 | crítico | `POST /courses` → 201 imposible (ver S3-1/S4-2) | Repo de referencia | corregido |
| S6-3 | importante | La DB de test se explica una hora después de necesitarla | Mover §7.1 tras §3 | corregido |
| S6-4 | importante | Ficheros en paralelo comparten DB → tests intermitentes | `fileParallelism: false` | corregido |
| S6-5 | importante | Firma de `updateCourse` distinta entre S5 y S6 | Unificar | corregido |
| S6-6 | importante | Práctica sugiere testear `enrollStudent` "mockeando el repositorio" (no usa repositorio) | Quitar o refactorizar | corregido |
| S6-7 | importante | 2 semanas sin tocar el proyecto: sin punto de partida común | Rama `s6-start` | corregido |
| S6-8 | importante | `rejects.toThrow(AppError)` no distingue 403 de 404 | `toMatchObject({ statusCode: 403 })` | corregido |
| S6-9 | menor | `beforeEach` dentro de un `describe` | `resetDb()` a nivel de fichero | corregido |
| S6-10 | menor | Rate limit da 429 en suites con varios logins | Ver S5-11 | corregido |
| S6-11 | menor | S5 y S6 se presentan ambas como "cierre del bloque" | Alinear discurso | corregido |

## Oportunidades IA (D3, D4, D11)

| Sesión | Pieza "generada por IA" congelada | El alumno… | Sustituye |
|---|---|---|---|
| S1 | `src/crud.ts` | lo revisa con checklist (instancia por función, `Float`, `findFirst`, `P2002`, `$disconnect`) | el CRUD dictado (§7) |
| S2 | listado con N+1 + `enrollStudent` con carrera | cuenta queries con `log`; rompe el aforo con `Promise.all` | exposición de §7 |
| S3 | repositorio + servicio | busca lo que falta (orden, P2025/P2003, validación de params) | la mitad de la práctica |
| S4 | middleware de auth con fallos sutiles (`jwt.decode`, sin `algorithms`, `catch { next() }`, secreto por defecto) | lo audita y corrige | el live-coding de `requireAuth` |
| S5 | `PATCH /courses/:id` vulnerable + paquete sugerido inexistente (slopsquatting) | mapea fallos a API1/API3/API8; verifica con `npm view` | parte del panorama OWASP |
| S6 | suite de tests generada | la evalúa con una mutación (`!isOwner && !isAdmin` invertido) | la práctica final |

## Descubierto al construir el repo (no estaba en ninguna documentación)

| ID | Hallazgo | Cómo se resolvió |
|---|---|---|
| R1 | La carrera de aforo **no se reproduce en local** sin latencia entre lectura y escritura | La demo simula `latencyMs: 100`: READ COMMITTED → 2 inscritos / 1 plaza, siempre |
| R2 | Con `@prisma/adapter-pg`, el fallo de serialización llega como `DriverAdapterError` con `cause.kind === 'TransactionWriteConflict'` (SQLSTATE 40001) si Postgres aborta en el COMMIT, y como `P2034` si aborta en una sentencia (corregido el 13 nov tras la simulación: 3 de 4 frente a 1 de 4) | `isSerializationFailure` contempla ambos; se enseña como "verifica contra la realidad" |
| R3 | `include` = 2 queries (`IN (...)`), no un JOIN; `relationLoadStrategy: 'join'` es preview en Prisma 7 | Demo 4 → 2 → 1 queries (N+1 / include / `_count`) |
| R4 | npm 11 bloquea los scripts de instalación (Prisma engines, esbuild, argon2): salen avisos `allow-scripts` | Inocuo para este stack (verificado); nota en S1 |
| R5 | `npm i typescript` instala TypeScript 7 (nativo) | Compila todo sin cambios; nota en S1 |
| R6 | `prisma init` genera `prisma7.config.ts` (no `prisma.config.ts`) y mete *skills* para agentes de IA (`.claude/`, `.agents/`, `.windsurf/`) | Nombre correcto verificado (`Loaded Prisma config from prisma7.config.ts`); skills eliminadas del repo; nota en S1 enlazada al hilo de IA |
| R7 | Express 5: `req.query` es de solo lectura (un middleware no puede reasignarlo) | Query/params se validan con `schema.parse()` en el controlador; `ZodError` → 400 en el errorHandler |
| R8 | `express-rate-limiter` **existe** y no es el oficial (`express-rate-limit`): 781 vs 95,8 M descargas/semana | Ejemplo de slopsquatting en S5 |
| R9 | El código de IA de S1 (`@prisma/client` + `new PrismaClient()`) no arranca en Prisma 7 | Es el primer fallo del ejercicio de S1 |
| R10 | Los tests de IA de S6 siguen en verde con el ownership roto; la suite de referencia falla 2 | Ejercicio de mutación de S6 |
| R11 | `.env.example` tenía un secreto de ejemplo que pasaba la validación (≥ 32 caracteres) | Ahora `CAMBIA-ESTO`: la app no arranca hasta generar uno propio |
| R12 | `register` sin rate limit propio aunque el código decía "se mitiga en S5" | `registerRateLimiter` (10/hora) |
| R13 | `ILIKE` sin escapar `%`/`_`: `q=%%` devolvía todo | `escapeLike`; comprobado en `checks/s5.sh` |
| R14 | P2003 también salta al crear con un id relacionado inexistente; el mensaje decía solo "referenced" | Mensaje genérico de FK |
| R15 | Al cambiar a una rama `sN-start`, las migraciones tienen otro timestamp que las del alumno → `migrate dev` pide reset | Nota en S1: aceptar el reset y re-ejecutar el seed |

## Revisión pedagógica (11 nov 2026)

Diseño para el **alumno medio** (JS sí, TypeScript poco, Express visto una semana,
Docker a veces falla). Umbrales por sesión de 4 h: ≥ 45 % con las manos en el
teclado, ≤ 6 conceptos core (el resto, mención), ningún tramo > 20 min de
exposición sin actividad, cero deberes obligatorios.

| | Antes: slides · hands-on · core · práctica asignada/estimada | Después: slides · hands-on · core · práctica |
|---|---|---|---|
| S1 | 74 · 53 % · 11 · 35 / 45–60 min | 50 · 54 % · 6 · 55 min |
| S2 | 66 · 51 % · 15 · 30 / 35–50 | 50 · 48 % · 5 · 30 (la carrera pasa a demo guiada) |
| S3 | 60 · 42 % · 12 · 45 / 60–90 | 50 · 54 % · 5 · 65 (sin los endpoints de inscripciones) |
| S4 | 74 · 58 % · 13 · 35 / 40–60 | 50 · 64 %* · 5 · 46 |
| S5 | 65 · **28 %** · 11+10 · 35 / 35–50 | 50 · 56 % · 6 · 40 (5 minilabs) |
| S6 | 68 · 58 % · 12 · 40 / 25–40 | 50 · 58 % · 6 · 45 |

\* S4 cuenta el live-coding como manos en el teclado. **Corregido el 13 nov:** la simulación de alumno mostró que `requireAuth` no se puede teclear a la vez (se proyecta 5 min); el dato real ronda el 35 %. Ver `simulacion-alumno/`.

**Recuperación:** los alumnos trabajan en un clon de `academia-api` en su propia
rama. Cada sesión tiene `sN-start` (inicio) y `sN-checkpoint` (lo hecho en clase
justo antes de la práctica; verificado que sus checks fallan **solo** en lo que
pide la práctica). Plan B sin Docker: `npx prisma dev` (verificado; no sirve para
la demo de la carrera de S2). Checks multiplataforma: `npx tsx checks/sN.ts`.

**Pendiente de confirmar con coordinación:** si han visto TypeScript; Mongoose vs
driver nativo en el bloque Node; qué cubrió el bloque Express (S3 asume lo
básico); si el bloque tiene entregable evaluable; si en IA Aplicada (2–9 dic) ya
auditan tests generados (S6); cómo se distribuye el repo (GitHub o zip).

| ID | Hallazgo | Cómo se resolvió |
|---|---|---|
| R16 | Prisma 7 detecta cuándo lo ejecuta un agente de IA y **se niega** a `migrate reset` sin consentimiento explícito del usuario | Para humanos no cambia nada; buen ejemplo para el hilo de IA (si Copilot en modo agente intenta resetear la DB, Prisma pide confirmación) |
| R17 | El script `npm run seed` solo existía desde S3 | Añadido en S1 y S2 (ramas reconstruidas) |
| R18 | `s3-checkpoint` incluía `updateCourseSchema`, que es parte de la práctica | Quitado (con comentario `// Práctica:`) |
