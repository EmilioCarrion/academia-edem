# Sesión 3 — Diseño de APIs REST con Express

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Jueves 26 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Express 5, Prisma 7, Zod 4
**Continúa de:** [Sesión 2 — Relaciones, queries y transacciones](./sesion-02-relaciones-prisma.md)
**Repo:** `academia-api` · partimos de `s3-start` (= final de la sesión 2) · terminamos en `s4-start`

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Aplicar los principios REST (recursos, verbos, códigos de estado, idempotencia) al diseñar endpoints.
2. Estructurar una API en capas: controlador → servicio → repositorio.
3. Validar inputs (body, query y params) de forma declarativa con Zod.
4. Centralizar el manejo de errores en un único middleware, incluidos los errores de Prisma.
5. Construir un CRUD REST completo sobre `Course` y los endpoints de inscripción, reutilizando la lógica de Prisma de las sesiones 1 y 2.
6. Auditar código de API generado por IA y corregirlo.

Hoy pasamos de "scripts que ejecutan queries" a "una API real que otros pueden consumir". Todo lo que hicimos con Prisma en las dos sesiones anteriores se queda igual — hoy le ponemos una capa HTTP encima.

**¿Te quedaste atrás en la sesión 2?** `git checkout s3-start` y sigues desde ahí con todos los demás.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Repaso sesión 2 y contexto: de scripts a API |
| 15:40–16:10 | 30 min | Principios REST |
| 16:10–16:30 | 20 min | Diseño de endpoints de AcademIA |
| 16:30–16:45 | 15 min | ☕ Descanso |
| 16:45–17:10 | 25 min | Arquitectura en capas |
| 17:10–17:25 | 15 min | Setup Express 5 + primer endpoint |
| 17:25–17:55 | 30 min | Validación con Zod (y la trampa de `req.query` en Express 5) |
| 17:55–18:05 | 10 min | ☕ Descanso |
| 18:05–18:35 | 30 min | Manejo de errores centralizado |
| 18:35–19:20 | 45 min | Práctica: auditar el código de la IA + completar CRUD e inscripciones |
| 19:20–19:30 | 10 min | Cierre y adelanto sesión 4 |

> 🧑‍🏫 **Profesor:** la práctica pasa a 45 min (antes 25) a costa del setup de Express (30 → 15) y de arquitectura (30 → 25). El bloque previo de Node + Express ya cubrió `express()`, rutas y middlewares — **confírmalo con su profesor antes del 26**: qué versión de Express usaron (si fue la 4, la diferencia con la 5 que vemos hoy es justo lo de §6.4 y §7.3) y si hicieron `app.ts`/`server.ts` separados. Si no lo vieron, recorta de §2 (versionado y statelessness se pueden contar en 3 min).

---

## 1. Repaso y contexto (10 min)

> 🧑‍🏫 **Profesor:** pregunta directa: *"Hasta ahora habéis ejecutado vuestras queries de Prisma desde un script de Node que corríais vosotros a mano. ¿Cómo haría un frontend, una app móvil o un compañero de equipo para usar estos datos?"* Deja que lleguen solos a "necesitan un servidor HTTP que exponga esto". Esa es la motivación de todo el día. Comprueba que todo el mundo está en `s3-start` o equivalente (`git status`, `npx prisma migrate dev`, `npx prisma generate`, `npm run seed`).

---

## 2. Principios REST (30 min)

REST (**Re**presentational **S**tate **T**ransfer) no es un protocolo ni una librería — es un estilo arquitectónico con unas reglas. Las que nos importan hoy:

### 2.1 Recursos, no acciones, en la URL

Las URLs representan **sustantivos** (recursos), no verbos. El verbo va en el método HTTP.

| ❌ Mal | ✅ Bien |
|---|---|
| `GET /getCourses` | `GET /courses` |
| `POST /createCourse` | `POST /courses` |
| `POST /deleteCourse?id=3` | `DELETE /courses/3` |
| `GET /courses/3/getEnrollments` | `GET /courses/3/enrollments` |

### 2.2 Verbos HTTP y su semántica

