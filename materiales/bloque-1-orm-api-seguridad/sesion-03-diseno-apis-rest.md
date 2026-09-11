# Sesión 3 — Diseño de APIs REST con Express

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Jueves 26 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js, TypeScript, Express, Prisma, Zod
**Continúa de:** [Sesión 2 — Relaciones, queries y transacciones](./sesion-02-relaciones-prisma.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Aplicar los principios REST (recursos, verbos, códigos de estado, idempotencia) al diseñar endpoints.
2. Estructurar una API en capas: controlador → servicio → repositorio.
3. Validar inputs de forma declarativa con Zod.
4. Centralizar el manejo de errores en un único middleware.
5. Construir un CRUD REST completo sobre `Course`, reutilizando la lógica de Prisma de las sesiones 1 y 2.

Hoy pasamos de "scripts que ejecutan queries" a "una API real que otros pueden consumir". Todo lo que hicimos con Prisma en las dos sesiones anteriores se queda igual — hoy le ponemos una capa HTTP encima.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Repaso sesión 2 y contexto: de scripts a API |
| 15:40–16:10 | 30 min | Principios REST |
| 16:10–16:30 | 20 min | Diseño de endpoints de AcademIA |
| 16:30–16:45 | 15 min | ☕ Descanso |
| 16:45–17:15 | 30 min | Arquitectura en capas |
| 17:15–17:45 | 30 min | Setup Express + primer endpoint |
| 17:45–18:15 | 30 min | Validación con Zod |
| 18:15–18:25 | 10 min | ☕ Descanso |
| 18:25–18:55 | 30 min | Manejo de errores centralizado |
| 18:55–19:20 | 25 min | Práctica guiada: CRUD completo de `Course` |
| 19:20–19:30 | 10 min | Cierre y adelanto sesión 4 |

---

## 1. Repaso y contexto (10 min)

> 🧑‍🏫 **Profesor:** pregunta directa: *"Hasta ahora habéis ejecutado vuestras queries de Prisma desde un script de Node que corríais vosotros a mano. ¿Cómo haría un frontend, una app móvil o un compañero de equipo para usar estos datos?"* Deja que lleguen solos a "necesitan un servidor HTTP que exponga esto". Esa es la motivación de todo el día.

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

**Idempotencia** = ejecutar la misma petición N veces produce el mismo estado final que ejecutarla 1 vez. Importa para reintentos: si un cliente no recibe respuesta de un `DELETE` y reintenta, no pasa nada; si reintenta un `POST` sin protección, puede crear el recurso duplicado.

> 🧑‍🏫 **Profesor:** pregunta con trampa: *"¿Un `POST /enrollments` mal diseñado podría inscribir dos veces al mismo alumno si el cliente reintenta por un timeout de red?"* → sí, y es exactamente el caso que la constraint `@@unique` de la sesión 2 nos protege a nivel de DB aunque la API no sea idempotente. Conecta los dos días explícitamente.

### 2.3 Códigos de estado HTTP

| Código | Significado | Cuándo usarlo |
|---|---|---|
| `200 OK` | Éxito genérico | `GET`, `PATCH`, `PUT` exitosos |
| `201 Created` | Recurso creado | `POST` exitoso, incluir `Location` o el recurso creado en el body |
| `204 No Content` | Éxito sin body | `DELETE` exitoso |
| `400 Bad Request` | Input inválido | Falla de validación (Zod) |
| `401 Unauthorized` | No autenticado | Falta o es inválido el token (sesión 4) |
| `403 Forbidden` | Autenticado pero sin permiso | Rol insuficiente (sesión 4) |
| `404 Not Found` | Recurso no existe | id inexistente |
| `409 Conflict` | Conflicto con el estado actual | Email duplicado, `@@unique` violado |
| `422 Unprocessable Entity` | Sintaxis válida, semántica inválida | A veces alternativa a 400, según convención del equipo |
| `500 Internal Server Error` | Error no controlado | Bug, excepción no capturada |

> 🧑‍🏫 **Profesor:** este es el bloque más "de memorizar" de la sesión — no te quedes en la tabla, haz que la apliquen ya: lanza 4-5 escenarios en voz alta (*"un alumno intenta inscribirse en un curso que no existe"*, *"un instructor intenta borrar un curso de otro instructor"*) y que griten el código de estado correcto. El segundo ejemplo es un anticipo de autorización (sesión 4): hoy contestamos 404/403 sin implementar todavía el control real de permisos.

### 2.4 Statelessness

Cada request debe contener toda la información necesaria para procesarse — el servidor no guarda estado de sesión entre requests (nada de "recordar" en memoria quién hizo login). Esto es lo que hace que una API REST escale horizontalmente sin pegajosidad de sesión. Se retoma en la sesión 4 cuando veamos por qué JWT encaja tan bien con este principio (el token viaja en cada request, el servidor no guarda nada).

### 2.5 Versionado (mención breve)

- **En la URL**: `/api/v1/courses` — simple, visible, lo que usaremos hoy.
- **En headers**: `Accept: application/vnd.academia.v1+json` — más "puro" REST, menos común en la práctica.

> 🧑‍🏫 **Profesor:** no profundices, es una decisión de equipo más que un concepto con "respuesta correcta". Con que sepan que existe y por qué (permitir que clientes viejos sigan funcionando cuando cambia la API) es suficiente.

---

## 3. Diseño de endpoints de AcademIA (20 min)

Con el modelo de datos de las sesiones 1-2, diseñamos en la pizarra/colaborativamente:

```
GET    /api/v1/courses                 → listar cursos (filtros: category, level, published; paginación)
GET    /api/v1/courses/:id             → detalle de un curso
POST   /api/v1/courses                 → crear curso
PATCH  /api/v1/courses/:id             → actualizar curso parcialmente
DELETE /api/v1/courses/:id             → borrar curso

GET    /api/v1/courses/:id/enrollments → inscripciones de un curso
POST   /api/v1/courses/:id/enrollments → inscribir a un estudiante (usa enrollStudent de la sesión 2)

GET    /api/v1/users/:id/enrollments   → cursos en los que está inscrito un usuario
```

**Reglas de nesting que se aplican aquí:**

- Máximo **un nivel** de anidación (`/courses/:id/enrollments`, no `/courses/:id/enrollments/:id/course`).
- Si un recurso tiene identidad propia y se puede consultar de forma independiente (una `Enrollment` se puede necesitar sola, por ejemplo para cancelarla: `DELETE /api/v1/enrollments/:id`), también se expone en su propia ruta de nivel superior.

> 🧑‍🏫 **Profesor:** haz este diseño de forma participativa, no lo pongas ya hecho en pantalla. Pregunta *"¿cómo listaríais los cursos de un instructor concreto?"* y deja que propongan `/courses?instructorId=5` (filtro por query param, correcto) vs `/instructors/5/courses` (también válido). Ambas son defendibles — el objetivo es que argumenten el trade-off, no que memoricen "la" respuesta.

---

## 4. Arquitectura en capas (30 min)

Si todo el código vive dentro del handler de Express, se vuelve imposible de testear y de mantener. Separamos en 3 capas:

```
Request → Router → Controller → Service → Repository → Prisma → DB
```

| Capa | Responsabilidad | NO debe hacer |
|---|---|---|
| **Router** | Mapear URL + verbo → controlador | Lógica de negocio |
| **Controller** | Leer `req`, llamar al servicio, construir `res` | Saber nada de Prisma ni reglas de negocio |
| **Service** | Lógica de negocio (validaciones de dominio, transacciones) | Saber nada de `req`/`res` de Express |
| **Repository** | Acceso a datos (envuelve las llamadas a Prisma) | Lógica de negocio |

**Estructura de carpetas para hoy:**

```
src/
  routes/
    courses.routes.ts
  controllers/
    courses.controller.ts
  services/
    courses.service.ts
  repositories/
    courses.repository.ts
  middlewares/
    error-handler.ts
    validate.ts
  schemas/
    course.schema.ts
  db.ts
  app.ts
  server.ts
```

**¿Por qué esta separación y no todo junto?**

- **Testabilidad**: en la sesión de testing (14 dic) vamos a testear el `service` con la base de datos mockeada, sin levantar Express. Si la lógica está mezclada con `req`/`res`, eso es imposible sin arrancar un servidor.
- **Cambio de capa de datos**: si mañana cambiáis Prisma por otra cosa, solo tocáis el `repository`, el resto no se entera.
- **Legibilidad**: un controlador de 5 líneas se lee en 10 segundos; un controlador de 80 líneas con lógica de negocio mezclada, no.

> 🧑‍🏫 **Profesor:** sé honesto sobre el coste — para un CRUD tan simple como el de hoy, 3 capas es "más código del estrictamente necesario". Dilo en voz alta: *"para este ejemplo es algo de over-engineering a propósito, lo hacemos así porque en un proyecto real de verdad esta separación se paga sola en la segunda o tercera funcionalidad"*. No vendas la arquitectura como gratis, véndela como una inversión.

---

## 5. Setup Express + primer endpoint (30 min)

### 5.1 Instalación

```bash
npm install express
npm install -D @types/express tsx
```

### 5.2 `src/app.ts` — configuración de la app (sin arrancar el servidor)

```ts
import express from 'express';
import { coursesRouter } from './routes/courses.routes';
import { errorHandler } from './middlewares/error-handler';

export const app = express();

app.use(express.json());

app.use('/api/v1/courses', coursesRouter);

app.use(errorHandler); // siempre el último middleware
```

### 5.3 `src/server.ts` — arrancar el servidor

```ts
import { app } from './app';

const PORT = process.env.PORT ?? 3000;

app.listen(PORT, () => {
  console.log(`AcademIA API escuchando en http://localhost:${PORT}`);
});
```

> 🧑‍🏫 **Profesor:** separar `app.ts` de `server.ts` es intencional y hay que explicarlo: `app.ts` exporta la app de Express sin hacer `listen()`. Esto es lo que en diciembre permite a Supertest testear la API **sin levantar un puerto real**. Plántalo hoy aunque se explote en 3 semanas.

### 5.4 Repositorio, servicio y controlador de `courses` (versión mínima: solo `GET /courses`)

```ts
// src/repositories/courses.repository.ts
import { prisma } from '../db';

