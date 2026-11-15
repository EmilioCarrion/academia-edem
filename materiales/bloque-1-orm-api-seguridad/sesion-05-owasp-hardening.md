# Sesión 5 — OWASP API Security Top 10 y hardening

**Bloque:** ORMs, APIs REST y Seguridad (última sesión de construcción; el bloque se cierra con Testing el 14 dic)
**Fecha:** Martes 1 de diciembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Express 5, Prisma 7, Zod 4, Helmet 8, cors, express-rate-limit 8
**Repo de referencia:** `academia-api` · partes de tu rama (rescate: `origin/s5-start`) · punto de control `origin/s5-checkpoint` · solución `origin/s5-end` (se destapa al cierre)
**Continúa de:** [Sesión 4 — Autenticación y autorización](./sesion-04-autenticacion-autorizacion.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

> **Carga de la sesión**
> - **Conceptos núcleo (6):** el OWASP API Top 10 como mapa + BOLA (API1) · API3: mass assignment y excessive data exposure · inyección con `$queryRaw` · rate limiting (con `trust proxy`) · CORS bien entendido + dónde guardar el token · Helmet y el orden de los middlewares.
> - **Mención (sin profundizar):** API2 (ya cubierto en la sesión 4), OWASP Top 10 para LLM y para agentes, slopsquatting (dentro del ejercicio de IA), gestión de secretos (solo en la checklist), store compartido para el rate limit.
> - **Manos en el teclado:** 120 de 240 min (**50 %**; 56 % sin contar descansos). Cinco minilabs de 5–12 min, uno detrás de cada tema, comprobados al momento con `curl` o el navegador.
> - **Práctica final:** 40 min, BOLA en `GET /users/:id/enrollments` + `z.strictObject()` + `npx tsx checks/s5.ts` en verde.
> - **Tarea para casa:** ninguna. Ayer fue la sesión 4.

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Ubicar los fallos de una API dentro del OWASP API Security Top 10 (edición 2023), auditando código real generado por IA.
2. Reconocer y corregir BOLA, mass assignment y excessive data exposure en endpoints propios.
3. Explicar por qué Prisma protege de inyección SQL por defecto, cuándo ese blindaje se pierde, y escribir una búsqueda segura con `$queryRaw`.
4. Configurar rate limiting contando por la IP correcta (`trust proxy`).
5. Explicar qué hace CORS (y qué no) y elegir con criterio dónde guarda el token el frontend (`localStorage` vs cookie `httpOnly` + `SameSite`).
6. Activar Helmet y ordenar los middlewares de `app.ts` sabiendo por qué va cada uno donde va.

Hoy formalizamos los cabos que dejamos sueltos a propósito ayer (user enumeration, BOLA, dónde guardar el token) y añadimos lo que falta para que AcademIA no sea ingenua en producción. Es la última sesión en la que **construimos** la API; la sesión de Testing (14 dic) cierra el bloque convirtiendo todo esto en tests automáticos.

**Cómo es la sesión de hoy:** después de cada tema hay un **minilab** de 5–12 min en el que lo aplicáis en vuestro proyecto y lo comprobáis en el momento (`curl`, el navegador o un comando). Los minilabs se construyen uno sobre otro, partiendo de tu rama de la sesión 4 (o de `origin/s5-start`). Al acabar cada uno, **commit**:

```bash
git add -A && git commit -m "S5 minilab N"
```

**Windows: todo en Git Bash (no PowerShell).** Viene con Git y es la única terminal que usamos en el bloque: los `curl` multilínea, `TOKEN=…` y el bucle `for` de hoy son de bash. Las comprobaciones con `GET` también se pueden hacer pegando la URL en el navegador.

### Tu terminal: una variable `API` para toda la sesión

Todos los `curl` de hoy usan `$API`, y el script de comprobación (`npx tsx checks/s5.ts`) lee **esa misma** variable `API` (si no existe, usa `http://localhost:3000/api/v1`). Defínela una vez, en la terminal (Git Bash en Windows) donde lanzas los `curl`:

```bash
PORT=3001 npm run dev                         # solo si el 3000 está ocupado
export API=http://localhost:3001/api/v1       # export: si no, los checks no la ven
```

- Con la API en el 3000 (lo normal), basta `export API=http://localhost:3000/api/v1`.
- Con `export` la ven también los procesos que lances, como `npx tsx checks/s5.ts`. Sin él, solo la ve la shell. Si abres otra terminal, defínela otra vez.
- Las flags de `curl` que se repiten hoy (`-s`, `-i`, `-H`, `-d`, `-X`, `-D -`, `-o /dev/null`, `-w`) están en la **chuleta de curl y shell de la sesión 3**. Las que solo salen hoy (`--get --data-urlencode` y el bucle `for`) se explican donde aparecen (§3.2 y §4.3).

---

## Tu rama y los puntos de recuperación

Trabajas en tu clon de `academia-api`, en **tu propia rama**. **Sigue en tu rama. Si los checks del inicio de la sesión fallan o vas tarde, usa la receta "Cambiar de rama".**

**Checks del inicio:** `npm run seed`, la API recién arrancada (`npm run dev`) y, en otra terminal, `npx tsx checks/s4.ts` → **19 ok, 0 fallos** (¿otro puerto? el `export API` de la sección siguiente); `npm run typecheck` sin errores. `checks/s4.ts` hace varios logins: ejecútalo con la API recién arrancada (si sale un 429, reinicia la API).

El repo trae dos ramas de rescate para hoy:

- **`origin/s5-start`** = final de la sesión 4: auth, roles, ownership en cursos y `GET /users/:id/enrollments` construido pero **sin proteger**. Para quien no pasa los checks del inicio, **al empezar**.
- **`origin/s5-checkpoint`** = todo lo que hacemos en clase hasta la práctica: Helmet, CORS, rate limiters, `TRUST_PROXY`, el `select` del instructor y la búsqueda segura. Le faltan exactamente las dos piezas de la práctica (marcadas con comentarios `// Práctica:`). Para quien se ha quedado atrás, **antes de la práctica** (§7.2).

En un clon, las ramas solo existen como remotas (`origin/…`): sin `origin/` delante, git responde `not a commit` o `invalid reference`. Receta **Cambiar de rama**:

```bash
git add -A && git commit -m "wip: mi trabajo"   # guarda lo tuyo (si hay algo)
git fetch origin
git switch -c mi-s5 origin/s5-start   # checkpoint: mi-s5-cp origin/s5-checkpoint
npm install
npx prisma generate
npx prisma migrate dev   # desde tu rama pedirá reset (esperado): npx prisma migrate reset y npm run seed
```

Si el commit dice `nothing to commit`, no pasa nada: sigue. `npm install` hace falta en el checkpoint (trae `helmet`, `cors` y `express-rate-limit`). Hoy no hay migraciones nuevas: desde una rama del repo, la base de la sesión 4 sirve tal cual; si vienes de tu propia rama, `migrate dev` **pedirá reset**: es lo esperado (tus migraciones tienen otro timestamp); después, `npm run seed`. El checkpoint va siempre en su propia rama, `mi-s5-cp`: `git switch -c mi-s5-cp origin/s5-checkpoint`.

Traer un solo fichero sin cambiar de rama: `git checkout origin/s5-checkpoint -- ruta/del/fichero`.

**Ojo con el checkpoint:** si cambias a `origin/s5-checkpoint` a mitad de sesión con cambios sin commitear, pierdes el trabajo de los minilabs (o Git se niega a cambiar). Commit primero, siempre.

> 🧑‍🏫 **Profesor:** la distribución del repo (GitHub o zip en el campus) está pendiente de cerrar; sea cual sea, las ramas `origin/s5-start`, `origin/s5-checkpoint` y `origin/s5-end` tienen que estar dentro. Verificado: en `origin/s5-checkpoint`, `npx tsx checks/s5.ts` da **14 ok, 2 fallos** (los dos de la práctica); en `origin/s5-end`, **16 ok, 0 fallos**.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque | Tipo |
|---|---|---|---|
| 15:30–15:40 | 10 min | Repaso: los cabos sueltos de la sesión 4 · checks del inicio en tu rama (o `origin/s5-start`) y variable `API` definida | Preguntas a clase + 3 min teclado |
| 15:40–16:05 | 25 min | Ejercicio IA: auditar `s5-patch-course.ia.ts` con el OWASP API Top 10 | **Parejas** (12 min) + `npm view` (2 min) + puesta en común |
| 16:05–16:30 | 25 min | BOLA (recuerdo) y API3 · **Minilab 1**: `select` del instructor y mass assignment | Exposición + **manos en el teclado** (12 min) |
| 16:30–16:45 | 15 min | ☕ Descanso | |
| 16:45–17:10 | 25 min | Inyección: `GET /courses/search` con `$queryRaw` · **Minilab 2**: atacarla | **Live coding** (15 min) + **manos en el teclado** (5 min) |
| 17:10–17:35 | 25 min | Rate limiting y `trust proxy` · **Minilab 3**: el `429` | Exposición + **manos en el teclado** (2 + 10 min) |
| 17:35–17:55 | 20 min | CORS · **Minilab 4** · dónde guardar el token | Exposición + **manos en el teclado** (6 min) |
| 17:55–18:05 | 10 min | ☕ Descanso | |
| 18:05–18:25 | 20 min | Helmet y el orden de `app.ts` · **Minilab 5** | Exposición + **manos en el teclado** (8 min) |
| 18:25–18:35 | 10 min | Checklist pre-producción (incluye secretos): autoauditoría de tu proyecto | Exposición + **teclado** (5 min) |
| 18:35–19:15 | 40 min | Práctica: BOLA + `z.strictObject()` + `checks/s5.ts` | **Manos en el teclado** |
| 19:15–19:20 | 5 min | Corrección: se destapa `origin/s5-end` | Puesta en común |
| 19:20–19:30 | 10 min | Cierre en cadena + puente a Testing (14 dic) | Preguntas a clase |

Manos en el teclado: 3 + 14 + 12 + 20 + 12 + 6 + 8 + 5 + 40 = **120 min = 50 %** de la sesión (56 % de los 215 min de trabajo). Ningún tramo de exposición pasa de 15 min seguidos.

---

## 1. Repaso: los cabos sueltos de la sesión 4 (10 min)

Tres cosas quedaron abiertas ayer:

1. **User enumeration:** `login` ya no lo revela; `register` sí (`409`).
2. **BOLA:** `GET /users/:id/enrollments` sigue abierto a cualquier autenticado.
3. **Dónde guarda el token el frontend:** `localStorage` vs cookie `httpOnly`.

Hoy estos tres dejan de ser "cosas que mencionamos" y pasan a tener nombre, categoría y solución concreta.

**Antes de seguir (3 min):** API arrancada (`npm run dev`) y `http://localhost:3000/api/v1/courses` respondiendo en el navegador. Hoy vamos a tocar `app.ts`, `config.ts`, las rutas y el repositorio de cursos; define también la variable `API` ([arriba](#tu-terminal-una-variable-api-para-toda-la-sesión)). Si tu proyecto no arranca o no pasa los checks del inicio, ahora es el momento de `origin/s5-start` ([comandos arriba](#tu-rama-y-los-puntos-de-recuperación)), no a mitad de sesión.

> 🧑‍🏫 **Profesor:** lee en voz alta (o pide que lo recuerden) los tres puntos:
> 1. `login` devuelve el mismo `401 Invalid credentials` exista o no el email, y verifica contra un hash ficticio para que el tiempo de respuesta no lo delate. `register`, en cambio, **sí** lo revela (`409 Email already registered`): trade-off de UX reconocido, que se mitiga con rate limiting (lo hacemos hoy, §4) o verificando el email por correo.
> 2. `GET /users/:id/enrollments` sigue abierto: es la práctica de hoy.
> 3. El token: §5.3.
>
> Mientras arrancan, pasea: quien no tenga la API respondiendo en 3 min, a `origin/s5-start`.

---

## 2. OWASP API Top 10 en AcademIA (50 min)

### 2.1 Las diez categorías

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

### 2.2 Ejercicio: audita lo que te ha dado la IA (25 min)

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

**Tarea (por parejas, 12 min):** para cada fallo, di su categoría del Top 10. Y antes de instalar nada, ejecutad vosotros:

```bash
npm view express-rate-limiter
npm view express-rate-limit
```

¿Cuál de los dos es el que queríais?

> 🧑‍🏫 **Profesor:** reparto: 3 min presentar la tabla (sin leerla entera), 12 min parejas, 7 min puesta en común (que la hagan ellos, una pareja por fallo), 2 min slopsquatting con el `npm view` que han ejecutado, 1 min la mención de LLM. Solución completa en `ia-review/CLAVE-PROFESOR.md` (S5). Resumen:
> - Sin ownership → **API1**. `data: req.body` → **API3** mass assignment (`instructorId`, `price: 0`). `include: { instructor: true }` → **API3** excessive data exposure: **sale el hash de la contraseña** del instructor.
> - `cors({ origin: '*', credentials: true })` → **API8** (y CORS no es autenticación, lo vemos en §5). Sin rate limiting y `SELECT *` sin `LIMIT` → **API4**.
> - `$queryRawUnsafe` con interpolación → inyección SQL. Ojo: en la edición 2023 **no tiene número propio** (en la de 2019 era API8), pero sigue siendo real; lo vemos en §3.
> - **Slopsquatting:** `express-rate-limiter` existe, pero **no es el oficial**: 781 descargas/semana y sin publicar desde 2022, frente a `express-rate-limit` con 95,8 M/semana (npm, 4–10 nov 2026). Los asistentes inventan o confunden nombres, y un atacante puede registrar el nombre inventado con código malicioso. Ejemplo de nombre plausible que hoy **no existe**: `express-ratelimit-middleware`. Antes de instalar: `npm view <paquete>` (autor, fecha, repo) y descargas en npmjs.com. Y de paso: nunca pegar `.env`, `JWT_SECRET` ni datos de clientes en un chat de IA.
>
> No hay que memorizar los 10 con número: lo importante es reconocer el patrón en código real. Hoy en profundidad: API1, API3, API4, API8. API2 ya lo trabajasteis ayer (§2.3); API5 lo cubristeis con `requireRole`; API6, API7, API9 y API10 quedan fuera del alcance (*"son reales, pero necesitan más contexto del que da un curso introductorio"*).

**Si vuestra API habla con un LLM (mención):** desde 2023 OWASP ha publicado el **Top 10 for LLM Applications 2026** y el **Top 10 for Agentic Applications 2026**. Si vuestra API llama a un modelo o expone herramientas a un agente, son las listas a mirar (el bloque de IA Aplicada las trabaja).

**Lo que nos llevamos del ejercicio:** en veinte líneas, la IA ha metido fallos de cuatro categorías del Top 10, una inyección SQL de propina, y además os ha propuesto instalar el paquete equivocado. Ninguno salta al ejecutar: todo "funciona". El resto de la sesión es convertir cada uno de esos fallos en una línea de **vuestro** código que lo impide, y comprobarlo.

### 2.3 API1 y API2: lo que ya hicisteis ayer (recuerdo)

El patrón de ownership de `PATCH`/`DELETE /courses/:id` (`getOwnedCourse` en `src/services/courses.service.ts`, o como se llame en tu código) es la mitigación de **BOLA**:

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

**Dónde más aparece BOLA en AcademIA:** `GET /api/v1/users/:id/enrollments`. Hoy cualquier autenticado ve las inscripciones de **otro** cambiando el `:id`. Lo cerráis vosotros en la práctica (§7.2).

**API2 — Broken Authentication**, también de ayer: Argon2id, `login` que responde igual y tarda lo mismo (hash ficticio), JWT de 15 min con `algorithms: ['HS256']`. Lo que falta es el **rate limiting en `/auth/login`** (§4).

> 🧑‍🏫 **Profesor:** una sola slide, 3–4 min. Pregunta directa: *"¿cómo protegeríais `GET /users/:id/enrollments`? ¿Con `requireRole` o con ownership?"* → ownership: comparar el usuario autenticado con el `:id`, salvo `ADMIN`. No des la pieza: recuerda solo la trampa de ayer (`sub` viaja como **string** en el JWT y `:id` lo convierte Zod a **número**) y que `currentUserId(req)` ya hace `Number(req.user!.sub)`. Lo resuelven en la práctica.

### 2.4 API3 — Broken Object Property Level Authorization (+ Minilab 1)

Dos caras de la misma categoría.

**Excessive data exposure** (devolver más de lo que hace falta). Con `include: { instructor: true }` (lo que hizo la IA) cada curso del listado público lleva el **email y el hash de la contraseña** de su instructor. La versión buena pide solo lo necesario con `select`.

**Mass assignment** (permitir modificar campos que no deberían ser editables). Aquí hay una afirmación típica de los apuntes de seguridad: *"`z.object()` deja pasar campos inventados"*. En vez de creérosla, la comprobáis.

#### Minilab 1 · API3 en tu proyecto (12 min)

1. En `src/repositories/courses.repository.ts`, en el `include` de `findMany`, añade primero lo que haría la IA: `instructor: true`. Abre `http://localhost:3000/api/v1/courses` en el navegador. ¿Qué ves dentro de `instructor`?
2. Cámbialo por la versión buena:

   ```ts
   include: {
     category: true,
     // ✅ Solo lo necesario del instructor. Con `instructor: true` saldrían
     // su email y el HASH de su contraseña (excessive data exposure, API3).
     instructor: { select: { id: true, name: true } },
   },
   ```

3. Ahora el mass assignment. Haz login como Marta (INSTRUCTOR), copia el `token` de la respuesta (solo lo que va entre comillas tras `"token":`; la respuesta sale sin salto de línea, pegada al prompt) y el `id` del primer curso del listado (es suyo), y mándale un `PATCH` con un campo inventado (`$API` es la variable que definiste al principio):

   ```bash
   curl -s -H 'Content-Type: application/json' \
     -d '{"email":"marta@academia.dev","password":"Passw0rd!"}' \
     $API/auth/login
   TOKEN=pega-aqui-el-token
   curl -i -X PATCH -H 'Content-Type: application/json' \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"price":20,"instructorId":999}' $API/courses/ID
   ```

   ¿`200` o `400`? ¿Ha cambiado el `instructorId` del curso?

**Hecho cuando:** el listado trae `instructor` solo con `id` y `name`, sin rastro de `password` ni `email`; y has apuntado qué devuelve el `PATCH`.

**Lo que acabáis de ver:** el `PATCH` responde `200`, el precio cambia y el `instructorId` **sigue siendo el de Marta**. La afirmación de los apuntes es **falsa**: `z.object()` ya **descarta en silencio** las claves no declaradas, y `validateBody` sustituye `req.body` por el resultado validado. El peligro real es saltarse el schema (`data: req.body`, como la IA) o pedir expresamente que deje pasar todo (`z.looseObject()`, el antiguo `.passthrough()`).

¿Entonces está bien así? Funciona, pero el cliente no se entera de que su `instructorId` se ha ignorado. Hacer ese rechazo **visible** (`400`) es una de las dos piezas de la práctica (§7.2).

> 🧑‍🏫 **Profesor:** errores típicos: tocar el `include` de `findById` en vez del de `findMany` (el listado no cambia); el `PATCH` con un `id` de curso de otro instructor (→ `403` del ownership de ayer, también vale como repaso). Conecta con la sesión 3: el schema de Zod no es solo "validar tipos", es **la lista blanca de qué puede tocar el cliente**. Y el `instructorId` del `POST` sale de `currentUserId(req)` en el controlador, nunca del body. Commit al acabar.

---

## 3. Inyección: Prisma y `$queryRaw` (25 min)

Con el Prisma Client normal estáis a salvo: cada método parametriza solo, aunque el valor venga directo del usuario (`src/services/auth.service.ts`):

```ts
const user = await prisma.user.findUnique({ where: { email: input.email } });
```

**El riesgo aparece con SQL crudo construido como string**, como la búsqueda de la IA: con `q=' OR '1'='1` la condición pasa a ser siempre cierta.

**Regla para la clase:** `$queryRaw` (template tag) parametriza; `$queryRawUnsafe` (string plano) NO. Si veis `Unsafe` en un método de una librería, es la librería diciéndoos "aquí la responsabilidad es tuya".

### 3.1 Live coding: `GET /api/v1/courses/search?q=` (15 min, lo escribís a la vez)

El repositorio (`src/repositories/courses.repository.ts`), con el template tag `$queryRaw`, que envía cada `${}` como **parámetro**, nunca concatenado:

```ts
// src/repositories/courses.repository.ts
// 1) Arriba del fichero, tras los imports y FUERA del objeto coursesRepository:
// En LIKE, % y _ son comodines: sin escaparlos, q="%" devolvería todo.
// (No es inyección SQL —el valor va parametrizado—, pero sí un filtro que no filtra.)
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

// 2) DENTRO de coursesRepository, después de findMany:
// SQL crudo con $queryRaw (template tag): los ${} se envían como parámetros,
// nunca se concatenan. $queryRawUnsafe con un string construido = inyección SQL.
search: (q: string) =>
  prisma.$queryRaw<{ id: number; title: string }[]>`
    SELECT id, title FROM "Course"
    WHERE published = true AND title ILIKE ${'%' + escapeLike(q) + '%'}
    ORDER BY id
    LIMIT 20`,
```

El resto de capas, ya conocidas de la sesión 3:

```ts
// src/schemas/course.schema.ts (añade, junto a listCoursesQuerySchema)
export const searchQuerySchema = z.object({ q: z.string().trim().min(2).max(50) });

// src/services/courses.service.ts (dentro de coursesService)
searchCourses: (q: string) => coursesRepository.search(q),

// src/controllers/courses.controller.ts: amplía el import del schema…
import { idParamSchema, listCoursesQuerySchema, searchQuerySchema } from '../schemas/course.schema.js';
// …y añade dentro de coursesController:
search: async (req: Request, res: Response) => {
  const { q } = searchQuerySchema.parse(req.query);
  res.status(200).json(await coursesService.searchCourses(q));
},

// src/routes/courses.routes.ts
coursesRouter.get('/search', coursesController.search); // antes de '/:id'
```

La ruta va **antes** de `/:id`: si no, Express interpretaría `search` como un id (→ `400` de validación). Fijaos también en lo que la búsqueda **no** hace: columnas explícitas en vez de `SELECT *`, solo publicados, y `LIMIT 20` (API4).

### 3.2 Minilab 2 · Atacad vuestra búsqueda (5 min)

```bash
curl -s "$API/courses/search?q=Type"
curl -s --get --data-urlencode "q=' OR '1'='1" $API/courses/search
curl -s --get --data-urlencode "q=%%" $API/courses/search
```

`--get --data-urlencode "q=…"`: `curl` codifica el texto para la URL (comillas, espacios, `%`) y lo añade como `?q=…` a una petición `GET`; sin `--get`, lo mandaría como body de un `POST`.

O en el navegador: `…/courses/search?q=Type`, `…/courses/search?q=%27%20OR%20%271%27%3D%271` y `…/courses/search?q=%25%25`.

Después, **quita `escapeLike` un momento** (deja `${'%' + q + '%'}`) y repite el de `%%`. ¿Qué sale? Vuelve a ponerlo.

**Hecho cuando:** `q=Type` devuelve *TypeScript desde cero*; el payload de inyección devuelve `[]` (se ha buscado literalmente ese texto en los títulos); `%%` devuelve `[]` con `escapeLike` y todo el catálogo publicado sin él.

> 🧑‍🏫 **Profesor:** el `%%` sin `escapeLike` es la pregunta de la sección: no es inyección (el valor viaja como parámetro), es que `%` y `_` significan algo dentro de `LIKE`. Lección: parametrizar evita la inyección, pero no te libra de entender el lenguaje en el que va el parámetro. La versión `$queryRawUnsafe` de la IA **no se ejecuta**: se enseña leyendo el código.
>
> Si sobra un minuto: *"¿y si necesito ordenar por una columna que elige el usuario?"* Los placeholders solo parametrizan **valores**, no identificadores. La respuesta **no** es `$queryRawUnsafe`: es una lista blanca de columnas en el código y componer el fragmento elegido con `Prisma.sql`. Y ojo con `Prisma.raw(inputDelUsuario)`: inserta el texto tal cual, es igual de inseguro con otro nombre. Commit al acabar.

---

## 4. Rate limiting (25 min)

**API4 — Unrestricted Resource Consumption.** Sin límites, una API sufre fuerza bruta sobre `/auth/login` (el API2 pendiente de ayer), scraping masivo de `/courses` y DoS simples, incluso no maliciosos (un cliente con un bug que reintenta en bucle).

Instalad ya todo lo de hoy (2 min):

```bash
npm view express-rate-limit   # el oficial, no "express-rate-limiter" (§2.2)
npm install express-rate-limit helmet cors
npm install -D @types/cors
```

### 4.1 Los tres limitadores

`src/middlewares/rate-limit.ts` (fichero nuevo; express-rate-limit 8):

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

Aplicación: estricto en login y registro (`src/routes/auth.routes.ts`), general para toda la API (`src/app.ts`, **antes** de `express.json()`):

```ts
// src/routes/auth.routes.ts: añade el import…
import { loginRateLimiter, registerRateLimiter } from '../middlewares/rate-limit.js';
// …y los limitadores delante de validateBody
authRouter.post('/register', registerRateLimiter, validateBody(registerSchema), authController.register);
authRouter.post('/login', loginRateLimiter, validateBody(loginSchema), authController.login);
```

```ts
// src/app.ts: imports nuevos (app.ts aún no importaba config)
import { config } from './config.js';
import { generalRateLimiter } from './middlewares/rate-limit.js';
// …justo antes de app.use(express.json())
app.use('/api/v1', generalRateLimiter);
```

### 4.2 `trust proxy`: contar por la IP correcta

El limitador cuenta por IP (`req.ip`). En producción la API suele estar detrás de un proxy o load balancer: sin decirle a Express que confíe en él, **todas** las peticiones parecen venir de la IP del proxy y el límite bloquearía a todo el mundo a la vez. Por eso `src/config.ts` añade, dentro de `envSchema`:

```ts
// Nº de proxies delante de la API (load balancer, nginx…). 0 en local.
// Sin esto, detrás de un proxy todas las peticiones parecen venir de la misma IP
// y el rate limit bloquearía a todo el mundo a la vez.
TRUST_PROXY: z.coerce.number().int().min(0).default(0),
```

y `app.ts` lo aplica, antes que cualquier otro middleware, con `app.set('trust proxy', config.TRUST_PROXY)`. Un número de saltos, no `true`: con `true` cualquier cliente podría inventarse su IP mandando `X-Forwarded-For`. La propia librería avisa en consola si llega `X-Forwarded-For` sin `trust proxy` configurado.

Documenta la variable en `.env.example` (el `.env` no hace falta tocarlo: el default es `0`):

```bash
# Nº de proxies delante de la API (0 en local; 1 detrás de un load balancer)
TRUST_PROXY=0
```

**Mención breve:** con varias instancias del servidor, el contador en memoria no se comparte; haría falta un store compartido (Redis). Basta con saber que existe la limitación.

### 4.3 Minilab 3 · Provoca el `429` (10 min)

1. Crea `src/middlewares/rate-limit.ts` (§4.1).
2. Aplica `loginRateLimiter` y `registerRateLimiter` en `src/routes/auth.routes.ts` (con su import).
3. Añade `TRUST_PROXY` al `envSchema` de `src/config.ts` y a `.env.example`; en `src/app.ts`, los imports de `config` y `generalRateLimiter`, `app.set('trust proxy', config.TRUST_PROXY)` justo después de `const app = express()` y `app.use('/api/v1', generalRateLimiter)` justo antes de `express.json()`.
4. Seis logins fallidos seguidos (`for i in 1 2 3 4 5 6; do … done` repite el `curl` seis veces; `-o /dev/null -w "%{http_code}\n"` tira el cuerpo y deja solo el código de estado, ver la chuleta de la S3):

   ```bash
   for i in 1 2 3 4 5 6; do
     curl -s -o /dev/null -w "%{http_code}\n" \
       -H 'Content-Type: application/json' \
       -d '{"email":"marta@academia.dev","password":"mala"}' \
       $API/auth/login
   done
   ```

5. Repite uno con `curl -i` en vez de `-s -o /dev/null -w …` y busca las cabeceras `RateLimit-Policy` y `RateLimit`.

**Hecho cuando:** salen cinco `401` y un `429`. Después, **reinicia la API** (`Ctrl+C` y `npm run dev`; con `tsx watch`, guardar cualquier fichero de `src/` también la reinicia): el contador vive en memoria y, si no, tu IP no puede hacer login durante 15 min.

> 🧑‍🏫 **Profesor:** haz tú el bucle primero en el proyector (1 min) y deja que lo repitan. Que alguien pruebe a hacer login **correcto** con la IP bloqueada: también recibe `429` (el límite bloquea la IP entera, `skipSuccessfulRequests` solo decide qué cuenta). Errores típicos: el limitador general después de `express.json()` (funciona, pero ya ha parseado el body); olvidar `skip` (no rompe hoy, rompe el 14 de diciembre). Commit al acabar.

---

## 5. CORS y dónde guardar el token (20 min)

### 5.1 Qué hace CORS (y qué no)

Los navegadores aplican la **same-origin policy**: JavaScript en `http://localhost:5173` puede *enviar* una petición a `http://localhost:3000`, pero no puede **leer la respuesta** salvo que el servidor lo autorice con cabeceras. **CORS** es ese mecanismo de autorización de lectura cross-origin.

Tres malentendidos muy comunes:

1. **CORS no impide que la petición llegue al servidor.** Controla si el JS de otro origen puede *leer* la respuesta. (Con preflight, el navegador no manda la petición real si el `OPTIONS` no lo autoriza, pero las peticiones "simples" sí se envían y se ejecutan.)
2. **CORS no es autenticación.** `curl` o Postman ni lo miran: no hay navegador de por medio. Quién puede hacer qué lo deciden `requireAuth`, `requireRole` y el ownership.
3. **CORS no es protección anti-CSRF.** Un formulario de una web maliciosa puede enviar un `POST` a tu API; si la autenticación viaja sola (cookies), la acción se ejecuta aunque el atacante no pueda leer la respuesta.

En AcademIA, la lista de orígenes sale de la configuración, no del código (`src/config.ts`, dentro de `envSchema`):

```ts
// Orígenes del frontend autorizados por CORS, separados por comas
CORS_ORIGINS: z.string().default('http://localhost:5173').transform((s) => s.split(',').map((o) => o.trim())),
```

```ts
// src/app.ts
import cors from 'cors'; // import por defecto, sin llaves
app.use(cors({ origin: config.CORS_ORIGINS }));
```

No ponemos `credentials: true` porque AcademIA no usa cookies: el token va en la cabecera `Authorization`. Y lo de la IA, `origin: '*'` con `credentials: true`, es una contradicción: el navegador rechaza el comodín cuando hay credenciales.

**Preflight:** con `Authorization` o `Content-Type: application/json`, el navegador manda antes un `OPTIONS` preguntando "¿me dejas?". El middleware `cors` lo responde solo.

### 5.2 Minilab 4 · CORS en tu API (6 min)

1. Añade `CORS_ORIGINS` al `envSchema` de `src/config.ts` (§5.1) y documéntalo en `.env.example`: `CORS_ORIGINS="http://localhost:5173"` (el `.env` no hace falta tocarlo: es el default).
2. En `src/app.ts`, `import cors from 'cors';` con los demás imports y `app.use(cors({ origin: config.CORS_ORIGINS }))` justo **antes** de `app.use('/api/v1', generalRateLimiter)` (`config` ya está importado desde el Minilab 3).
3. Compruébalo con dos orígenes (`-D -` imprime las cabeceras de la respuesta y `-o /dev/null` tira el cuerpo; chuleta de la S3):

   ```bash
   curl -s -D - -o /dev/null -H "Origin: http://localhost:5173" $API/courses
   curl -s -D - -o /dev/null -H "Origin: https://evil.example" $API/courses
   curl -s -H "Origin: https://evil.example" $API/courses
   ```

**Hecho cuando:** el primero trae `Access-Control-Allow-Origin: http://localhost:5173` y el segundo no trae esa cabecera. Y fíjate en el tercero: **`curl` ha recibido los cursos igualmente**. Eso es el malentendido 2 en vivo: CORS solo le dice al *navegador* si el JS de `evil.example` puede leer la respuesta.

> 🧑‍🏫 **Profesor:** el tercer `curl` es el momento de la sección: deja que alguien diga en voz alta "pero si me ha devuelto los datos". Commit al acabar.

### 5.3 El cabo suelto de ayer: ¿`localStorage` o cookie `httpOnly`?

| | Token en `localStorage` + cabecera `Authorization` | Token en cookie `httpOnly` |
|---|---|---|
| **XSS** (script inyectado en el frontend) | Puede **leer y robar** el token y usarlo desde fuera | No puede leerla, aunque sí hacer peticiones desde la página mientras esté abierta |
| **CSRF** (otra web dispara la petición) | Resistente: la cabecera no viaja sola, la pone vuestro JS | Vulnerable por defecto: la cookie **viaja automáticamente** → hace falta `SameSite` (`Lax`/`Strict`) y, para ir sobrados, un token CSRF |
| **CORS** | Lista de orígenes, sin `credentials` | Lista de orígenes **y** `credentials: true` (nunca `*`) |

No hay respuesta universal: con cookie el riesgo principal es CSRF y se mitiga con `SameSite` + token CSRF; con `localStorage` el riesgo es XSS y se mitiga no teniendo XSS (escapado, CSP en el frontend, cuidado con dependencias). AcademIA usa cabecera `Bearer`; si el frontend pasara a cookies, habría que añadir `SameSite`, CSRF y `credentials: true`.

> 🧑‍🏫 **Profesor:** 7 min. Esta tabla vive **solo aquí** (la sesión 4 apunta a ella). Remarca que con XSS se pierde en ambos casos (el script actúa como el usuario); la cookie `httpOnly` solo evita que el token **salga** del navegador. Es el cierre honesto del cabo suelto: no es "cookie bueno, `localStorage` malo", es saber qué ataque abre cada opción y qué cierra cada mitigación.

---

## 6. Helmet y el `app.ts` completo (20 min)

**API8 — Security Misconfiguration** incluye la ausencia de cabeceras HTTP de seguridad básicas. [Helmet](https://helmetjs.github.io/) las ajusta con una línea: `app.use(helmet())`.

Qué notaréis **de verdad** en una API JSON (es lo que comprueba `checks/s5.ts`):

| Cabecera | Qué hace |
|---|---|
| `X-Content-Type-Options: nosniff` | El navegador no "adivina" el tipo de contenido ni ejecuta como script algo que no lo es |
| Sin `X-Powered-By: Express` | No regalamos el stack a quien escanea buscando versiones vulnerables |

El resto, con matices: `Strict-Transport-Security` (forzar HTTPS) **no tiene efecto en `http://localhost`**, solo cuenta servido por HTTPS en producción; `X-Frame-Options` y `Content-Security-Policy` protegen sobre todo páginas HTML, y la CSP por defecto puede **romper Swagger UI** si algún día la servís desde la propia API (habría que ajustarla para esa ruta, no quitar Helmet).

### 6.1 Minilab 5 · Helmet y el orden final (8 min)

1. **Antes** de tocar nada, mira las cabeceras actuales (o en el navegador: DevTools → Network → la petición → Headers):

   ```bash
   curl -s -D - -o /dev/null $API/courses
   ```

2. En `src/app.ts`, `import helmet from 'helmet';` con los demás imports, añade `app.use(helmet())` y deja el fichero exactamente en este orden (§6.2).
3. Repite el `curl`.

**Hecho cuando:** antes salía `X-Powered-By: Express` y ahora no; y aparece `X-Content-Type-Options: nosniff`.

### 6.2 El orden de los middlewares

`src/app.ts` al final de hoy:

```ts
// src/app.ts · los imports nuevos de hoy (más los de siempre: express, routers, errorHandler)
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { generalRateLimiter } from './middlewares/rate-limit.js';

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

> 🧑‍🏫 **Profesor:** pregunta retórica: *"¿alguna razón para NO poner `app.use(helmet())` en cualquier API Express?"* (prácticamente no). El mensaje: cuesta una línea, no tenerlo es descuido. Pero no lo vendas como magia: en una API JSON local, lo tangible son `nosniff` y la desaparición de `X-Powered-By`. Commit al acabar: con esto, quien va al día tiene lo mismo que `origin/s5-checkpoint`.

---

## 7. Checklist y práctica final (55 min)

### 7.1 Checklist de seguridad pre-producción (10 min)

La checklist de todo el bloque, incluida la gestión de secretos. **Autoauditoría (5 min):** con vuestro proyecto abierto, marcad qué tenéis ya; lo que falte de la parte de identidad y datos es justo la práctica.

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
- [ ] `.env` fuera del control de versiones; secretos distintos por entorno; si uno se filtra, se rota ya
- [ ] Nada de `.env`, secretos ni datos de clientes en un chat de IA
- [ ] Errores en producción sin stack traces ni detalles internos

> 🧑‍🏫 **Profesor:** la gestión de secretos queda en estas tres líneas; no hay slide propia. Si preguntan: `src/config.ts` ya valida al arrancar (sin `JWT_SECRET` de ≥ 32 caracteres, la API no arranca, en vez de firmar tokens con `undefined`); en empresa, un gestor de secretos (AWS Secrets Manager, GCP Secret Manager, Vault) con rotación y auditoría — mención, no implementación; rotar el `JWT_SECRET` invalida todos los tokens activos: trade-off a asumir, no razón para no rotar.

### 7.2 Práctica guiada: hardening final de AcademIA (40 min)

**Punto de partida:** tu rama con los cinco minilabs. Si te has quedado atrás, receta «Cambiar de rama» ([comandos arriba](#tu-rama-y-los-puntos-de-recuperación)) con esta línea en lugar de la de `origin/s5-start`:

```bash
git switch -c mi-s5-cp origin/s5-checkpoint
```

El checkpoint tiene todo lo de hoy menos las dos piezas de la práctica, marcadas con `// Práctica:`. Si sigues en tu rama (o vienes de `origin/s5-start`), el script de comprobación aún no está: tráetelo:

```bash
git checkout origin/s5-checkpoint -- checks/s5.ts
```

**Enunciado:**

1. **BOLA** en `GET /api/v1/users/:id/enrollments` (`src/controllers/enrollments.controller.ts`): solo el propio usuario o un `ADMIN`; cualquier otro, `403`. Es la pregunta de §2.3. `ForbiddenError` está en `src/errors/app-error.ts`; el controlador aún no lo importa: `import { ForbiddenError } from '../errors/app-error.js';`.
2. **Mass assignment visible:** `createCourseSchema` (`src/schemas/course.schema.ts`) pasa de `z.object()` a `z.strictObject()`. `updateCourseSchema` sigue siendo su `.partial()`: ¿qué responde ahora el `PATCH` del Minilab 1?
3. **Comprobación completa**, con la API arrancada y el seed ejecutado (lee la misma variable `API` que tus `curl`):

   ```bash
   npx tsx checks/s5.ts
   ```

**Criterio de "hecho":** `npx tsx checks/s5.ts` termina en **`16 ok, 0 fallos`**. Comprueba Helmet (`nosniff`, sin `X-Powered-By`), CORS (origen permitido sí, `https://evil.example` no), `PATCH` con `instructorId` → `400` y válido → `200`, el listado sin `password`, BOLA (Luis → las suyas `200`, Luis → las de Sara `403`, ADMIN → las de Sara `200`), la búsqueda con `' OR '1'='1` → `[]` y con `%%` → `[]`, y el sexto login fallido → `429`. Desde el checkpoint, antes de tocar nada, da **14 ok, 2 fallos**: exactamente los dos puntos de la práctica.

**Una vez por arranque de la API:** el último bloque agota los intentos de login de tu IP durante 15 min. Para repetirlo, **reinicia la API** (`Ctrl+C` y `npm run dev`; el contador vive en memoria). Si lo ejecutas otra vez sin reiniciar (o después del Minilab 3 sin reiniciar), el script se para con:

```
El limitador de login te ha bloqueado (429): reinicia la API (Ctrl+C y npm run dev) y vuelve a ejecutar.
```

Si un `✗` sale, lee el mensaje: el script imprime lo que esperaba y lo que llegó.

**Pista para el 1 (solo tras intentarlo):**

```ts
const { id: userId } = idParamSchema.parse(req.params);
// Ojo: sub viaja como string; comparamos números (currentUserId ya convierte)
if (currentUserId(req) !== userId && req.user!.role !== 'ADMIN') {
  throw new ForbiddenError('You can only see your own enrollments');
}
```

(`ForbiddenError` se importa de `../errors/app-error.js`.)

**Solución del 2** (en la corrección):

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

`updateCourseSchema` hereda la lista blanca completa (incluidos `level` y `categoryId`) y también la estrictez. El `PATCH` del Minilab 1 ahora responde `400`:

```json
{"error":"Validation failed","details":{"formErrors":["Unrecognized key: \"instructorId\""],"fieldErrors":{}}}
```

La clave desconocida aparece en `formErrors` (es un error del objeto entero), no en `fieldErrors`.

> 🧑‍🏫 **Profesor:** avisa antes de que lo lancen: **`checks/s5.ts` se ejecuta una vez**; si lo lanzan al principio para ver el rojo, que reinicien la API antes del siguiente intento. Si un alumno hizo el Minilab 3 y no reinició, el script se para con el mensaje del `429` («El limitador de login te ha bloqueado…»): reiniciar la API. En `origin/s5-start` el script no existe (`ERR_MODULE_NOT_FOUND`): que se lo traigan con el `git checkout origin/s5-checkpoint -- checks/s5.ts`. Si su API no está en el 3000, el script usa la variable `API` (con `export`). Errores típicos: comparar `req.user.sub` con `userId` (→ Luis recibe `403` en las suyas); olvidar el import de `ForbiddenError`; `/search` declarada después de `/:id` (→ `400` de validación del id) si venían de su rama. Si alguien acaba pronto: que lea `checks/s5.ts` y explique cómo comprueba el BOLA, o que repase la checklist de §7.1 punto por punto en su código.
>
> **Corrección (19:15–19:20):** destapa `origin/s5-end` y proyecta las dos piezas.

---

## 8. Cierre y puente a Testing (10 min)

Hoy terminamos de **construir y asegurar** AcademIA. Recorrido rápido de las 5 sesiones, pedido a los propios alumnos (uno por sesión, en orden):

1. **Sesión 1:** ¿qué es un ORM y qué resuelve Prisma?
2. **Sesión 2:** ¿cuándo una relación N:M necesita modelo explícito, y qué es el problema N+1?
3. **Sesión 3:** ¿qué gana un proyecto con la arquitectura en capas?
4. **Sesión 4:** ¿diferencia entre autenticación y autorización, y entre RBAC y ownership?
5. **Sesión 5 (hoy):** dos vulnerabilidades del OWASP API Top 10 con su mitigación concreta.

> 🧑‍🏫 **Profesor:** el repaso en cadena, con cada persona respondiendo sobre "su" sesión, funciona mejor que un resumen tuyo: hace explícito que fue una progresión con hilo conductor (AcademIA), no 5 clases sueltas.

**La continuación: Testing Backend (14 dic).** Hoy hemos comprobado la seguridad con `curl` y con `checks/s5.ts`; el día 14 esas mismas comprobaciones (CRUD, auth, ownership, BOLA, mass assignment) se convierten en tests automáticos con Vitest y Supertest, que se ejecutan solos cada vez que cambiáis algo. La arquitectura en capas de la sesión 3 (`app.ts` sin `listen()`) es lo que permite testear sin levantar un servidor, y el `skip` del rate limiter es lo que evitará que esos tests reciban `429`. Nada de lo de hoy se tira: es lo que vamos a testear.

> 🧑‍🏫 **Profesor:** no lo presentes como "fin del bloque": el final real es el 14. Sin tarea: quien tenga el proyecto en verde, que lo traiga así; quien no, podrá partir de `s6-start`. Entre el 1 y el 14 hay casi dos semanas sin clase: programa un recordatorio en el canal unos días antes.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo `academia-api` distribuido (GitHub o zip en el campus, pendiente de cerrar) con `origin/s5-start` y `origin/s5-checkpoint`; `origin/s5-end` lista para destapar en la corrección
- [ ] `npx tsx checks/s5.ts` pasado contra `origin/s5-checkpoint` (14 ok, 2 fallos) y contra `origin/s5-end` (16 ok, 0 fallos), reiniciando la API entre uno y otro
- [ ] Receta «Cambiar de rama» probada en un clon recién hecho con `origin/s5-start` y `origin/s5-checkpoint` (`git fetch`, `git switch -c`, `npm install`, `npx prisma generate`, `npx prisma migrate dev`)
- [ ] `ia-review/s5-patch-course.ia.ts` listo para pegar en el canal y `ia-review/CLAVE-PROFESOR.md` (S5) a mano
- [ ] `npm view express-rate-limit` y `npm view express-rate-limiter` probados (por si la wifi falla, captura de ambos)
- [ ] Los comandos de los cinco minilabs probados en tu máquina desde `origin/s5-start`, en orden, con un commit por minilab (y en Git Bash, si hay alumnos con Windows)
- [ ] Recordatorio programado en el canal, unos días antes del 14 de diciembre
