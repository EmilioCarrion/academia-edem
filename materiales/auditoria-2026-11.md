# Auditoría del material — noviembre 2026

Auditoría del bloque **ORMs, APIs REST y Seguridad + Testing Backend** (6 sesiones)
hecha el 11 nov 2026, antes del envío a coordinación (16 nov).

**Método:** 6 revisores independientes (uno por sesión, leyendo también las
sesiones vecinas para continuidad) + una verificación de versiones contra
npm, changelogs y documentación oficial. Los críticos se verificaron contra
los documentos antes de registrarlos.

**Estado:** `pendiente` · `corregido` · `descartado` (con motivo).

## Decisiones tomadas

| # | Decisión |
|---|---|
| D1 | Auditar corrección técnica, actualidad, coherencia entre sesiones y pedagogía (en ese orden de prioridad) |
| D2 | Los documentos `.md` son la fuente de verdad; slides y PDF se regeneran desde ellos |
| D3 | IA como hilo transversal: el alumno usa IA para generar y **audita** lo generado, más seguridad del código generado por IA. Construir features con LLMs queda fuera (lo cubre el bloque IA Aplicada) |
| D4 | El contenido de IA **sustituye** minutos, no los añade |
| D5 | Se mantiene TypeScript con un mini-intro en S1. **Pendiente de confirmar** con coordinación/profesor del bloque Node si han visto TS |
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
| V1 | crítico | `npm install prisma` sin pin instala hoy `8.0.0-rc.33` junto a `@prisma/client` 7.10 | Pin `prisma@7` y `@prisma/client@7` | pendiente |
| V2 | crítico | Prisma 7: generator `prisma-client` con `output`; `url` sale del schema a `prisma.config.ts`; `.env` no se carga solo (`dotenv/config`); driver adapter obligatorio (`@prisma/adapter-pg`); ESM; import desde el output generado | Reescribir setup S1 §4–§7 e imports de S3 | pendiente |
| V3 | crítico | `migrate dev` ya no ejecuta `prisma generate` (la nota de S1 §8 lo afirma) | `generate` explícito tras cada migración | pendiente |
| V4 | importante | Express 5 reenvía errores async a `next`: `asyncHandler` sobra (S3 §7.3, S4) | Quitarlo; mencionar como "si estás en Express 4" | pendiente |
| V5 | importante | OWASP: Argon2id primero, bcrypt "solo legado" (S4 §3, checklists S4/S5) | Argon2id principal | pendiente |
| V6 | menor | Zod 4: `.flatten()`, `z.string().email()`, `.passthrough()`, `ZodSchema` deprecados | `z.flattenError`, `z.email()`, `z.looseObject`, `z.ZodType` | pendiente |
| V7 | menor | express-rate-limit: `max` → `limit`, `standardHeaders: 'draft-8'` | Actualizar S5 §5 | pendiente |
| V8 | menor | `jwt.verify` sin `algorithms` | `{ algorithms: ['HS256'] }` | pendiente |
| V9 | menor | Node no fijado; LTS activa = 26, Vitest 5 pide ≥ 22.12 | Requisito Node ≥ 24 | pendiente |
| V10 | menor | `postgres:16` funciona; actual 18 (cambia la ruta del volumen) | Mantener 16 o subir a 18 con `/var/lib/postgresql` | pendiente |
| V11 | menor | OWASP Top 10 LLM 2026 y Agentic 2026 publicados | Mención en S5 | pendiente |
| V12 | menor | Vitest 5: `clearMocks: true` por defecto | Mención en S6 | pendiente |

## Sesión 1 — Fundamentos ORM + Prisma

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S1-1 | crítico | `User` no tiene el campo inverso de `Course.instructor` → `migrate dev` falla | `coursesTaught Course[]` en `User` | pendiente |
| S1-2 | crítico | TypeScript/`tsx`/`@types/node`/`tsconfig` nunca se instalan; "lo que tengáis configurado en el máster" no existe | Instalar en §4.2 + mini-intro TS | pendiente |
| S1-3 | importante | Snippets con top-level `await` sin `main()` ni `$disconnect()`; no se dice en qué archivo va el CRUD | Plantilla `main().finally(...)`, `src/crud.ts` | pendiente |
| S1-4 | importante | `level` es "extensión opcional" pero S2 y S3 lo dan por existente | Hacerlo obligatorio | pendiente |
| S1-5 | importante | Seed no repetible (`@unique` de email/categoría) | `upsert` o limpieza inicial; criterio "corre dos veces" | pendiente |
| S1-6 | menor | "mañana/miércoles … N:M" — Category→Course es 1:N y la siguiente es el miércoles | Corregir frase | pendiente |
| S1-7 | menor | "healthy" sin `healthcheck` en compose | Añadir `pg_isready` | pendiente |
| S1-8 | menor | "MongoDB desde el driver nativo" vs "Mongoose, el que ya conocéis" | Confirmar con el bloque Node | pendiente |
| S1-9 | menor | `cat .gitignore` sin `git init` ni `.gitignore` creados | Pasos explícitos | pendiente |
| S1-10 | menor | Setup de 30 min ajustado (descarga de imagen por wifi) | `docker pull` en el mensaje previo; recortar §3 a 10 min | pendiente |

