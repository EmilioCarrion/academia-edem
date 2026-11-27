# Sesión 3 — Diseño de APIs REST con Express

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Jueves 26 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Express 5, Prisma 7, Zod 4
**Continúa de:** [Sesión 2 — Relaciones, queries y transacciones](./sesion-02-relaciones-prisma.md)
**Repo:** `academia-api` · partimos de `s3-start` (= final de la sesión 2) · punto de control `s3-checkpoint` (antes de la práctica) · terminamos en `s3-end` (= `s4-start`)

<!-- alumno:fuera -->

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar). Marcas para la web del curso: `<!-- copia S3-NN -->` (bloque copiable, mismo ID que la slide), `alumno:fuera` (no sale en la web) y `solucion` (sale cuando publicas la sesión).

> **Carga de la sesión**
>
> - **Conceptos core (5):** recursos, verbos y códigos de estado · arquitectura en capas · validación con Zod (incluida la trampa de `req.query` en Express 5) · `errorHandler` centralizado (errores de Prisma → HTTP) · auditoría de código generado por IA.
> - **Solo mención:** statelessness, versionado, el matiz de la idempotencia, `Decimal` como string, `PUT` y `422`.
> - **Manos al teclado:** 130 de 240 min (**54 %**). Primer teclado en el minuto 45. En los code-along se copia de la web (📋) y se teclea a mano solo lo que enseña la idea (✍️): `listCoursesQuerySchema`, el `list` del controlador, parte de `createCourseSchema` y los `if` del `errorHandler`.
> - **Práctica:** 65 min (auditoría de la IA + CRUD de `Course`).
> - **Deberes:** ninguno. Lo que no termines en clase está en `s3-end`.

<!-- /alumno:fuera -->

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Diseñar endpoints REST: recursos en la URL, el verbo HTTP adecuado y el código de estado correcto.
2. Estructurar una API en capas: controlador → servicio → repositorio.
3. Validar body, query y params con Zod (y esquivar la trampa de `req.query` en Express 5).
4. Centralizar el manejo de errores en un único middleware, incluidos los errores de Prisma.
5. Construir el CRUD REST de `Course` sobre esas capas.
6. Auditar código de API generado por IA y corregirlo.

Hoy pasamos de "scripts que ejecutan queries" a "una API real que otros pueden consumir". Todo lo que hicimos con Prisma en las dos sesiones anteriores se queda igual — hoy le ponemos una capa HTTP encima.

---

## Cómo trabajamos hoy

Trabajáis en vuestro clon de `academia-api`, **en vuestra propia rama**. **Sigue en tu rama. Si los checks del inicio de la sesión fallan o vas tarde, usa la receta "Cambiar de rama".** Checks del inicio de hoy: `npm run seed` → `Seed OK: 3 cursos, 3 inscripciones` y `npm run typecheck` sin errores. Hay dos puntos de rescate.

**Bloques para copiar: web del curso → Sesión 3 → Chuleta.** Cada bloque tiene un ID (📋 S3·07) que verás en la slide. Lo que enseña la idea se teclea a mano (lo marcamos con ✍️); el resto (imports, ficheros enteros, comandos, `curl`) se copia de la web.

**¿No pasas los checks del inicio?** Al principio de la clase, la receta única **"Cambiar de rama"** (la misma en todas las sesiones). En vuestro clon las ramas del curso solo existen como `origin/…`, por eso el `fetch`:

<!-- copia S3-01: receta «Cambiar de rama» a s3-start (terminal) -->

```bash
# Windows: todo en Git Bash (no PowerShell)
git add -A && git commit -m "wip: mi trabajo"   # guarda lo tuyo (si hay algo)
git fetch origin
git switch -c mi-s3 origin/s3-start   # checkpoint: mi-s3-cp origin/s3-checkpoint
npm install
npx prisma generate
npx prisma migrate dev   # desde tu rama pedirá reset (esperado): npx prisma migrate reset y npm run seed
```

Si vienes de tu propia rama, `migrate dev` **pedirá reset**: es lo esperado (tus migraciones tienen otro timestamp que las del repo); después, `npm run seed`. Traer un solo fichero: `git checkout origin/s3-checkpoint -- ruta/del/fichero`. El seed es `npm run seed` (existe desde la sesión 1). **Windows: todo en Git Bash (no PowerShell)**; ahí funcionan tal cual el `&&`, los `curl` y el `export` de la chuleta de §4.5.

**Antes de la práctica, el punto de control.** `s3-checkpoint` es exactamente lo que vamos a escribir juntos hasta las 18:05, más dos cosas que os damos hechas: los endpoints de inscripción y el script de comprobación `checks/s3.ts`. ¿Tienes la primera mitad? El criterio: con la API arrancada, `curl -i "$API/courses?page=abc"` responde **400**. Si es así, **sigue en tu rama** y trae solo lo nuevo; si no, la receta al punto de control. Los comandos de las dos vías están en §7 (📋 S3·22 y 📋 S3·23).

> 🧑‍🏫 **Profesor:** el reparto del repo a los alumnos (GitHub o zip) está **pendiente de decidir**: resuélvelo antes del 26 y ajusta estas instrucciones (si es zip, las ramas tienen que ir dentro del `.git`). El punto de control es para quien no tiene la primera mitad (criterio: `?page=abc` → `400`); quien la tiene se queda en su rama y se trae las piezas dadas con el `git checkout` de §7 (📋 S3·22). Así el código propio de S1–S3 llega hasta la S6. Quien se queda en su rama no tiene los comentarios `// Práctica:` del repositorio, el servicio y el controlador: le basta la tabla de firmas del enunciado.

---

<!-- alumno:fuera -->

## Timing de la sesión (240 min)

| Hora | Duración | Bloque | Tipo |
|---|---|---|---|
| 15:30–15:40 | 10 min | Arranque: de scripts a API + comprobar el entorno | Exposición |
| 15:40–16:05 | 25 min | REST en 25 min: recursos, verbos, códigos (escenarios a clase) + diseño de endpoints | Exposición participativa |
| 16:05–16:15 | 10 min | Arquitectura en capas | Exposición |
| 16:15–16:45 | 30 min | **Code-along:** Express 5 + `GET /courses` (copiáis de la web, leemos juntos, tecleáis las líneas ✍️) | **Manos** |
| 16:45–17:00 | 15 min | ☕ Descanso | — |
| 17:00–17:10 | 10 min | Zod: schemas, `coerce` y la trampa de `req.query` | Exposición |
| 17:10–17:30 | 20 min | **Code-along:** `course.schema.ts` + `validateBody` (📋 `validateBody` copiado y leído) | **Manos** |
| 17:30–17:40 | 10 min | Errores: el problema, `AppError`, Express 5 y los errores async | Exposición |
| 17:40–17:55 | 15 min | **Code-along:** `errorHandler` (✍️ los `if` a mano) + `?page=abc` → `400` | **Manos** |
| 17:55–18:05 | 10 min | ☕ Descanso | — |
| 18:05–18:13 | 8 min | Punto de control + inscripciones "ya hechas, miradlas" | Exposición |
| 18:13–19:18 | 65 min | **Práctica:** auditar el código de la IA + CRUD de `Course` | **Manos** |
| 19:18–19:30 | 12 min | Cierre, adelanto sesión 4 y valoración | Exposición |