| Verbo | Uso | ¿Body? | ¿Idempotente? |
|---|---|---|---|
| `GET` | Leer un recurso o colección | No | Sí |
| `POST` | Crear un recurso nuevo | Sí | No |
| `PUT` | Reemplazar un recurso completo | Sí | Sí |
| `PATCH` | Actualizar parcialmente | Sí | No* |
| `DELETE` | Eliminar un recurso | No (normalmente) | Sí |

\* `PATCH` puede diseñarse idempotente o no según la operación (`set status = ACTIVE` es idempotente; `increment counter` no lo es).

**Idempotencia** = ejecutar la misma petición N veces produce el mismo **estado final en el servidor** que ejecutarla 1 vez. Importa para reintentos: si un cliente no recibe respuesta de un `DELETE` y reintenta, no pasa nada; si reintenta un `POST` sin protección, puede crear el recurso duplicado.

Ojo: idempotente **no** significa "misma respuesta". El primer `DELETE /courses/7` devuelve `204`; el segundo, `404`. El estado es el mismo (el curso no existe) y eso es lo que cuenta. Lo veréis en verde en `checks/s3.sh`.

> 🧑‍🏫 **Profesor:** pregunta con trampa: *"¿Un `POST /courses/:id/enrollments` mal diseñado podría inscribir dos veces al mismo alumno si el cliente reintenta por un timeout de red?"* → no en nuestro caso, porque la constraint `@@unique([userId, courseId])` de la sesión 2 lo impide en la DB, y hoy esa violación (`P2002`) se convierte en un `409`. Conecta los dos días explícitamente.

### 2.3 Códigos de estado HTTP

| Código | Significado | Cuándo usarlo |
|---|---|---|
| `200 OK` | Éxito genérico | `GET`, `PATCH`, `PUT` exitosos |
| `201 Created` | Recurso creado | `POST` exitoso, incluir `Location` o el recurso creado en el body |
| `204 No Content` | Éxito sin body | `DELETE` exitoso |
| `400 Bad Request` | Input inválido | Falla de validación (Zod), JSON mal formado |
| `401 Unauthorized` | No autenticado | Falta o es inválido el token (sesión 4) |
| `403 Forbidden` | Autenticado pero sin permiso | Rol insuficiente (sesión 4) |
| `404 Not Found` | Recurso no existe | id inexistente |
| `409 Conflict` | Conflicto con el estado actual | `@@unique` violado, curso completo, borrar un curso con inscripciones |
| `422 Unprocessable Entity` | Sintaxis válida, semántica inválida | A veces alternativa a 400, según convención del equipo |
| `500 Internal Server Error` | Error no controlado | Bug, excepción no capturada |

> 🧑‍🏫 **Profesor:** este es el bloque más "de memorizar" de la sesión — no te quedes en la tabla, haz que la apliquen ya: lanza 4-5 escenarios en voz alta (*"un alumno intenta inscribirse en un curso que no existe"*, *"alguien pide `/courses/abc`"*, *"se intenta borrar un curso que tiene alumnos inscritos"*, *"un instructor intenta borrar un curso de otro instructor"*) y que griten el código correcto. El último es un anticipo de autorización (sesión 4): hoy no lo implementamos.

### 2.4 Statelessness

Cada request debe contener toda la información necesaria para procesarse — el servidor no guarda estado de sesión entre requests (nada de "recordar" en memoria quién hizo login). Esto es lo que hace que una API REST escale horizontalmente sin pegajosidad de sesión. Se retoma en la sesión 4 cuando veamos por qué JWT encaja tan bien con este principio (el token viaja en cada request, el servidor no guarda nada).

### 2.5 Versionado (mención breve)

- **En la URL**: `/api/v1/courses` — simple, visible, lo que usaremos hoy.
- **En headers**: `Accept: application/vnd.academia.v1+json` — más "puro" REST, menos común en la práctica.

> 🧑‍🏫 **Profesor:** no profundices, es una decisión de equipo más que un concepto con "respuesta correcta". Con que sepan que existe y por qué (permitir que clientes viejos sigan funcionando cuando cambia la API) es suficiente.

