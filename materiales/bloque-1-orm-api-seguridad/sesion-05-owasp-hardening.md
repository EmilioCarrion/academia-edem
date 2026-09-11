# Sesión 5 — OWASP API Security Top 10 y hardening

**Bloque:** ORMs, APIs REST y Seguridad (sesión de cierre)
**Fecha:** Martes 1 de diciembre · 15:30–19:30 (4h)
**Stack:** Node.js, TypeScript, Express, Prisma, Helmet, CORS, express-rate-limit
**Continúa de:** [Sesión 4 — Autenticación y autorización](./sesion-04-autenticacion-autorizacion.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Ubicar las vulnerabilidades más comunes de una API dentro del OWASP API Security Top 10.
2. Reconocer y corregir mass assignment y excessive data exposure en endpoints propios.
3. Configurar rate limiting, CORS y cabeceras de seguridad (Helmet).
4. Explicar por qué Prisma protege de inyección SQL por defecto y cuándo ese blindaje se pierde.
5. Aplicar una checklist de seguridad antes de llevar una API a producción.

Esta es la **última sesión del bloque**. Hoy formalizamos y cerramos varios cabos que dejamos sueltos a propósito el lunes (user enumeration, BOLA, dónde guardar el token) y añadimos lo que falta para que AcademIA no sea ingenua en producción.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Repaso: los cabos sueltos de la sesión 4 |
| 15:40–16:10 | 30 min | Panorama: OWASP API Security Top 10 |
| 16:10–16:40 | 30 min | BOLA y Broken Authentication (formalización) |
| 16:40–16:55 | 15 min | ☕ Descanso |
| 16:55–17:15 | 20 min | Injection revisited: Prisma y `$queryRaw` |
| 17:15–17:40 | 25 min | Rate limiting |
| 17:40–18:05 | 25 min | CORS |
| 18:05–18:15 | 10 min | ☕ Descanso |
| 18:15–18:35 | 20 min | Helmet y cabeceras de seguridad |
| 18:35–18:55 | 20 min | Gestión de secretos + checklist pre-producción |
| 18:55–19:20 | 25 min | Práctica guiada: hardening final de AcademIA |
| 19:20–19:30 | 10 min | Cierre del bloque completo + adelanto testing |

---

## 1. Repaso: los cabos sueltos de la sesión 4 (10 min)

> 🧑‍🏫 **Profesor:** literalmente lee en voz alta (o pide que lo recuerden) los tres puntos que quedaron abiertos el lunes: por qué register/login devuelven el mismo mensaje de error, qué es BOLA, y el trade-off de `localStorage` vs cookie `httpOnly`. Anúncialo así: *"hoy estos tres dejan de ser 'cosas que mencionamos' y pasan a tener nombre, categoría y solución concreta"*.

---

## 2. Panorama: OWASP API Security Top 10 (30 min)

OWASP mantiene un ranking de las vulnerabilidades más críticas y frecuentes específicamente en APIs (distinto del OWASP Top 10 "web" general, más orientado a aplicaciones tradicionales con HTML/formularios).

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

> 🧑‍🏫 **Profesor:** no hay que memorizar los 10 con su número — lo importante es que reconozcan el patrón cuando lo vean en código real. Marca explícitamente cuáles vamos a tocar hoy en profundidad (API1, API2, API3, API4, API8) y cuáles quedan solo mencionados (API5 ya lo cubristeis parcialmente con `requireRole` el lunes; API6, API7, API9, API10 quedan fuera del alcance de este bloque — si preguntan, es honesto decir *"son reales y importantes, pero necesitan más contexto del que da un curso introductorio, se ven con más profundidad en un rol de seguridad dedicado"*).

---

## 3. BOLA y Broken Authentication (formalización) (30 min)

### 3.1 API1 — Broken Object Level Authorization

Es, literalmente, lo que arreglamos el lunes con la comprobación de `ownership` en `updateCourse`. Formalicemos el patrón general:

```ts
// ❌ Vulnerable a BOLA: cualquier usuario autenticado puede editar CUALQUIER curso
export const updateCourse = async (courseId: number, data: UpdateCourseInput) => {
  return prisma.course.update({ where: { id: courseId }, data });
};
```

```ts
// ✅ Corregido: comprobar que el recurso pertenece a quien hace la petición
export const updateCourse = async (courseId: number, userId: number, data: UpdateCourseInput) => {
  const course = await prisma.course.findUniqueOrThrow({ where: { id: courseId } });
  if (course.instructorId !== userId) throw new AppError(403, 'Forbidden');
  return prisma.course.update({ where: { id: courseId }, data });
};
```

**Dónde más aparece BOLA en AcademIA que todavía no hemos cubierto:** `GET /api/v1/users/:id/enrollments`. Sin comprobación, un `STUDENT` autenticado podría consultar las inscripciones de **otro** estudiante cambiando el `:id` en la URL.

> 🧑‍🏫 **Profesor:** pregunta directa y deja que resuelvan en voz alta: *"¿cómo protegeríais `GET /users/:id/enrollments`? ¿Con `requireRole` o con ownership?"* → respuesta: ownership (comparar `req.user.sub` con el `:id` de la URL, salvo que sea `ADMIN`) — es RBAC insuficiente otra vez, mismo patrón del lunes. Se resuelve en la práctica de hoy.

### 3.2 API2 — Broken Authentication: checklist de lo que ya hicimos bien (y lo que falta)

Repaso rápido de decisiones de la sesión 4 que **son** mitigaciones de Broken Authentication, aunque no las llamáramos así entonces:

- ✅ bcrypt en vez de hash rápido → dificulta ataques de fuerza bruta offline si se filtra la DB.
- ✅ Mismo mensaje de error en login → mitiga user enumeration.
- ✅ JWT con expiración corta → reduce ventana de abuso si se roba un token.
- ⚠️ **Falta: rate limiting en `/auth/login`** → sin él, un atacante puede probar fuerza bruta online (miles de contraseñas por minuto contra el endpoint). Se resuelve en la sección 5 de hoy.

### 3.3 API3 — Broken Object Property Level Authorization

Dos caras de la misma categoría:

**Excessive data exposure** (devolver más de lo que hace falta):

```ts
// ❌ Expone el email del instructor a cualquiera que liste cursos públicamente
const courses = await prisma.course.findMany({ include: { instructor: true } });
```

```ts
// ✅ Solo lo necesario
const courses = await prisma.course.findMany({
  include: { instructor: { select: { id: true, name: true } } },
});
```

**Mass assignment** (permitir modificar campos que no deberían ser editables desde fuera):

```ts
// ❌ Peligrosísimo: si el body trae { instructorId: 999 } o { price: 0 }, se aplica tal cual
export const updateCourseSchema = z.object({}).passthrough(); // acepta cualquier campo
```

```ts
// ✅ Zod define explícitamente qué campos son editables por la API — el resto se ignora o rechaza
export const updateCourseSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().max(2000).optional(),
  price: z.number().positive().optional(),
  published: z.boolean().optional(),
}).strict(); // .strict() rechaza cualquier campo no declarado, en vez de ignorarlo silenciosamente
```

> 🧑‍🏫 **Profesor:** `.strict()` merece una demo en vivo. Manda un `PATCH` con un campo inventado (`{"title": "x", "isAdmin": true}`) y muestra cómo Zod lo rechaza con `400` en vez de dejarlo pasar. Conecta explícitamente con la sesión 3: el schema de Zod no es solo "validar tipos", es también **la lista blanca de qué puede tocar el cliente**. Es el mismo mecanismo, con una segunda función de seguridad que hoy hacemos explícita.

---

## 4. Injection revisited: Prisma y `$queryRaw` (20 min)

Ya dijimos en la sesión 1 que Prisma protege de inyección SQL "por defecto". Hoy vemos exactamente dónde está el límite de esa protección.

**Con el Prisma Client normal, estáis siempre a salvo** — cada método (`findMany`, `create`, `where: {...}`) parametriza automáticamente:

```ts
// Seguro, aunque el input venga directo del usuario
await prisma.user.findMany({ where: { email: userInput } });
```

**El riesgo aparece con SQL crudo:**

```ts
// ❌ Inyección SQL clásica — userInput podría ser: "' OR '1'='1"
await prisma.$queryRawUnsafe(`SELECT * FROM "User" WHERE email = '${userInput}'`);
```

```ts
// ✅ Si necesitáis SQL crudo (ej. una query muy compleja que el ORM no expresa bien),
// usad el template tag $queryRaw, que SÍ parametriza
await prisma.$queryRaw`SELECT * FROM "User" WHERE email = ${userInput}`;
```

**Regla para la clase:** `$queryRaw` (template tag) es seguro, `$queryRawUnsafe` (string plano) NO lo es — el nombre del método literalmente lo avisa. Si alguna vez veis `Unsafe` en un método de una librería, es una señal explícita de "aquí la responsabilidad de sanitizar es tuya".

> 🧑‍🏫 **Profesor:** pregunta para cerrar el bloque: *"¿por qué existe entonces `$queryRawUnsafe` si es peligroso?"* → a veces necesitas construir dinámicamente el nombre de una tabla o columna (algo que no se puede parametrizar con placeholders, solo los valores se parametrizan, no los identificadores). Es una herramienta de último recurso, no la opción por defecto.

---

## 5. Rate limiting (25 min)

**API4 — Unrestricted Resource Consumption.** Sin límites, un endpoint es vulnerable a:

- Fuerza bruta sobre `/auth/login`.
- Scraping masivo de `/courses`.
- Ataques de denegación de servicio (DoS) simples, incluso no maliciosos (un bug en un cliente que reintenta en bucle).

```bash
npm install express-rate-limit
```

```ts
// src/middlewares/rate-limit.ts
import rateLimit from 'express-rate-limit';

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5,                   // 5 intentos por IP en la ventana
  message: { error: 'Too many login attempts, try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
});
```

```ts
// Aplicación: límite estricto en login, general para el resto de la API
authRouter.post('/login', loginRateLimiter, validateBody(loginSchema), authController.login);
app.use('/api/v1', generalRateLimiter);
```

> 🧑‍🏫 **Profesor:** demo en vivo con un bucle simple de `curl` o un script que golpee `/auth/login` 6 veces seguidas y muestre el `429 Too Many Requests` en el sexto intento. Es una de las demos más satisfactorias del día porque el efecto es inmediato y visual.

**Mención breve:** en producción con múltiples instancias del servidor, el rate limiting en memoria (como el de arriba) no comparte estado entre instancias — se necesitaría un store compartido (Redis). Con que sepan que existe la limitación es suficiente para hoy.

---

## 6. CORS (25 min)

### 6.1 Qué problema resuelve

Los navegadores aplican la **same-origin policy**: por defecto, JavaScript corriendo en `https://academia-frontend.com` no puede hacer peticiones a `https://api.academia.dev` a menos que el servidor lo permita explícitamente. **CORS (Cross-Origin Resource Sharing)** es el mecanismo de cabeceras HTTP que usa el servidor para conceder ese permiso.

> 🧑‍🏫 **Profesor:** aclara un malentendido muy común: CORS **no es una medida de seguridad del servidor contra atacantes** — es una restricción que impone el **navegador** para proteger al usuario. Un atacante con `curl` o Postman se salta CORS sin ningún problema (no hay navegador de por medio). CORS protege contra que *el navegador de una víctima*, con sesión iniciada, sea usado desde un sitio malicioso para hacer peticiones no autorizadas.

### 6.2 Configuración correcta

```bash
npm install cors
npm install -D @types/cors
```

```ts
// ❌ Nunca en un API con autenticación por cookies/credenciales
app.use(cors({ origin: '*' }));
```

```ts
// ✅ Lista explícita de orígenes permitidos
import cors from 'cors';

const allowedOrigins = ['https://academia-frontend.com', 'http://localhost:5173'];

app.use(cors({
  origin: allowedOrigins,
  credentials: true, // solo si usáis cookies para el token
}));
```

**Preflight request:** para métodos distintos de `GET`/`POST` simple, o con headers custom (`Authorization`), el navegador manda automáticamente un `OPTIONS` antes de la petición real, preguntando "¿me dejas?". El middleware `cors` responde esto automáticamente — no hay que implementarlo a mano.

> 🧑‍🏫 **Profesor:** conecta con la sesión 4: si el equipo decide guardar el JWT en una cookie `httpOnly` (una de las dos opciones que dejamos abiertas el lunes), `credentials: true` en CORS es obligatorio para que esa cookie viaje en peticiones cross-origin. Es el cierre natural de aquel cabo suelto.

---

## 7. Helmet y cabeceras de seguridad (20 min)

**API8 — Security Misconfiguration** cubre, entre otras cosas, la ausencia de cabeceras HTTP de seguridad básicas. [Helmet](https://helmetjs.github.io/) las configura todas con una línea:

```bash
npm install helmet
```

```ts
import helmet from 'helmet';

app.use(helmet());
```

**Qué hace por debajo** (mostrar 2-3, no las 15 cabeceras que ajusta):

| Cabecera | Qué evita |
|---|---|
| `X-Content-Type-Options: nosniff` | Que el navegador "adivine" el tipo de contenido y ejecute algo como script por error |
| `Strict-Transport-Security` | Fuerza HTTPS en visitas futuras, evita downgrade a HTTP |
| `X-Frame-Options` / `Content-Security-Policy` | Mitiga ataques de clickjacking (embeber tu página en un `iframe` malicioso) |

> 🧑‍🏫 **Profesor:** no hay mucho que "enseñar" técnicamente aquí más allá de instalar y usar — el mensaje pedagógico es *"esto cuesta una línea, no tenerlo es puro descuido"*. Buen momento para preguntar retóricamente: *"¿alguna razón para NO poner `app.use(helmet())` en cualquier API Express?"* (no la hay, prácticamente).

---

## 8. Gestión de secretos y checklist pre-producción (20 min)

### 8.1 Gestión de secretos — repaso y ampliación

- `.env` en `.gitignore` desde el commit inicial (sesión 1).
- Secretos **distintos por entorno** (dev/staging/producción) — nunca reutilizar el `JWT_SECRET` de desarrollo en producción.
- En producción real, un `.env` en el servidor ya es mejor que hardcodear, pero lo habitual en empresa es un gestor de secretos (AWS Secrets Manager, GCP Secret Manager, Vault) con rotación y auditoría de acceso — mención, no implementación hoy.
- Si un secreto se filtra (commit accidental, log expuesto): **rotarlo inmediatamente** invalida todo lo firmado con el anterior — para JWT esto significa que todos los tokens activos dejan de ser válidos, es un trade-off a asumir conscientemente, no una razón para no rotar.

### 8.2 Checklist de seguridad pre-producción para AcademIA

> 🧑‍🏫 **Profesor:** proyecta esta checklist y repasadla juntos marcando qué tiene ya el proyecto de clase y qué no — es el resumen visual de todo el bloque de 5 sesiones.

- [ ] Contraseñas hasheadas con bcrypt (nunca texto plano)
- [ ] JWT con expiración corta y secreto fuerte fuera del código fuente
- [ ] Todas las rutas mutables protegidas con `requireAuth`
- [ ] Autorización por rol (`requireRole`) en endpoints que lo requieren
- [ ] Autorización por ownership en recursos propios de un usuario (BOLA cubierto)
- [ ] Schemas de Zod con `.strict()` o whitelist explícita de campos editables (mass assignment cubierto)
- [ ] `select`/`include` limitando qué datos de relaciones se exponen (excessive data exposure cubierto)
- [ ] Rate limiting en endpoints sensibles (`/auth/login`) y en la API en general
- [ ] CORS con lista explícita de orígenes, nunca `*` si hay credenciales
- [ ] Helmet activado
- [ ] Sin uso de `$queryRawUnsafe` con input de usuario sin sanitizar
- [ ] `.env` fuera del control de versiones, secretos distintos por entorno
- [ ] Errores en producción sin stack traces ni detalles internos en la respuesta al cliente

---

## 9. Práctica guiada: hardening final de AcademIA (25 min)

**Enunciado para el alumno:**

Aplicar sobre vuestro proyecto de las sesiones 1-4:

1. Instalar y activar `helmet()` en `app.ts`.
2. Configurar `cors` con una lista explícita de orígenes (podéis usar `http://localhost:5173` como único origen de ejemplo).
3. Añadir `loginRateLimiter` a `POST /auth/login` (máx. 5 intentos / 15 min) y comprobar el `429` al sexto intento.
4. Cambiar `updateCourseSchema` a `.strict()` y comprobar que un campo inventado en el body de un `PATCH` es rechazado con `400`.
5. Proteger `GET /api/v1/users/:id/enrollments` con comprobación de ownership (solo el propio usuario o un `ADMIN` pueden consultarlo) — es el caso de BOLA que quedó pendiente en la sección 3.1.

**Criterio de "hecho":** los 5 puntos verificables con una petición real (no basta con "creo que funciona" — probadlo con curl/Postman y mostradlo).

> 🧑‍🏫 **Profesor:** con 25 minutos para 5 tareas, prioriza si ves que van justos: los puntos 3 y 5 son los que tienen más carga conceptual (rate limiting y BOLA) — los puntos 1, 2 y 4 son más mecánicos y se pueden dar como tarea de repaso si hace falta recortar.

---

## 10. Cierre del bloque completo (10 min)

Hoy termina el bloque de **ORMs, APIs REST y Seguridad**. Recorrido rápido de las 5 sesiones, pedido a los propios alumnos (uno por sesión, en orden):

1. **Sesión 1:** ¿qué es un ORM y qué resuelve Prisma?
2. **Sesión 2:** ¿cuándo una relación N:M necesita modelo explícito, y qué es el problema N+1?
3. **Sesión 3:** ¿qué gana un proyecto con la arquitectura en capas?
4. **Sesión 4:** ¿diferencia entre autenticación y autorización, y entre RBAC y ownership?
5. **Sesión 5 (hoy):** dos vulnerabilidades del OWASP API Top 10 con su mitigación concreta.

> 🧑‍🏫 **Profesor:** este repaso en cadena, con cada persona respondiendo sobre "su" sesión, funciona mejor que un resumen tuyo — hace explícito que el bloque fue una progresión con hilo conductor (AcademIA), no 5 clases sueltas.

**Adelanto sesión de Testing Backend (14 dic):** todo lo construido en estas 5 sesiones — CRUD, auth, ownership, rate limiting — se va a testear con Vitest y Supertest. La arquitectura en capas de la sesión 3 (recordad: `app.ts` sin `listen()`) es precisamente lo que hace posible testear la API sin levantar un servidor real. Nada de lo de hoy se tira: es la base sobre la que se escriben los tests.

> 🧑‍🏫 **Profesor:** cierra pidiendo explícitamente que el código de AcademIA llegue funcionando y actualizado al 14 de diciembre — anticipa que entre el 1 y el 14 hay casi dos semanas sin esta clase, así que vale la pena mandar un recordatorio por el canal unos días antes con un enlace a este mismo repo de referencia.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo de referencia con hardening completo aplicado (helmet, cors, rate limit, `.strict()`, ownership en enrollments)
- [ ] Script o comando preparado para disparar 6 requests seguidas a `/auth/login` y mostrar el `429` en vivo
- [ ] Ejemplo de body con campo inventado listo para la demo de `.strict()` en Zod
- [ ] Ejemplo de `$queryRawUnsafe` vulnerable preparado como demo (en un entorno aislado, nunca contra datos reales)
- [ ] Checklist de la sección 8.2 en formato proyectable (slide o el propio markdown en pantalla)
- [ ] Recordatorio programado para el canal de la clase, unos días antes del 14 de diciembre, sobre traer el proyecto actualizado
