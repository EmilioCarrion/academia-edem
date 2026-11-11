# Sesión 5 — OWASP API Security Top 10 y hardening

**Bloque:** ORMs, APIs REST y Seguridad (última sesión de construcción; el bloque se cierra con Testing el 14 dic)
**Fecha:** Martes 1 de diciembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Express 5, Prisma 7, Zod 4, Helmet 8, cors, express-rate-limit 8
**Repo de referencia:** `academia-api` · rama de partida `s5-start` · solución `s5-end` (se destapa al cierre)
**Continúa de:** [Sesión 4 — Autenticación y autorización](./sesion-04-autenticacion-autorizacion.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Ubicar las vulnerabilidades más comunes de una API dentro del OWASP API Security Top 10 (edición 2023), auditando código real generado por IA.
2. Reconocer y corregir BOLA, mass assignment y excessive data exposure en endpoints propios.
3. Configurar rate limiting, CORS y cabeceras de seguridad (Helmet) en el orden correcto, y explicar qué protege (y qué no) cada uno.
4. Explicar por qué Prisma protege de inyección SQL por defecto y cuándo ese blindaje se pierde.
5. Elegir con criterio dónde guarda el token el frontend (`localStorage` vs cookie `httpOnly` + `SameSite`).
6. Aplicar una checklist de seguridad antes de llevar una API a producción.

Hoy formalizamos los cabos que dejamos sueltos a propósito el lunes (user enumeration, BOLA, dónde guardar el token) y añadimos lo que falta para que AcademIA no sea ingenua en producción. Es la última sesión en la que **construimos** la API; la sesión de Testing (14 dic) cierra el bloque convirtiendo todo esto en tests automáticos.

> 🧑‍🏫 **Profesor:** quien vaya atrasado: `git checkout s5-start` (es exactamente el final de la sesión 4: auth, roles, ownership en cursos y `GET /users/:id/enrollments` ya construido pero **sin proteger**).

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Repaso: los cabos sueltos de la sesión 4 |
| 15:40–16:00 | 20 min | Panorama OWASP API Top 10 con ejercicio IA (auditar `s5-patch-course.ia.ts`) |
| 16:00–16:30 | 30 min | BOLA, Broken Authentication y API3 (formalización) |
| 16:30–16:45 | 15 min | ☕ Descanso |
| 16:45–17:05 | 20 min | Injection revisited: Prisma y `$queryRaw` |
| 17:05–17:30 | 25 min | Rate limiting (y `trust proxy`) |
| 17:30–17:55 | 25 min | CORS + dónde guardar el token (cookie vs `localStorage`) |
| 17:55–18:05 | 10 min | ☕ Descanso |
| 18:05–18:25 | 20 min | Helmet y el `app.ts` completo (orden de middlewares) |
| 18:25–18:45 | 20 min | Gestión de secretos + checklist pre-producción |
| 18:45–19:20 | 35 min | Práctica guiada: hardening final de AcademIA |
| 19:20–19:30 | 10 min | Cierre + puente a Testing |

---

## 1. Repaso: los cabos sueltos de la sesión 4 (10 min)

> 🧑‍🏫 **Profesor:** lee en voz alta (o pide que lo recuerden) los tres puntos que quedaron abiertos el lunes:
> 1. **User enumeration:** `login` devuelve el mismo `401 Invalid credentials` exista o no el email, y verifica contra un hash ficticio para que el tiempo de respuesta no lo delate. `register`, en cambio, **sí** lo revela (`409 Email already registered`): es un trade-off de UX que reconocimos, y que se mitiga con rate limiting o verificando el email por correo.
> 2. **BOLA:** `GET /users/:id/enrollments` sigue abierto a cualquier autenticado.
> 3. **Dónde guarda el token el frontend:** `localStorage` vs cookie `httpOnly`.
>
> Anúncialo así: *"hoy estos tres dejan de ser 'cosas que mencionamos' y pasan a tener nombre, categoría y solución concreta"*.

---

## 2. Panorama: OWASP API Security Top 10 (20 min)

OWASP mantiene un ranking de las vulnerabilidades más críticas específicamente en APIs (distinto del OWASP Top 10 "web" general). La edición vigente sigue siendo la **2023**:

| # | Categoría | En una frase |
|---|---|---|
| API1 | **Broken Object Level Authorization (BOLA)** | Un usuario accede/modifica datos de otro cambiando un id en la URL |
| API2 | **Broken Authentication** | Fallos en login, tokens, gestión de sesión |
| API3 | **Broken Object Property Level Authorization** | Expone o permite modificar campos que no debería (excessive data exposure + mass assignment) |
| API4 | **Unrestricted Resource Consumption** | Sin límites de rate/tamaño → DoS o costes disparados |
| API5 | **Broken Function Level Authorization** | Un endpoint de admin accesible por un usuario normal |
| API6 | **Unrestricted Access to Sensitive Business Flows** | Automatizar un flujo de negocio a escala (ej. comprar todo el stock con un bot) |
| API7 | **Server Side Request Forgery (SSRF)** | La API hace requests a URLs controladas por el atacante |
| API8 | **Security Misconfiguration** | CORS abierto, cabeceras ausentes, errores verbosos en producción |
| API9 | **Improper Inventory Management** | Endpoints viejos/de test olvidados y sin proteger |
| API10 | **Unsafe Consumption of APIs** | Confiar ciegamente en datos de APIs de terceros |

### Ejercicio: audita lo que te ha dado la IA

En vez de leer la tabla, la rellenamos con fallos reales. Le pedimos a un asistente: *"Añade a mi API: PATCH /courses/:id para editar un curso, una búsqueda de cursos por título, y configura CORS y rate limiting"*. Esto es lo que devolvió (fragmento de `s5-patch-course.ia.ts`, en el canal de la clase):

```ts
// Instalación sugerida por el asistente:
//     npm install cors express-rate-limiter
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

app.patch('/api/v1/courses/:id', requireAuth, async (req: Request, res: Response) => {
  const course = await prisma.course.update({
    where: { id: Number(req.params.id) },
    data: req.body,
    include: { instructor: true },
  });
  res.json(course);
});

app.get('/api/v1/courses/search', async (req: Request, res: Response) => {
  const results = await prisma.$queryRawUnsafe(
    `SELECT * FROM "Course" WHERE title ILIKE '%${req.query.q}%'`,
  );
  res.json(results);
});
```

**Tarea (por parejas, 10 min):** para cada fallo, di su categoría del Top 10. Y antes de instalar nada: `npm view <paquete>`.

> 🧑‍🏫 **Profesor:** reparto: 3 min presentar la tabla, 10 min parejas, 5 min puesta en común, 2 min slopsquatting. Solución completa en `ia-review/CLAVE-PROFESOR.md` (S5). Resumen:
> - Sin ownership → **API1**. `data: req.body` → **API3** mass assignment (`instructorId`, `price: 0`). `include: { instructor: true }` → **API3** excessive data exposure: **sale el hash de la contraseña** del instructor.
> - `cors({ origin: '*', credentials: true })` → **API8** (y CORS no es autenticación, lo vemos en §6). Sin rate limiting y `SELECT *` sin `LIMIT` → **API4**.
> - `$queryRawUnsafe` con interpolación → inyección SQL. Ojo: en la edición 2023 **no tiene número propio** (en la de 2019 era API8), pero sigue siendo real; lo vemos en §4.
> - **Slopsquatting:** `express-rate-limiter` existe, pero **no es el oficial**: 781 descargas/semana y sin publicar desde 2022, frente a `express-rate-limit` con 95,8 M/semana (npm, 4–10 nov 2026). Los asistentes inventan o confunden nombres, y un atacante puede registrar el nombre inventado con código malicioso. Ejemplo de nombre plausible que hoy **no existe**: `express-ratelimit-middleware`. Antes de instalar: `npm view <paquete>` (autor, fecha, repo) y descargas en npmjs.com.
> - 1 min: no pegar `.env`, `JWT_SECRET` ni datos de clientes en un chat de IA.
>
> No hay que memorizar los 10 con número: lo importante es reconocer el patrón en código real. Hoy en profundidad: API1, API2, API3, API4, API8. API5 ya lo cubristeis con `requireRole`; API6, API7, API9, API10 quedan fuera del alcance (*"son reales, pero necesitan más contexto del que da un curso introductorio"*).
>
> **Mención de 30 segundos:** desde 2023 OWASP ha publicado el **Top 10 for LLM Applications 2026** y el **Top 10 for Agentic Applications 2026**. Si vuestra API llama a un LLM o expone herramientas a un agente, son las listas a mirar (y el bloque de IA Aplicada las trabaja).
>
> Cierre del ejercicio: *"La IA no es el problema; el problema es aceptar código que no sabes revisar. Hoy habéis revisado."*

---

## 3. BOLA, Broken Authentication y API3 (formalización) (30 min)

### 3.1 API1 — Broken Object Level Authorization

Es lo que arreglamos el lunes en `PATCH`/`DELETE /courses/:id`. El patrón, tal como está en `src/services/courses.service.ts`:

```ts
async function getOwnedCourse(courseId: number, actor: Actor) {
  const course = await coursesRepository.findById(courseId);
  if (!course) throw new NotFoundError('Course');

  const isOwner = course.instructorId === actor.id;
  const isAdmin = actor.role === 'ADMIN';
  if (!isOwner && !isAdmin) throw new ForbiddenError('You do not own this course');

  return course;
}
```

Tres detalles que importan: `findUnique` + `NotFoundError` da un `404` limpio (un `findUniqueOrThrow` sin traducir acabaría en `500`); el `ADMIN` conserva el bypass; y `actor.id` es un **número**.

**Dónde más aparece BOLA en AcademIA:** `GET /api/v1/users/:id/enrollments`. Hoy cualquier autenticado ve las inscripciones de **otro** cambiando el `:id`.

> 🧑‍🏫 **Profesor:** pregunta directa: *"¿cómo protegeríais `GET /users/:id/enrollments`? ¿Con `requireRole` o con ownership?"* → ownership: comparar el usuario autenticado con el `:id`, salvo `ADMIN`. Recuerda la trampa del lunes: `sub` viaja como **string** en el JWT y `:id` lo convierte Zod a **número**; `req.user.sub === userId` sería siempre `false` (y bloquearía al propio usuario). Por eso usamos `currentUserId(req)`, que ya hace `Number(req.user!.sub)`. Se resuelve en la práctica (§9).

### 3.2 API2 — Broken Authentication: lo que ya hicimos bien (y lo que falta)

Decisiones de la sesión 4 que **son** mitigaciones de Broken Authentication:

- ✅ **Argon2id** para las contraseñas (recomendación actual de OWASP; bcrypt queda para sistemas legados) → encarece la fuerza bruta offline si se filtra la DB.
- ✅ `login` responde igual y tarda lo mismo exista o no el usuario (hash ficticio) → mitiga user enumeration. `register` sigue revelándolo con `409`: trade-off reconocido.
- ✅ JWT de 15 min y `jwt.verify` con `algorithms: ['HS256']` → ventana de abuso corta y sin aceptar tokens firmados con otro algoritmo.
- ⚠️ **Falta: rate limiting en `/auth/login`** → sin él, un atacante prueba miles de contraseñas por minuto. Se resuelve en §5.

### 3.3 API3 — Broken Object Property Level Authorization

Dos caras de la misma categoría.

**Excessive data exposure** (devolver más de lo que hace falta). Con `include: { instructor: true }` (lo que hizo la IA) cada curso del listado público lleva el **email y el hash de la contraseña** de su instructor. En `src/repositories/courses.repository.ts`:

```ts
include: {
  category: true,
  // ✅ Solo lo necesario del instructor. Con `instructor: true` saldrían
  // su email y el HASH de su contraseña (excessive data exposure, API3).
  instructor: { select: { id: true, name: true } },
},
```

**Mass assignment** (permitir modificar campos que no deberían ser editables). Aquí hay que ser honestos con un ejemplo típico de los apuntes de seguridad: *"`z.object()` deja pasar campos inventados"*. **Falso.** `z.object()` ya **descarta en silencio** las claves no declaradas, y `validateBody` sustituye `req.body` por el resultado validado. El peligro real es saltarse el schema (`data: req.body`, como la IA) o pedir expresamente que deje pasar todo (`z.looseObject()`, el antiguo `.passthrough()`).

Lo que añadimos hoy es que el rechazo sea **visible** (`src/schemas/course.schema.ts`):

```ts
// z.object() ya DESCARTA en silencio los campos no declarados.
// z.strictObject() los RECHAZA con 400: el cliente se entera de que
// { instructorId: 999 } no se va a aplicar (mass assignment visible).
export const createCourseSchema = z.strictObject({
  title: z.string().min(3).max(120),
  description: z.string().max(2000).optional(),
  price: z.number().positive(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  published: z.boolean().optional(),
  maxSeats: z.number().int().positive().optional(),
  categoryId: z.number().int().positive().optional(),
  // instructorId ya NO viene del body: es el usuario autenticado (req.user)
});

export const updateCourseSchema = createCourseSchema.partial();
```

`updateCourseSchema` sale de `createCourseSchema.partial()`: hereda la lista blanca completa (incluidos `level` y `categoryId`) y también la estrictez. Un `PATCH` con `{"price":20,"instructorId":999}` responde:

```json
{"error":"Validation failed","details":{"formErrors":["Unrecognized key: \"instructorId\""],"fieldErrors":{}}}
```

> 🧑‍🏫 **Profesor:** demo en vivo con ese `PATCH`. Fíjate con ellos en que la clave desconocida aparece en `formErrors` (es un error del objeto entero), no en `fieldErrors`. Conecta con la sesión 3: el schema de Zod no es solo "validar tipos", es **la lista blanca de qué puede tocar el cliente**. Y el `instructorId` del `POST` sale de `currentUserId(req)` en el controlador, nunca del body.

---

## 4. Injection revisited: Prisma y `$queryRaw` (20 min)

Con el Prisma Client normal estáis a salvo: cada método parametriza solo, aunque el valor venga directo del usuario (`src/services/auth.service.ts`):

```ts
const user = await prisma.user.findUnique({ where: { email: input.email } });
```

**El riesgo aparece con SQL crudo construido como string**, como la búsqueda de la IA: con `q=' OR '1'='1` la condición pasa a ser siempre cierta.

Hoy escribimos juntos la versión buena: `GET /api/v1/courses/search?q=` con el template tag `$queryRaw`, que envía cada `${}` como **parámetro**, nunca concatenado (`src/repositories/courses.repository.ts`):

```ts
// En LIKE, % y _ son comodines: sin escaparlos, q="%" devolvería todo.
// (No es inyección SQL —el valor va parametrizado—, pero sí un filtro que no filtra.)
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

// SQL crudo con $queryRaw (template tag): los ${} se envían como parámetros,
// nunca se concatenan. $queryRawUnsafe con un string construido = inyección SQL.
search: (q: string) =>
  prisma.$queryRaw<{ id: number; title: string }[]>`
    SELECT id, title FROM "Course"
    WHERE published = true AND title ILIKE ${'%' + escapeLike(q) + '%'}
    ORDER BY id
    LIMIT 20`,
```

> 🧑‍🏫 **Profesor:** buena pregunta para lanzar: *"¿y si busco `%%`?"*. Sin `escapeLike`, devuelve todo el catálogo. No es inyección (el valor viaja como parámetro), es que `%` y `_` significan algo dentro de `LIKE`. Lección: parametrizar evita la inyección, pero no te libra de entender el lenguaje en el que va el parámetro.

El resto de capas, ya conocidas: schema `searchQuerySchema = z.object({ q: z.string().trim().min(2).max(50) })`, `searchCourses` en el servicio, `search` en el controlador, y la ruta **antes** de `/:id` (si no, Express interpretaría `search` como un id):

```ts
coursesRouter.get('/search', coursesController.search); // antes de '/:id'
```

Fijaos también en lo que **no** hace: columnas explícitas en vez de `SELECT *`, solo publicados, y `LIMIT 20` (API4). Probad el payload: `curl --get --data-urlencode "q=' OR '1'='1" http://localhost:3000/api/v1/courses/search` devuelve `[]`: se ha buscado literalmente ese texto en los títulos.

**Regla para la clase:** `$queryRaw` (template tag) parametriza; `$queryRawUnsafe` (string plano) NO. Si veis `Unsafe` en un método de una librería, es la librería diciéndoos "aquí la responsabilidad es tuya".

> 🧑‍🏫 **Profesor:** pregunta para cerrar: *"¿y si necesito ordenar por una columna que elige el usuario?"* Los placeholders solo parametrizan **valores**, no identificadores (nombres de tabla o columna). La respuesta **no** es `$queryRawUnsafe`: es una **lista blanca** de columnas permitidas en el código y componer el fragmento elegido con `Prisma.sql`. Y ojo con `Prisma.raw(inputDelUsuario)`: inserta el texto tal cual, es igual de inseguro que `$queryRawUnsafe` con otro nombre.

---

## 5. Rate limiting (25 min)

**API4 — Unrestricted Resource Consumption.** Sin límites, un endpoint es vulnerable a fuerza bruta sobre `/auth/login`, scraping masivo de `/courses` y DoS simples, incluso no maliciosos (un cliente con un bug que reintenta en bucle).

```bash
npm view express-rate-limit   # el oficial, no "express-rate-limiter" (§2)
npm install express-rate-limit helmet cors
npm install -D @types/cors
```

`src/middlewares/rate-limit.ts` (express-rate-limit 8):

```ts
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';

// En tests no limitamos: Supertest hace todas las peticiones desde la misma IP
// y el contador en memoria se comparte entre tests.
const skip = () => config.NODE_ENV === 'test';

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 5,                  // 5 intentos fallidos por IP en la ventana
  skipSuccessfulRequests: true, // un login correcto no gasta intento
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many login attempts, try again later' },
  skip,
});

// Registro: el 409 de "email ya registrado" permite enumerar usuarios;
// limitar los intentos hace esa enumeración lenta y cara.
export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-ups from this IP, try again later' },
  skip,
});

export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
});
```

- `limit` (antes `max`, que veréis en tutoriales viejos) y `standardHeaders: 'draft-8'`: el cliente recibe las cabeceras `RateLimit-Policy`/`RateLimit` estándar.
- `skipSuccessfulRequests`: solo cuentan los fallos; un usuario legítimo que entra a la primera no gasta intentos.
- `registerRateLimiter`: cierra el cabo suelto de la sesión 4 — el `409` de registro revela emails existentes, y con 10 intentos por hora la enumeración deja de salir a cuenta.
- `skip` en `NODE_ENV=test`: el 14 de diciembre los tests harán muchos logins seguidos desde la misma IP; sin esto, la suite empezaría a recibir `429`.

Aplicación: estricto en login (`src/routes/auth.routes.ts`), general para toda la API (`src/app.ts`):

```ts
authRouter.post('/register', registerRateLimiter, validateBody(registerSchema), authController.register);
authRouter.post('/login', loginRateLimiter, validateBody(loginSchema), authController.login);
```

```ts
app.use('/api/v1', generalRateLimiter);
```

**`trust proxy`.** El limitador cuenta por IP (`req.ip`). En producción la API suele estar detrás de un proxy o load balancer: sin decirle a Express que confíe en él, **todas** las peticiones parecen venir de la IP del proxy y el límite bloquearía a todo el mundo a la vez. Por eso `config.ts` añade:

```ts
// Nº de proxies delante de la API (load balancer, nginx…). 0 en local.
// Sin esto, detrás de un proxy todas las peticiones parecen venir de la misma IP
// y el rate limit bloquearía a todo el mundo a la vez.
TRUST_PROXY: z.coerce.number().int().min(0).default(0),
```

y `app.ts` lo aplica con `app.set('trust proxy', config.TRUST_PROXY)`. Un número de saltos, no `true`: con `true` cualquier cliente podría inventarse su IP mandando `X-Forwarded-For`. La propia librería avisa en consola si llega `X-Forwarded-For` sin `trust proxy` configurado.

> 🧑‍🏫 **Profesor:** demo en vivo: cinco logins fallidos y el sexto da `429 Too Many Requests` (el bucle de `checks/s5.sh`):
> ```bash
> for i in 1 2 3 4 5; do curl -s -o /dev/null "${J[@]}" -d '{"email":"marta@academia.dev","password":"mala"}' "$API/auth/login"; done
> ```
> con `J=(-H 'Content-Type: application/json')` y `API=http://localhost:3000/api/v1`. Enseña las cabeceras `RateLimit` con `curl -i`. Después **reinicia la API**: el contador vive en memoria y, si no, tu IP queda bloqueada 15 min para login (el resto de la demo depende de él).

**Mención breve:** con varias instancias del servidor, el contador en memoria no se comparte; haría falta un store compartido (Redis). Basta con saber que existe la limitación.

---

## 6. CORS y dónde guardar el token (25 min)

### 6.1 Qué hace CORS (y qué no)

Los navegadores aplican la **same-origin policy**: JavaScript en `http://localhost:5173` puede *enviar* una petición a `http://localhost:3000`, pero no puede **leer la respuesta** salvo que el servidor lo autorice con cabeceras. **CORS** es ese mecanismo de autorización de lectura cross-origin.

> 🧑‍🏫 **Profesor:** desmonta tres malentendidos, porque los tres son muy comunes:
> 1. **CORS no impide que la petición llegue al servidor.** Controla si el JS de otro origen puede *leer* la respuesta. (Con preflight, el navegador no manda la petición real si el `OPTIONS` no lo autoriza, pero las peticiones "simples" sí se envían y se ejecutan.)
> 2. **CORS no es autenticación.** `curl` o Postman ni lo miran: no hay navegador de por medio. Quién puede hacer qué lo deciden `requireAuth`, `requireRole` y el ownership.
> 3. **CORS no es protección anti-CSRF.** Un formulario de una web maliciosa puede enviar un `POST` a tu API; si la autenticación viaja sola (cookies), la acción se ejecuta aunque el atacante no pueda leer la respuesta.

Configuración en AcademIA: la lista de orígenes sale de la configuración, no del código (`src/config.ts`):

```ts
// Orígenes del frontend autorizados por CORS, separados por comas
CORS_ORIGINS: z.string().default('http://localhost:5173').transform((s) => s.split(',').map((o) => o.trim())),
```

```ts
app.use(cors({ origin: config.CORS_ORIGINS }));
```

No ponemos `credentials: true` porque AcademIA no usa cookies: el token va en la cabecera `Authorization`. Y lo de la IA, `origin: '*'` con `credentials: true`, es una contradicción: el navegador rechaza el comodín cuando hay credenciales.

**Preflight:** con `Authorization` o `Content-Type: application/json`, el navegador manda antes un `OPTIONS` preguntando "¿me dejas?". El middleware `cors` lo responde solo.

### 6.2 El cabo suelto del lunes: ¿`localStorage` o cookie `httpOnly`? (10 min)

| | Token en `localStorage` + cabecera `Authorization` | Token en cookie `httpOnly` |
|---|---|---|
| **XSS** (script inyectado en el frontend) | Puede **leer y robar** el token y usarlo desde fuera | No puede leerla, aunque sí hacer peticiones desde la página mientras esté abierta |
| **CSRF** (otra web dispara la petición) | Resistente: la cabecera no viaja sola, la pone vuestro JS | Vulnerable por defecto: la cookie **viaja automáticamente** → hace falta `SameSite` (`Lax`/`Strict`) y, para ir sobrados, un token CSRF |
| **CORS** | Lista de orígenes, sin `credentials` | Lista de orígenes **y** `credentials: true` (nunca `*`) |

No hay respuesta universal: con cookie el riesgo principal es CSRF y se mitiga con `SameSite` + token CSRF; con `localStorage` el riesgo es XSS y se mitiga no teniendo XSS (escapado, CSP en el frontend, cuidado con dependencias). AcademIA usa cabecera `Bearer`; si el frontend pasara a cookies, habría que añadir `SameSite`, CSRF y `credentials: true`.

> 🧑‍🏫 **Profesor:** remarca que con XSS se pierde en ambos casos (el script actúa como el usuario); la cookie `httpOnly` solo evita que el token **salga** del navegador. Es el cierre honesto del cabo suelto: no es "cookie bueno, `localStorage` malo", es saber qué ataque abre cada opción y qué cierra cada mitigación.

---

## 7. Helmet y el `app.ts` completo (20 min)

**API8 — Security Misconfiguration** incluye la ausencia de cabeceras HTTP de seguridad básicas. [Helmet](https://helmetjs.github.io/) las ajusta con una línea: `app.use(helmet())`.

Qué notaréis **de verdad** en una API JSON (es lo que comprueba `checks/s5.sh`):

| Cabecera | Qué hace |
|---|---|
| `X-Content-Type-Options: nosniff` | El navegador no "adivina" el tipo de contenido ni ejecuta como script algo que no lo es |
| Sin `X-Powered-By: Express` | No regalamos el stack a quien escanea buscando versiones vulnerables |

El resto, con matices: `Strict-Transport-Security` (forzar HTTPS) **no tiene efecto en `http://localhost`**, solo cuenta servido por HTTPS en producción; `X-Frame-Options` y `Content-Security-Policy` protegen sobre todo páginas HTML, y la CSP por defecto puede **romper Swagger UI** si algún día la servís desde la propia API (habría que ajustarla para esa ruta, no quitar Helmet).

Comprobadlo: `curl -s -D - -o /dev/null http://localhost:3000/api/v1/courses`.

### 7.1 El orden de los middlewares

`src/app.ts` al final de hoy:

```ts
export const app = express();

app.set('trust proxy', config.TRUST_PROXY);

// El orden importa: cabeceras → CORS → límite → parseo del body → rutas → errores
app.use(helmet());
app.use(cors({ origin: config.CORS_ORIGINS }));
app.use('/api/v1', generalRateLimiter);
app.use(express.json({ limit: '100kb' }));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/courses', coursesRouter);
app.use('/api/v1/users', usersRouter);

app.use(errorHandler); // siempre el último
```

- `trust proxy` antes que nada: el limitador necesita la IP correcta.
- Helmet y CORS primero: sus cabeceras salen también en las respuestas de error y en los `429`, y el preflight `OPTIONS` se responde sin pasar por el resto.
- El limitador **antes** de parsear el body: una petición rechazada no gasta CPU en `JSON.parse`.
- `express.json({ limit: '100kb' })`: también es API4, un body de 50 MB no llega a parsearse.
- `errorHandler` siempre el último.

> 🧑‍🏫 **Profesor:** pregunta retórica: *"¿alguna razón para NO poner `app.use(helmet())` en cualquier API Express?"* (prácticamente no). El mensaje: cuesta una línea, no tenerlo es descuido. Pero no lo vendas como magia: en una API JSON local, lo tangible son `nosniff` y la desaparición de `X-Powered-By`.

---

## 8. Gestión de secretos y checklist pre-producción (20 min)

### 8.1 Gestión de secretos — repaso y ampliación

- `.env` en `.gitignore` desde el commit inicial (sesión 1).
- La configuración se valida al arrancar (`src/config.ts`): sin `JWT_SECRET` de al menos 32 caracteres, la API no arranca, en vez de firmar tokens con `undefined`.
- Secretos **distintos por entorno**: nunca reutilizar el `JWT_SECRET` de desarrollo en producción.
- En empresa, lo habitual es un gestor de secretos (AWS Secrets Manager, GCP Secret Manager, Vault) con rotación y auditoría — mención, no implementación.
- Si un secreto se filtra: **rotarlo inmediatamente**. Para JWT, todos los tokens activos dejan de valer: trade-off a asumir, no razón para no rotar.
- Nunca pegar `.env`, secretos ni datos de clientes en un chat de IA.

### 8.2 Checklist de seguridad pre-producción para AcademIA

> 🧑‍🏫 **Profesor:** proyéctala y repasadla marcando qué tiene ya el proyecto de clase y qué se hace en la práctica de hoy.

- [ ] Contraseñas hasheadas con **Argon2id** (bcrypt solo en sistemas legados; nunca texto plano)
- [ ] JWT con expiración corta, `algorithms` fijado en `jwt.verify` y secreto fuerte validado al arrancar
- [ ] Todas las rutas mutables protegidas con `requireAuth`
- [ ] Autorización por rol (`requireRole`) donde corresponde
- [ ] Ownership en recursos de un usuario, comparando números y con bypass de `ADMIN` (BOLA cubierto)
- [ ] Schemas con `z.strictObject()` y campos sensibles (`instructorId`, `role`) asignados desde `req.user`, nunca desde el body (mass assignment)
- [ ] `select` explícito en relaciones: nunca sale el hash ni el email ajeno (excessive data exposure)
- [ ] Rate limiting en `/auth/login` y general en la API, con `trust proxy` correcto
- [ ] Límite de tamaño del body y `LIMIT`/paginación en listados
- [ ] CORS con lista explícita de orígenes; nunca `*` con credenciales
- [ ] Helmet activado
- [ ] Ni `$queryRawUnsafe` ni `Prisma.raw` con input de usuario; identificadores dinámicos solo por lista blanca
- [ ] Dependencias verificadas con `npm view` antes de instalar (sobre todo si las sugiere una IA)
- [ ] `.env` fuera del control de versiones, secretos distintos por entorno
- [ ] Errores en producción sin stack traces ni detalles internos

---

## 9. Práctica guiada: hardening final de AcademIA (35 min)

**Enunciado para el alumno:**

Partid de vuestro proyecto o de `git checkout s5-start`, con la búsqueda de §4 ya escrita. Aplicad:

1. **Helmet** en `app.ts`.
2. **CORS** con `CORS_ORIGINS` en `config.ts` (por defecto `http://localhost:5173`).
3. **Rate limiting:** `src/middlewares/rate-limit.ts` con `loginRateLimiter` en `POST /auth/login` (5 fallos / 15 min), `registerRateLimiter` en `POST /auth/register` y `generalRateLimiter` en `/api/v1`; `TRUST_PROXY` en `config.ts`; `app.ts` en el orden de §7.1.
4. **Mass assignment y exposición:** `createCourseSchema` a `z.strictObject()` (`updateCourseSchema` sigue siendo su `.partial()`) y `instructor: { select: { id: true, name: true } }` en el listado.
5. **BOLA** en `GET /api/v1/users/:id/enrollments`: solo el propio usuario o un `ADMIN`. En `src/controllers/enrollments.controller.ts`, la pieza clave:

```ts
const { id: userId } = idParamSchema.parse(req.params);
// Ojo: sub viaja como string; comparamos números (currentUserId ya convierte)
if (currentUserId(req) !== userId && req.user!.role !== 'ADMIN') {
  throw new ForbiddenError('You can only see your own enrollments');
}
```

(Esa pieza no la copiéis de aquí hasta haberlo intentado: es la pregunta de §3.1.)

**Criterio de "hecho":** con la API arrancada, `bash checks/s5.sh` termina en **`16 ok, 0 fallos`**. Comprueba Helmet (`nosniff`, sin `X-Powered-By`), CORS (origen permitido sí, `https://evil.example` no), `PATCH` con `instructorId` → `400` y válido → `200`, el listado sin `password`, BOLA (Luis → las suyas `200`, Luis → las de Sara `403`, ADMIN → las de Sara `200`), la búsqueda con `' OR '1'='1` → `[]` y con `%%` → `[]`, y el sexto login fallido → `429`.

> 🧑‍🏫 **Profesor:** avisa antes de que lo lancen: **`checks/s5.sh` se ejecuta una vez**. El último paso agota los intentos de login de su IP durante 15 min; para repetirlo, **reiniciar la API** (el contador vive en memoria). Si un `✗` sale antes de arreglarlo todo, que lean el mensaje: el script imprime lo que esperaba y lo que llegó.
>
> Si van justos: 3 y 5 son los de más carga conceptual (rate limiting y BOLA); 1, 2 y 4 son mecánicos. Errores típicos: `/search` declarada después de `/:id` (→ `400` de validación del id); comparar `req.user.sub` con `userId` (→ Luis recibe `403` en las suyas); olvidar `skip` (no rompe hoy, rompe el 14 de diciembre).
>
> Al terminar, destapa `s5-end` para que comparen.

---

## 10. Cierre y puente a Testing (10 min)

Hoy terminamos de **construir y asegurar** AcademIA. Recorrido rápido de las 5 sesiones, pedido a los propios alumnos (uno por sesión, en orden):

1. **Sesión 1:** ¿qué es un ORM y qué resuelve Prisma?
2. **Sesión 2:** ¿cuándo una relación N:M necesita modelo explícito, y qué es el problema N+1?
3. **Sesión 3:** ¿qué gana un proyecto con la arquitectura en capas?
4. **Sesión 4:** ¿diferencia entre autenticación y autorización, y entre RBAC y ownership?
5. **Sesión 5 (hoy):** dos vulnerabilidades del OWASP API Top 10 con su mitigación concreta.

> 🧑‍🏫 **Profesor:** el repaso en cadena, con cada persona respondiendo sobre "su" sesión, funciona mejor que un resumen tuyo: hace explícito que fue una progresión con hilo conductor (AcademIA), no 5 clases sueltas.

**Lo que falta para cerrar el bloque: Testing Backend (14 dic).** Hoy hemos comprobado la seguridad a mano con `checks/s5.sh`; el día 14 esas mismas comprobaciones (CRUD, auth, ownership, BOLA, mass assignment) se convierten en tests automáticos con Vitest y Supertest. La arquitectura en capas de la sesión 3 (`app.ts` sin `listen()`) es lo que permite testear sin levantar un servidor, y el `skip` del rate limiter es lo que evitará que esos tests reciban `429`. Nada de lo de hoy se tira: es lo que vamos a testear.

> 🧑‍🏫 **Profesor:** no lo presentes como "fin del bloque": el final real es el 14. Pide que el proyecto llegue funcionando y con `checks/s5.sh` en verde; quien no lo tenga podrá partir de `s6-start`. Entre el 1 y el 14 hay casi dos semanas sin clase: programa un recordatorio en el canal unos días antes.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] `academia-api` con `s5-start` publicada a los alumnos y `s5-end` lista para destapar al cierre
- [ ] `bash checks/s5.sh` pasado contra `s5-end` (16/16) y la API reiniciada después
- [ ] `ia-review/s5-patch-course.ia.ts` listo para pegar en el canal y `ia-review/CLAVE-PROFESOR.md` (S5) a mano
- [ ] `npm view express-rate-limit` y `npm view express-rate-limiter` probados (por si la wifi falla, captura de ambos)
- [ ] Bucle de 6 logins fallidos preparado para mostrar el `429` en vivo
- [ ] Body `{"price":20,"instructorId":999}` y token de un INSTRUCTOR listos para la demo de `z.strictObject()`
- [ ] Payload `' OR '1'='1` preparado para `GET /courses/search` (la versión `$queryRawUnsafe` se enseña leyendo el código de la IA, no ejecutándola)
- [ ] Checklist de la sección 8.2 en formato proyectable
- [ ] Recordatorio programado en el canal, unos días antes del 14 de diciembre, para traer el proyecto con `checks/s5.sh` en verde