---

## 3. Diseño de endpoints de AcademIA (20 min)

Con el modelo de datos de las sesiones 1-2, diseñamos en la pizarra/colaborativamente. Los marcados con ✅ los implementamos hoy:

```
✅ GET    /api/v1/courses                 → listar cursos publicados (filtro: categoryId; paginación: page, pageSize ≤ 50)
✅ GET    /api/v1/courses/:id             → detalle de un curso
✅ POST   /api/v1/courses                 → crear curso
✅ PATCH  /api/v1/courses/:id             → actualizar curso parcialmente
✅ DELETE /api/v1/courses/:id             → borrar curso

   GET    /api/v1/courses/:id/enrollments → inscripciones de un curso
✅ POST   /api/v1/courses/:id/enrollments → inscribir a un estudiante (usa enrollStudent de la sesión 2)

✅ GET    /api/v1/users/:id/enrollments   → cursos en los que está inscrito un usuario
```

**Reglas de nesting que se aplican aquí:**

- Máximo **un nivel** de anidación (`/courses/:id/enrollments`, no `/courses/:id/enrollments/:id/course`).
- Si un recurso tiene identidad propia y se puede consultar de forma independiente (una `Enrollment` se puede necesitar sola, por ejemplo para cancelarla: `DELETE /api/v1/enrollments/:id`), también se expone en su propia ruta de nivel superior.

> 🧑‍🏫 **Profesor:** haz este diseño de forma participativa, no lo pongas ya hecho en pantalla. Pregunta *"¿cómo listaríais los cursos de un instructor concreto?"* y deja que propongan `/courses?instructorId=5` (filtro por query param, correcto) vs `/instructors/5/courses` (también válido). Ambas son defendibles — el objetivo es que argumenten el trade-off, no que memoricen "la" respuesta. Pregunta también *"¿por qué el listado tiene que tener un tope de `pageSize`?"* → si no, `?pageSize=1000000` es una consulta enorme gratis para cualquiera (lo retomamos como API4 en la sesión 5).

---

## 4. Arquitectura en capas (25 min)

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

**Estructura de carpetas al final de hoy** (lo nuevo respecto a `s3-start`, más lo que ya teníais):

```
checks/
  s3.sh                       ← script de comprobación de la práctica
src/
  routes/
    courses.routes.ts
    users.routes.ts
  controllers/
    courses.controller.ts
    enrollments.controller.ts
  services/
    courses.service.ts
    enrollments.service.ts    ← de la sesión 2 (enrollStudent)
  repositories/
    courses.repository.ts
  middlewares/
    error-handler.ts
    validate.ts
  schemas/
    course.schema.ts
    enrollment.schema.ts
  errors/
    app-error.ts              ← antes src/errors.ts (sesión 2): hoy se mueve aquí
  db.ts                       ← de la sesión 1 (una sola instancia de PrismaClient)
  app.ts
  server.ts
```

**¿Por qué esta separación y no todo junto?**

- **Testabilidad**: en la sesión de testing (14 dic) vamos a testear el `service` con el repositorio mockeado, sin levantar Express. Si la lógica está mezclada con `req`/`res`, eso es imposible sin arrancar un servidor.
- **Cambio de capa de datos**: si mañana cambiáis Prisma por otra cosa, solo tocáis el `repository`, el resto no se entera.
- **Un sitio para las reglas**: en la sesión 4, "solo el dueño puede editar su curso" va en el service. Si el controlador habla directamente con el repositorio, no hay dónde ponerlo.
- **Legibilidad**: un controlador de 5 líneas se lee en 10 segundos; un controlador de 80 líneas con lógica de negocio mezclada, no.

> 🧑‍🏫 **Profesor:** sé honesto sobre el coste — para un CRUD tan simple como el de hoy, 3 capas es "más código del estrictamente necesario". Dilo en voz alta: *"para este ejemplo es algo de over-engineering a propósito, lo hacemos así porque en un proyecto real de verdad esta separación se paga sola en la segunda o tercera funcionalidad"*. No vendas la arquitectura como gratis, véndela como una inversión.

