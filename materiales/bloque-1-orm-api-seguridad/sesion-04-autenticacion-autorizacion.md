# Sesión 4 — Autenticación y autorización

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Lunes 30 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Express 5, Prisma 7, Zod 4, argon2 (Argon2id), jsonwebtoken
**Continúa de:** [Sesión 3 — Diseño de APIs REST con Express](./sesion-03-diseno-apis-rest.md)
**Repo:** `academia-api`, rama `s4-start` (si te quedaste atrás el jueves: `git checkout s4-start`)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Explicar la diferencia entre autenticación y autorización.
2. Hashear y verificar contraseñas correctamente con Argon2id (y saber por qué bcrypt queda para sistemas legados).
3. Emitir y verificar JWT fijando el algoritmo, y explicar qué información es seguro poner en el payload.
4. Proteger rutas con un middleware de autenticación — y auditar uno generado por IA.
5. Implementar autorización por roles (RBAC) y por propiedad del recurso (ownership).

El jueves dejamos la API de AcademIA completamente abierta. Hoy la cerramos: solo usuarios autenticados pueden hacer ciertas acciones, y solo con el rol/propiedad adecuados.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque | Formato |
|---|---|---|---|
| 15:30–15:40 | 10 min | Repaso sesión 3: "la API está abierta" + punto de partida | Conversación |
| 15:40–15:55 | 15 min | Autenticación vs autorización | Exposición |
| 15:55–16:20 | 25 min | Hashing de contraseñas con Argon2id + seed con hashes | Exposición + **live-coding** |
| 16:20–16:35 | 15 min | ☕ Descanso | |
| 16:35–16:55 | 20 min | JWT: estructura, firma y `config.ts` | Demo jwt.io + **live-coding** |
| 16:55–17:25 | 30 min | Endpoints de registro y login | **Live-coding** |
| 17:25–17:55 | 30 min | Middleware de autenticación: auditar un `requireAuth` generado por IA | Ejercicio por parejas |
| 17:55–18:05 | 10 min | ☕ Descanso | |
| 18:05–18:30 | 25 min | Autorización: RBAC (`requireRole`) y concepto de ownership | **Live-coding** + exposición |
| 18:30–18:45 | 15 min | Refresh tokens, dónde guardar el token, OAuth2 (mención) | Conceptual |
| 18:45–19:20 | 35 min | Práctica: ownership + verificación con `checks/s4.sh` | Práctica |
| 19:20–19:30 | 10 min | Cierre, solución de referencia y adelanto sesión 5 | |

---

## 1. Repaso sesión 3 (10 min)

> 🧑‍🏫 **Profesor:** retoma literalmente la pregunta con la que cerraste el jueves: *"¿qué pasaría si publico esta API tal cual está en internet ahora mismo?"* Deja que enumeren ellos los problemas: cualquiera crea cursos a nombre de cualquier instructor (el `instructorId` viene en el body), cualquiera inscribe a cualquier alumno (el `userId` también), cualquiera borra cualquier cosa, no hay forma de saber "quién" hace una petición. Esa lista es literalmente el temario de hoy.

**Punto de partida común:** todos en `s4-start` con la base de datos levantada.

```bash
git checkout s4-start
npm install
docker compose up -d
```

---

