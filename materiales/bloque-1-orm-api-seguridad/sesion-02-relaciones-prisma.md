# Sesión 2 — Prisma avanzado: relaciones, queries, paginación y transacciones

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Miércoles 25 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Prisma 7, PostgreSQL, Docker
**Continúa de:** [Sesión 1 — Fundamentos de ORMs + Prisma](./sesion-01-fundamentos-orm-prisma.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Modelar relaciones 1:N y N:M en Prisma, y decidir cuándo una N:M necesita un modelo explícito.
2. Escribir queries con relaciones anidadas (`include`, `select`, `_count`, nested writes con `connect`).
3. Implementar paginación offset-based y cursor-based, y explicar cuándo usar cada una.
4. Usar transacciones (`$transaction`) y entender por qué una transacción **no basta** para controlar un aforo con concurrencia.
5. Identificar el problema N+1 contando queries, y auditar código generado por IA que lo tiene.

Seguimos sobre **AcademIA**, el mismo proyecto de la sesión 1. Si alguien llega con el proyecto roto, que no lo arrastre:

```bash
git checkout s2-start      # = final de la sesión 1
npm install
npx prisma migrate dev
npx prisma generate        # Prisma 7: migrate ya NO genera el cliente
npx tsx src/seed-manual.ts
```

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:45 | 15 min | Repaso sesión 1 y estado del setup |
| 15:45–16:05 | 20 min | Relaciones en Prisma: 1:1, 1:N, N:M (teoría) |
| 16:05–16:25 | 20 min | Modelar N:M explícito: `Enrollment` |
| 16:25–16:45 | 20 min | Migración + seed idempotente |
| 16:45–17:00 | 15 min | ☕ Descanso |
| 17:00–17:40 | 40 min | Queries con relaciones: `include`, `select`, `connect`, `_count` |
| 17:40–18:00 | 20 min | Paginación: offset vs cursor |
| 18:00–18:10 | 10 min | ☕ Descanso |
| 18:10–18:50 | 40 min | Transacciones + N+1: auditar código de IA |
| 18:50–19:20 | 30 min | Práctica guiada |
| 19:20–19:30 | 10 min | Cierre y adelanto sesión 3 |

---

## 1. Repaso sesión 1 y estado del setup (15 min)

> 🧑‍🏫 **Profesor:** no lo hagas tú — pide a 2-3 personas al azar que expliquen en voz alta: *"¿qué es un ORM?"* y *"¿qué hace `prisma migrate dev`… y qué ya no hace en Prisma 7?"* (respuesta: ya no ejecuta `prisma generate`). Es la forma más rápida de detectar si alguien se quedó atrás el lunes. Quien no tenga el proyecto funcionando: `git checkout s2-start` y los comandos de arriba, ahora, no a mitad de sesión.

---

## 2. Relaciones en Prisma (20 min)

Repaso rápido de los tres tipos de relación y cómo se representan en una base de datos relacional antes de verlo en Prisma.

### 2.1 Uno a uno (1:1)

Un `User` tiene como mucho un `Profile`. La FK vive en el "lado dependiente", y lo que convierte una 1:N en una 1:1 es un `@unique` sobre esa FK (`userId Int @unique`): sin él, un `User` podría tener varios `Profile`.

> 🧑‍🏫 **Profesor:** no vamos a implementar `Profile` en AcademIA, es solo para que el concepto quede claro por contraste con 1:N. Dibújalo en la pizarra, no hace falta código.

### 2.2 Uno a muchos (1:N) — ya la vimos con `Course.instructor`

Hoy añadimos una segunda 1:N: `Category` → `Course`. En la sesión 1 `Category` existía suelta; ahora la conectamos:

```prisma
model Course {
  // ...campos de la sesión 1 (title, description, price, published, level, createdAt)
  instructorId Int
  instructor   User @relation(fields: [instructorId], references: [id])

  categoryId Int?
  category   Category? @relation(fields: [categoryId], references: [id])
}

model Category {
  id      Int      @id @default(autoincrement())
  name    String   @unique
  courses Course[]
}
```

`categoryId` es opcional (`Int?`) — un curso puede no tener categoría todavía. Es una decisión de negocio, no una limitación técnica. `courses Course[]` es el lado inverso: no crea ninguna columna, Prisma lo exige para poder navegar la relación en los dos sentidos.

### 2.3 Muchos a muchos (N:M): implícita vs explícita

Un `User` (estudiante) puede inscribirse en muchos `Course`, y un `Course` tiene muchos `User`. Prisma soporta dos formas:

- **Implícita:** pones `Course[]` en `User` y `User[]` en `Course`, y Prisma gestiona una tabla intermedia que no ves. Válida solo si la relación **no necesita datos propios**.
- **Explícita:** defines tú la tabla intermedia como modelo (`Enrollment`).

**Pregunta para lanzar a clase:** *"¿Cuándo NO nos sirve la forma implícita para inscripciones?"*

Respuesta esperada: en cuanto queremos guardar algo sobre *la inscripción en sí* — fecha, estado (activa/completada/cancelada), nota — necesitamos una tabla con campos propios. Eso obliga a la forma explícita.

> 🧑‍🏫 **Profesor:** este es el punto pedagógico central del bloque de relaciones. Asegúrate de que entienden el criterio (¿la relación necesita datos propios? → explícita), porque es transferible a Sequelize, TypeORM o cualquier ORM.

---

## 3. Modelar N:M explícito: `Enrollment` (20 min)

Añadimos al `schema.prisma`:

```prisma
model Enrollment {
  id         Int              @id @default(autoincrement())
  userId     Int
  courseId   Int
  status     EnrollmentStatus @default(ACTIVE)
  grade      Int?
  enrolledAt DateTime         @default(now())

  user   User   @relation(fields: [userId], references: [id])
  course Course @relation(fields: [courseId], references: [id])

  @@unique([userId, courseId])
}

enum EnrollmentStatus {
  ACTIVE
  COMPLETED
  CANCELLED
}
```

Y en `User` y `Course` el lado inverso, más el aforo:

```prisma
model User {
  // ...campos existentes
  coursesTaught Course[]
  enrollments   Enrollment[]
}

model Course {
  // ...campos existentes
  maxSeats Int @default(20)

  enrollments Enrollment[]
}
```

- **`@@unique([userId, courseId])`**: un mismo usuario no puede inscribirse dos veces en el mismo curso. Es una regla de negocio aplicada en la base de datos, no solo en el código.
- **`maxSeats`**: lo usaremos en §7 para controlar el aforo.
- **`grade`** es opcional (`Int?`) porque no existe hasta que el curso se completa.

> 🧑‍🏫 **Profesor:** pregunta *"¿por qué `@@unique` y no comprobarlo en el código antes de crear la fila?"* → gancho para **condición de carrera**: si dos requests llegan casi a la vez, ambos pasan la comprobación antes de que ninguno haya insertado. La constraint en DB es la única garantía real. Deja la pregunta abierta: en §7 veremos que con el aforo pasa exactamente esto, y ahí no hay constraint que nos salve.

---

## 4. Migración + seed idempotente (20 min)

```bash
npx prisma migrate dev --name add_enrollments
npx prisma generate
```

> El `generate` es obligatorio: en Prisma 7 `migrate dev` ya no regenera el cliente. Si lo olvidas, TypeScript dirá que `prisma.enrollment` no existe.

Proyectar el SQL generado (`prisma/migrations/<fecha>_add_enrollments/migration.sql`). Lo relevante:

```sql
-- CreateIndex
CREATE UNIQUE INDEX "Enrollment_userId_courseId_key" ON "Enrollment"("userId", "courseId");

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

Tres cosas que leer en voz alta:

- Son **dos FK simples**, una por columna. No hay ninguna "FK compuesta".
- `@@unique` se traduce en un **índice único** (`CREATE UNIQUE INDEX`), no en un `ALTER TABLE … UNIQUE`. El nombre `Enrollment_userId_courseId_key` es el que verás en los errores.
- `ON DELETE RESTRICT`: no se puede borrar un curso con inscripciones. Lo vamos a sufrir en el seed (y en la sesión 3, al hacer `DELETE /courses/:id`).

### El seed, ahora idempotente

`src/seed-manual.ts` se puede ejecutar tantas veces como quieras: usuarios y categorías con `upsert`, y los cursos de Marta se resetean (primero sus inscripciones, por el `RESTRICT`):

```ts
async function upsertUser(email: string, name: string, role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN') {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name, password: PLACEHOLDER, role },
  });
}