**Manos al teclado:** 30 + 20 + 15 + 65 = **130 min de 240 (54 %)**; sin contar los descansos, 130 de 215 (60 %). Ningún tramo pasa de 20 min de exposición sin una actividad: los escenarios de códigos y el diseño de endpoints rompen el bloque REST.

> 🧑‍🏫 **Profesor:** la teoría REST baja de ~50 a 25 min **asumiendo que el bloque de Node + Express (11–17 nov, otro profesor) ya cubrió lo básico**: `express()`, rutas, middlewares, verbos y códigos de estado. **Ajusta tras hablar con ese profesor antes del 26**: qué versión de Express usaron (si fue la 4, las dos diferencias que nos afectan son §5.3 y §6.2) y si separaron `app.ts`/`server.ts`. Si no vieron verbos ni códigos, quita 5 min a capas y dáselos a §2 — no a costa del live-coding ni de la práctica.

<!-- /alumno:fuera -->

---

## 1. Arranque: de scripts a API (10 min)

> 🧑‍🏫 **Profesor:** pregunta directa: *"Hasta ahora habéis ejecutado vuestras queries de Prisma desde un script de Node que corríais vosotros a mano. ¿Cómo haría un frontend, una app móvil o un compañero de equipo para usar estos datos?"* Deja que lleguen solos a "necesitan un servidor HTTP que exponga esto". Esa es la motivación de todo el día. En los últimos 5 min, que todos comprueben que están en `s3-start` o equivalente (`git status`) y que el seed corre; quien llegue roto, a la receta de "Cómo trabajamos hoy". Que nadie se quede atrás aquí: a las 16:15 se escribe código.

---

## 2. REST en 25 minutos (25 min)

REST no es un protocolo ni una librería — es un estilo arquitectónico con unas reglas. Las que nos importan hoy:

### 2.1 Recursos, no acciones, en la URL

Las URLs representan **sustantivos** (recursos), no verbos. El verbo va en el método HTTP.

| ❌ Mal | ✅ Bien |
|---|---|
| `GET /getCourses` | `GET /courses` |
| `POST /createCourse` | `POST /courses` |
| `POST /deleteCourse?id=3` | `DELETE /courses/3` |
| `GET /courses/3/getEnrollments` | `GET /courses/3/enrollments` |

### 2.2 Verbos HTTP

| Verbo | Uso | ¿Body? |
|---|---|---|
| `GET` | Leer un recurso o colección | No |
| `POST` | Crear un recurso nuevo | Sí |
| `PATCH` | Actualizar parcialmente | Sí |
| `DELETE` | Eliminar un recurso | No (normalmente) |

**Idempotente** = repetir la petición deja el servidor en el mismo estado (no da la misma respuesta: el segundo `DELETE /courses/7` devuelve `404`, y está bien).

### 2.3 Códigos de estado

| Código | Significado | Cuándo usarlo hoy |
|---|---|---|
| `200 OK` | Éxito genérico | `GET` y `PATCH` correctos |
| `201 Created` | Recurso creado | `POST` correcto (con el recurso en el body) |
| `204 No Content` | Éxito sin body | `DELETE` correcto |
| `400 Bad Request` | Input inválido | Falla la validación (Zod), JSON mal formado |
| `404 Not Found` | El recurso no existe | id inexistente |
| `409 Conflict` | Choca con el estado actual | `@@unique` violado, borrar un curso con inscripciones |
| `500 Internal Server Error` | Error no controlado | Un bug. Nunca debería ser la respuesta a un input malo |

`401` y `403` llegan en la sesión 4 (autenticación y autorización).

> 🧑‍🏫 **Profesor:** no te quedes en la tabla, haz que la apliquen ya: lanza 4 escenarios en voz alta y que griten el código. *"Un alumno intenta inscribirse en un curso que no existe"* (`404`), *"alguien pide `/courses/abc`"* (`400`), *"se intenta borrar un curso que tiene alumnos inscritos"* (`409`), *"un instructor intenta borrar un curso de otro instructor"* (`403`: anticipo de la sesión 4, hoy no lo implementamos). Es la primera actividad del día: no te la saltes aunque vayas justo.

### 2.4 Menciones (no entran hoy)

- **Statelessness:** cada request lleva toda su información; el servidor no "recuerda" quién hizo login. Lo retomamos en la sesión 4 con JWT.
- **Versionado:** usamos `/api/v1/...` para que un cambio futuro no rompa a los clientes que ya existen.
- **`PUT`** reemplaza el recurso entero (hoy solo `PATCH`); **`422`** es una alternativa a `400` que algunos equipos usan.

### 2.5 Diseño de endpoints de AcademIA

Con el modelo de datos de las sesiones 1-2, lo diseñamos juntos en la pizarra. Así queda el reparto de hoy:

```
GET    /api/v1/courses                 → juntos (code-along): cursos publicados, filtro categoryId, page y pageSize ≤ 50
GET    /api/v1/courses/:id             → práctica
POST   /api/v1/courses                 → práctica
PATCH  /api/v1/courses/:id             → práctica
DELETE /api/v1/courses/:id             → práctica
POST   /api/v1/courses/:id/enrollments → ya hecho (punto de control): usa enrollStudent de la sesión 2
GET    /api/v1/users/:id/enrollments   → ya hecho (punto de control)
```

Una regla de nesting: **máximo un nivel** (`/courses/:id/enrollments`, no `/courses/:id/enrollments/:id/course`).

> 🧑‍🏫 **Profesor:** hazlo de forma participativa, no lo pongas ya hecho en pantalla. Pregunta *"¿cómo listaríais los cursos de un instructor concreto?"* y deja que propongan `/courses?instructorId=5` (filtro por query param) vs `/instructors/5/courses`. Ambas son defendibles — el objetivo es que argumenten el trade-off. Pregunta también *"¿por qué el listado tiene que tener un tope de `pageSize`?"* → si no, `?pageSize=1000000` es una consulta enorme gratis para cualquiera (lo retomamos como API4 en la sesión 5, y es uno de los fallos del código de la IA de la práctica).

---

## 3. Arquitectura en capas (10 min)

Si todo el código vive dentro del handler de Express, se vuelve imposible de testear y de mantener. Separamos en 3 capas:

```
Request → Router → Controller → Service → Repository → Prisma → DB
```

| Capa | Responsabilidad | NO debe hacer |
|---|---|---|
| **Router** | Mapear URL + verbo → controlador (y validar el body) | Lógica de negocio |
| **Controller** | Leer `req`, llamar al servicio, construir `res` | Saber nada de Prisma ni reglas de negocio |
| **Service** | Lógica de negocio (404 si no existe, reglas de dominio, transacciones) | Saber nada de `req`/`res` de Express |
| **Repository** | Acceso a datos (envuelve las llamadas a Prisma) | Lógica de negocio |

**¿Por qué?**

- **Testabilidad**: en la sesión de testing (14 dic) testearemos el service sin levantar Express.
- **Un sitio para las reglas**: en la sesión 4, "solo el dueño puede editar su curso" va en el service. Si el controlador habla directamente con el repositorio, no hay dónde ponerlo.
- **Cambio de capa de datos**: si mañana cambiáis Prisma por otra cosa, solo tocáis el repository.

**Estructura al final de hoy** (lo nuevo respecto a `s3-start`):