## Sesión 2 — Prisma avanzado

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S2-1 | crítico | `enrollStudent`: con READ COMMITTED dos inscripciones concurrentes sobrevenden; cuenta también `CANCELLED`; la nota afirma lo contrario | D9 | pendiente |
| S2-2 | crítico | Demo "seed dos veces → error de `@@unique` en enrollment" falla antes en `user.create` (email único) | Seed con `upsert` salvo enrollment | pendiente |
| S2-3 | importante | "`include` = 1 sola query con JOIN": Prisma lanza 2 queries (`IN (...)`) salvo `relationLoadStrategy: 'join'` | "2 queries fijas en vez de N+1"; `_count` para contar | pendiente |
| S2-4 | importante | `connect` de §5.4 sobre un par ya sembrado → `P2002`; sin archivo definido | `src/playground.ts` | pendiente |
| S2-5 | importante | "clave foránea compuesta" + `ALTER TABLE … UNIQUE`: son 2 FK simples y Prisma genera `CREATE UNIQUE INDEX` | Proyectar el SQL real del repo | pendiente |
| S2-6 | importante | Timing: 90 min a modelado, 25 a transacciones + N+1, práctica 20 | D10 | pendiente |
| S2-7 | importante | `enrollStudent` lanza `Error` genérico → 500 en S3 | `ConflictError` (409) | pendiente |
| S2-8 | menor | Práctica "3 estados" con 1 alumno y `@@unique` | Seed con ≥ 3 alumnos | pendiente |
| S2-9 | menor | Paginación: `orderBy` sin desempate; no se muestra la primera página | `[{ createdAt: 'desc' }, { id: 'desc' }]` | pendiente |

## Sesión 3 — APIs REST

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S3-1 | crítico | `createCourseSchema` sin `instructorId` (obligatorio en el modelo) → POST da 500 | Temporal en el body; S4 lo mueve a `req.user` | pendiente |
| S3-2 | crítico | Solo se mapea `P2002`: `P2025` (no existe) y FK (`P2003`) dan 500; borrar un curso con inscripciones pasa seguro | Mapear 404 / 409 | pendiente |
| S3-3 | crítico | Listado filtra `published: true` pero el schema de creación no tiene `published` → lo creado nunca aparece | `published` opcional en el schema | pendiente |
| S3-4 | importante | `params`/`query` sin validar (`NaN` → 500), sin tope de `pageSize` ni `orderBy` | `z.coerce`, `.max(50)`, `orderBy` | pendiente |
| S3-5 | importante | Endpoints de enrollments diseñados pero no implementados (S5 los usa) | Implementar en el repo | pendiente |
| S3-6 | importante | El enunciado no fija nombres/firmas que S4 y S6 asumen | Firmas fijas en el enunciado | pendiente |
| S3-7 | importante | Práctica de 25 min para ~16 piezas | 45 min (D10) + `.http` con los casos | pendiente |
| S3-8 | menor | JSON mal formado → 500 | Mapear `entity.parse.failed` a 400 | pendiente |
| S3-9 | menor | `coursesController = { create }` pisa `list` | Objeto completo | pendiente |
| S3-10 | menor | DELETE idempotente vs 404 en el segundo: explicar que es sobre el estado | Nota | pendiente |
| S3-11 | menor | `Decimal` se serializa como string en JSON | Mención | pendiente |

## Sesión 4 — Autenticación y autorización

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S4-1 | crítico | Seeds con contraseñas en claro → login nunca funciona; no hay forma de obtener tokens de INSTRUCTOR/ADMIN | Re-seed con hash: 2 INSTRUCTOR, 1 STUDENT, 1 ADMIN | pendiente |
| S4-2 | crítico | `createCourse` no recibe `instructorId` de `req.user`; no se muestran controllers con `req.user` ni `deleteCourse` | Mostrar controllers | pendiente |
| S4-3 | crítico | `sub: user.id` (número) tipado como `string` → comparaciones de ownership fallan en silencio | `sub: String(user.id)` + `Number(req.user.sub)` | pendiente |
| S4-4 | importante | "register y login devuelven el mismo mensaje" es falso (409 en register); login sin usuario no ejecuta hash → timing de enumeración | Hash ficticio; reconocer el oráculo de register | pendiente |
| S4-5 | importante | `jwt.verify` sin `algorithms`; `JWT_SECRET!` sin `dotenv` ni validación | `config.ts` que falla al arrancar | pendiente |
| S4-6 | importante | `authRouter` no se monta; rutas `/auth` vs `/api/v1/auth` | `app.ts` actualizado | pendiente |
| S4-7 | importante | `curl` sin `Content-Type`; `requireRole` devuelve 403 sin `req.user` (debería 401) | Corregir | pendiente |
| S4-8 | importante | No queda claro qué es live-coding; práctica corta | Declararlo; reducir práctica a ownership + pruebas | pendiente |
| S4-9 | importante | Inscripciones abiertas: cualquiera inscribe/desinscribe a otro | `userId` desde `req.user` | pendiente |
| S4-10 | menor | Sin `.max(72)` (bcrypt), sin normalizar email, rol desfasado en el JWT, refresh token en body, "rompería los rainbow tables" | Ajustes | pendiente |