async function main() {
  const marta = await upsertUser('marta@academia.dev', 'Marta', 'INSTRUCTOR');
  const students = await Promise.all([
    upsertUser('luis@academia.dev', 'Luis', 'STUDENT'),
    upsertUser('sara@academia.dev', 'Sara', 'STUDENT'),
    upsertUser('omar@academia.dev', 'Omar', 'STUDENT'),
  ]);

  // ...categorías con upsert

  // Course no tiene campo único aparte del id: reseteamos los cursos de Marta
  await prisma.enrollment.deleteMany({ where: { course: { instructorId: marta.id } } });
  await prisma.course.deleteMany({ where: { instructorId: marta.id } });

  // ...crear 'TypeScript desde cero' (ts), 'Prisma avanzado' (prismaAdv), 'SQL para backend'

  // Inscripciones cubriendo los 3 estados (cada par usuario-curso es único)
  await prisma.enrollment.createMany({
    data: [
      { userId: students[0].id, courseId: ts.id, status: 'ACTIVE' },
      { userId: students[1].id, courseId: ts.id, status: 'COMPLETED', grade: 9 },
      { userId: students[2].id, courseId: prismaAdv.id, status: 'CANCELLED' },
    ],
  });
}
```

```bash
npx tsx src/seed-manual.ts   # Seed OK: 3 cursos, 3 inscripciones
npx tsx src/seed-manual.ts   # Seed OK: 3 cursos, 3 inscripciones (otra vez, sin errores)
```

> 🧑‍🏫 **Profesor:** que lo ejecuten dos veces seguidas: el criterio "el seed corre dos veces" es el mismo de la sesión 1. Pregunta *"¿qué pasa si quitamos el primer `deleteMany`?"* → el borrado de cursos falla por la FK `RESTRICT` (`P2003`). La demo en vivo del `@@unique` la hacemos en §5.4, donde sale de forma natural.

---

## 5. Queries con relaciones (40 min)

Todo en `src/playground/queries.ts` (`npx tsx src/playground/queries.ts`), que empieza con `import { prisma } from '../db.js';`.

### 5.1 `include` — traer relaciones completas

```ts
const withEnrollments = await prisma.course.findFirst({
  include: { enrollments: { include: { user: true } } },
});
console.log('include →', withEnrollments?.title, withEnrollments?.enrollments.map((e) => e.user.name));
```

### 5.2 `select` — traer solo lo necesario

```ts
const titles = await prisma.course.findMany({
  select: { title: true, instructor: { select: { name: true } } },
});
```

> 🧑‍🏫 **Profesor:** `include` = "todo el modelo + esta relación", `select` = "solo estos campos". Pregunta: *"¿qué viaja con `include: { user: true }`?"* → también el campo `password` del usuario. En una API eso es **excessive data exposure** (sesión 5). `select` es lo preferible cuando el payload sale hacia fuera.

### 5.3 Filtrar por campos de una relación

```ts
const inBackend = await prisma.course.findMany({ where: { category: { name: 'Backend' } } });
```

Para relaciones a-muchos existen `some`, `every` y `none` (por ejemplo, usuarios con alguna inscripción `COMPLETED`).

### 5.4 Nested write con `connect` (y la demo del `@@unique`)

`connect` relaciona con registros que **ya existen**. Omar y "SQL para backend" vienen del seed:

```ts
const omar = await prisma.user.findUniqueOrThrow({ where: { email: 'omar@academia.dev' } });
const sql = await prisma.course.findFirstOrThrow({ where: { title: 'SQL para backend' } });
const enrollment = await prisma.enrollment.upsert({
  where: { userId_courseId: { userId: omar.id, courseId: sql.id } },
  update: {},
  create: { user: { connect: { id: omar.id } }, course: { connect: { id: sql.id } } },
});
```

`userId_courseId` es la clave que Prisma genera a partir de `@@unique([userId, courseId])`: el índice único sirve también para buscar.

> 🧑‍🏫 **Profesor:** demo en vivo del `@@unique`: cambia el `upsert` por un `prisma.enrollment.create({ data: { user: { connect: … }, course: { connect: … } } })` y ejecuta el script **dos veces**. La primera inscribe; la segunda revienta con `PrismaClientKnownRequestError` **`P2002`**, y en `meta` aparece `Enrollment_userId_courseId_key` (el índice que vimos en el SQL). Vuelve a poner el `upsert` y explica que por eso el repo lo usa. Guárdate el detalle: aquí el driver adapter **sí** traduce el error de PostgreSQL a un código `P…`; en §7 veremos un caso en que no. Existe también `connectOrCreate` (relacionar si existe, crear si no), útil en formularios de alta con categoría libre; menciónalo, no hace falta demo.

### 5.5 Contar relaciones sin traerlas (`_count`)

```ts
const counts = await prisma.course.findMany({
  select: { title: true, _count: { select: { enrollments: true } } },
});
```

Para dashboards ("cuántos inscritos tiene cada curso") sin traer todas las filas de `Enrollment` y contarlas en memoria. Ojo: cuenta **todas**, también las `CANCELLED`; para el aforo (§7) contaremos solo las `ACTIVE`.

---

## 6. Paginación: offset vs cursor (20 min)

### 6.1 Offset-based (`skip` / `take`)

```ts
const page = 1, pageSize = 2;
const offsetPage = await prisma.course.findMany({
  skip: (page - 1) * pageSize,
  take: pageSize,
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
});
```

El segundo criterio (`id`) es el **desempate**: el seed crea varios cursos casi en el mismo instante; si dos tienen el mismo `createdAt`, sin desempate PostgreSQL puede devolverlos en cualquier orden y un curso aparecer en dos páginas (o en ninguna).

- **Pros:** simple, permite "ir a la página 5" directamente.
- **Contras:** si se insertan/borran filas mientras alguien pagina, ve duplicados o se salta elementos ("page drift"). Además, un `skip` grande obliga a la DB a recorrer y descartar filas.

### 6.2 Cursor-based (`cursor` / `take`)

La primera página va **sin cursor**; las siguientes, desde el último id visto:

```ts
const first = await prisma.course.findMany({ take: 2, orderBy: { id: 'asc' } });
const next = await prisma.course.findMany({
  take: 2,
  skip: 1, // saltar el propio cursor
  cursor: { id: first.at(-1)!.id },
  orderBy: { id: 'asc' },
});
console.log('cursor →', first.map((c) => c.id), '→', next.map((c) => c.id));
```

- **Pros:** estable ante inserciones/borrados concurrentes y eficiente en tablas grandes (usa el índice de la clave).
- **Contras:** no puedes "saltar a la página 5", solo avanzar desde un punto conocido.

**Regla práctica:** *scroll infinito o feeds → cursor. Paneles de administración con paginación numerada → offset suele ser aceptable si la tabla no es gigante.*

> 🧑‍🏫 **Profesor:** pregunta *"¿por qué `skip: 1`?"* → porque `cursor` es inclusivo: sin él, el último de la página anterior se repite. Se van a topar con esto en la sesión 3 al diseñar el endpoint de listado.

---

## 7. Transacciones + N+1: auditar código de IA (40 min)

Esta sección no se expone: se **descubre** auditando código "generado por un asistente de IA". El profesor comparte `s2-listado-y-aforo.ia.ts`; cada alumno lo copia en `src/playground/`.

```ts
// Prompt 1: "Lista los estudiantes con cuántas inscripciones tiene cada uno"
// Prompt 2: "Función para inscribir a un alumno respetando el aforo maxSeats"
import { prisma } from '../db.js';