```
checks/
  s3.ts                       ← comprobación de la práctica (llega con el punto de control)
src/
  routes/          courses.routes.ts, users.routes.ts
  controllers/     courses.controller.ts, enrollments.controller.ts
  services/        courses.service.ts (enrollments.service.ts ya existe: sesión 2)
  repositories/    courses.repository.ts
  middlewares/     error-handler.ts, validate.ts
  schemas/         course.schema.ts, enrollment.schema.ts
  errors/          app-error.ts   ← antes src/errors.ts (sesión 2)
  app.ts
  server.ts
```

> 🧑‍🏫 **Profesor:** sé honesto sobre el coste — para un CRUD tan simple, 3 capas es "más código del estrictamente necesario". Dilo en voz alta: *"para este ejemplo es algo de over-engineering a propósito; en un proyecto real esta separación se paga sola en la segunda o tercera funcionalidad"*. Cierra con la pregunta *"¿dónde pondríais 'solo el dueño puede editar su curso'?"* → en el service. Y a teclado.

---

## 4. Code-along: Express 5 + `GET /courses` (30 min)

A partir de aquí, **code-along**: yo voy en pantalla; vosotros, en vuestra rama. Cada fichero se **copia de la web** (📋 con su ID, en la chuleta de la sesión 3), lo **leemos juntos** y **tecleáis a mano solo las líneas ✍️**, que son las que enseñan la idea: hoy, en esta parte, el `listCoursesQuerySchema` y el `list` del controlador.

### 4.1 Instalación y scripts

<!-- copia S3-02: instalar Express 5 y Zod (terminal) -->

```bash
npm install express zod
npm install -D @types/express
```

Hoy `npm install express` instala **Express 5** (5.3). Comprobadlo con `npm ls express`. En `package.json`, pega estas **dos** líneas al principio de `"scripts"`, justo después de la llave `{` (llevan su coma). `"seed"` y `"typecheck"` ya los tienes desde la sesión 1: no los dupliques (npm no se queja de una clave repetida y luego no sabes cuál vale).

<!-- copia S3-03: scripts dev y start (package.json, al principio de "scripts") -->

```json
"dev": "tsx watch src/server.ts",
"start": "tsx src/server.ts",
```

### 4.2 `src/server.ts` — arrancar el servidor

<!-- copia S3-04: server.ts completo -->

```ts
// src/server.ts
import { app } from './app.js';

const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  console.log(`AcademIA API escuchando en http://localhost:${PORT}`);
});
```

### 4.3 `src/app.ts` — la app, sin `listen()`

De momento, solo con el router de cursos (el `errorHandler` llega en §6 y el `usersRouter`, con el punto de control):

<!-- copia S3-05: app.ts completo (de momento) -->

```ts
// src/app.ts
import express from 'express';
import { coursesRouter } from './routes/courses.routes.js';

// La app se exporta sin arrancar: server.ts hace listen() y los tests
// (sesión 6) la usan directamente con Supertest.
export const app = express();

app.use(express.json());

app.use('/api/v1/courses', coursesRouter);
```

El proyecto es ESM (`"type": "module"`): los imports relativos llevan **`.js`** aunque el fichero sea `.ts`.

> 🧑‍🏫 **Profesor:** separar `app.ts` de `server.ts` es intencional: `app.ts` exporta la app sin hacer `listen()`, y eso es lo que en diciembre permite a Supertest testear la API **sin levantar un puerto real**. Plántalo hoy aunque se explote en 3 semanas. Ritmo del code-along: que copien el bloque de la web, lo lees en voz alta línea a línea y no avanzas hasta ver la mayoría de manos arriba ("lo tengo"). Las líneas ✍️ las tecleas tú en pantalla y ellos contigo; el resto no se teclea.

### 4.4 Repositorio, schema, servicio, controlador y ruta

<!-- copia S3-06: courses.repository.ts completo (de momento) -->

```ts
// src/repositories/courses.repository.ts (de momento, solo findMany)
import { prisma } from '../db.js';

export const coursesRepository = {
  findMany: (params: {
    skip: number; take: number; categoryId?: number;
  }) =>
    prisma.course.findMany({
      where: { categoryId: params.categoryId, published: true },
      skip: params.skip, take: params.take,
      // sin orden explícito, la paginación no es determinista
      orderBy: { id: 'asc' },
      include: { category: true },
    }),
};
```

El query string hay que validarlo y convertirlo (llega como texto). Escribimos ya el primer schema de Zod; en §5 vemos cómo funciona. En clase copiamos el esqueleto (el import, el `z.object` y el tipo) y tecleamos los tres campos; en 📋 S3·07 tienes el fichero completo.

<!-- copia S3-07: course.schema.ts completo (de momento, solo el del listado) -->

```ts
// src/schemas/course.schema.ts (de momento, solo el del listado)
import { z } from 'zod';

export const listCoursesQuerySchema = z.object({
  // ✍️ a mano: page, pageSize y categoryId, con z.coerce
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(10),
  categoryId: z.coerce.number().int().positive().optional(),
});

export type ListCoursesQuery = z.infer<typeof listCoursesQuerySchema>;
```

✍️ **Lo que se teclea en clase:** los tres campos con `z.coerce` dentro del `z.object` (el query string llega como texto).

El servicio traduce `page`/`pageSize` a `skip`/`take`, y no conoce `req` ni `res`:

<!-- copia S3-08: courses.service.ts completo (de momento) -->

```ts
// src/services/courses.service.ts
import { coursesRepository } from '../repositories/courses.repository.js';
import type { ListCoursesQuery } from '../schemas/course.schema.js';

export const coursesService = {
  listCourses: ({ page, pageSize, categoryId }: ListCoursesQuery) =>
    coursesRepository.findMany({
      skip: (page - 1) * pageSize, take: pageSize, categoryId,
    }),
};
```

#### Los tipos se importan con `import type`

El `tsconfig.json` del proyecto lleva `"verbatimModuleSyntax": true` y el proyecto es ESM: cada `import` llega **tal cual** al JavaScript que se ejecuta. `Request` y `Response` (y `ListCoursesQuery`) solo existen para TypeScript; en runtime Express no exporta nada con ese nombre. Por eso:

```ts
// ✗ El servidor no arranca:
import { Request, Response } from 'express';
// SyntaxError: The requested module 'express' does not provide an export named 'Request'
// (tsc: TS1484 'Request' is a type and must be imported using a type-only import)

// ✓ Tipos con import type; valores (Router, funciones, objetos) con import normal
import type { Request, Response } from 'express';
import { Router } from 'express';
```

Regla: lo que solo usas como tipo (`: Request`, `ListCoursesQuery`) va con `import type`. Si olvidas el import del todo, TypeScript usa el `Request` global de `fetch` y verás `Property 'query' does not exist on type 'Request'`.

En clase copiamos los imports, el objeto y la firma del `list`, y tecleamos sus dos líneas; en 📋 S3·09 tienes el fichero completo (el router, en el bloque siguiente):

<!-- copia S3-09: courses.controller.ts completo (de momento, solo list) -->

```ts
// src/controllers/courses.controller.ts
import type { Request, Response } from 'express';
import { coursesService } from '../services/courses.service.js';
import { listCoursesQuerySchema } from '../schemas/course.schema.js';