## 2. Autenticación vs autorización (15 min)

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
1. Registro:  POST /api/v1/auth/register  → guarda el usuario con contraseña hasheada
2. Login:     POST /api/v1/auth/login     → verifica contraseña, devuelve un JWT
3. Petición:  GET/POST/... con header "Authorization: Bearer <token>"
4. requireAuth verifica el token → identifica al usuario (autenticación)
5. requireRole / ownership       → decide si puede hacer esa acción (autorización)
```

---

## 3. Hashing de contraseñas con Argon2id (25 min)

### 3.1 Por qué nunca se guarda una contraseña en texto plano

Si la base de datos se filtra (y pasa, incluso a empresas grandes), toda contraseña en texto plano queda expuesta directamente — y como mucha gente reutiliza contraseñas entre servicios, el impacto se propaga fuera de vuestra app.

### 3.2 Por qué tampoco vale un hash "normal" (SHA-256, MD5...)

Un hash criptográfico genérico como SHA-256 es **rápido a propósito** (para verificar integridad de archivos, por ejemplo). Rápido es justo lo que NO quieres para contraseñas: permite a un atacante probar miles de millones de combinaciones por segundo contra hashes filtrados (fuerza bruta y diccionario).

Los algoritmos de hashing de contraseñas están diseñados para ser **deliberadamente lentos** y configurables en coste. La recomendación actual de OWASP (*Password Storage Cheat Sheet*) es:

| Algoritmo | Cuándo |
|---|---|
| **Argon2id** | Primera opción. Además de lento, es *memory-hard*: exige memoria, lo que encarece mucho los ataques con GPU |
| **bcrypt** | Solo en sistemas legados que ya lo usan. Coste ≥ 10 y ojo: **ignora todo lo que pase de 72 bytes** de contraseña |

> 🧑‍🏫 **Profesor:** buen momento para una demo mental rápida: *"SHA-256 puede calcular miles de millones de hashes por segundo en una GPU. Un hash de contraseñas bien configurado, unos pocos cientos por segundo."* La diferencia de escala es lo que hace memorable el concepto, no la definición formal. Si alguien viene de tutoriales con bcrypt: no está "mal", está "legado" — lo veréis en muchos proyectos existentes y no hay que migrarlo de un día para otro.

### 3.3 Salt: por qué dos contraseñas iguales no dan el mismo hash

Argon2 (igual que bcrypt) genera automáticamente un **salt** aleatorio distinto por cada hash y lo incrusta en el propio resultado. Así dos usuarios con la misma contraseña ("123456", por desgracia frecuente) tienen hashes distintos en la base de datos. Y es el salt lo que **inutiliza las tablas precalculadas** (rainbow tables): el atacante tendría que precalcular una tabla por cada salt, es decir, atacar cada hash por separado.

### 3.4 Implementación (live-coding)

```bash
npm install argon2
```

> 🧑‍🏫 **Profesor:** con npm 11 puede aparecer un aviso de que se ha bloqueado el *install script* de `argon2`. No pasa nada: el paquete (0.45) trae binarios precompilados para macOS, Linux y Windows y funciona igual. Compruébalo antes de clase en tu máquina.

```ts
// src/services/password.ts
import argon2 from 'argon2';

// Argon2id es la recomendación actual de OWASP (bcrypt queda para sistemas legados).
// argon2.hash usa argon2id por defecto y genera la sal automáticamente.
export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });

export const verifyPassword = (plain: string, hash: string) => argon2.verify(hash, plain);
```

**Nunca comparéis con `===`** el hash de la contraseña recibida con el guardado: ni funcionaría (cada hash lleva su propio salt, así que dos hashes de la misma contraseña son distintos) ni es seguro. `argon2.verify` extrae el salt y los parámetros del hash guardado, recalcula y compara en tiempo constante. Nunca comparéis hashes o tokens sensibles con `===` a mano.

**El seed tenía contraseñas de mentira** (`hashed-password-placeholder`): con eso no se puede hacer login nunca. Lo actualizamos para que guarde hashes reales y añadimos los usuarios que necesitamos para probar roles y ownership:

```ts
// src/seed-manual.ts (fragmento)
import { prisma } from './db.js';
import { hashPassword } from './services/password.js';

// Sesión 4: contraseñas hasheadas de verdad. Todos los usuarios de prueba
// usan la misma para poder hacer login en clase.
export const SEED_PASSWORD = 'Passw0rd!';
const passwordHash = await hashPassword(SEED_PASSWORD);

async function upsertUser(email: string, name: string, role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN') {
  return prisma.user.upsert({
    where: { email },
    update: { password: passwordHash, role }, // re-ejecutar el seed actualiza los hashes antiguos
    create: { email, name, password: passwordHash, role },
  });
}