export const coursesRepository = {
  findMany: (params: { skip?: number; take?: number; categoryId?: number }) =>
    prisma.course.findMany({
      where: { categoryId: params.categoryId, published: true },
      skip: params.skip,
      take: params.take,
      include: { category: true },
    }),
};
```

```ts
// src/services/courses.service.ts
import { coursesRepository } from '../repositories/courses.repository';

export const coursesService = {
  listCourses: (params: { page: number; pageSize: number; categoryId?: number }) => {
    const skip = (params.page - 1) * params.pageSize;
    return coursesRepository.findMany({ skip, take: params.pageSize, categoryId: params.categoryId });
  },
};
```

```ts
// src/controllers/courses.controller.ts
import { Request, Response } from 'express';
import { coursesService } from '../services/courses.service';

export const coursesController = {
  list: async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 10);
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;

    const courses = await coursesService.listCourses({ page, pageSize, categoryId });
    res.status(200).json(courses);
  },
};
```

```ts
// src/routes/courses.routes.ts
import { Router } from 'express';
import { coursesController } from '../controllers/courses.controller';

export const coursesRouter = Router();

coursesRouter.get('/', coursesController.list);
```

Probar con `curl` o Postman/Thunder Client:

```bash
npm run dev   # "dev": "tsx watch src/server.ts" en package.json
curl "http://localhost:3000/api/v1/courses?page=1&pageSize=5"
```

> 🧑‍🏫 **Profesor:** que todo el mundo vea la respuesta JSON en su terminal antes de seguir. Es el primer "funciona de verdad" del día — dale un segundo de reconocimiento en clase, ayuda a la motivación antes de la parte más árida (validación y errores).

---

## 6. Validación con Zod (30 min)

Ahora mismo, si alguien manda `price: "gratis"` al crear un curso, Prisma va a fallar con un error críptico de tipos. Necesitamos validar **antes** de llegar a la capa de datos.

### 6.1 Instalación y primer schema

```bash
npm install zod
```

```ts
// src/schemas/course.schema.ts
import { z } from 'zod';