// Express 5: si un handler async lanza (o su promesa se rechaza), el error
// llega solo al errorHandler. No hace falta try/catch ni asyncHandler.
export const coursesController = {
  list: async (req: Request, res: Response) => {
    // ✍️ a mano: parse(req.query) y la respuesta
    const query = listCoursesQuerySchema.parse(req.query); // ZodError → 400
    res.status(200).json(await coursesService.listCourses(query));
  },
};
```

✍️ **Lo que se teclea en clase:** las dos líneas del `list` que enseñan la idea — validar el query string y responder. El `await` solo hace falta aquí: el repositorio y el servicio devuelven la `Promise` tal cual, y el controlador es el único que necesita el valor.

<!-- copia S3-10: courses.routes.ts completo (de momento) -->

```ts
// src/routes/courses.routes.ts
import { Router } from 'express';
import { coursesController } from '../controllers/courses.controller.js';

export const coursesRouter = Router();

coursesRouter.get('/', coursesController.list);
```

### 4.5 Chuleta: curl y la terminal

Es la referencia de `curl` para las sesiones 3, 4 y 5. Vale tal cual en macOS, Linux y Git Bash. ¿PowerShell? No: abre Git Bash.

<!-- copia S3-11: chuleta de curl (terminal) -->

```bash
export API=http://localhost:3000/api/v1   # guarda la URL; $API la usa
curl -i "$API/courses?page=abc"           # -i: status y cabeceras
curl -X POST "$API/courses/4/enrollments" \
  -H "Content-Type: application/json" \
  -d '{"userId":1}'                       # -X método, -H cabecera, -d body
curl -s -o /dev/null -w "%{http_code}\n" "$API/courses"   # solo el código
curl -s -D - -o /dev/null "$API/courses"  # solo las cabeceras
```

- `-s` sin barra de progreso · `-o` manda el body a un fichero (`/dev/null`: tirarlo) · `-w` imprime algo al acabar · `-D -` vuelca las cabeceras a la pantalla.
- El POST es solo de ejemplo: la ruta de inscripciones llega con el punto de control (§7), y los ids de curso cambian con cada seed: míralos en `GET /courses` (el `4` del ejemplo es orientativo).

**Otro puerto, la variable `API` y los checks:**

<!-- copia S3-12: otro puerto y la variable API (terminal) -->

```bash
PORT=3001 npm run dev                   # solo si el 3000 está ocupado
export API=http://localhost:3001/api/v1 # export: si no, los checks no la ven
curl "$API/courses"                     # todos los curl, con $API
npx tsx checks/s3.ts                    # lee API (por defecto, el 3000)
```

- `PORT=3001` delante del comando vale solo para ese comando: el servidor lee `process.env.PORT` (`src/server.ts`).
- Sin `export`, `API=…` es una variable del shell: tus `curl` la ven, pero `npx tsx` no, y el check dice `No hay API en http://localhost:3000/api/v1…` aunque tu API esté arrancada en otro puerto.
- Cada terminal nueva empieza sin `API`: repite el `export` en la terminal donde lanzas los `curl` y los checks.

### 4.6 ¡Funciona!

<!-- copia S3-13: arrancar la API y probar el listado (terminal) -->

```bash
npm run dev                     # terminal 1: déjala abierta
# terminal 2 (Windows: Git Bash)
export API=http://localhost:3000/api/v1   # tu puerto, si no es el 3000
curl "$API/courses?page=1&pageSize=5"
curl -i "$API/courses?page=abc"           # → 500
```

Dos cosas de la respuesta: solo salen cursos con `published: true` (los borradores no se exponen), y `"price": "49.99"` llega como **string** (`Decimal` se serializa así para no perder precisión).

Ahora probad `?page=abc`: **`500`**. Zod ha detectado el error, pero nadie lo traduce a una respuesta. Lo arreglamos en §6.

> 🧑‍🏫 **Profesor:** que todo el mundo vea la respuesta JSON en su terminal antes del descanso: es el primer "funciona de verdad" del día. Pregunta: *"¿por qué no sale 'SQL para backend' del seed?"* → tiene `published: false`. Deja el `500` de `?page=abc` sin resolver a propósito: es el gancho para §6.

---

## 5. Validación con Zod (10 min + 20 min de code-along)

Si alguien manda `price: "gratis"` al crear un curso, o `?page=abc` al listar, Prisma falla con un error críptico y el cliente recibe un `500`. Hay que validar **antes** de llegar a la capa de datos. Usamos **Zod 4** (4.6).

### 5.1 El schema de creación y el de params

Completamos `src/schemas/course.schema.ts`. En clase copiamos los campos opcionales y tecleamos los obligatorios; en 📋 S3·14 tienes el schema completo:

<!-- copia S3-14: createCourseSchema completo (añade en course.schema.ts) -->

```ts
// añade en src/schemas/course.schema.ts (el import de z ya está)
export const createCourseSchema = z.object({
  // ✍️ a mano: title, price e instructorId
  title: z.string().min(3).max(120),
  price: z.number().positive(),
  // ⚠ Provisional: en la sesión 4 se toma de req.user
  instructorId: z.number().int().positive(),
  description: z.string().max(2000).optional(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  published: z.boolean().optional(),
  maxSeats: z.number().int().positive().optional(),
  categoryId: z.number().int().positive().optional(),
});
```

✍️ **Lo que se teclea en clase:** los tres campos obligatorios — un string con límites, un número positivo y un entero.

<!-- copia S3-15: idParamSchema y CreateCourseInput (añade en course.schema.ts) -->

```ts
// añade en src/schemas/course.schema.ts
export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
```

- `z.infer` genera el tipo de TypeScript desde el schema — una sola fuente de verdad para validación en runtime y tipos en compile-time.
- Query y params llegan **siempre como strings** (`"2"`, `"abc"`). `z.coerce.number()` los convierte; si no sale un número válido (`"abc"` → `NaN`), falla la validación.
- **`instructorId` en el body es provisional.** `Course` lo exige y todavía no hay login. En la sesión 4 desaparece del schema y se toma de `req.user`.
- `published` es opcional (por defecto `false`): un curso creado sin `published: true` es un borrador y **no aparece en el listado**. Es a propósito.

El schema de actualización (`updateCourseSchema`) lo escribís vosotros en la práctica.

### 5.2 Middleware de validación del body

Copiad 📋 S3·16 entero y leedlo conmigo: es el patrón de todo middleware de Express (`req`, `res`, `next`).

<!-- copia S3-16: validate.ts completo -->

```ts
// src/middlewares/validate.ts
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

// Valida y sustituye req.body. (En Express 5 req.query es de solo lectura:
// query y params se validan con schema.parse() dentro del controlador.)
export const validateBody = (schema: z.ZodType) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: z.flattenError(result.error),
      });
      return;
    }
    req.body = result.data;
    next();
  };
```

Se usa en la ruta, delante del controlador: `validateBody(createCourseSchema)`. Lo enchufaréis en la práctica.

Ojo con la IA (entrenada sobre todo con Zod 3): os sugerirá `ZodSchema` y `err.flatten()`. En Zod 4 son `z.ZodType` y `z.flattenError(err)`.

### 5.3 ⚠ La trampa de Express 5: `req.query` es de solo lectura

El middleware valida y sustituye `req.body`. Lo natural sería un `validateQuery` gemelo que haga `req.query = result.data`. **En Express 5 no funciona**: `req.query` es un *getter* que se recalcula desde la URL y no se puede reasignar. Así que el reparto queda:

- **Body** → middleware `validateBody` en la ruta (reemplaza `req.body`, que sí se puede).
- **Query y params** → `schema.parse()` dentro del controlador, que devuelve los datos ya convertidos. Es lo que ya hicimos en el `list`:

```ts
const query = listCoursesQuerySchema.parse(req.query); // ZodError → 400
const { id } = idParamSchema.parse(req.params);
```