async function main() {
  const marta = await upsertUser('marta@academia.dev', 'Marta', 'INSTRUCTOR');
  await upsertUser('pablo@academia.dev', 'Pablo', 'INSTRUCTOR'); // segundo instructor: para probar ownership
  await upsertUser('admin@academia.dev', 'Admin', 'ADMIN');
  // ...luis@, sara@, omar@ (STUDENT), categorías, cursos de Marta e inscripciones como en la sesión 2
}
```

```bash
npm run seed
```

**Usuarios de prueba** (todos con contraseña `Passw0rd!`):

| Email | Rol |
|---|---|
| `marta@academia.dev`, `pablo@academia.dev` | `INSTRUCTOR` (los cursos del seed son de Marta) |
| `luis@academia.dev`, `sara@academia.dev`, `omar@academia.dev` | `STUDENT` |
| `admin@academia.dev` | `ADMIN` |

> 🧑‍🏫 **Profesor:** el `update` del upsert es importante: sin él, re-ejecutar el seed sobre una base de datos de la sesión 2 dejaría los placeholders y el login seguiría fallando. Si alguien tiene "Invalid credentials" con los usuarios del seed, casi siempre es que no ha vuelto a ejecutar `npm run seed`.

---

## 4. JWT: estructura, firma y configuración (20 min)

Un **JWT (JSON Web Token)** tiene 3 partes separadas por puntos, cada una en Base64URL:

```
eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiIsInJvbGUiOiJTVFVERU5UIn0.4f2a1c...
└──── header ────┘ └──────────── payload ───────────┘ └── signature ──┘
```

- **Header**: algoritmo de firma (`HS256` en nuestro caso).
- **Payload (claims)**: los datos — en nuestro caso `{ sub: "42", role: "STUDENT", iat: ..., exp: ... }`. Ojo: `sub` es un **string** por estándar (RFC 7519), aunque nuestro id sea un número.
- **Signature**: firma criptográfica del header+payload con una clave secreta del servidor. Es lo que garantiza que el token no se ha modificado.

### ⚠️ El malentendido más peligroso y más común: JWT no es secreto

**El payload NO está cifrado, solo codificado en Base64URL.** Cualquiera puede copiar un JWT y decodificar el payload en [jwt.io](https://jwt.io) o con `atob()` sin conocer la clave secreta. La firma garantiza **integridad** (que no se ha alterado), **no confidencialidad**.

> 🧑‍🏫 **Profesor:** esto merece una demo en vivo obligatoria. Pega el JWT preparado en jwt.io delante de la clase y muestra cómo se lee el payload sin ningún secreto. Pregunta después: *"¿podéis meter la contraseña del usuario en el payload del JWT?"* → NO, rotundamente, y que expliquen por qué con sus palabras.

**Regla práctica:** en el payload solo van datos no sensibles y necesarios para autorizar (`sub`, `role`), nunca contraseñas, ni datos personales sensibles, ni secretos de negocio.

**Efecto secundario de meter el rol en el token:** si un admin cambia el rol de un usuario, el token antiguo sigue diciendo el rol viejo **hasta que caduque** (15 min en nuestro caso). Es parte del precio de no consultar la base de datos en cada request.

### Firma simétrica vs asimétrica (mención breve)

- **HS256** (simétrica): una sola clave secreta firma y verifica. Válido cuando el mismo servicio que emite el token también lo verifica — nuestro caso hoy.
- **RS256** (asimétrica): clave privada firma, clave pública verifica. Se usa cuando varios microservicios necesitan verificar tokens sin tener la capacidad de emitirlos (solo el servicio de auth tiene la privada).

**Fijad siempre el algoritmo**, al firmar y al verificar. Si el servidor acepta "el algoritmo que diga el header", un atacante puede mandar un token con `alg: none` (sin firma) o jugar con la confusión entre algoritmos.

> 🧑‍🏫 **Profesor:** con que sepan que existe la alternativa asimétrica y cuándo tendría sentido (arquitectura de microservicios) es suficiente — no se implementa hoy. Lo de fijar el algoritmo sí: vuelve a salir en el ejercicio de IA y `checks/s4.sh` lo prueba con un token `alg: none`.

### 4.1 La clave secreta va en variables de entorno, y se valida al arrancar (live-coding)

```bash
# Genera uno propio (el comando está también en .env.example)
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

```
# .env
DATABASE_URL="postgresql://academia:academia@localhost:5432/academia"
JWT_SECRET="<pega aquí el valor generado>"
```

En vez de leer `process.env.JWT_SECRET!` por todo el código (el `!` solo calla a TypeScript, no comprueba nada), centralizamos la configuración y la validamos con Zod **al arrancar**:

```ts
// src/config.ts
import 'dotenv/config';
import { z } from 'zod';

// Si falta una variable o es insegura, la app no arranca (mejor que un 500 a medianoche).
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export const config = envSchema.parse(process.env);
```

`dotenv` se carga ahora aquí; `src/db.ts` deja de importar `dotenv/config` y usa `config.DATABASE_URL`.

> 🧑‍🏫 **Profesor:** conecta con la sesión 1 — ya insistimos en que `.env` va en `.gitignore` desde el primer commit. Este es el motivo por el que importaba: si el `JWT_SECRET` se filtra en un repo público, cualquiera puede **firmar tokens válidos suplantando a cualquier usuario**, incluido un `ADMIN`. Es de los secretos más críticos de toda la aplicación. Demo rápida: borra `JWT_SECRET` del `.env`, arranca, y enseña que la app se niega a arrancar con un mensaje claro. El valor de ejemplo de `.env.example` (`CAMBIA-ESTO`) es corto a propósito: con él la app **tampoco arranca**, así que nadie se queda con un secreto público copiado del ejemplo. Que cada uno genere el suyo con el comando del propio fichero.