export async function listStudents() {
  const students = await prisma.user.findMany({ where: { role: 'STUDENT' } });
  const result = [];
  for (const s of students) {
    const enrollments = await prisma.enrollment.findMany({ where: { userId: s.id } });
    result.push({ name: s.name, enrollments: enrollments.length });
  }
  return result;
}

export async function enrollStudent(userId: number, courseId: number) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  const count = await prisma.enrollment.count({ where: { courseId } });
  if (course && count < course.maxSeats) {
    return prisma.enrollment.create({ data: { userId, courseId } });
  }
  throw new Error('Course full');
}
```

Compila, funciona con un usuario y parece razonable. La tarea: **demostrar con números qué falla**.

### 7.1 Primer fallo: N+1 (15 min)

Contamos queries con el logging por eventos de Prisma (`src/playground/n-plus-one.ts`):

```ts
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  log: [{ emit: 'event', level: 'query' }],
});

let queries = 0;
prisma.$on('query', () => { queries++; });
```

Y medimos tres versiones del mismo listado:

```ts
await measure('❌ N+1 (query por alumno)', async () => {
  const users = await prisma.user.findMany({ where: { role: 'STUDENT' } });
  for (const u of users) {
    await prisma.enrollment.findMany({ where: { userId: u.id } });
  }
});