`parse` lanza un `ZodError` si falla; no lo capturamos aquí: el middleware de errores (§6) lo convertirá en `400`.

> 🧑‍🏫 **Profesor:** remarca `safeParse` vs `parse`: `safeParse` devuelve un resultado y tú controlas el flujo (lo usamos en el middleware para responder ahí mismo); `parse` lanza, y lo usamos donde ya habrá un errorHandler que recoja la excepción. Las dos acaban en el mismo `400`. La trampa de `req.query` es exactamente el tipo de cosa que un asistente de IA os va a generar mal (código de Express 4): si alguien la ha visto en un tutorial, que lo cuente. No escribáis aún `updateCourseSchema` ni las rutas `POST`/`PATCH`: son la práctica.

---

## 6. Manejo de errores centralizado (10 min + 15 min de code-along)

### 6.1 El problema de los try/catch repetidos

Sin un patrón centralizado, cada controlador termina así:

```ts
// ❌ Repetitivo y fácil de olvidar en algún endpoint
export const create = async (req: Request, res: Response) => {
  try {
    const course = await coursesService.createCourse(req.body);
    res.status(201).json(course);
  } catch (err) {
    res.status(500).json({ error: 'Something went wrong' });
  }
};
```

> 🧑‍🏫 **Profesor:** este snippet es el antipatrón, no viene del repo. Pregunta: *"¿qué código recibe el cliente si el curso no existe? ¿y si el precio es negativo?"* → siempre `500`. El objetivo de esta sección es que cada error tenga su código.

### 6.2 Express 5: los errores async llegan solos al errorHandler

En Express 5, si un handler `async` lanza (o su promesa se rechaza), Express llama a `next(err)` por vosotros. **No hace falta try/catch ni ningún wrapper.** Por eso el `list` que escribimos no tiene ni un try/catch (es lo que dice el comentario que dejamos encima de `coursesController`): el `ZodError` de `?page=abc` ya está llegando a Express… y Express, sin nadie que lo traduzca, responde `500`.

*Si estás en Express 4:* ahí un `async` que lanza no llega a `next`: la promesa rechazada queda sin gestionar (la petición se queda colgada o el proceso se cae). Se arreglaba envolviendo cada handler en un `asyncHandler` que hacía `.catch(next)`. Lo veréis en muchos tutoriales y en código generado por IA. Con Express 5, sobra.

### 6.3 Clases de error de dominio

Movemos `src/errors.ts` (sesión 2) a `src/errors/app-error.ts` **y con un cambio**: `NotFoundError` pasa a recibir el recurso (`new NotFoundError('Course')` → `"Course not found"`). Si solo mueves el fichero y no cambias el constructor, la respuesta diría `{"error":"Course"}`; los checks no lo detectan porque solo miran el status. Primero, muévelo (`git mv` necesita que la carpeta exista):

<!-- copia S3-17: mover errors.ts a errors/app-error.ts (terminal) -->

```bash
mkdir src/errors
git mv src/errors.ts src/errors/app-error.ts
```

Y luego sustituye su contenido entero por este (es el tuyo con el cambio de `NotFoundError`):

<!-- copia S3-18: app-error.ts completo -->

```ts
// src/errors/app-error.ts (antes src/errors.ts)
// Errores de dominio con su código HTTP. El errorHandler los traduce a respuestas.
export class AppError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  // CAMBIA: antes (message = 'Not found'); ahora recibe el recurso
  constructor(resource: string) { super(404, `${resource} not found`); }
}

export class ConflictError extends AppError {
  constructor(message: string) { super(409, message); }
}

// UnauthorizedError y ForbiddenError: se usan en la sesión 4
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') { super(401, message); }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') { super(403, message); }
}
```

✍️ **A mano**, en `src/services/enrollments.service.ts`: el import pasa a `'../errors/app-error.js'` y `new NotFoundError('Course not found')` pasa a `new NotFoundError('Course')` (en los dos sitios donde aparece). Si no, `Cannot find module '../errors.js'`.

### 6.4 Middleware final de errores

En clase copiamos los imports y la firma, y tecleamos el cuerpo; en 📋 S3·19 tienes el fichero completo:

<!-- copia S3-19: error-handler.ts completo -->

```ts
// src/middlewares/error-handler.ts
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.js'; // no de '@prisma/client'
import { AppError } from '../errors/app-error.js';

// Middleware de error: Express lo reconoce por tener 4 parámetros.
// Siempre el último app.use().
export function errorHandler(
  err: unknown, req: Request, res: Response, _next: NextFunction,
) {
  // ✍️ a mano: los if, el switch de Prisma y el 500 final
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  if (err instanceof z.ZodError) {
    return res.status(400).json({
      error: 'Validation failed', details: z.flattenError(err),
    });
  }
  // JSON mal formado en el body (lo lanza express.json())
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON' });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': return res.status(409).json({ error: 'Resource already exists' });
      case 'P2025': return res.status(404).json({ error: 'Resource not found' });
      // FK: borrar algo que otros registros referencian, o crear con un id relacionado que no existe
      case 'P2003': return res.status(409).json({ error:
        'Foreign key constraint failed (related resource missing or still referenced)' });
    }
  }
  console.error(err); // en producción: un logger de verdad
  return res.status(500).json({ error: 'Internal server error' });
}
```

✍️ **Lo que se teclea en clase:** los `if` (`AppError`, `ZodError`, JSON mal formado), el `switch` de Prisma y el `500` final.

Y en `src/app.ts`, como **último** `app.use()`, después de todas las rutas:

<!-- copia S3-20: enchufar el errorHandler (añade en app.ts) -->

```ts
// src/app.ts: el import arriba, con los demás…
import { errorHandler } from './middlewares/error-handler.js';
// …y al final del fichero, después de todas las rutas
app.use(errorHandler); // siempre el último
```

| Error | Quién lo lanza | Respuesta |
|---|---|---|
| `AppError` (`NotFoundError`, `ConflictError`…) | nuestro service | su `statusCode` |
| `ZodError` | `schema.parse()` en el controlador | `400` |
| `entity.parse.failed` | `express.json()` con un body que no es JSON válido | `400` (sin esto, `500`) |
| `P2002` | Prisma: violación de `@unique` / `@@unique` (inscripción repetida) | `409` |
| `P2025` | Prisma: el registro no existe (`update`/`delete`/`…OrThrow`) | `404` |
| `P2003` | Prisma: violación de clave foránea (borrar un curso con inscripciones) | `409` |

- `Prisma` se importa del **cliente generado** (`generated/prisma/client.js`), no de `@prisma/client` (Prisma 7): con `@prisma/client` el servidor no arranca (`does not provide an export named 'Prisma'`), y es lo que os sugerirán el autocompletado y la IA. Con el driver adapter `@prisma/adapter-pg` estos errores siguen llegando como `PrismaClientKnownRequestError` con su código (comprobado).
- `P2025` es la red de seguridad: el service comprobará que el curso existe antes de `update`/`delete`, pero si alguien usa `findUniqueOrThrow` o hay una carrera entre la comprobación y el borrado, el cliente recibe `404` y no `500`.
- `P2003` cierra un agujero real: sin él, borrar un curso con inscripciones da `500`. ¿Borrarlas en cascada o prohibirlo? Es una decisión de negocio; hoy elegimos prohibirlo con un `409`.

Probad otra vez (sin el `app.use(errorHandler)` seguiréis viendo `500`):