export const createCourseSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(2000).optional(),
  price: z.number().positive(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  categoryId: z.number().int().positive().optional(),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
```

`z.infer` genera el tipo de TypeScript directamente desde el schema — una sola fuente de verdad para validación en runtime y tipos en compile-time.

### 6.2 Middleware de validación genérico

```ts
// src/middlewares/validate.ts
import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

export const validateBody = (schema: ZodSchema) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.flatten().fieldErrors,
      });
    }

    req.body = result.data; // body ya validado y transformado
    next();
  };
```

### 6.3 Aplicarlo en la ruta

```ts
// src/routes/courses.routes.ts
import { validateBody } from '../middlewares/validate';
import { createCourseSchema } from '../schemas/course.schema';

coursesRouter.post('/', validateBody(createCourseSchema), coursesController.create);
```

Probar en clase con un body inválido:

```bash
curl -X POST http://localhost:3000/api/v1/courses \
  -H "Content-Type: application/json" \
  -d '{"title": "ab", "price": -5}'
```

Debe responder `400` con el detalle de qué campos fallaron (`title` demasiado corto, `price` no positivo).

> 🧑‍🏫 **Profesor:** remarca el porqué de `safeParse` en vez de `parse`: `parse` lanza una excepción, `safeParse` devuelve un resultado — con `safeParse` controlas tú el flujo sin try/catch en cada middleware. Es una decisión de estilo consistente que se conecta con el bloque siguiente de manejo de errores.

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

### 7.2 Clase de error de dominio

```ts
// src/errors/app-error.ts
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, `${resource} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
  }
}
```