---

## 5. Endpoints de registro y login (30 min, live-coding)

```bash
npm install jsonwebtoken
npm install -D @types/jsonwebtoken
```

```ts
// src/schemas/auth.schema.ts
import { z } from 'zod';

const email = z.email().trim().toLowerCase(); // "Ana@X.com " y "ana@x.com" son el mismo usuario

export const registerSchema = z.object({
  email,
  password: z.string().min(8).max(128), // tope para no hashear megas de texto
  name: z.string().min(2).max(80),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
```

(Zod 4: `z.email()` sustituye al antiguo `z.string().email()`, que está deprecado.)

```ts
// src/services/auth.service.ts
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { ConflictError, UnauthorizedError } from '../errors/app-error.js';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema.js';
import { hashPassword, verifyPassword } from './password.js';

const ACCESS_TOKEN_TTL = '15m';

// Hash de una contraseña que nadie tiene. Si el email no existe verificamos
// contra él igualmente, para que login tarde lo mismo exista o no el usuario
// (si no, el tiempo de respuesta delata qué emails están registrados).
const DUMMY_HASH = await hashPassword('dummy-password-for-timing');

export const authService = {
  register: async (input: RegisterInput) => {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    // ⚠ Esto SÍ revela si un email está registrado. Es un trade-off de UX:
    // se mitiga con rate limiting (sesión 5) o verificando el email por correo.
    if (existing) throw new ConflictError('Email already registered');

    return prisma.user.create({
      data: { email: input.email, name: input.name, password: await hashPassword(input.password), role: 'STUDENT' },
      select: { id: true, email: true, name: true, role: true, createdAt: true }, // nunca el hash
    });
  },

  login: async (input: LoginInput) => {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const valid = await verifyPassword(input.password, user?.password ?? DUMMY_HASH);
    if (!user || !valid) throw new UnauthorizedError('Invalid credentials');

    const token = jwt.sign(
      { sub: String(user.id), role: user.role }, // sub es string por estándar (RFC 7519)
      config.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_TTL },
    );
    return { token };
  },
};
```

> 🧑‍🏫 **Profesor:** cuatro detalles con intención pedagógica, remárcalos en voz alta:
> 1. **Login** devuelve el **mismo** `401 Invalid credentials` tanto si el email no existe como si la contraseña es incorrecta. Pregunta *"¿por qué no decir 'ese email no existe' para ayudar al usuario?"* → porque permite a un atacante enumerar qué emails están registrados (**user enumeration**).
> 2. Pero el mensaje no basta: si el email no existe y no hashea nada, la respuesta llega en 1 ms en vez de en 50 ms, y **el tiempo** delata el email. Por eso verificamos contra `DUMMY_HASH`. `checks/s4.sh` mide los dos tiempos.
> 3. **Register no hace lo mismo**, y hay que ser honestos: devuelve `409` si el email ya existe, así que sí permite enumerar. Es un trade-off de UX consciente; se mitiga con rate limiting (sesión 5) o con verificación por correo ("si el email es válido, te hemos enviado un enlace"). Se retoma en la sesión 5 dentro del OWASP Top 10.
> 4. El `select` explícito evita devolver el hash: es más robusto que hacer destructuring después, porque el hash nunca sale de la base de datos.

**Controlador y rutas** (Express 5: si un handler `async` lanza, el error llega solo al `errorHandler` — no hace falta `try/catch` ni `asyncHandler`; eso era necesario en Express 4):

```ts
// src/controllers/auth.controller.ts
import type { Request, Response } from 'express';
import { authService } from '../services/auth.service.js';

export const authController = {
  register: async (req: Request, res: Response) => {
    res.status(201).json(await authService.register(req.body));
  },
  login: async (req: Request, res: Response) => {
    res.status(200).json(await authService.login(req.body));
  },
};
```

```ts
// src/routes/auth.routes.ts
import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validateBody } from '../middlewares/validate.js';
import { loginSchema, registerSchema } from '../schemas/auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), authController.register);
authRouter.post('/login', validateBody(loginSchema), authController.login);
```

Y montarlo en `app.ts` (si no, las rutas no existen y todo da 404):

```ts
// src/app.ts (fragmento)
import { authRouter } from './routes/auth.routes.js';

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/courses', coursesRouter);
app.use('/api/v1/users', usersRouter);

app.use(errorHandler); // siempre el último
```

