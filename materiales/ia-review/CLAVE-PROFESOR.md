# Código "generado por IA" — clave del profesor

Piezas congeladas, con fallos elegidos, para el patrón **la IA genera → el
alumno audita**. Se comparten en el canal de la clase en el momento del
ejercicio (no van en `academia-api` para no destriparlas).

Todas se verificaron contra el repo de referencia (`academia-api`, rama de
la sesión correspondiente) el 11 nov 2026. **No las edites sin volver a
verificarlas.**

Por qué congeladas y no en vivo: la IA en vivo no es determinista (puede
acertar a la primera o fallar donde no interesa) y depende de la wifi. Si
alguien quiere generar la suya en vivo, perfecto como extra: que la compare
con esta.

**Cierre común a todas** (1 min): *"La IA no es el problema; el problema es
aceptar código que no sabes revisar. Hoy habéis revisado."*

---

## S1 · `s1-crud.ia.ts` — CRUD (sustituye el CRUD dictado de §7, 35 min)

**Dinámica:** 5 min presentación del código → 5 min revisión individual con la
checklist → 5 min en parejas → 15 min ejecutarlo, escribir `db.ts` y corregirlo en
`src/crud.ts` → 5 min puesta en común (igual que el doc §7).

| # | Fallo | Por qué importa | Comprobado |
|---|---|---|---|
| 1 | `import { PrismaClient } from '@prisma/client'` + `new PrismaClient()` sin adapter | **Es la API de Prisma ≤ 6.** Con Prisma 7 no arranca: `SyntaxError: … does not provide an export named 'PrismaClient'`. La IA se entrenó con código antiguo | ✓ error real |
| 2 | Un `new PrismaClient()` por función | Cada instancia abre su pool: en una API, conexiones agotadas | lectura |
| 3 | `findFirst({ where: { email } })` | `email` es `@unique` → `findUnique` (usa el índice y el tipo dice que es 0 o 1) | lectura |
| 4 | `password: 'ana1234'` | Contraseña en claro (se arregla en S4) | lectura |
| 5 | `catch { console.log('Error') }` | Se traga el error: `renameUser` devuelve `undefined` y nadie se entera | lectura |
| 6 | Sin `$disconnect()` / sin `main()` | El proceso puede quedarse colgado; top-level await sin estructura | lectura |

**Mensaje:** el fallo 1 es el más valioso — *la IA no sabe qué versión tienes
instalada; tú sí*. Conecta con "leed el changelog".

---

## S2 · `s2-listado-y-aforo.ia.ts` — N+1 y aforo (sustituye la exposición de §7)

**Dinámica:** (1) copiar `listStudents` a un script con `log: [{ emit: 'event',
level: 'query' }]` y contar → (2) predecir qué hace `enrollStudent` con dos
inscripciones a la vez y comprobarlo con la demo `src/playground/race.ts`
(`Promise.all` sobre un curso con `maxSeats: 1`).

| # | Fallo | Comprobado |
|---|---|---|
| 1 | N+1: una query por alumno (con 3 alumnos, 4 queries; con `include` son 2; con `_count`, 1) | ✓ `src/playground/n-plus-one.ts` |
| 2 | Aforo sin transacción: lectura y escritura separadas → sobreventa | ✓ `src/playground/race.ts` (2 inscritos / 1 plaza) |
| 3 | `count({ where: { courseId } })` cuenta también las `CANCELLED` | lectura |
| 4 | `new Error('Course full')` genérico → 500 en la API (S3) | lectura |

**Ojo:** incluso dentro de `$transaction` la carrera sigue con READ COMMITTED
(es el error de la versión anterior del material). La solución de referencia
es `Serializable` + reintento (`enrollStudent` en `academia-api`). La carrera
solo se ve con latencia entre lectura y escritura: la demo la simula con
`latencyMs: 100`.

**Ojo al comparar con la versión ingenua:** la función de la IA (sin transacción)
sobrevende casi siempre incluso sin latencia, mientras que la ingenua con
`$transaction` solo sobrevende con `latencyMs`. Que nadie concluya "la transacción
ayuda": lo que importa es leer y escribir por separado con READ COMMITTED; con
latencia real, las dos sobrevenden.

**El error del reintento:** llega como `P2034` si Postgres aborta en una sentencia
y como `DriverAdapterError` (`cause.kind === 'TransactionWriteConflict'`) si aborta
en el COMMIT (1 de 4 frente a 3 de 4 en la simulación del 13 nov). Por eso
`isSerializationFailure` mira los dos.

---

## S3 · `s3-repo-servicio.ia.ts` — repositorio + controlador (sustituye la mitad de la práctica)

| # | Fallo | Qué pasa | Comprobado |
|---|---|---|---|
| 1 | `findMany` sin `orderBy` | Paginación no determinista | lectura |
| 2 | `pageSize` sin tope | `?pageSize=1000000` → consulta enorme (API4) | lectura |
| 3 | `findUniqueOrThrow` en `findById` | `P2025` → si el errorHandler no lo mapea, **500** en vez de 404 | ✓ mapeo en `error-handler.ts` |
| 4 | `Number(req.params.id)` sin validar | `/courses/abc` → `NaN` → error de Prisma → 500 | ✓ `checks/s3.ts` |
| 5 | `create(data: any)` con `req.body` directo | Sin validación: cualquier campo llega a Prisma (anticipa mass assignment, S5) | lectura |
| 6 | No filtra `published` en el listado | Se publican borradores | lectura |
| 7 | `create` responde 200 y `remove` 200 + `{ ok: true }` | Deberían ser 201 y 204 | lectura |
| 8 | Sin capa de servicio | El controlador habla con el repositorio: no hay dónde poner reglas (ownership en S4) | lectura |