---

## 5. Setup Express 5 + primer endpoint (15 min)

### 5.1 Instalación

```bash
npm install express zod
npm install -D @types/express
```

Hoy `npm install express` instala **Express 5** (5.3). Comprobadlo con `npm ls express`. Si en otro proyecto veis Express 4, hay dos diferencias que nos afectan hoy: §6.4 y §7.3. (`tsx` ya lo tenéis de la sesión 1.)

En `package.json`:

```json
"dev": "tsx watch src/server.ts",
"start": "tsx src/server.ts",
```

### 5.2 `src/app.ts` — configuración de la app (sin arrancar el servidor)

```ts
import express from 'express';
import { errorHandler } from './middlewares/error-handler.js';
import { coursesRouter } from './routes/courses.routes.js';
import { usersRouter } from './routes/users.routes.js';

// La app se exporta sin arrancar: server.ts hace listen() y los tests
// (sesión 6) la usan directamente con Supertest.
export const app = express();

app.use(express.json());

app.use('/api/v1/courses', coursesRouter);
app.use('/api/v1/users', usersRouter);

app.use(errorHandler); // siempre el último
```

El proyecto es ESM (`"type": "module"`): los imports relativos llevan **`.js`** aunque el fichero sea `.ts`.

### 5.3 `src/server.ts` — arrancar el servidor

```ts
import { app } from './app.js';

const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  console.log(`AcademIA API escuchando en http://localhost:${PORT}`);
});
```

> 🧑‍🏫 **Profesor:** separar `app.ts` de `server.ts` es intencional y hay que explicarlo: `app.ts` exporta la app de Express sin hacer `listen()`. Esto es lo que en diciembre permite a Supertest testear la API **sin levantar un puerto real**. Plántalo hoy aunque se explote en 3 semanas. En el live-coding monta `app.ts` solo con `coursesRouter` y añade `usersRouter` y `errorHandler` cuando lleguéis a ellos.

### 5.4 Repositorio, servicio, controlador y ruta de `GET /courses`

```ts
// src/repositories/courses.repository.ts (de momento, solo findMany)
import { prisma } from '../db.js';

export const coursesRepository = {
  findMany: (params: { skip: number; take: number; categoryId?: number }) =>
    prisma.course.findMany({
      where: { categoryId: params.categoryId, published: true },
      skip: params.skip,
      take: params.take,
      orderBy: { id: 'asc' }, // sin orden explícito, la paginación no es determinista
      include: { category: true },
    }),
};
```

```ts
// src/services/courses.service.ts
import { coursesRepository } from '../repositories/courses.repository.js';
import type { ListCoursesQuery } from '../schemas/course.schema.js';

export const coursesService = {
  listCourses: ({ page, pageSize, categoryId }: ListCoursesQuery) =>
    coursesRepository.findMany({ skip: (page - 1) * pageSize, take: pageSize, categoryId }),
};
```

```ts
// src/controllers/courses.controller.ts
import type { Request, Response } from 'express';
import { coursesService } from '../services/courses.service.js';
import { listCoursesQuerySchema } from '../schemas/course.schema.js';

export const coursesController = {
  list: async (req: Request, res: Response) => {
    const query = listCoursesQuerySchema.parse(req.query); // ZodError → 400
    res.status(200).json(await coursesService.listCourses(query));
  },
};
```

```ts
// src/routes/courses.routes.ts
import { Router } from 'express';
import { coursesController } from '../controllers/courses.controller.js';

export const coursesRouter = Router();