### 7.3 Wrapper `asyncHandler` para no repetir try/catch

```ts
// src/middlewares/async-handler.ts
import { Request, Response, NextFunction, RequestHandler } from 'express';

export const asyncHandler =
  (fn: RequestHandler) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res, next)).catch(next);
```

```ts
// controlador ahora, sin try/catch
export const coursesController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const course = await coursesService.createCourse(req.body);
    res.status(201).json(course);
  }),
};
```

Cualquier error lanzado dentro del `async` (incluido un `throw new NotFoundError(...)` en el service) llega a `next(err)` automáticamente.

### 7.4 Middleware final de errores

```ts
// src/middlewares/error-handler.ts
import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../errors/app-error';

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    return res.status(409).json({ error: 'Resource already exists (unique constraint)' });
  }

  console.error(err); // en producción: logger real, no console.error
  return res.status(500).json({ error: 'Internal server error' });
}
```

> 🧑‍🏫 **Profesor:** el mapeo del código `P2002` de Prisma (violación de `@unique`) a un `409` es el cierre perfecto del círculo con la sesión 2 — la constraint de base de datos que vimos el miércoles ahora se traduce en una respuesta HTTP correcta en vez de un `500` genérico. Haz la conexión explícita en voz alta.

**Actualizar `app.ts`:** el `errorHandler` debe ser el **último** `app.use()`, después de todas las rutas — Express lo reconoce como middleware de error por tener 4 parámetros (`err, req, res, next`).

---

## 8. Práctica guiada: CRUD completo de `Course` (25 min)

**Enunciado para el alumno:**

Completar el CRUD de `courses` siguiendo el mismo patrón (router → controller → service → repository) usado en `list`:

1. `GET /api/v1/courses/:id` → 200 con el curso, o 404 (`NotFoundError`) si no existe.
2. `POST /api/v1/courses` → 201, validado con `createCourseSchema`.
3. `PATCH /api/v1/courses/:id` → 200, validado con un `updateCourseSchema` (todos los campos opcionales — pista: `.partial()` de Zod).
4. `DELETE /api/v1/courses/:id` → 204, o 404 si no existe.

**Criterio de "hecho":**
- Los 4 endpoints responden con el código de estado correcto según la tabla de la sección 2.3.
- Un `POST` con `price` negativo devuelve `400` con el detalle del campo.
- Un `GET /courses/99999` devuelve `404`, no `500`.

> 🧑‍🏫 **Profesor:** el `updateCourseSchema` con `.partial()` es el punto donde más se atascan — muéstralo si ves que pasan 5 minutos sin que nadie lo encuentre solo:
> ```ts
> export const updateCourseSchema = createCourseSchema.partial();
> ```
> Circula comprobando sobre todo el punto de los códigos de estado — es habitual que devuelvan `200` en el `DELETE` en vez de `204`, o `500` en vez de `404` por no lanzar `NotFoundError` desde el service.

---

## 9. Cierre y adelanto de la sesión 4 (10 min)

Resumen pedido a los alumnos:

- Por qué las URLs son sustantivos y los verbos van en el método HTTP.
- Qué gana el proyecto al separar controller/service/repository.
- Por qué `safeParse` + middleware de validación en vez de validar a mano en cada controlador.
- Cómo un error de Prisma (`P2002`) termina siendo un `409` para el cliente.

**Adelanto sesión 4 (30 nov):** ahora mismo la API es completamente abierta — cualquiera puede crear, editar o borrar cualquier curso. El lunes añadimos autenticación (hash de contraseñas, JWT) y autorización por roles, para que solo un `INSTRUCTOR` pueda crear cursos y solo el dueño pueda editarlos.

> 🧑‍🏫 **Profesor:** cierra dejando la pregunta abierta en el aire: *"¿qué pasaría ahora mismo si publico esta API en internet tal cual está?"* — es el gancho perfecto para arrancar el lunes con autenticación sin tener que reintroducir el contexto desde cero.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo de referencia con la estructura de carpetas completa y el CRUD de `courses` ya resuelto
- [ ] Colección de Postman/Thunder Client o script de `curl` preparado para probar cada endpoint en vivo
- [ ] Ejemplo de body inválido preparado para la demo de Zod (sección 6.3)
- [ ] Caso de `@@unique` provocado a propósito para demostrar el `409` en vivo (sección 7.4)
- [ ] Enunciado de la práctica (sección 8) copiable en el canal de la clase