---

## S4 · `s4-require-auth.ia.ts` — middleware de auth (sustituye el live-coding de `requireAuth`)

**Dinámica:** 12 min auditoría por parejas ("como una PR de un compañero") →
13 min corregir → 5 min puesta en común. Para cada fallo: *qué permite a un
atacante*.

| # | Fallo | Qué permite |
|---|---|---|
| 1 | `jwt.decode` en vez de `jwt.verify` | **No comprueba la firma**: cualquiera fabrica un token con `role: 'ADMIN'` (`checks/s4.ts` lo prueba contra la versión buena) |
| 2 | `role: req.headers['x-user-role'] ?? …` | Escalada de privilegios con una cabecera |
| 3 | `catch { next() }` | Si algo falla, **deja pasar** (fail-open). Debe ser fail-closed: 401 |
| 4 | `process.env.JWT_SECRET \|\| 'secret'` | Si falta la variable, el secreto es público. Debe fallar al arrancar (`config.ts`) |
| 5 | Sin `algorithms: ['HS256']` (en `signToken` y al verificar) | Tokens con otro algoritmo (`alg: none`, confusión de algoritmo) |
| 6 | Sin `expiresIn` | El token vale para siempre |
| 7 | `sub: user.id` (número) | `sub` es string por estándar; comparar con `===` falla en silencio (bug de ownership) |
| 8 | `(req as any).user` | Sin tipos: `req.user.role` puede ser cualquier cosa; no se valida el payload |

---

## S5 · `s5-patch-course.ia.ts` — endpoint vulnerable + slopsquatting (sustituye parte del panorama OWASP)

**Dinámica:** la tabla OWASP API Top 10 se rellena con estos fallos reales en
vez de leerla.

| # | Fallo | OWASP |
|---|---|---|
| 1 | Sin comprobación de ownership: cualquier autenticado edita cualquier curso | **API1** BOLA |
| 2 | `data: req.body` | **API3** mass assignment (`instructorId`, `price: 0`…) |
| 3 | `include: { instructor: true }` | **API3** excessive data exposure: **sale el hash de la contraseña** del instructor |
| 4 | `$queryRawUnsafe` con interpolación | Inyección SQL (`q=' OR '1'='1`) — en la versión buena `checks/s5.ts` lo prueba |
| 5 | `cors({ origin: '*', credentials: true })` | **API8** misconfiguration (y CORS no es autenticación) |
| 6 | Sin rate limiting en ningún sitio, `SELECT *` sin `LIMIT` | **API4** |
| 7 | `npm install express-rate-limiter` | **Paquete equivocado.** Existe, pero no es el oficial: `express-rate-limiter` (781 descargas/semana, sin publicar desde 2022) vs `express-rate-limit` (95,8 M/semana). Datos de npm del 4–10 nov 2026 |

**Slopsquatting (2 min):** los asistentes inventan o confunden nombres de
paquetes; un atacante puede registrar el nombre inventado con código
malicioso. Antes de instalar: `npm view <paquete>` → autor, fecha, repo, y
descargas en npmjs.com. Ejemplo de nombre plausible que **no existe** hoy:
`express-ratelimit-middleware` (cualquiera podría registrarlo mañana).

**Secretos y prompts (1 min):** no pegar `.env`, `JWT_SECRET` ni datos de
clientes en un chat de IA.

---

## S6 · `s6-tests.ia.test.ts` — tests generados (sustituye la práctica final)

**Dinámica:** copiar a `src/services/`, ejecutar (verde), aplicar la mutación,
ejecutar otra vez.

**Resultado verificado:** los 3 tests pasan con el código correcto **y siguen
pasando con el ownership roto**. La suite de referencia
(`courses.service.test.ts`) falla 2 tests con la misma mutación.

| # | Test | Problema |
|---|---|---|
| 1 | "llama al repositorio" | Comprueba implementación (que se llamó a `findById`), no comportamiento; además `.catch(() => {})` se traga cualquier fallo |
| 2 | "devuelve el curso actualizado" | **Tautológico**: llama al mock y comprueba lo que devuelve el mock. No ejecuta el servicio |
| 3 | "lanza un error si algo va mal" | `toThrow(AppError)` no distingue 403 de 404; solo prueba el caso "no existe" |
| — | Falta | El caso 403 (no dueño), el caso ADMIN, y comprobar que `update` **no** se llama cuando se rechaza |

**Medido el 15 nov:** con `&&` → `||` (`!isOwner || !isAdmin`) la suite completa
da 2 fallos, los dos en `courses.service.test.ts` (dueño y ADMIN). Con la mutación
de la slide 45 (`isOwner && !isAdmin`) da 3: dos unitarios más el PATCH de
integración.

**Criterio de "hecho" de la práctica:** suite verde **y** al menos un test
que falle con la mutación.