coursesRouter.get('/', coursesController.list);
```

`listCoursesQuerySchema` y el porqué del `parse` aquí lo vemos en §6.4.

Probar con `curl` o Postman/Thunder Client:

```bash
npm run dev
curl "http://localhost:3000/api/v1/courses?page=1&pageSize=5"
```

Fijaos en el precio: `"price": "49.99"`, **un string**. `price` es `Decimal` en Prisma y se serializa como string en JSON para no perder precisión (un `number` de JS es coma flotante). Quien consuma la API tiene que saberlo; se documenta en el contrato.

> 🧑‍🏫 **Profesor:** que todo el mundo vea la respuesta JSON en su terminal antes de seguir. Es el primer "funciona de verdad" del día. Pregunta: *"¿por qué no sale 'SQL para backend' del seed?"* → tiene `published: false`; el listado solo enseña publicados (los borradores no se exponen). Truco para motivar §6: escribe primero el controlador con `Number(req.query.page)` a pelo, prueba `?page=abc` y enseña el `500`; luego lo cambias por el `parse`.

---

## 6. Validación con Zod (30 min)

Ahora mismo, si alguien manda `price: "gratis"` al crear un curso, o `?page=abc` al listar, Prisma va a fallar con un error críptico y el cliente recibe un `500`. Necesitamos validar **antes** de llegar a la capa de datos. Usamos **Zod 4** (4.6).

### 6.1 Schemas de cursos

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

- `z.infer` genera el tipo de TypeScript directamente desde el schema — una sola fuente de verdad para validación en runtime y tipos en compile-time.
- **`instructorId` en el body es provisional.** `Course` lo exige en el modelo y todavía no hay login. En la sesión 4 desaparece del schema y se toma del usuario autenticado (`req.user`). Dejar que el cliente diga "este curso es de X" es justo el tipo de agujero que veremos en la sesión 5.
- `published` es opcional (por defecto `false` en el modelo): un curso creado sin `published: true` es un borrador y **no aparece en el listado**. Es a propósito.
- Query y params llegan **siempre como strings** (`"2"`, `"abc"`). `z.coerce.number()` los convierte; si el resultado no es un número válido (`"abc"` → `NaN`), falla la validación → `400`.

### 6.2 Middleware de validación del body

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
      res.status(400).json({ error: 'Validation failed', details: z.flattenError(result.error) });
      return;
    }
    req.body = result.data;
    next();
  };
```

**Zod 4 vs lo que os sugerirá la IA (entrenada con Zod 3):** `z.ZodType` en vez de `ZodSchema`, y `z.flattenError(err)` en vez de `err.flatten()`. Lo antiguo está deprecado.

### 6.3 Aplicarlo en la ruta

```ts
// src/routes/courses.routes.ts
import { validateBody } from '../middlewares/validate.js';
import { createCourseSchema, updateCourseSchema } from '../schemas/course.schema.js';

coursesRouter.post('/', validateBody(createCourseSchema), coursesController.create);
coursesRouter.patch('/:id', validateBody(updateCourseSchema), coursesController.update);
```

Probar en clase con un body inválido:

```bash
curl -X POST http://localhost:3000/api/v1/courses \
  -H "Content-Type: application/json" \
  -d '{"title": "ab", "price": -5}'
```

Debe responder `400` con el detalle de qué campos fallaron (`title` demasiado corto, `price` no positivo, `instructorId` ausente).

### 6.4 ⚠ La trampa de Express 5: `req.query` es de solo lectura

Lo natural sería un `validateQuery` gemelo que haga `req.query = result.data`. **En Express 5 no funciona**: `req.query` es un *getter* que se recalcula a partir de la URL, no se puede reasignar. Así que el reparto queda:

- **Body** → middleware `validateBody` en la ruta (reemplaza `req.body`, que sí se puede).
- **Query y params** → `schema.parse()` dentro del controlador, que devuelve los datos ya convertidos:

```ts
const query = listCoursesQuerySchema.parse(req.query); // ZodError → 400
const { id } = idParamSchema.parse(req.params);
```

`parse` lanza un `ZodError` si falla; no lo capturamos aquí: el middleware de errores (§7) lo convierte en `400` con el mismo formato que `validateBody`.

> 🧑‍🏫 **Profesor:** remarca `safeParse` vs `parse`: `safeParse` devuelve un resultado y tú controlas el flujo (lo usamos en el middleware para responder ahí mismo); `parse` lanza, y lo usamos donde ya tenemos un errorHandler que recoge la excepción. Las dos acaban en el mismo `400`. La trampa de `req.query` es exactamente el tipo de cosa que un asistente de IA os va a generar mal (código de Express 4): si alguien la ha visto en un tutorial, que lo cuente.