## Sesión 5 — OWASP y hardening

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S5-1 | crítico | Práctica protege `GET /users/:id/enrollments`, que nunca se construye | Darlo hecho en `s5-start` | pendiente |
| S5-2 | crítico | `req.user.sub === req.params.id` falla siempre (número vs string) | Ver S4-3 | pendiente |
| S5-3 | importante | "CORS protege contra peticiones no autorizadas": falso; CORS no es auth ni anti-CSRF | Reescribir la nota | pendiente |
| S5-4 | importante | Promesa rota de S4: "XSS y CSRF en profundidad" no aparece | 10 min cookie `httpOnly` + `SameSite` vs `localStorage` | pendiente |
| S5-5 | importante | Orden de middlewares no indicado; sin `trust proxy` | `app.ts` completo con orden | pendiente |
| S5-6 | importante | `.passthrough()` es un hombre de paja (`z.object` ya descarta claves); `unrecognized_keys` va a `formErrors`; el schema nuevo pierde `level`/`categoryId` | `createCourseSchema.partial().strict()` | pendiente |
| S5-7 | importante | "✅ Corregido" pierde el bypass de ADMIN; `findUniqueOrThrow` → 500 | Reutilizar el código de S4 | pendiente |
| S5-8 | menor | Helmet: clickjacking/HSTS poco relevantes en API JSON local; CSP rompe Swagger UI | Matizar | pendiente |
| S5-9 | menor | Identificadores dinámicos: whitelist + `Prisma.sql`, no `$queryRawUnsafe` | Corregir | pendiente |
| S5-10 | menor | 175 min de exposición antes de 25 de práctica | D10 | pendiente |
| S5-11 | menor | Rate limiter en memoria interfiere con tests | `skip` en test o factoría | pendiente |

## Sesión 6 — Testing backend

| ID | Sev. | Hallazgo | Fix | Estado |
|---|---|---|---|---|
| S6-1 | crítico | Nada carga `.env.test` → los `deleteMany` irían contra la DB de desarrollo | `setupFiles` con `dotenv` + guarda `_test` | pendiente |
| S6-2 | crítico | `POST /courses` → 201 imposible (ver S3-1/S4-2) | Repo de referencia | pendiente |
| S6-3 | importante | La DB de test se explica una hora después de necesitarla | Mover §7.1 tras §3 | pendiente |
| S6-4 | importante | Ficheros en paralelo comparten DB → tests intermitentes | `fileParallelism: false` | pendiente |
| S6-5 | importante | Firma de `updateCourse` distinta entre S5 y S6 | Unificar | pendiente |
| S6-6 | importante | Práctica sugiere testear `enrollStudent` "mockeando el repositorio" (no usa repositorio) | Quitar o refactorizar | pendiente |
| S6-7 | importante | 2 semanas sin tocar el proyecto: sin punto de partida común | Rama `s6-start` | pendiente |
| S6-8 | importante | `rejects.toThrow(AppError)` no distingue 403 de 404 | `toMatchObject({ statusCode: 403 })` | pendiente |
| S6-9 | menor | `beforeEach` dentro de un `describe` | `resetDb()` a nivel de fichero | pendiente |
| S6-10 | menor | Rate limit da 429 en suites con varios logins | Ver S5-11 | pendiente |
| S6-11 | menor | S5 y S6 se presentan ambas como "cierre del bloque" | Alinear discurso | pendiente |

## Oportunidades IA (D3, D4, D11)

| Sesión | Pieza "generada por IA" congelada | El alumno… | Sustituye |
|---|---|---|---|
| S1 | `src/crud.ts` | lo revisa con checklist (instancia por función, `Float`, `findFirst`, `P2002`, `$disconnect`) | el CRUD dictado (§7) |
| S2 | listado con N+1 + `enrollStudent` con carrera | cuenta queries con `log`; rompe el aforo con `Promise.all` | exposición de §7 |
| S3 | repositorio + servicio | busca lo que falta (orden, P2025/P2003, validación de params) | la mitad de la práctica |
| S4 | middleware de auth con fallos sutiles (`jwt.decode`, sin `algorithms`, `catch { next() }`, secreto por defecto) | lo audita y corrige | el live-coding de `requireAuth` |
| S5 | `PATCH /courses/:id` vulnerable + paquete sugerido inexistente (slopsquatting) | mapea fallos a API1/API3/API8; verifica con `npm view` | parte del panorama OWASP |
| S6 | suite de tests generada | la evalúa con una mutación (`!isOwner && !isAdmin` invertido) | la práctica final |