// include = 2 queries fijas (usuarios + inscripciones WHERE userId IN (...)), no un JOIN
await measure('✓ include', async () => {
  await prisma.user.findMany({ where: { role: 'STUDENT' }, include: { enrollments: true } });
});

await measure('✓ _count (solo el número)', async () => {
  await prisma.user.findMany({
    where: { role: 'STUDENT' },
    select: { name: true, _count: { select: { enrollments: true } } },
  });
});
```

```text
❌ N+1 (query por alumno): 4 queries
✓ include: 2 queries
✓ _count (solo el número): 1 queries
```

Con los 3 alumnos del seed: 1 + 3 = 4. Con 1.000 alumnos serían 1.001. `include` **no hace un JOIN**: lanza 2 queries fijas (alumnos, y luego inscripciones `WHERE "userId" IN (...)`), las tenga quien las tenga. Y si solo queremos el número, `_count` lo resuelve en 1.

> 🧑‍🏫 **Profesor:** demo en vivo obligatoria: `npx tsx src/playground/n-plus-one.ts`. Si alguien ha leído sobre `relationLoadStrategy: 'join'`: en Prisma 7 es una *preview feature* (`relationJoins`) y falla si no se activa en el generator; no lo enseñamos como disponible. El mensaje que importa: lo que escala con N es el bucle, no el número exacto.

### 7.2 Segundo fallo: el aforo se sobrevende (25 min)

**Reto (5 min):** crear un curso con `maxSeats: 1` e inscribir a Sara y Omar **a la vez** con `Promise.all([enrollStudent(sara.id, c.id), enrollStudent(omar.id, c.id)])`. ¿Cuántos inscritos quedan?

> 🧑‍🏫 **Profesor:** muchos verán `1 inscrito` y concluirán que funciona. Es la lección: en local, entre leer el conteo y escribir pasan microsegundos y la carrera casi nunca se ve. En producción, con latencia de red entre la app y la DB, carga y lógica de negocio entre lectura y escritura, la ventana se abre sola. Que no lo veas no significa que no exista. Por eso la demo de referencia **simula** esa ventana con `latencyMs`.

Lista de fallos que deben encontrar (puesta en común):

1. Lectura y escritura separadas, sin transacción → dos peticiones leen "0 de 1" y las dos inscriben.
2. `count({ where: { courseId } })` cuenta también las `CANCELLED`: una baja nunca libera plaza.
3. `new Error('Course full')` genérico → en la API de la sesión 3 sería un 500, no un 409.

**"Pues lo meto en una transacción."** Esta es la versión con `$transaction` interactiva (`src/services/enrollments.service.ts`):

```ts
// ❌ Versión ingenua: con el aislamiento por defecto de PostgreSQL
// (READ COMMITTED), dos inscripciones simultáneas leen el mismo conteo,
// las dos pasan el control de aforo y el curso se sobrevende.
export async function enrollStudentNaive(userId: number, courseId: number, { latencyMs = 0 }: Options = {}) {
  return prisma.$transaction(async (tx) => {
    const course = await tx.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundError('Course not found');

    const taken = await tx.enrollment.count({ where: { courseId, status: 'ACTIVE' } });
    await sleep(latencyMs);
    if (taken >= course.maxSeats) throw new ConflictError('Curso completo');

    return tx.enrollment.create({ data: { userId, courseId, status: 'ACTIVE' } });
  });
}
```

```bash
npx tsx src/playground/race.ts
```

```text
Ingenua     : inscrito | inscrito → 2 inscritos / 1 plaza
Serializable: inscrito | rechazado (Curso completo) → 1 inscritos / 1 plaza
```

(El orden de `inscrito`/`rechazado` en la segunda línea puede variar.)

**Por qué la transacción no basta:** `$transaction` da **atomicidad** (todo o nada), no te aísla de lo que hacen otras transacciones a la vez. Con READ COMMITTED, cada transacción ve lo confirmado al ejecutar cada sentencia; ninguna ha confirmado cuando la otra cuenta → las dos ven 0 → las dos inscriben. Aquí `@@unique` no ayuda: son dos alumnos distintos.

**La solución: `Serializable` + reintento.** PostgreSQL detecta que las dos transacciones se pisan, aborta una (SQLSTATE `40001`) y nosotros la repetimos; al repetirse ya ve la plaza ocupada:

```ts
export async function enrollStudent(userId: number, courseId: number, { latencyMs = 0 }: Options = {}) {
  const maxAttempts = 3;
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const course = await tx.course.findUnique({ where: { id: courseId } });
          if (!course) throw new NotFoundError('Course not found');

          // Solo cuentan las activas: una inscripción CANCELLED libera plaza
          const taken = await tx.enrollment.count({ where: { courseId, status: 'ACTIVE' } });
          await sleep(latencyMs);
          if (taken >= course.maxSeats) throw new ConflictError('Curso completo');

          return tx.enrollment.create({ data: { userId, courseId, status: 'ACTIVE' } });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (err) {
      if (isSerializationFailure(err) && attempt < maxAttempts) continue;
      throw err;
    }
  }
}
```

Imports del servicio (ESM, con `.js`):

```ts
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../db.js';
import { ConflictError, NotFoundError } from '../errors.js';
```

`ConflictError` (409) y `NotFoundError` (404) vienen de `src/errors.ts`, nuevo hoy. En la sesión 3 un middleware los traducirá a respuestas HTTP; con un `Error` genérico, la API respondería 500.

**La documentación dice `P2034`; la realidad, otra cosa.** La doc de Prisma indica que un conflicto de serialización llega como `P2034`. Con el driver adapter (`@prisma/adapter-pg`, obligatorio en Prisma 7) llega como `DriverAdapterError` con `cause.kind === 'TransactionWriteConflict'`. Un reintento que solo mire `P2034` **no reintentaría nunca**, y el segundo alumno recibiría un error raro en vez de "Curso completo". El repo cubre ambos casos:

```ts
// PostgreSQL aborta una de las transacciones serializables que se pisan
// (SQLSTATE 40001). Con @prisma/adapter-pg llega como DriverAdapterError con
// cause.kind === 'TransactionWriteConflict'; sin adapter, como P2034.
function isSerializationFailure(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) return err.code === 'P2034';
  const cause = (err as { cause?: { kind?: string } } | null)?.cause;
  return cause?.kind === 'TransactionWriteConflict';
}
```

> 🧑‍🏫 **Profesor:** este es el momento "verifica, no te fíes" del día, y conecta con el hilo de IA: el asistente (y la documentación) te darán `P2034` con total seguridad. Lo que hay que hacer es **provocar el error y hacer `console.log(err)`**. Recuerda el contraste con §5.4: el `P2002` sí llegaba traducido. Si preguntan por qué no usar `SELECT … FOR UPDATE`: es otra solución válida (bloqueo pesimista), pero Prisma no la expone sin SQL crudo; no la desarrolles hoy.

---

## 8. Práctica guiada (30 min)

**Enunciado para el alumno:**

Sobre `academia-api`, con el seed de hoy cargado. El profesor comparte en el canal `src/playground/race.ts`.

1. **Mide y arregla `listStudents`** de `s2-listado-y-aforo.ia.ts`. En un script propio con el cliente con logging por eventos de §7.1 (el `prisma` de `db.js` no cuenta queries), copia el cuerpo de `listStudents` y mídelo: debe dar **4 queries**. Reescríbelo con `_count` devolviendo lo mismo (`{ name, enrollments }`) y mídelo otra vez: **1 query**.
2. **Implementa `enrollStudent`** en `src/services/enrollments.service.ts` (junto a `enrollStudentNaive`, que race.ts también importa): `Serializable` + reintento, contando solo `ACTIVE`, y `ConflictError` / `NotFoundError` de `src/errors.ts`. Ejecuta `npx tsx src/playground/race.ts`.
3. **Comprueba que una baja libera plaza:** en un curso con `maxSeats: 1`, inscribe a Sara, pasa su inscripción a `CANCELLED` (`prisma.enrollment.update`) e inscribe a Omar. Debe entrar.

**Criterio de "hecho":**

- Tu script muestra 4 queries para la versión de la IA y 1 para la tuya.
- `race.ts` muestra `Ingenua: … → 2 inscritos / 1 plaza` y `Serializable: … rechazado (Curso completo) → 1 inscritos / 1 plaza`.
- El punto 3 inscribe a Omar sin lanzar `ConflictError`.

> 🧑‍🏫 **Profesor:** prioriza 1 y 2; el 3 es para quien acabe antes. Bloqueos típicos: (a) olvidar `npx prisma generate` tras la migración (`prisma.enrollment` "no existe"); (b) imports sin `.js` → `ERR_MODULE_NOT_FOUND`; (c) `race.ts` sin haber ejecutado el seed (no encuentra a Marta/Sara/Omar); (d) el reintento solo mira `P2034` y el segundo alumno recibe un `DriverAdapterError` en vez de "Curso completo" — exactamente la trampa de §7.2. Quien vea el (d) por sí mismo ha aprendido lo más importante del día.

---

## 9. Cierre y adelanto de la sesión 3 (10 min)

Resumen pedido a los alumnos (no lo digas tú):

- Cuándo una relación N:M necesita modelo explícito.
- Diferencia entre `include` y `select`, y cuántas queries lanza `include`.
- Por qué el `orderBy` necesita desempate, y cuándo usar cursor.
- Por qué una `$transaction` no impidió la sobreventa, y qué sí lo hizo.

**Adelanto sesión 3 (26 nov):** exponemos todo esto como una **API REST** con Express — endpoints, capas (controlador/servicio/repositorio), validación con Zod y manejo de errores centralizado. Los `ConflictError`/`NotFoundError` de hoy se convertirán en 409/404 (y `src/errors.ts` pasará a `src/errors/app-error.ts`). Punto de partida común: rama `s3-start` = final de hoy.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo `academia-api` en `s2-end` con la DB levantada: `npx prisma migrate dev`, `npx prisma generate` y seed ejecutado (dos veces, para comprobar que es idempotente)
- [ ] `npx tsx src/playground/n-plus-one.ts` probado (4 / 2 / 1 queries), con captura de respaldo
- [ ] `npx tsx src/playground/race.ts` probado (2 inscritos / 1 plaza → Curso completo, 1/1), con captura de respaldo
- [ ] Demo del `P2002` de §5.4 ensayada (`create` en vez de `upsert`, dos ejecuciones)
- [ ] `ia-review/s2-listado-y-aforo.ia.ts` y `race.ts` listos para pegar en el canal (`n-plus-one.ts` solo se proyecta: el contador lo escriben ellos)
- [ ] Ramas `s2-start` y `s3-start` publicadas para los alumnos; `s2-end` se destapa al cierre (D12)
- [ ] Enunciado de la práctica (sección 8) copiable en el canal de la clase