---

## 7. Manejo de errores centralizado (30 min)

### 7.1 El problema de los try/catch repetidos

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

### 7.2 Clases de error de dominio

```ts
// src/errors/app-error.ts
// Errores de dominio con su código HTTP. El errorHandler los traduce a respuestas.
export class AppError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) { super(404, `${resource} not found`); }
}

export class ConflictError extends AppError {
  constructor(message: string) { super(409, message); }
}
```

(En el repo también están `UnauthorizedError` y `ForbiddenError`, para la sesión 4.) El fichero viene de `src/errors.ts` de la sesión 2: hoy se mueve a `src/errors/app-error.ts` y `NotFoundError` recibe el recurso (`new NotFoundError('Course')` → `"Course not found"`). Actualizad el import en `enrollments.service.ts`.

### 7.3 Express 5: los errores async llegan solos al errorHandler

En Express 5, si un handler `async` lanza (o su promesa se rechaza), Express llama a `next(err)` por vosotros. **No hace falta try/catch ni ningún wrapper.** El controlador completo de cursos:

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

Un `throw new NotFoundError('Course')` en el service, un `ZodError` del `parse` o un error de Prisma: todos acaban en el mismo sitio.

*Si estás en Express 4:* ahí un `async` que lanza no llega a `next`: la promesa rechazada queda sin gestionar (la petición se queda colgada o el proceso se cae). Se arreglaba envolviendo cada handler en un `asyncHandler` que hacía `.catch(next)`. Lo veréis en muchos tutoriales y en código generado por IA. Con Express 5, sobra.

### 7.4 Middleware final de errores

```ts
// src/middlewares/error-handler.ts
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../errors/app-error.js';

// Middleware de error: Express lo reconoce por tener 4 parámetros.
// Siempre el último app.use().
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof z.ZodError) {
    return res.status(400).json({ error: 'Validation failed', details: z.flattenError(err) });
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
      case 'P2003': return res.status(409).json({ error: 'Foreign key constraint failed (related resource missing or still referenced)' });
    }
  }

  console.error(err); // en producción: un logger de verdad
  return res.status(500).json({ error: 'Internal server error' });
}
```

| Error | Quién lo lanza | Respuesta |
|---|---|---|
| `AppError` (`NotFoundError`, `ConflictError`…) | nuestro service | su `statusCode` |
| `ZodError` | `schema.parse()` en el controlador | `400` |
| `entity.parse.failed` | `express.json()` con un body que no es JSON válido | `400` (sin esto, `500`) |
| `P2002` | Prisma: violación de `@unique` / `@@unique` (inscripción repetida) | `409` |
| `P2025` | Prisma: el registro no existe (`update`/`delete`/`…OrThrow`) | `404` |
| `P2003` | Prisma: violación de clave foránea (borrar un curso con inscripciones) | `409` |

- `Prisma` se importa del **cliente generado** (`generated/prisma/client.js`), no de `@prisma/client` (Prisma 7). Con el driver adapter `@prisma/adapter-pg` estos errores siguen llegando como `PrismaClientKnownRequestError` con su código (comprobado).
- `P2025` es la red de seguridad: nuestro service ya comprueba que existe antes de `update`/`delete`, pero si alguien usa `findUniqueOrThrow` o hay una carrera entre la comprobación y el borrado, el cliente recibe `404` y no `500`.
- `P2003` cierra un agujero real: sin él, borrar un curso que tiene inscripciones daba `500`. ¿Debería borrarlas en cascada o prohibirlo? Es una decisión de negocio; hoy elegimos prohibirlo con un `409`.

> 🧑‍🏫 **Profesor:** el mapeo de `P2002` a `409` es el cierre perfecto del círculo con la sesión 2 — la constraint `@@unique` de inscripciones se traduce ahora en una respuesta HTTP correcta en vez de un `500` genérico. Haz la conexión en voz alta y provócalo en vivo: inscribe dos veces al mismo usuario. Remata con el orden: `errorHandler` es el **último** `app.use()`, después de todas las rutas; Express lo reconoce como middleware de error por tener 4 parámetros (por eso `_next` está aunque no se use).