Probar:

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"marta@academia.dev","password":"Passw0rd!"}'
# → {"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."}
```

> 🧑‍🏫 **Profesor:** sin `-H "Content-Type: application/json"`, `express.json()` no parsea el body y la validación devuelve `400`. Es el error número uno al probar con `curl`; dilo antes de que pase.

---

## 6. Middleware de autenticación: auditar código generado por IA (30 min)

Hoy no escribimos `requireAuth` desde cero: os damos uno que ha generado un asistente de IA (`s4-require-auth.ia.ts`, en el canal de la clase) con el prompt *"Middleware de Express que compruebe el JWT del header Authorization y deje el usuario en req.user. Que no rompa si algo falla."*

**Tarea, por parejas:** audítalo como si fuera una pull request de un compañero. Para cada fallo: **qué permite a un atacante** y cómo lo arreglas. Después escribid la versión corregida en `src/middlewares/require-auth.ts`.

```ts
// s4-require-auth.ia.ts (extracto)
const SECRET = process.env.JWT_SECRET || 'secret';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });

    const payload = jwt.decode(token) as { sub: string; role: string };
    (req as any).user = {
      id: payload.sub,
      role: req.headers['x-user-role'] ?? payload.role,
    };
    next();
  } catch (err) {
    console.error(err);
    next(); // no bloqueamos al usuario por un error inesperado
  }
}

export function signToken(user: { id: number; role: string }) {
  return jwt.sign({ sub: user.id, role: user.role, password: undefined }, SECRET);
}
```

> 🧑‍🏫 **Profesor:** dinámica de la clave (`ia-review/CLAVE-PROFESOR.md`, S4): **12 min** auditoría por parejas → **13 min** corregir → **5 min** puesta en común proyectando la versión de referencia de abajo. Los 8 fallos esperados: (1) `jwt.decode` no comprueba la firma → cualquiera fabrica un token `ADMIN`; (2) `x-user-role` → escalada de privilegios con una cabecera; (3) `catch { next() }` es *fail-open*, debe ser *fail-closed* (401); (4) `|| 'secret'` → secreto público si falta la variable, debe fallar al arrancar (`config.ts`); (5) sin `algorithms` ni `algorithm`; (6) sin `expiresIn`, el token vale para siempre; (7) `sub: user.id` numérico; (8) `(req as any).user` sin validar el payload. Si una pareja encuentra 5 o más, va bien. Cierre: *"La IA no es el problema; el problema es aceptar código que no sabes revisar. Hoy habéis revisado."*

**Versión de referencia:**

```ts
// src/middlewares/require-auth.ts
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { UnauthorizedError } from '../errors/app-error.js';

// El payload se valida en runtime: un cast `as AuthPayload` no comprueba nada.
const authPayloadSchema = z.object({
  sub: z.string(),
  role: z.enum(['STUDENT', 'INSTRUCTOR', 'ADMIN']),
});

export type AuthPayload = z.infer<typeof authPayloadSchema>;

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new UnauthorizedError('Missing or malformed token');

  try {
    // algorithms fijado: no aceptamos tokens firmados con otro algoritmo
    const decoded = jwt.verify(header.slice('Bearer '.length), config.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = authPayloadSchema.parse(decoded);
  } catch {
    throw new UnauthorizedError('Invalid or expired token'); // sin detalles: no ayudamos al atacante
  }
  next();
}

// El id del usuario autenticado como número (sub viaja como string en el JWT)
export const currentUserId = (req: Request) => Number(req.user!.sub);
```

Fijaos en tres cosas:

- **Lanza** `UnauthorizedError` en vez de responder a mano: Express 5 lleva el error al `errorHandler` y la respuesta tiene el mismo formato que el resto de errores de la API.
- **Fail-closed:** cualquier cosa rara (firma mala, caducado, `alg: none`, payload con forma inesperada) acaba en `401`.
- **`currentUserId(req)`** convierte `sub` a número en un solo sitio. Comparar `"42" === 42` da `false` sin ningún error: así es como se rompe un ownership en silencio.

Si tu versión corregida difiere, alinéala con esta: la práctica y `checks/s4.sh` cuentan con ella.

> 🧑‍🏫 **Profesor:** error típico al probar: alguien copia el token con comillas incluidas desde la respuesta JSON del login, o le falta el prefijo `Bearer `. El mensaje `Missing or malformed token` sirve de pista rápida para depurar; el de token inválido, en cambio, es deliberadamente genérico.

---

## 7. Autorización: RBAC y ownership (25 min)

### 7.1 RBAC (Role-Based Access Control): middleware `requireRole` (live-coding)

```ts
// src/middlewares/require-role.ts
import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import type { AuthPayload } from './require-auth.js';

