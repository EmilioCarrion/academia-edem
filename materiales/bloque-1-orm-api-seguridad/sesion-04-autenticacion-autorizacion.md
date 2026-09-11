# Sesión 4 — Autenticación y autorización

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Lunes 30 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js, TypeScript, Express, Prisma, bcrypt, jsonwebtoken
**Continúa de:** [Sesión 3 — Diseño de APIs REST con Express](./sesion-03-diseno-apis-rest.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Explicar la diferencia entre autenticación y autorización.
2. Hashear y verificar contraseñas correctamente con bcrypt.
3. Emitir y verificar JWT, y explicar qué información es seguro poner en el payload.
4. Proteger rutas con un middleware de autenticación.
5. Implementar autorización por roles (RBAC) y por propiedad del recurso (ownership).

El jueves dejamos la API de AcademIA completamente abierta. Hoy la cerramos: solo usuarios autenticados pueden hacer ciertas acciones, y solo con el rol/propiedad adecuados.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Repaso sesión 3: "la API está abierta" |
| 15:40–16:00 | 20 min | Autenticación vs autorización |
| 16:00–16:30 | 30 min | Hashing de contraseñas con bcrypt |
| 16:30–16:45 | 15 min | ☕ Descanso |
| 16:45–17:05 | 20 min | JWT: estructura y firma |
| 17:05–17:35 | 30 min | Endpoints de registro y login |
| 17:35–18:05 | 30 min | Middleware de autenticación |
| 18:05–18:15 | 10 min | ☕ Descanso |
| 18:15–18:45 | 30 min | Autorización: RBAC y ownership |
| 18:45–19:00 | 15 min | Refresh tokens, dónde guardar el token, OAuth2 (mención) |
| 19:00–19:20 | 20 min | Práctica guiada |
| 19:20–19:30 | 10 min | Cierre y adelanto sesión 5 |

---

## 1. Repaso sesión 3 (10 min)

> 🧑‍🏫 **Profesor:** retoma literalmente la pregunta con la que cerraste el jueves: *"¿qué pasaría si publico esta API tal cual está en internet ahora mismo?"* Deja que enumeren ellos los problemas: cualquiera crea cursos a nombre de cualquier instructor, cualquiera borra cualquier cosa, no hay forma de saber "quién" hace una petición. Esa lista es literalmente el temario de hoy.

---

## 2. Autenticación vs autorización (20 min)

Dos conceptos que se confunden constantemente y que ya aparecieron sin nombrar en la sesión 3 (los códigos `401` y `403`):

| | Autenticación | Autorización |
|---|---|---|
| Pregunta que responde | ¿Quién eres? | ¿Qué puedes hacer? |
| Cuándo falla | No hay credenciales válidas | Hay credenciales válidas, pero no permiso |
| Código HTTP | `401 Unauthorized` | `403 Forbidden` |
| Ejemplo en AcademIA | Login con email/contraseña | Solo un `INSTRUCTOR` puede crear cursos |

> 🧑‍🏫 **Profesor:** el nombre `401 Unauthorized` es un error histórico de la spec HTTP — debería llamarse "Unauthenticated". Merece la pena decirlo en voz alta porque es una fuente real de confusión hasta en código de producción que veréis en empresas.

**Flujo que vamos a construir hoy:**

```
1. Registro:  POST /auth/register  → guarda el usuario con contraseña hasheada
2. Login:     POST /auth/login     → verifica contraseña, devuelve un JWT
3. Petición:  GET/POST/... con header "Authorization: Bearer <token>"
4. Middleware verifica el token → identifica al usuario (autenticación)
5. Middleware de rol/ownership  → decide si puede hacer esa acción (autorización)
```

---

## 3. Hashing de contraseñas con bcrypt (30 min)

### 3.1 Por qué nunca se guarda una contraseña en texto plano

Si la base de datos se filtra (y pasa, incluso a empresas grandes), toda contraseña en texto plano queda expuesta directamente — y como mucha gente reutiliza contraseñas entre servicios, el impacto se propaga fuera de vuestra app.

### 3.2 Por qué tampoco vale un hash "normal" (SHA-256, MD5...)

Un hash criptográfico genérico como SHA-256 es **rápido a propósito** (para verificar integridad de archivos, por ejemplo). Rápido es justo lo que NO quieres para contraseñas: permite a un atacante probar miles de millones de combinaciones por segundo contra hashes filtrados (fuerza bruta / rainbow tables).

**bcrypt** (y argon2, más moderno) están diseñados para ser **deliberadamente lentos** y configurables en coste, precisamente para hacer inviable ese ataque a escala.

> 🧑‍🏫 **Profesor:** buen momento para una demo mental rápida: *"SHA-256 puede calcular ~cientos de millones de hashes por segundo en una GPU. bcrypt bien configurado, unos pocos cientos por segundo."* La diferencia de escala es lo que hace memorable el concepto, no la definición formal.

### 3.3 Salt: por qué dos contraseñas iguales no dan el mismo hash

bcrypt genera automáticamente un **salt** aleatorio distinto por cada hash y lo incrusta en el propio resultado. Esto evita que dos usuarios con la misma contraseña ("123456", por desgracia frecuente) tengan el mismo hash en la base de datos — lo cual rompería los rainbow tables precalculados.

### 3.4 Implementación

```bash
npm install bcrypt
npm install -D @types/bcrypt
```

```ts
// src/services/auth.service.ts
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10; // coste: cada +1 dobla el tiempo de cómputo

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```

**Nunca hagáis esto:**

```ts
// ❌ Comparar hashes con === expone a timing attacks, y aquí ni siquiera compara hashes reales
if (hashedInput === storedHash) { ... }
```

`bcrypt.compare` está diseñado para ser resistente a timing attacks (tarda lo mismo compare correcto o incorrecto). Nunca comparéis hashes o tokens sensibles con `===` a mano.

> 🧑‍🏫 **Profesor:** `SALT_ROUNDS` es un buen tema para preguntar: *"¿por qué no ponemos 20 rounds directamente, si es 'más seguro'?"* → porque cada usuario que hace login tiene que esperar ese cómputo en el servidor; hay que balancear seguridad contra experiencia de usuario y coste de CPU del servidor. 10-12 es el rango típico en 2026.

---

## 4. JWT: estructura y firma (20 min)

Un **JWT (JSON Web Token)** tiene 3 partes separadas por puntos, cada una en Base64URL:

```
eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiIsInJvbGUiOiJTVFVERU5UIn0.4f2a1c...
└──── header ────┘ └──────────── payload ───────────┘ └── signature ──┘
```

- **Header**: algoritmo de firma (`HS256`, típico para esto).
- **Payload (claims)**: los datos — en nuestro caso `{ sub: userId, role: 'STUDENT', exp: ... }`.
- **Signature**: firma criptográfica del header+payload con una clave secreta del servidor. Es lo que garantiza que el token no se ha modificado.

### ⚠️ El malentendido más peligroso y más común: JWT no es secreto

**El payload NO está cifrado, solo codificado en Base64.** Cualquiera puede copiar un JWT y decodificar el payload en [jwt.io](https://jwt.io) o con `atob()` sin conocer la clave secreta. La firma garantiza **integridad** (que no se ha alterado), **no confidencialidad**.

> 🧑‍🏫 **Profesor:** esto merece una demo en vivo obligatoria. Genera un JWT cualquiera, pégalo en jwt.io delante de la clase y muestra cómo se lee el payload sin ningún secreto. Pregunta después: *"¿podéis meter la contraseña del usuario en el payload del JWT?"* → NO, rotundamente, y que expliquen por qué con sus palabras.

**Regla práctica:** en el payload solo van datos no sensibles y necesarios para autorizar (`userId`, `role`), nunca contraseñas, ni datos personales sensibles, ni secretos de negocio.

### Firma simétrica vs asimétrica (mención breve)

- **HS256** (simétrica): una sola clave secreta firma y verifica. Válido cuando el mismo servicio que emite el token también lo verifica — nuestro caso hoy.
- **RS256** (asimétrica): clave privada firma, clave pública verifica. Se usa cuando varios microservicios necesitan verificar tokens sin tener la capacidad de emitirlos (solo el servicio de auth tiene la privada).

> 🧑‍🏫 **Profesor:** con que sepan que existe la alternativa asimétrica y cuándo tendría sentido (arquitectura de microservicios) es suficiente — no se implementa hoy.

---

## 5. Endpoints de registro y login (30 min)

```bash
npm install jsonwebtoken
npm install -D @types/jsonwebtoken
```

```ts
// src/schemas/auth.schema.ts
import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});
```

```ts
// src/services/auth.service.ts (continuación)
import jwt from 'jsonwebtoken';
import { prisma } from '../db';
import { ConflictError, AppError } from '../errors/app-error';

const JWT_SECRET = process.env.JWT_SECRET!; // nunca hardcodeado, ver sección 6 más abajo
const ACCESS_TOKEN_TTL = '15m';

export const authService = {
  register: async (input: { email: string; password: string; name: string }) => {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new ConflictError('Email already registered');

    const hashed = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: { email: input.email, password: hashed, name: input.name, role: 'STUDENT' },
    });

    const { password, ...safeUser } = user; // nunca devolver el hash al cliente
    return safeUser;
  },

  login: async (input: { email: string; password: string }) => {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user) throw new AppError(401, 'Invalid credentials');

    const isValid = await verifyPassword(input.password, user.password);
    if (!isValid) throw new AppError(401, 'Invalid credentials');

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_TTL },
    );

    return { token };
  },
};
```

> 🧑‍🏫 **Profesor:** dos detalles con intención pedagógica, remárcalos en voz alta:
> 1. `register` y `login` devuelven el **mismo mensaje** `Invalid credentials` tanto si el email no existe como si la contraseña es incorrecta. Pregunta *"¿por qué no decir 'ese email no existe' para ayudar al usuario?"* → porque eso permite a un atacante enumerar qué emails están registrados (**user enumeration**). Se retoma en la sesión 5 dentro del OWASP Top 10.
> 2. El `const { password, ...safeUser } = user` es la forma más simple de evitar devolver el hash. En un proyecto real esto se haría con un `select` explícito en Prisma en vez de destructuring — coméntalo como alternativa más robusta si sobra tiempo.

**Controlador y rutas:**

```ts
// src/controllers/auth.controller.ts
export const authController = {
  register: asyncHandler(async (req, res) => {
    const user = await authService.register(req.body);
    res.status(201).json(user);
  }),
  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.status(200).json(result);
  }),
};
```

```ts
// src/routes/auth.routes.ts
authRouter.post('/register', validateBody(registerSchema), authController.register);
authRouter.post('/login', validateBody(loginSchema), authController.login);
```

---

## 6. Middleware de autenticación (30 min)

### 6.1 La clave secreta va en variables de entorno

```
# .env
JWT_SECRET="una-clave-larga-y-aleatoria-nunca-en-el-codigo"
```

> 🧑‍🏫 **Profesor:** conecta con la sesión 1 — ya insistimos en que `.env` va en `.gitignore` desde el primer commit. Este es el motivo por el que importaba: si el `JWT_SECRET` se filtra en un repo público, cualquiera puede **firmar tokens válidos suplantando a cualquier usuario**, incluido un `ADMIN`. Es de los secretos más críticos de toda la aplicación.

### 6.2 Middleware `requireAuth`

```ts
// src/middlewares/require-auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthPayload {
  sub: string;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed token' });
  }

  const token = header.slice('Bearer '.length);

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as AuthPayload;
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}
```

### 6.3 Aplicarlo a rutas

```ts
coursesRouter.post('/', requireAuth, validateBody(createCourseSchema), coursesController.create);
```

Probar en clase:

```bash
# Sin token → 401
curl -X POST http://localhost:3000/api/v1/courses -d '{...}'

# Con token del login → pasa la autenticación
curl -X POST http://localhost:3000/api/v1/courses \
  -H "Authorization: Bearer eyJhbGciOi..." \
  -d '{...}'
```

> 🧑‍🏫 **Profesor:** error típico a anticipar: alguien copia el token con comillas incluidas desde la respuesta JSON del login, o le falta el prefijo `Bearer `. Ten el mensaje de error `401 Missing or malformed token` como pista rápida para depurar en vivo — es intencionadamente descriptivo para este propósito docente (en producción real, a veces se prefiere no dar tanto detalle, se retoma en sesión 5).

---

## 7. Autorización: RBAC y ownership (30 min)

### 7.1 RBAC (Role-Based Access Control): middleware `requireRole`

```ts
// src/middlewares/require-role.ts
import { Request, Response, NextFunction } from 'express';
import { AuthPayload } from './require-auth';

export function requireRole(...roles: AuthPayload['role'][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}
```

```ts
coursesRouter.post(
  '/',
  requireAuth,
  requireRole('INSTRUCTOR', 'ADMIN'),
  validateBody(createCourseSchema),
  coursesController.create,
);
```

Nota el orden de los middlewares: `requireAuth` **antes** que `requireRole` — no se puede comprobar un rol sin saber antes quién es el usuario. Este orden se aplica siempre.

### 7.2 Ownership: RBAC no basta

Con solo RBAC, **cualquier** `INSTRUCTOR` podría editar o borrar el curso de **otro** instructor — tiene el rol correcto, pero no es su recurso. Esto requiere una comprobación a nivel de dato, no de rol:

```ts
// src/services/courses.service.ts
export const coursesService = {
  updateCourse: async (courseId: number, userId: number, userRole: string, data: UpdateCourseInput) => {
    const course = await coursesRepository.findById(courseId);
    if (!course) throw new NotFoundError('Course');

    const isOwner = course.instructorId === userId;
    const isAdmin = userRole === 'ADMIN';

    if (!isOwner && !isAdmin) {
      throw new AppError(403, 'You do not own this course');
    }

    return coursesRepository.update(courseId, data);
  },
};
```

> 🧑‍🏫 **Profesor:** este es el segundo punto pedagógico central de la sesión (el primero fue hashing+salt). Insiste en la distinción: **RBAC responde "¿qué tipo de usuario eres?"**, **ownership responde "¿es este recurso tuyo?"**. Un fallo de ownership (permitir editar recursos ajenos) es una de las vulnerabilidades más comunes en APIs reales — tiene nombre propio en el OWASP API Top 10 (**Broken Object Level Authorization**, BOLA) y se retoma explícitamente el martes.

---

## 8. Refresh tokens, almacenamiento del token y OAuth2 (15 min, conceptual)

> 🧑‍🏫 **Profesor:** por tiempo, esta sección es **conceptual con código de referencia**, no se implementa en vivo hoy. Si el grupo va sobrado de tiempo, se puede esbozar el refresh token; si no, queda anotado para que lo exploren por su cuenta o se retome brevemente el martes.

### 8.1 Por qué access tokens de vida corta

Nuestro token dura 15 minutos. Si se roba, la ventana de abuso es pequeña. Pero eso obligaría al usuario a hacer login cada 15 minutos... salvo que añadamos un **refresh token**:

- **Access token**: vida corta (minutos), va en cada request, contiene los claims de autorización.
- **Refresh token**: vida larga (días), se guarda de forma más protegida, solo se usa para pedir un access token nuevo sin volver a meter la contraseña.

```ts
// Esquema conceptual, no se implementa hoy
POST /api/v1/auth/refresh
Body: { refreshToken: "..." }
→ Verifica el refresh token contra la DB (para poder revocarlo si hace falta)
→ Emite un nuevo access token
```

### 8.2 ¿Dónde se guarda el token en el cliente?

| Opción | Riesgo principal |
|---|---|
| `localStorage` | Vulnerable a robo vía XSS (cualquier script en la página puede leerlo) |
| Cookie `httpOnly` | JS no puede leerla (mitiga XSS), pero abre la puerta a CSRF si no se configura bien (`SameSite`) |

> 🧑‍🏫 **Profesor:** no cierres esto con una respuesta definitiva — es honestamente un trade-off según el tipo de aplicación. Anuncia explícitamente: *"esto lo retomamos el martes con OWASP, cuando hablemos de XSS y CSRF en profundidad — hoy solo necesitáis saber que la elección de dónde guardar el token no es neutra"*.

### 8.3 OAuth2 (mención)

Cuando decís "Iniciar sesión con Google/GitHub", eso es **OAuth2** (concretamente el flujo *Authorization Code*): delegáis la autenticación a un proveedor externo en vez de gestionar contraseñas vosotros mismos. Es un protocolo distinto y más complejo que lo de hoy — lo mencionamos para que sepan ubicarlo, no lo implementamos en este bloque.

---

## 9. Práctica guiada (20 min)

**Enunciado para el alumno:**

1. Implementar `POST /api/v1/auth/register` y `POST /api/v1/auth/login` tal como se ha visto.
2. Proteger con `requireAuth` los endpoints `POST`, `PATCH` y `DELETE` de `/courses`.
3. Añadir `requireRole('INSTRUCTOR', 'ADMIN')` a `POST /courses`.
4. Implementar la comprobación de **ownership** en `updateCourse` y `deleteCourse` (solo el instructor dueño o un `ADMIN`).
5. Probar los 3 escenarios siguientes con `curl`/Postman y confirmar el código de estado:
   - Crear un curso sin token → `401`.
   - Crear un curso con token de un `STUDENT` → `403`.
   - Editar el curso de otro instructor con token de `INSTRUCTOR` válido pero no dueño → `403`.

**Criterio de "hecho":** los 3 escenarios de prueba devuelven exactamente los códigos indicados.

> 🧑‍🏫 **Profesor:** el escenario 3 es el que más gente se salta por falta de tiempo — insiste en que lo prueben, es la comprobación de ownership, el punto pedagógico más importante de hoy. Si van muy justos, sacrifica antes el punto de refresh tokens (que ya es conceptual) que este.

---

## 10. Cierre y adelanto de la sesión 5 (10 min)

Resumen pedido a los alumnos:

- Por qué bcrypt y no SHA-256 a secas para contraseñas.
- Por qué el payload de un JWT no es un lugar seguro para datos sensibles.
- Diferencia entre RBAC y ownership, con un ejemplo propio.

**Adelanto sesión 5 (1 dic):** hoy hemos tocado de pasada varios temas de seguridad (user enumeration, XSS/CSRF, BOLA) sin profundizar — mañana los formalizamos dentro del **OWASP API Security Top 10** y añadimos hardening general (Helmet, CORS, rate limiting) para dejar la API lista para un entorno real.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo de referencia con auth completo (register/login, middlewares, ownership) resuelto
- [ ] Ejemplo de JWT ya generado para pegar en jwt.io en la demo en vivo (sección 4)
- [ ] Usuarios de prueba con distintos roles ya sembrados (`STUDENT`, `INSTRUCTOR` x2 distintos, `ADMIN`) para poder probar ownership rápido en clase
- [ ] Colección de Postman/curl con los 3 escenarios de la práctica (sección 9) preparada
- [ ] `.env.example` actualizado con `JWT_SECRET` para repartir (sin el valor real, claro)