---

## 8. Práctica: auditar el código de la IA + completar la API (45 min)

**Material:** el profesor comparte en el canal `s3-repo-servicio.ia.ts` (código "generado por IA" para el repositorio y el controlador de cursos) y `checks/s3.sh` (copiadlo en `checks/` de vuestro proyecto).

**Parte A — Auditoría (10 min, por parejas).** Leed `s3-repo-servicio.ia.ts` como si fuera la PR de un compañero. Hay **al menos 5 fallos**. Para cada uno, apuntad qué verá el cliente (¿qué código de estado?, ¿qué datos?). No lo ejecutéis todavía.

**Parte B — Corregir e integrar (15 min).** No copiéis el fichero: llevad lo que sirva a vuestras capas, corrigiendo los fallos, hasta tener `GET /courses/:id`, `POST /courses` y `DELETE /courses/:id` funcionando.

**Parte C — Desde cero (15 min).**

1. `PATCH /api/v1/courses/:id` → `200`, o `404` si no existe. Validado con `updateCourseSchema` (todos los campos opcionales y sin `instructorId` — pista: `.omit()` y `.partial()` de Zod).
2. `POST /api/v1/courses/:id/enrollments` con `{ "userId": 3 }` en el body (provisional, como `instructorId`: en la sesión 4 sale de `req.user`) → `201`; repetida → `409`. Reutilizad `enrollStudent` de la sesión 2, no la reescribáis.
3. `GET /api/v1/users/:id/enrollments` → `200` con las inscripciones del usuario y el título de cada curso. Necesita un `usersRouter` montado en `/api/v1/users`.

**Nombres y firmas obligatorios** (las sesiones 4 y 6 los dan por hechos):

| Fichero | Exporta |
|---|---|
| `schemas/course.schema.ts` | `createCourseSchema`, `updateCourseSchema`, `listCoursesQuerySchema`, `idParamSchema` y los tipos `CreateCourseInput`, `UpdateCourseInput`, `ListCoursesQuery` |
| `schemas/enrollment.schema.ts` | `createEnrollmentSchema` (`{ userId }`) |
| `repositories/courses.repository.ts` | `coursesRepository.findMany({ skip, take, categoryId? })`, `findById(id)`, `create(data: CreateCourseInput)`, `update(id, data: UpdateCourseInput)`, `delete(id)` |
| `services/courses.service.ts` | `coursesService.listCourses(query: ListCoursesQuery)`, `getCourse(id)` (lanza `NotFoundError('Course')`), `createCourse(data)`, `updateCourse(id, data)`, `deleteCourse(id)` |
| `controllers/courses.controller.ts` | `coursesController.{ list, get, create, update, remove }` |
| `controllers/enrollments.controller.ts` | `enrollmentsController.{ create, listForUser }` |
| `routes/*.routes.ts` | `coursesRouter`, `usersRouter` |

**Parte D — Comprobación (5 min).** Con la API arrancada (`npm run dev`) y la DB levantada, en otra terminal:

```bash
bash checks/s3.sh
```

**Criterio de "hecho":** `checks/s3.sh` todo en verde — **17 ok, 0 fallos**. Comprueba, entre otros:

- `?page=abc` y `?pageSize=500` → `400`; `GET /courses/abc` → `400`.
- `POST` con precio negativo → `400`; con JSON mal formado → `400`; válido → `201`.
- `GET /courses/99999` → `404` (no `500`); `PATCH` → `200` / `404`.
- Inscripción → `201` y repetida → `409`; `GET /users/:id/enrollments` → `200`.
- `DELETE` de un curso con inscripciones → `409`; sin ellas → `204`, y otra vez → `404` (idempotente: mismo estado, distinta respuesta; §2.2).