// Siempre DESPUÉS de requireAuth: no se puede comprobar un rol sin saber quién eres.
export const requireRole = (...roles: AuthPayload['role'][]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new UnauthorizedError(); // 401: no sabemos quién eres
    if (!roles.includes(req.user.role)) throw new ForbiddenError('Insufficient permissions'); // 403: sabemos quién eres y no puedes
    next();
  };
```

```ts
// src/routes/courses.routes.ts (fragmento)
// Lectura pública
coursesRouter.get('/', coursesController.list);
coursesRouter.get('/:id', coursesController.get);

// Escritura: autenticación → rol → validación → controlador (el ownership, en el servicio)
coursesRouter.post('/', requireAuth, requireRole('INSTRUCTOR', 'ADMIN'), validateBody(createCourseSchema), coursesController.create);
coursesRouter.patch('/:id', requireAuth, requireRole('INSTRUCTOR', 'ADMIN'), validateBody(updateCourseSchema), coursesController.update);
coursesRouter.delete('/:id', requireAuth, requireRole('INSTRUCTOR', 'ADMIN'), coursesController.remove);

coursesRouter.post('/:id/enrollments', requireAuth, requireRole('STUDENT'), enrollmentsController.create);
```

Nota el orden de los middlewares: `requireAuth` **antes** que `requireRole` — no se puede comprobar un rol sin saber antes quién es el usuario. Si alguien se olvida de `requireAuth`, `requireRole` responde `401`, no `403`: no sabemos quién eres, así que no podemos decir que "no tienes permiso".

```bash
# Sin token → 401
curl -X POST http://localhost:3000/api/v1/courses \
  -H "Content-Type: application/json" \
  -d '{"title":"Sin token","price":10}'

# Con token de un STUDENT (luis@) → 403
curl -X POST http://localhost:3000/api/v1/courses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN_LUIS" \
  -d '{"title":"Alumno","price":10}'
```

### 7.2 Ownership: RBAC no basta (exposición)

Con solo RBAC, **cualquier** `INSTRUCTOR` podría editar o borrar el curso de **otro** instructor — tiene el rol correcto, pero no es su recurso. Esto requiere una comprobación a nivel de dato, no de rol, y va en el **servicio** (es una regla de negocio, y es el sitio donde ya cargamos el curso).

Y hay un agujero previo: si `instructorId` sigue viniendo en el body, cualquier instructor crea cursos a nombre de otro. **Quién eres lo dice el token, nunca el body.** Lo mismo con las inscripciones: el alumno que se inscribe es el autenticado, no un `userId` que mande el cliente.

El controlador pasa al servicio un `Actor` (lo justo para decidir permisos):

```ts
// src/controllers/courses.controller.ts (fragmento)
const actorOf = (req: Request): Actor => ({ id: currentUserId(req), role: req.user!.role });

  update: async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    res.status(200).json(await coursesService.updateCourse(id, actorOf(req), req.body));
  },