<!-- copia S3-21: ?page=abc y ?pageSize=500 → 400 (terminal) -->

```bash
curl -i "$API/courses?page=abc"       # → 400
curl -i "$API/courses?pageSize=500"   # → 400
```

El primero trae en `details` el campo que ha fallado.

> 🧑‍🏫 **Profesor:** imports y firma se copian (📋 S3·19); los `if` los tecleas en pantalla y ellos contigo: lo que importa es el orden de los `if` y que `errorHandler` es el último `app.use()` (Express lo reconoce como middleware de error por tener 4 parámetros: por eso `_next` está aunque no se use). Quien vaya justo, que copie el bloque entero de la web y se centre en entenderlo. El `P2002` → `409` lo provocamos en vivo en §7, con las inscripciones.

---

## 7. Punto de control + inscripciones ya hechas (8 min)

¿Tienes la primera mitad? Con la API arrancada, `curl -i "$API/courses?page=abc"` → **`400`**. Si es así, **sigue en tu rama** y trae solo lo nuevo (pisa tu `app.ts` y tus rutas con los mismos más las rutas de inscripción montadas):

<!-- copia S3-22: traer solo lo nuevo del punto de control (terminal) -->

```bash
git fetch origin
git checkout origin/s3-checkpoint -- checks src/app.ts src/routes src/controllers/enrollments.controller.ts src/schemas/enrollment.schema.ts
```

Si no (da `500`, la API no arranca) o vas tarde, guarda lo tuyo y pasa al punto de control con la receta:

<!-- copia S3-23: receta «Cambiar de rama» al punto de control (terminal) -->

```bash
git add -A && git commit -m "wip: mi trabajo"   # guarda lo tuyo (si hay algo)
git fetch origin
git switch -c mi-s3-cp origin/s3-checkpoint     # mi-s3 ya existe: otro nombre
npm install
npx prisma generate
npx prisma migrate dev   # desde tu rama pedirá reset (esperado): npx prisma migrate reset y npm run seed
```

Si vienes de tu propia rama, `migrate dev` **pedirá reset**: es lo esperado (tus migraciones tienen otro timestamp que las del repo); después, `npm run seed`. **Por cualquiera de las dos vías, al final, siempre: `npm run seed`** (deja la base como la esperan los checks). Lo tuyo queda guardado en tu rama, en el commit.

El punto de control trae lo que hemos escrito juntos y, además, **hecho para vosotros**:

- `POST /api/v1/courses/:id/enrollments` con `{ "userId": 3 }` en el body → `201`; repetida → `409`. Reutiliza `enrollStudent` de la sesión 2.
- `GET /api/v1/users/:id/enrollments` → `200` con las inscripciones del usuario y el título de cada curso.

Miradlos, no los escribáis: son un buen ejemplo de las capas y de la validación que acabamos de ver.

```ts
// src/routes/courses.routes.ts
coursesRouter.post('/:id/enrollments', validateBody(createEnrollmentSchema), enrollmentsController.create);

// src/controllers/enrollments.controller.ts
create: async (req: Request, res: Response) => {
  const { id: courseId } = idParamSchema.parse(req.params);
  res.status(201).json(await enrollStudent(req.body.userId, courseId));
},
```

```ts
// GET /api/v1/users/:id/enrollments (en users.routes.ts, montado en app.ts)
listForUser: async (req: Request, res: Response) => {
  const { id: userId } = idParamSchema.parse(req.params);
  const enrollments = await prisma.enrollment.findMany({
    where: { userId },
    include: { course: { select: { id: true, title: true } } },
    orderBy: { enrolledAt: 'desc' },
  });
  res.status(200).json(enrollments);
},
```

`userId` en el body es provisional, como `instructorId`: en la sesión 4 sale de `req.user`. Y fijaos en `listForUser`: el controlador habla con Prisma directamente, saltándose las capas. ¿Dónde debería ir esa query? Lo vemos en la puesta en común de la parte A.

> 🧑‍🏫 **Profesor:** provoca el `409` en vivo: inscribe dos veces al mismo usuario en el mismo curso. **Ojo con los datos del seed:** los alumnos 2 y 3 ya están inscritos en el primer curso (con `{ "userId": 3 }` sale `409` a la primera). Usa `userId: 1` (Marta: el seed no la inscribe en nada; es lo mismo que hace `checks/s3.ts`) y un id de curso sacado de `GET /courses` (los ids cambian con cada seed):
>
> ```bash
> curl -i -X POST "$API/courses/ID/enrollments" -H "Content-Type: application/json" -d '{"userId":1}'   # 201; la segunda vez, 409
> ```
>
> Es el cierre del círculo con la sesión 2 — la constraint `@@unique([userId, courseId])` se traduce ahora en una respuesta HTTP correcta en vez de un `500`. Dilo en voz alta. Cuenta 8 min, no 5: con 20 portátiles siempre hay un `npm install` lento. La pregunta de `listForUser` pásala a la puesta en común de la parte A (respuesta: debería ir en un repositorio de inscripciones llamado desde un service; se dejó así para no multiplicar ficheros hoy, y es justo el fallo 8 del código de la IA). Mientras, que todos terminen de traerse el punto de control (por una vía o por la otra): sin él no tienen `checks/s3.ts`.

---

## 8. Práctica: auditar el código de la IA + CRUD de `Course` (65 min)

**Material:** `s3-repo-servicio.ia.ts` (código "generado por IA" para el repositorio y el controlador de cursos) está en la web: 📋 S3·25, más abajo. `checks/s3.ts` ya lo tenéis: viene en el punto de control.

Antes de empezar, con la API arrancada (`npm run dev`), en otra terminal (si tu API no está en el 3000, usa la variable `API`: ver §4.5):

<!-- copia S3-24: comprobación de la práctica (terminal) -->

```bash
npx tsx checks/s3.ts
```

Debe salir **`8 ok, 9 fallos`**: los fallos son vuestro trabajo de hoy.

**Parte A — Auditoría (10 min, por parejas) + puesta en común (5 min).** Leed `s3-repo-servicio.ia.ts` como si fuera la PR de un compañero. Hay **al menos 5 fallos**. Para cada uno, apuntad qué verá el cliente (¿qué código de estado?, ¿qué datos?). No lo ejecutéis. En la puesta en común, también: `listForUser`, ¿qué capa se salta?

<!-- copia S3-25: código de la IA para auditar (s3-repo-servicio.ia.ts, solo para leer) -->

```ts
// ─────────────────────────────────────────────────────────────────────────
// Generado por un asistente de IA · Sesión 3
// Prompt: "Genera el repositorio y el servicio de courses para mi API Express
//          con Prisma: listar paginado, obtener por id, crear, editar, borrar"
// Tu tarea: encuentra lo que falta o está mal. Pista: hay al menos 5 cosas.
// ─────────────────────────────────────────────────────────────────────────
import type { Request, Response } from 'express';
import { prisma } from '../db.js';

export const coursesRepository = {
  findMany: (page: number, pageSize: number) =>
    prisma.course.findMany({ skip: (page - 1) * pageSize, take: pageSize }),
  findById: (id: number) => prisma.course.findUniqueOrThrow({ where: { id } }),
  create: (data: any) => prisma.course.create({ data }),
  update: (id: number, data: any) => prisma.course.update({ where: { id }, data }),
  delete: (id: number) => prisma.course.delete({ where: { id } }),
};

export const coursesController = {
  list: async (req: Request, res: Response) => {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 10;
    res.json(await coursesRepository.findMany(page, pageSize));
  },
  get: async (req: Request, res: Response) => {
    res.json(await coursesRepository.findById(Number(req.params.id)));
  },
  create: async (req: Request, res: Response) => {
    res.json(await coursesRepository.create(req.body));
  },
  remove: async (req: Request, res: Response) => {
    await coursesRepository.delete(Number(req.params.id));
    res.json({ ok: true });
  },
};
```