> 🧑‍🏫 **Profesor:** fallos del `.ia.ts` y cómo se corrigen (clave completa en `ia-review/CLAVE-PROFESOR.md`, S3):
> 1. `findMany` sin `orderBy` → paginación no determinista → `orderBy: { id: 'asc' }`.
> 2. `pageSize` sin tope → `?pageSize=1000000` → `.max(50)` en `listCoursesQuerySchema`.
> 3. `findUniqueOrThrow` en `findById` → `P2025`; si el errorHandler no lo mapeara, `500`. Mejor `findUnique` + `NotFoundError` en el service.
> 4. `Number(req.params.id)` sin validar → `/courses/abc` → `NaN` → `500` → `idParamSchema.parse`.
> 5. `create(data: any)` con `req.body` directo → sin validación; anticipa el mass assignment de la sesión 5.
> 6. No filtra `published` → se publican borradores.
> 7. `create` responde `200` y `remove` `200 + { ok: true }` → `201` y `204`.
> 8. Sin capa de servicio → no hay dónde poner reglas (ownership, sesión 4).
>
> Puntos donde más se atascan en la parte C: el `updateCourseSchema` (enséñalo si en 5 min nadie lo saca: `createCourseSchema.omit({ instructorId: true }).partial()`), olvidar montar `usersRouter` en `app.ts`, y reescribir el aforo en vez de llamar a `enrollStudent(req.body.userId, courseId)`. Si el `DELETE` final de `s3.sh` falla, suele ser que la limpieza no ha podido borrar las inscripciones (usa `docker compose exec db psql`): que comprueben que la DB está levantada con compose. Cierra con la frase común: *"La IA no es el problema; el problema es aceptar código que no sabes revisar. Hoy habéis revisado."* La solución de referencia es `s3-end` (se destapa al cierre).

---

## 9. Cierre y adelanto de la sesión 4 (10 min)

Resumen pedido a los alumnos:

- Por qué las URLs son sustantivos y los verbos van en el método HTTP; por qué un segundo `DELETE` da `404` y sigue siendo idempotente.
- Qué gana el proyecto al separar controller/service/repository.
- Por qué el body se valida en un middleware y query/params con `parse` en el controlador (Express 5).
- Cómo un error de Prisma (`P2002`, `P2025`, `P2003`) termina siendo un `409`/`404` para el cliente.
- Qué fallos tenía el código de la IA que no habríais visto sin `checks/s3.sh`.

**Si no has terminado:** `git checkout s4-start` es exactamente el final de hoy.

**Adelanto sesión 4 (30 nov):** ahora mismo la API es completamente abierta — cualquiera puede crear, editar o borrar cualquier curso, y el cliente dice en el body quién es el instructor (`instructorId`) o el alumno (`userId`). El lunes añadimos autenticación (hash de contraseñas, JWT) y autorización por roles: esos dos campos salen del body y se toman de `req.user`, solo un `INSTRUCTOR` podrá crear cursos y solo el dueño editarlos.

> 🧑‍🏫 **Profesor:** cierra dejando la pregunta abierta en el aire: *"¿qué pasaría ahora mismo si publico esta API en internet tal cual está?"* — es el gancho perfecto para arrancar el lunes con autenticación sin tener que reintroducir el contexto desde cero. Al terminar, publica `s3-end` para los alumnos (D12).

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Confirmar con el profesor del bloque Node + Express qué se vio (versión de Express, `app.ts`/`server.ts`) para ajustar §5
- [ ] `academia-api` en `s3-start` en tu máquina; `s3-end` listo para publicar al cierre
- [ ] `bash checks/s3.sh` ejecutado contra `s3-end` → 17 ok
- [ ] `s3-repo-servicio.ia.ts` y `checks/s3.sh` preparados para compartir en el canal (ninguno de los dos está en `s3-start`)
- [ ] Ejemplo de body inválido preparado para la demo de Zod (§6.3) y `?page=abc` para la demo del `500` (§5.4)
- [ ] Inscripción repetida preparada para demostrar el `409` en vivo (§7.4)
- [ ] Enunciado de la práctica (§8, con la tabla de firmas) copiable en el canal de la clase