```

Lo que tiene que pasar en el servicio, para `updateCourse` **y** `deleteCourse`:

1. Cargar el curso → si no existe, `404`.
2. ¿Es el dueño (`course.instructorId === actor.id`) o es `ADMIN`? → si no, `403`.
3. Solo entonces, actualizar o borrar.

Eso es lo que implementáis en la práctica.

> 🧑‍🏫 **Profesor:** este es el segundo punto pedagógico central de la sesión (el primero fue hashing+salt). Insiste en la distinción: **RBAC responde "¿qué tipo de usuario eres?"**, **ownership responde "¿es este recurso tuyo?"**. Un fallo de ownership (permitir editar recursos ajenos) es una de las vulnerabilidades más comunes en APIs reales — tiene nombre propio en el OWASP API Top 10 (**Broken Object Level Authorization**, BOLA, la número 1) y se retoma explícitamente el martes. No proyectes todavía `getOwnedCourse`: se enseña en el cierre, después de la práctica.

---

## 8. Refresh tokens, almacenamiento del token y OAuth2 (15 min, conceptual)

> 🧑‍🏫 **Profesor:** esta sección es **conceptual**, no se implementa en este bloque. Si vas justo de tiempo, recorta aquí antes que en la práctica.

### 8.1 Por qué access tokens de vida corta

Nuestro token dura 15 minutos. Si se roba, la ventana de abuso es pequeña (y un cambio de rol tarda como mucho eso en notarse). Pero eso obligaría al usuario a hacer login cada 15 minutos... salvo que añadamos un **refresh token**:

- **Access token**: vida corta (minutos), va en cada request en el header `Authorization`, contiene los claims de autorización.
- **Refresh token**: vida larga (días), solo sirve para pedir un access token nuevo sin volver a meter la contraseña. Por eso se protege más:
  - Viaja en una **cookie `httpOnly`** (`Secure`, `SameSite`), restringida a la ruta de refresh — JS no puede leerla.
  - Se guarda **hasheado** en la base de datos, para poder revocarlo (logout, robo) sin que una filtración de la DB los exponga.
  - Se **rota**: cada uso emite un refresh token nuevo e invalida el anterior. Si alguien reutiliza uno ya usado, es señal de robo y se revoca la familia entera.

```
// Esquema conceptual, no se implementa en este bloque
POST /api/v1/auth/refresh        (cookie httpOnly: refreshToken=...)
→ Busca el hash del refresh token en la DB y comprueba que no está revocado ni caducado
→ Lo invalida y emite uno nuevo (rotación) en la cookie
→ Devuelve un access token nuevo en el body
```

### 8.2 ¿Dónde se guarda el token en el cliente?

| Opción | Riesgo principal |
|---|---|
| `localStorage` | Cualquier script de la página puede leerlo: un XSS se lleva el token |
| Cookie `httpOnly` + `Secure` + `SameSite` | JS no puede leerla (mitiga el robo por XSS); al enviarse sola, hay que pensar en CSRF — `SameSite` lo mitiga en gran parte |

OWASP se inclina por la **cookie `httpOnly` + `SameSite`** frente a `localStorage`. Ninguna opción arregla un XSS (el script puede seguir haciendo peticiones en nombre del usuario), pero la cookie evita que el token salga de la página.

> 🧑‍🏫 **Profesor:** no lo vendas como "problema resuelto", pero sí deja clara la preferencia. Anuncia explícitamente: *"el martes dedicamos un rato a cookie `httpOnly`/`SameSite` frente a `localStorage` y vemos qué es CSRF en un par de minutos — hoy solo necesitáis saber que la elección de dónde guardar el token no es neutra"*.

### 8.3 OAuth2 (mención)

Cuando decís "Iniciar sesión con Google/GitHub", eso es **OAuth2** (concretamente el flujo *Authorization Code* con PKCE, normalmente con OpenID Connect encima): delegáis la autenticación a un proveedor externo en vez de gestionar contraseñas vosotros mismos. Es un protocolo distinto y más complejo que lo de hoy — lo mencionamos para que sepan ubicarlo, no lo implementamos en este bloque.

---

## 9. Práctica: ownership y verificación (35 min)

**Punto de partida:** lo hecho en clase (seed con hashes, `config.ts`, register/login, `requireAuth`, `requireRole` y rutas de `/courses` protegidas). Si algo no te funciona, compara con los fragmentos de este documento.

**Enunciado para el alumno:**

1. **`instructorId` sale del body.** Quítalo de `createCourseSchema` (y el `.omit()` de `updateCourseSchema` ya no hace falta). En `coursesController.create`, ponlo desde el usuario autenticado con `currentUserId(req)`. El tipo `CreateCourseInput` pasa a ser el del schema `& { instructorId: number }`.
2. **Ownership en el servicio.** `updateCourse(courseId, actor, data)` y `deleteCourse(courseId, actor)` solo permiten al instructor dueño o a un `ADMIN` (`404` si no existe, `403` si no es tuyo). Pista: una función privada que cargue el curso y compruebe permisos, reutilizada por las dos. Pasa el `actor` desde el controlador con `actorOf(req)`.
3. **Inscripciones del usuario autenticado.** `enrollmentsController.create` usa `currentUserId(req)` en vez de `req.body.userId`; borra `enrollment.schema.ts` y su `validateBody` en la ruta.
4. **`GET /users/:id/enrollments`**: añade `requireAuth`. Solo eso — **no** compruebes todavía que el `:id` sea el tuyo (lo dejamos abierto a propósito para la sesión 5; deja un comentario que lo diga).
5. **Verifica** con la API arrancada (`npm run dev`) y el seed recién ejecutado:

```bash
bash checks/s4.sh
```

El script registra un usuario, prueba login (incluido el tiempo con email inexistente), un token `alg: none`, que `instructorId: 999` en el body se ignora, `PATCH`/`DELETE` del curso de Marta con el token de Pablo (`403`), de Marta (`200`) y del ADMIN (`200`), e inscripción como STUDENT (`201`) e INSTRUCTOR (`403`).

**Criterio de "hecho":** `bash checks/s4.sh` termina con **`19 ok, 0 fallos`**.

> 🧑‍🏫 **Profesor:** `checks/s4.sh` no está en `s4-start`: compártelo en el canal al empezar la práctica. Los fallos más frecuentes, en orden: (a) olvidar `npm run seed` después de cambiarlo → los logins devuelven `401` y fallan casi todos los checks; (b) comparar `course.instructorId === req.user.sub` (número contra string) → el dueño recibe `403` — si alguien lo tiene, es el momento de volver a `currentUserId`; (c) ownership solo en `update` y no en `delete` → falla el último check; (d) `instructorId` sigue en el schema → el check "instructorId lo pone el servidor" falla o el POST da 400. Si van muy justos, prioriza los pasos 1 y 2: son el punto pedagógico más importante de hoy.

---

## 10. Cierre y adelanto de la sesión 5 (10 min)

**Solución de referencia del ownership** (se proyecta ahora; la rama `s4-end` se publica al terminar la sesión):

```ts
// src/services/courses.service.ts (fragmento)
// Quién hace la petición (lo justo para decidir permisos)
export type Actor = { id: number; role: AuthPayload['role'] };