**Parte B — Corregir e integrar (25 min).** No peguéis el fichero de la IA tal cual: llevad lo que sirva a vuestras capas, corrigiendo los fallos, hasta tener funcionando:

1. `GET /api/v1/courses/:id` → `200`, o `404` si no existe (no `500`); `/courses/abc` → `400`.
2. `POST /api/v1/courses` → `201`, validado con `validateBody(createCourseSchema)`.
3. `DELETE /api/v1/courses/:id` → `204`; con inscripciones → `409`; otra vez → `404`.

Seguid los comentarios `// Práctica:` del punto de control: están en el repositorio, el servicio, el controlador y las rutas (si te quedaste en tu rama, solo los tienes en las rutas; guíate por la tabla de firmas).

**Parte C — Desde cero (15 min).** `PATCH /api/v1/courses/:id` → `200`, o `404` si no existe. Validado con `updateCourseSchema`: todos los campos opcionales y sin `instructorId`. **No viene en el punto de control** (solo hay un comentario `// Práctica:` en `course.schema.ts`): escríbelo tú, junto con su tipo `UpdateCourseInput` (pista: `.omit()` y `.partial()` de Zod).

**Nombres y firmas obligatorios** (las sesiones 4 y 6 los dan por hechos):

| Fichero | Exporta |
|---|---|
| `schemas/course.schema.ts` | `createCourseSchema`, `updateCourseSchema`, `listCoursesQuerySchema`, `idParamSchema` y los tipos `CreateCourseInput`, `UpdateCourseInput`, `ListCoursesQuery` |
| `repositories/courses.repository.ts` | `coursesRepository.findMany({ skip, take, categoryId? })`, `findById(id)`, `create(data: CreateCourseInput)`, `update(id, data: UpdateCourseInput)`, `delete(id)` |
| `services/courses.service.ts` | `coursesService.listCourses(query: ListCoursesQuery)`, `getCourse(id)` (lanza `NotFoundError('Course')`), `createCourse(data)`, `updateCourse(id, data)`, `deleteCourse(id)` |
| `controllers/courses.controller.ts` | `coursesController.{ list, get, create, update, remove }` |

**Parte D — Comprobación (10 min).** Otra vez `npx tsx checks/s3.ts`.

**Criterio de "hecho":** **`17 ok, 0 fallos`**. Comprueba, entre otros:

- `?page=abc` y `?pageSize=500` → `400`; `GET /courses/abc` → `400`.
- `POST` con precio negativo → `400`; con JSON mal formado → `400`; válido → `201`.
- `GET /courses/99999` → `404` (no `500`); `PATCH` → `200` / `404`.
- Inscripción → `201` y repetida → `409`; `GET /users/:id/enrollments` → `200` (se ponen en verde solas cuando funciona `POST /courses`).
- `DELETE` de un curso con inscripciones → `409`; sin ellas → `204`, y otra vez → `404`.

**¿Te sobra tiempo?** (opcional, en clase, no son deberes) Implementa `GET /api/v1/courses/:id/enrollments`, el que diseñamos y no hicimos.

> 🧑‍🏫 **Profesor:** fallos del `.ia.ts` y cómo se corrigen (clave completa en `ia-review/CLAVE-PROFESOR.md`, S3). Ponlos en común a los 10 min, antes de que integren:
> 1. `findMany` sin `orderBy` → paginación no determinista → `orderBy: { id: 'asc' }`.
> 2. `pageSize` sin tope → `?pageSize=1000000` → `.max(50)` en `listCoursesQuerySchema`.
> 3. `findUniqueOrThrow` en `findById` → `P2025`; si el errorHandler no lo mapeara, `500`. Mejor `findUnique` + `NotFoundError` en el service.
> 4. `Number(req.params.id)` sin validar → `/courses/abc` → `NaN` → `500` → `idParamSchema.parse`.
> 5. `create(data: any)` con `req.body` directo → sin validación; anticipa el mass assignment de la sesión 5.
> 6. No filtra `published` → se publican borradores.
> 7. `create` responde `200` y `remove` `200 + { ok: true }` → `201` y `204`.
> 8. Sin capa de servicio → no hay dónde poner reglas (ownership, sesión 4).
>
> El `8 ok` inicial engaña: tres de esos verdes son `404` que salen porque la ruta **ni existe** (`GET /courses/99999`, `PATCH /courses/99999`, el segundo `DELETE`). Úsalo: *"un test en verde no significa que el código esté bien"*. Dónde se atascan: olvidar montar la ruta en `courses.routes.ts`, devolver `200` en vez de `201`/`204`, y en el `DELETE` no comprobar antes que existe (sin `getCourse`, el `404` lo da `P2025`: funciona, pero que sepan por qué). En la parte C, `updateCourseSchema` **no** viene en el punto de control (solo el comentario con la pista): lo escriben ellos, con `UpdateCourseInput`, y además enchufan la ruta, el controlador, el servicio y el repositorio. Cuenta con ese tiempo en los 15 min y pregunta qué hacen `.omit()` y `.partial()`. Si alguien sigue rojo a las 19:10, que mire `s3-end` al cierre: no hay deberes. Cierra la auditoría con la lección de hoy: *"Este código compila y responde. Los fallos solo se ven si sabes qué código de estado debería devolver cada caso: eso es lo que habéis aprendido hoy."*

<!-- solucion -->

### Solución de referencia

**Los fallos del código de la IA** (puesta en común de la parte A):

1. `findMany` sin `orderBy` → paginación no determinista → `orderBy: { id: 'asc' }`.
2. `pageSize` sin tope → `?pageSize=1000000` gratis → `.max(50)` en `listCoursesQuerySchema`.
3. `findUniqueOrThrow` en `findById` → `P2025`; sin mapearlo, `500` → `findUnique` + `NotFoundError('Course')` en el service.
4. `Number(req.params.id)` sin validar → `/courses/abc` → `NaN` → `500` → `idParamSchema.parse(req.params)`.
5. `create(data: any)` con `req.body` directo: sin validar → `validateBody(createCourseSchema)` (anticipa el mass assignment de la sesión 5).
6. No filtra `published` → se publican borradores → `published: true` en el `where`.
7. `create` responde `200` y `remove`, `200 + { ok: true }` → `201` y `204` (`res.status(204).end()`).
8. Sin capa de servicio: no hay dónde poner reglas (el ownership de la sesión 4). `listForUser` tiene el mismo problema: su query debería ir en un repositorio de inscripciones, llamado desde un service.

**El CRUD completo** (es `s3-end`, = `s4-start`). `updateCourse` y `deleteCourse` llaman antes a `getCourse`, que da el `404`; el repositorio usa `findUnique` y recibe los tipos de los schemas.

<!-- copia S3-26: course.schema.ts completo (con updateCourseSchema) -->

```ts
// src/schemas/course.schema.ts
import { z } from 'zod';

export const createCourseSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(2000).optional(),
  price: z.number().positive(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  published: z.boolean().optional(),
  maxSeats: z.number().int().positive().optional(),
  categoryId: z.number().int().positive().optional(),
  // ⚠ Provisional: hasta la sesión 4 no sabemos quién hace la petición.
  // En la sesión 4 sale del body y se toma de req.user (y en la 5 vemos por qué).
  instructorId: z.number().int().positive(),
});

export const updateCourseSchema = createCourseSchema.omit({ instructorId: true }).partial();

export const listCoursesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(10),
  categoryId: z.coerce.number().int().positive().optional(),
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type ListCoursesQuery = z.infer<typeof listCoursesQuerySchema>;
```

<!-- copia S3-27: courses.repository.ts completo -->

```ts
// src/repositories/courses.repository.ts
import { prisma } from '../db.js';
import type { CreateCourseInput, UpdateCourseInput } from '../schemas/course.schema.js';

export const coursesRepository = {
  findMany: (params: { skip: number; take: number; categoryId?: number }) =>
    prisma.course.findMany({
      where: { categoryId: params.categoryId, published: true },
      skip: params.skip,
      take: params.take,
      orderBy: { id: 'asc' }, // sin orden explícito, la paginación no es determinista
      include: { category: true },
    }),

  findById: (id: number) => prisma.course.findUnique({ where: { id } }),

  create: (data: CreateCourseInput) => prisma.course.create({ data }),

  update: (id: number, data: UpdateCourseInput) => prisma.course.update({ where: { id }, data }),

  delete: (id: number) => prisma.course.delete({ where: { id } }),
};
```

<!-- copia S3-28: courses.service.ts completo -->

```ts
// src/services/courses.service.ts
import { NotFoundError } from '../errors/app-error.js';
import { coursesRepository } from '../repositories/courses.repository.js';
import type { CreateCourseInput, ListCoursesQuery, UpdateCourseInput } from '../schemas/course.schema.js';

export const coursesService = {
  listCourses: ({ page, pageSize, categoryId }: ListCoursesQuery) =>
    coursesRepository.findMany({ skip: (page - 1) * pageSize, take: pageSize, categoryId }),

  getCourse: async (id: number) => {
    const course = await coursesRepository.findById(id);
    if (!course) throw new NotFoundError('Course');
    return course;
  },

  createCourse: (data: CreateCourseInput) => coursesRepository.create(data),

  updateCourse: async (id: number, data: UpdateCourseInput) => {
    await coursesService.getCourse(id); // 404 si no existe
    return coursesRepository.update(id, data);
  },

  deleteCourse: async (id: number) => {
    await coursesService.getCourse(id);
    await coursesRepository.delete(id);
  },
};
```

<!-- copia S3-29: courses.controller.ts completo -->

```ts
// src/controllers/courses.controller.ts
import type { Request, Response } from 'express';
import { coursesService } from '../services/courses.service.js';
import { idParamSchema, listCoursesQuerySchema } from '../schemas/course.schema.js';

// Express 5: si un handler async lanza (o su promesa se rechaza), el error
// llega solo al errorHandler. No hace falta try/catch ni asyncHandler.
export const coursesController = {
  list: async (req: Request, res: Response) => {
    const query = listCoursesQuerySchema.parse(req.query); // ZodError → 400
    res.status(200).json(await coursesService.listCourses(query));
  },

  get: async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    res.status(200).json(await coursesService.getCourse(id));
  },

  create: async (req: Request, res: Response) => {
    res.status(201).json(await coursesService.createCourse(req.body));
  },

  update: async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    res.status(200).json(await coursesService.updateCourse(id, req.body));
  },

  remove: async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    await coursesService.deleteCourse(id);
    res.status(204).end();
  },
};
```

<!-- copia S3-30: courses.routes.ts completo -->

```ts
// src/routes/courses.routes.ts
import { Router } from 'express';
import { coursesController } from '../controllers/courses.controller.js';
import { enrollmentsController } from '../controllers/enrollments.controller.js';
import { validateBody } from '../middlewares/validate.js';
import { createCourseSchema, updateCourseSchema } from '../schemas/course.schema.js';
import { createEnrollmentSchema } from '../schemas/enrollment.schema.js';

export const coursesRouter = Router();

coursesRouter.get('/', coursesController.list);
coursesRouter.get('/:id', coursesController.get);
coursesRouter.post('/', validateBody(createCourseSchema), coursesController.create);
coursesRouter.patch('/:id', validateBody(updateCourseSchema), coursesController.update);
coursesRouter.delete('/:id', coursesController.remove);

coursesRouter.post('/:id/enrollments', validateBody(createEnrollmentSchema), enrollmentsController.create);
```

<!-- /solucion -->


---

## 9. Cierre y adelanto de la sesión 4 (12 min)

Resumen (lo contáis vosotros):

- Por qué las URLs son sustantivos y qué código devuelve cada caso (y por qué un `500` ante un input malo es un bug).
- Qué gana el proyecto al separar controller / service / repository.
- Por qué el body se valida en un middleware y query/params con `parse` en el controlador (Express 5).
- Cómo un error de Prisma (`P2002`, `P2025`, `P2003`) termina siendo un `409`/`404` para el cliente.
- Qué fallos tenía el código de la IA.

**Si no has terminado:** `origin/s3-end` (= `origin/s4-start`) es exactamente el final de hoy. Usa la receta "Cambiar de rama" con `git switch -c fin-s3 origin/s3-end` en lugar de la línea del `switch`. La sesión 4 empieza desde ahí.

**Adelanto sesión 4 (30 nov):** ahora mismo la API es completamente abierta — cualquiera puede crear, editar o borrar cualquier curso, y el cliente dice en el body quién es el instructor (`instructorId`) o el alumno (`userId`). El lunes añadimos autenticación (hash de contraseñas, JWT) y autorización por roles: esos dos campos salen del body y se toman de `req.user`, solo un `INSTRUCTOR` podrá crear cursos y solo el dueño editarlos.

> 🧑‍🏫 **Profesor:** cierra dejando la pregunta en el aire: *"¿qué pasaría ahora mismo si publico esta API en internet tal cual está?"* — es el gancho para arrancar el lunes con autenticación sin reintroducir el contexto. Al terminar, publica `s3-end` para los alumnos (D12). Deja 2-3 min para el QR de valoración.

---

<!-- alumno:fuera -->

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Hablar con el profesor del bloque Node + Express (11–17 nov): qué se vio de REST, versión de Express, `app.ts`/`server.ts`. Ajustar §2 y §4
- [ ] Confirmar que el remoto de los alumnos tiene `s3-start`, `s3-checkpoint` y `s3-end` (la receta usa `origin/…`)
- [ ] `academia-api` en `s3-start` en tu máquina; `s3-checkpoint` y `s3-end` a mano
- [ ] `npx tsx checks/s3.ts` contra `s3-checkpoint` → `8 ok, 9 fallos`; contra `s3-end` → `17 ok, 0 fallos`
- [ ] `s3-repo-servicio.ia.ts`: ya está en la web (📋 S3·25, §8; no está en ninguna rama). Nada que compartir en el canal
- [ ] Inscripción repetida preparada para demostrar el `409` en vivo (§7): `userId: 1` y un id de curso de `GET /courses`
- [ ] Enunciado de la práctica (§8, con la tabla de firmas): en la web, Sesión 3 → Documento
- [ ] Al terminar la clase: `npm run publicar s3` en `web/` (publica la solución de referencia de §8)

<!-- /alumno:fuera -->