async function getOwnedCourse(courseId: number, actor: Actor) {
  const course = await coursesRepository.findById(courseId);
  if (!course) throw new NotFoundError('Course');

  const isOwner = course.instructorId === actor.id;
  const isAdmin = actor.role === 'ADMIN';
  if (!isOwner && !isAdmin) throw new ForbiddenError('You do not own this course');

  return course;
}

export const coursesService = {
  // ...
  updateCourse: async (courseId: number, actor: Actor, data: UpdateCourseInput) => {
    await getOwnedCourse(courseId, actor);
    return coursesRepository.update(courseId, data);
  },

  deleteCourse: async (courseId: number, actor: Actor) => {
    await getOwnedCourse(courseId, actor);
    await coursesRepository.delete(courseId);
  },
};
```

```ts
// src/controllers/courses.controller.ts (fragmento)
  create: async (req: Request, res: Response) => {
    // El instructor es quien hace la petición, nunca lo que diga el body
    const course = await coursesService.createCourse({ ...req.body, instructorId: currentUserId(req) });
    res.status(201).json(course);
  },
```

Resumen pedido a los alumnos:

- Por qué Argon2id (o bcrypt en legado) y no SHA-256 a secas para contraseñas, y qué aporta el salt.
- Por qué el payload de un JWT no es un lugar seguro para datos sensibles, y por qué se fija el algoritmo.
- Diferencia entre RBAC y ownership, con un ejemplo propio.

**Adelanto sesión 5 (1 dic):** hoy hemos dejado varias cosas a medias a propósito — register revela emails (user enumeration), `GET /users/:id/enrollments` deja ver las inscripciones de cualquiera (BOLA), y dónde guardar el token. Mañana las formalizamos dentro del **OWASP API Security Top 10**, cerramos ese BOLA, comparamos cookie `httpOnly`/`SameSite` frente a `localStorage` (con una mención breve a CSRF) y añadimos hardening general (Helmet, CORS, rate limiting) para dejar la API lista para un entorno real.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo `academia-api` con `s4-start` publicada a los alumnos y `s4-end` preparada para publicar al cierre; `bash checks/s4.sh` en verde (19/19) contra `s4-end` en tu máquina
- [ ] `npm install argon2` probado en tu máquina con npm 11 (aviso de install script bloqueado = normal)
- [ ] `ia-review/s4-require-auth.ia.ts` listo para pegar en el canal + `CLAVE-PROFESOR.md` (S4) a mano
- [ ] `checks/s4.sh` listo para compartir en el canal al empezar la práctica
- [ ] Ejemplo de JWT ya generado para pegar en jwt.io en la demo en vivo (sección 4)
- [ ] Seed con hashes probado: `marta@`/`pablo@` (INSTRUCTOR), `luis@`/`sara@`/`omar@` (STUDENT), `admin@` (ADMIN), todos `@academia.dev` con `Passw0rd!`
- [ ] Comandos `curl` de la sección 7.1 preparados (con `-H "Content-Type: application/json"`) y tokens de Luis, Marta y Pablo a mano
- [ ] `.env.example` con `JWT_SECRET` y el comando para generarlo (sin el valor real, claro)
