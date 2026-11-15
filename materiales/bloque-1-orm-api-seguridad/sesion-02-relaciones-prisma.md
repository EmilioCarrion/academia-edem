# Sesión 2 — Prisma avanzado: relaciones, queries, paginación y transacciones

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Miércoles 25 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Prisma 7, PostgreSQL, Docker
**Continúa de:** [Sesión 1 — Fundamentos de ORMs + Prisma](./sesion-01-fundamentos-orm-prisma.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

> **Carga de la sesión**
> - **Conceptos núcleo (5):** N:M explícita con `Enrollment` · `include` / `select` / `_count` · paginación offset vs cursor · la carrera del aforo y `Serializable` · el N+1 medido.
> - **Manos en el teclado:** 115 de 240 min (**48 %**; 53 % sin contar descansos).
> - **Práctica final:** 30 min, medir y arreglar el N+1 del código de IA.
> - **Tarea para casa:** ninguna. La sesión 3 es mañana.

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Modelar una relación N:M explícita (`Enrollment`) y decidir cuándo una N:M necesita modelo propio.
2. Leer relaciones con `include`, `select` y `_count`, sabiendo qué datos trae cada uno.
3. Paginar con offset y con cursor, y elegir cuál usar.
4. Explicar por qué `$transaction` no evita que se sobrevenda un aforo, y cómo lo arregla `Serializable` + reintento.
5. Medir un N+1 contando queries y arreglarlo en código generado por IA.

---

## Tu rama y los puntos de recuperación

Trabajas en tu clon de `academia-api`, en **tu propia rama**. **Sigue en tu rama. Si los checks del inicio de la sesión fallan o vas tarde, usa la receta "Cambiar de rama".** Checks del inicio de hoy: `npm run seed` dos veces seguidas sin error y `npm run typecheck` sin errores.

El repo trae dos ramas de rescate para hoy:

- **`s2-start`** = final de la sesión 1. Para quien no pasa los checks del inicio, **al empezar**.
- **`s2-checkpoint`** = todo lo que hacemos en clase hasta la práctica, incluidos los scripts de `src/playground/` y el servicio de inscripciones. Para quien se ha quedado atrás, **antes de la demo del aforo** (§6.3).

**Cambiar de rama** (la misma receta en todas las sesiones):

```bash
git add -A && git commit -m "wip: mi trabajo"   # guarda lo tuyo (si hay algo)
git fetch origin
git switch -c mi-s2 origin/s2-start   # checkpoint: mi-s2-cp origin/s2-checkpoint
npm install
npx prisma generate
npx prisma migrate dev   # desde tu rama pedirá reset (esperado): npx prisma migrate reset y npm run seed
```

Si vienes de tu propia rama, `migrate dev` **pedirá reset**: es lo esperado (tus migraciones tienen otro timestamp que las del repo). Y al final, siempre: `npm run seed` (el script `tsx src/seed-manual.ts` que creaste en la sesión 1; en `s2-start` ya existe).

Windows: todo en Git Bash (no PowerShell).

En un clon las ramas del curso solo existen como remotas: por eso `origin/` (sin él, git responde `'s2-start' is not a commit`). Traer un solo fichero: `git checkout origin/s2-checkpoint -- ruta/del/fichero`. Para el checkpoint, en §6.3 tienes el bloque exacto.

> 🧑‍🏫 **Profesor:** la distribución del repo (GitHub o zip en el campus) está pendiente de cerrar; sea cual sea, las ramas `s2-start` y `s2-checkpoint` tienen que estar dentro. **Plan B** (alumnos sin Docker, con `npx prisma dev`): todo lo de hoy les funciona **excepto la demo del aforo**. PGlite serializa las conexiones: la versión ingenua no sobrevende y la `Serializable` falla con el código `25001`. Que la vean en el proyector; no pierdas tiempo intentando arreglarlo en su máquina.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque | Tipo |
|---|---|---|---|
| 15:30–15:40 | 10 min | Repaso sesión 1 y punto de partida (`s2-start`) | Preguntas a clase |
| 15:40–15:55 | 15 min | Relaciones: cuándo una N:M necesita modelo propio | Exposición + pregunta |
| 15:55–16:30 | 35 min | Code-along: `Category`, `Enrollment`, migración (tecleados) y seed idempotente (pegado del canal) | **Manos en el teclado** |
| 16:30–16:45 | 15 min | ☕ Descanso | |
| 16:45–17:00 | 15 min | Queries con relaciones: `include`, `select`, `_count` | Exposición |
| 17:00–17:20 | 20 min | Tu turno: `queries.ts` y el `P2002` | **Manos en el teclado** |
| 17:20–17:30 | 10 min | Paginación: offset vs cursor | Exposición |
| 17:30–17:45 | 15 min | Tu turno: paginar | **Manos en el teclado** |
| 17:45–17:55 | 10 min | ☕ Descanso | |
| 17:55–18:05 | 10 min | Código de IA: leerlo y predecir qué falla (parejas) | Actividad |
| 18:05–18:20 | 15 min | El aforo: por qué la transacción no basta, `Serializable` + reintento | Exposición |
| 18:20–18:35 | 15 min | Demo guiada: `s2-checkpoint` + `race.ts` en tu portátil | **Manos en el teclado** |
| 18:35–18:45 | 10 min | N+1: contar queries | Exposición |
| 18:45–19:15 | 30 min | Práctica: medir y arreglar el N+1 de la IA | **Manos en el teclado** |
| 19:15–19:30 | 15 min | Puesta en común (4 → 2 → 1), cierre y adelanto sesión 3 | Puesta en común |

Manos en el teclado: 35 + 20 + 15 + 15 + 30 = **115 min = 48 %** de la sesión (53 % de los 215 min de trabajo). Ningún tramo de exposición pasa de 15 min seguidos.

---

## 1. Repaso sesión 1 y punto de partida (10 min)

> 🧑‍🏫 **Profesor:** no lo hagas tú — pide a 2-3 personas al azar que expliquen en voz alta: *"¿qué es un ORM?"* y *"¿qué hace `prisma migrate dev`… y qué ya no hace en Prisma 7?"* (respuesta: ya no ejecuta `prisma generate`). Es la forma más rápida de detectar si alguien se quedó atrás el lunes. Quien no tenga el proyecto funcionando: `s2-start` y los comandos de arriba, **ahora**, no a mitad de sesión.

---

## 2. Relaciones: cuándo una N:M necesita modelo propio (15 min)

La 1:N ya la conocemos (`Course.instructor`). Hoy añadimos otra (`Category` → `Course`) y, sobre todo, una N:M: un alumno se inscribe en muchos cursos y un curso tiene muchos alumnos.

De pasada, las otras dos formas que existen:

- **1:1:** es una 1:N con `@unique` en la FK (`userId Int @unique` en un hipotético `Profile`). Sin el `@unique`, un `User` podría tener varios `Profile`. No la implementamos.
- **N:M implícita:** pones `Course[]` en `User` y `User[]` en `Course`, y Prisma gestiona una tabla intermedia que no ves. Válida solo si la relación **no necesita datos propios**.
- **N:M explícita:** defines tú la tabla intermedia como modelo (`Enrollment`). Es la que vamos a usar.

**Pregunta para lanzar a clase:** *"¿Cuándo NO nos sirve la forma implícita para inscripciones?"*

Respuesta esperada: en cuanto queremos guardar algo sobre *la inscripción en sí* — fecha, estado (activa/completada/cancelada), nota — necesitamos una tabla con campos propios. Eso obliga a la forma explícita.

> 🧑‍🏫 **Profesor:** este es el punto pedagógico central del bloque de relaciones. Asegúrate de que entienden el criterio (¿la relación necesita datos propios? → explícita), porque es transferible a Sequelize, TypeORM o cualquier ORM. La 1:1 y la implícita son una línea cada una, dibujadas en la pizarra; no hace falta código.

---

## 3. Code-along: `Category`, `Enrollment`, migración y seed (35 min)

El schema (§3.1–§3.2) lo escribís vosotros a la vez que yo, en vuestra rama. El seed (§3.4) no se teclea: lo pego en el canal de la clase, lo copiáis entero en `src/seed-manual.ts` y lo leemos juntos.

> 🧑‍🏫 **Profesor:** el seed son ~50 líneas; teclearlas desde la proyección lleva 35–45 min y se come el descanso. Al llegar a §3.4 (slide "seed 1/4"), pega en el canal `src/seed-manual.ts` de `origin/s2-checkpoint` (mismo código que el bloque de §3.4) y recorre las cuatro slides explicándolo mientras lo leen en su editor. Los 35 min del bloque se mantienen.

### 3.1 `Category` → `Course` (1:N)

En la sesión 1 `Category` existía suelta; ahora la conectamos:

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

### 3.2 `Enrollment` (N:M explícita)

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
- **`maxSeats`**: lo usaremos en §6 para controlar el aforo.
- **`grade`** es opcional (`Int?`) porque no existe hasta que el curso se completa.

> 🧑‍🏫 **Profesor:** pregunta *"¿por qué `@@unique` y no comprobarlo en el código antes de crear la fila?"* → gancho para **condición de carrera**: si dos requests llegan casi a la vez, ambos pasan la comprobación antes de que ninguno haya insertado. La constraint en DB es la única garantía real. Deja la pregunta abierta: en §6 veremos que con el aforo pasa exactamente esto, y ahí no hay constraint que nos salve.

### 3.3 Migrar… y generar

```bash
npx prisma migrate dev --name add_enrollments
npx prisma generate
```

> El `generate` es obligatorio: en Prisma 7 `migrate dev` ya no regenera el cliente. Si lo olvidas, TypeScript dirá que `prisma.enrollment` no existe.

Abrid el SQL generado (`prisma/migrations/<fecha>_add_enrollments/migration.sql`). Lo relevante:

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

### 3.4 El seed, ahora idempotente

`src/seed-manual.ts` se puede ejecutar tantas veces como quieras: usuarios y categorías con `upsert` (si existe no lo toca, si no lo crea), y los cursos de Marta se resetean (primero sus inscripciones, por el `RESTRICT`). **Cópialo del canal** (lo pega el profesor) y **sustituye entero** el de la sesión 1; es este:

```ts
// src/seed-manual.ts — pega el del canal: sustituye entero el de la S1
import { prisma } from './db.js';

const PLACEHOLDER = 'hashed-password-placeholder'; // sesión 4: Argon2id

async function upsertUser(email: string, name: string,
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN') {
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

  const [backend, databases] = await Promise.all(
    ['Backend', 'Bases de datos'].map((name) =>
      prisma.category.upsert({ where: { name }, update: {}, create: { name } }),
    ),
  );

  // Course no tiene campo único aparte del id:
  // reseteamos los cursos de Marta (primero sus inscripciones, por el RESTRICT)
  await prisma.enrollment.deleteMany({ where: { course: { instructorId: marta.id } } });
  await prisma.course.deleteMany({ where: { instructorId: marta.id } });

  // create, no createMany: necesitamos el id de cada curso
  const ts = await prisma.course.create({ data: { title: 'TypeScript desde cero', price: 49.99,
    published: true, level: 'BEGINNER', instructorId: marta.id, categoryId: backend.id } });
  const prismaAdv = await prisma.course.create({ data: { title: 'Prisma avanzado', price: 79.99,
    published: true, level: 'ADVANCED', instructorId: marta.id, categoryId: databases.id } });
  await prisma.course.create({ data: { title: 'SQL para backend', price: 39.99,
    published: false, level: 'INTERMEDIATE', instructorId: marta.id, categoryId: databases.id } });

  // Inscripciones cubriendo los 3 estados (cada par usuario-curso es único)
  await prisma.enrollment.createMany({
    data: [
      { userId: students[0].id, courseId: ts.id, status: 'ACTIVE' },
      { userId: students[1].id, courseId: ts.id, status: 'COMPLETED', grade: 9 },
      { userId: students[2].id, courseId: prismaAdv.id, status: 'CANCELLED' },
    ],
  });

  console.log('Seed OK:', await prisma.course.count(), 'cursos,',
    await prisma.enrollment.count(), 'inscripciones');
} // fin de main()

main().finally(() => prisma.$disconnect());
```

Tres detalles de TypeScript y de Prisma:

- `'STUDENT' | 'INSTRUCTOR' | 'ADMIN'` es un **tipo unión**: el parámetro solo acepta uno de esos tres textos.
- `Promise.all` lanza todas las promesas a la vez y devuelve los resultados **en el mismo orden**: `students[0]` es Luis. `[backend, databases]` desestructura el array de dos categorías.
- En la sesión 1 los cursos se creaban con `createMany`, que solo devuelve `{ count }`. Aquí hace falta el `id` de cada curso para las inscripciones, así que se usa `create` uno a uno. Y cada curso lleva su `categoryId`: sin él, el filtro por `Backend` de §4.4 devuelve `[]`.

```bash
npm run seed   # Seed OK: 3 cursos, 3 inscripciones
npm run seed   # Seed OK: 3 cursos, 3 inscripciones (otra vez, sin errores)
```

`npm run seed` = `tsx src/seed-manual.ts`, el script que creaste en la sesión 1. Las cifras cuentan con que tu seed de la sesión 1 usó a la instructora `marta@academia.dev` (como pedía la práctica): este seed solo resetea los cursos de Marta.

> 🧑‍🏫 **Profesor:** que lo ejecuten dos veces seguidas: el criterio "el seed corre dos veces" es el mismo de la sesión 1. Pregunta *"¿qué pasa si quitamos el primer `deleteMany`?"* → el borrado de cursos falla por la FK `RESTRICT` (`P2003`). La demo del `@@unique` la hacen ellos en §4, donde sale de forma natural. Versión completa también en `origin/s2-checkpoint:src/seed-manual.ts` por si alguien se pierde. Si a alguien le salen más de 3 cursos, su seed de la S1 no usó a Marta: esos cursos no los resetea este seed; que los borre en Prisma Studio y repita.

---

## 4. Queries con relaciones (15 min + 20 min de práctica)

Todo en `src/playground/queries.ts` (`npx tsx src/playground/queries.ts`). Todas las queries de esta sección van dentro de `main()`.

### 4.1 `include` — traer relaciones completas

```ts
// src/playground/queries.ts (todo lo de esta sección va dentro de main)
import { prisma } from '../db.js';

async function main() {
  const withEnrollments = await prisma.course.findFirst({
    include: { enrollments: { include: { user: true } } },
  });
  console.log('include →', withEnrollments?.title,
    withEnrollments?.enrollments.map((e) => e.user.name));
  // ...las siguientes queries, aquí
}

main().finally(() => prisma.$disconnect());
```

Salida: `include → TypeScript desde cero [ 'Luis', 'Sara' ]`.

### 4.2 `select` — traer solo lo necesario

```ts
const titles = await prisma.course.findMany({
  select: { title: true, instructor: { select: { name: true } } },
});
```

> 🧑‍🏫 **Profesor:** `include` = "todo el modelo + esta relación", `select` = "solo estos campos". Pregunta: *"¿qué viaja con `include: { user: true }`?"* → también el campo `password` del usuario. En una API eso es **excessive data exposure** (sesión 5). `select` es lo preferible cuando el payload sale hacia fuera.

### 4.3 `_count` — contar relaciones sin traerlas

```ts
const counts = await prisma.course.findMany({
  select: { title: true, _count: { select: { enrollments: true } } },
});
```

Para dashboards ("cuántos inscritos tiene cada curso") sin traer todas las filas de `Enrollment` y contarlas en memoria. Ojo: cuenta **todas**, también las `CANCELLED`; para el aforo (§6) contaremos solo las `ACTIVE`.

### 4.4 Filtrar por una relación y escribir con `connect`

Filtrar por campos de una relación es anidar el `where`:

```ts
const inBackend = await prisma.course.findMany({ where: { category: { name: 'Backend' } } });
console.log('filtro →', inBackend.map((c) => c.title)); // filtro → [ 'TypeScript desde cero' ]
```

Si te sale `[]`, tu seed no asigna `categoryId` a los cursos (§3.4).

(Para relaciones a-muchos existen `some`, `every` y `none`, por ejemplo usuarios con alguna inscripción `COMPLETED`. No los necesitamos hoy.)

Y para inscribir a Omar en "SQL para backend", dos registros que ya existen, `connect` los relaciona:

```ts
// sigue en main() de src/playground/queries.ts
const omar = await prisma.user.findUniqueOrThrow({ where: { email: 'omar@academia.dev' } });
const sql = await prisma.course.findFirstOrThrow({ where: { title: 'SQL para backend' } });
const enrollment = await prisma.enrollment.upsert({
  where: { userId_courseId: { userId: omar.id, courseId: sql.id } },
  update: {},
  create: { user: { connect: { id: omar.id } }, course: { connect: { id: sql.id } } },
});
console.log('connect →', enrollment);
```

`findUniqueOrThrow` busca por un campo `@unique` (el email) y `findFirstOrThrow` por cualquiera (el título no es único: devuelve el primero). Las dos lanzan un error si no hay fila, en vez de devolver `null`.

`userId_courseId` es la clave que Prisma genera a partir de `@@unique([userId, courseId])`: el índice único sirve también para buscar.

### 4.5 Tu turno (20 min)

En `src/playground/queries.ts`:

1. Escribe y ejecuta las queries de §4.1–§4.4 (`include`, `select`, `_count`, el filtro y el `upsert`).
2. Cambia el `upsert` por un `prisma.enrollment.create({ data: { user: { connect: … }, course: { connect: … } } })` y ejecuta el script.
3. Vuelve a poner el `upsert`.

**Criterio de "hecho":** el script imprime las cuatro queries y el filtro da `[ 'TypeScript desde cero' ]`; en el paso 2, la ejecución con `create` revienta con `PrismaClientKnownRequestError` **`P2002`** y en `meta` aparece `Enrollment_userId_courseId_key` (el índice que vimos en el SQL). Como el `upsert` ya inscribió a Omar, revienta a la primera (si acabas de ejecutar `npm run seed`, a la segunda).

> 🧑‍🏫 **Profesor:** el `P2002` lo provocan ellos, no tú. Que lean el error entero y localicen el nombre del índice. Por eso el repo usa `upsert`. Guárdate el detalle: aquí el driver adapter **sí** traduce el error de PostgreSQL a un código `P…`; en §6 veremos un caso en que no. Si alguien pregunta: existe `connectOrCreate` (relacionar si existe, crear si no); menciónalo, no hace falta demo.

---

## 5. Paginación: offset vs cursor (10 min + 15 min de práctica)

### 5.1 Offset-based (`skip` / `take`)

```ts
const page = 1, pageSize = 2;
const offsetPage = await prisma.course.findMany({
  skip: (page - 1) * pageSize,
  take: pageSize,
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
});
```

El segundo criterio (`id`) es el **desempate**: el seed crea varios cursos casi en el mismo instante; si dos tienen el mismo `createdAt`, sin desempate PostgreSQL puede devolverlos en cualquier orden y un curso aparecer en dos páginas (o en ninguna).

### 5.2 Cursor-based (`cursor` / `take`)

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

`first.at(-1)!`: `at(-1)` es el último elemento, que para TypeScript puede ser `undefined`; el `!` le dice «no lo es, confía en mí».

### 5.3 Cuándo cada una

| | Offset | Cursor |
|---|---|---|
| Pros | Simple, permite "ir a la página 5" | Estable ante inserciones/borrados concurrentes; usa el índice de la clave |
| Contras | Page drift (duplicados o saltos si cambian filas mientras paginas); un `skip` grande recorre y descarta filas | No puedes saltar a la página 5, solo avanzar |
| Para | Paneles de administración con paginación numerada, si la tabla no es gigante | Scroll infinito y feeds |

> 🧑‍🏫 **Profesor:** pregunta *"¿por qué `skip: 1`?"* → porque `cursor` es inclusivo: sin él, el último de la página anterior se repite. Lo van a comprobar ellos en el ejercicio. Se van a topar con esto en la sesión 3 al diseñar el endpoint de listado.

### 5.4 Tu turno (15 min)

En `queries.ts`:

1. Con offset, imprime los ids de la página 1 y de la página 2 (`pageSize = 2`).
2. Con cursor, imprime `first` y `next`.
3. Quita el `skip: 1` y vuelve a ejecutar.

**Criterio de "hecho":** en 1 y 2, ningún id se repite entre páginas y entre las dos salen los 3 cursos del seed; en 3, el último id de `first` aparece también en `next`.

---

## 6. El aforo: cuando la transacción no basta (40 min)

Esta sección no se expone de entrada: se **descubre** auditando código "generado por un asistente de IA". El profesor comparte `s2-listado-y-aforo.ia.ts` en el canal; cada alumno lo guarda como `src/playground/s2-listado-y-aforo.ia.ts`.

```ts
// src/playground/s2-listado-y-aforo.ia.ts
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

Compila, funciona con un usuario y parece razonable. La tarea: **demostrar con números qué falla**. `enrollStudent` lo vemos ahora; `listStudents` es la práctica final.

### 6.1 Leer y predecir (10 min, en parejas)

*"Dos alumnos se inscriben a la vez en un curso con `maxSeats: 1`. ¿Cuántos quedan inscritos?"* Apuntad vuestra predicción y todo lo que creáis que falla en `enrollStudent`.

Puesta en común, los fallos que deben salir:

1. Lectura y escritura separadas → dos peticiones leen "0 de 1" y las dos inscriben. (¿Y si lo metemos en una transacción? Es justo lo que vemos ahora: no lo arregla.)
2. `count({ where: { courseId } })` cuenta también las `CANCELLED`: una baja nunca libera plaza.
3. `new Error('Course full')` genérico → en la API de la sesión 3 sería un 500, no un 409.

### 6.2 "Pues lo meto en una transacción" (15 min)

Esta es la versión con `$transaction` interactiva. Viene en `s2-checkpoint`: solo se lee.

```ts
// src/services/enrollments.service.ts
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

`sleep(latencyMs)` simula la ventana que en producción abren la latencia de red, la carga y la lógica de negocio entre leer y escribir. En local pasan microsegundos y la carrera casi nunca se ve.

**Por qué la transacción no basta:** `$transaction` da **atomicidad** (todo o nada), no te aísla de lo que hacen otras transacciones a la vez. Con READ COMMITTED, cada transacción ve lo confirmado al ejecutar cada sentencia; ninguna ha confirmado cuando la otra cuenta → las dos ven 0 → las dos inscriben. Aquí `@@unique` no ayuda: son dos alumnos distintos. El fallo es **leer y escribir por separado con READ COMMITTED**, con o sin `$transaction`.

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

Este código **no lo escribís**: viene en `s2-checkpoint`, junto con `src/errors.ts` (`ConflictError` = 409, `NotFoundError` = 404; en la sesión 3 un middleware los traducirá a respuestas HTTP) y `isSerializationFailure`.

**Una trampa, en un minuto.** La documentación de Prisma dice que un conflicto de serialización llega como `P2034`. Con el driver adapter (`@prisma/adapter-pg`, obligatorio en Prisma 7) llega de **dos formas**, según dónde aborte PostgreSQL la transacción:

| PostgreSQL aborta… | Llega como | En nuestras pruebas |
|---|---|---|
| en una sentencia (`count`, `create`) | `PrismaClientKnownRequestError` con `code === 'P2034'` | 1 de 4 |
| en el `COMMIT` | `DriverAdapterError` con `cause.kind === 'TransactionWriteConflict'` | 3 de 4 |

Un reintento que solo mire `P2034` falla la mayoría de las veces. Por eso `isSerializationFailure` mira los dos:

```ts
// src/services/enrollments.service.ts
// PostgreSQL aborta una de las transacciones serializables que se pisan
// (SQLSTATE 40001). Si aborta en una sentencia llega como P2034; si aborta
// en el COMMIT, como DriverAdapterError con cause.kind === 'TransactionWriteConflict'.
function isSerializationFailure(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) return err.code === 'P2034';
  const cause = (err as { cause?: { kind?: string } } | null)?.cause;
  return cause?.kind === 'TransactionWriteConflict';
}
```

> 🧑‍🏫 **Profesor:** la trampa del `P2034` se cuenta, no se desarrolla: un minuto. El mensaje es "verifica, no te fíes": el asistente (y la documentación) te darán `P2034` con total seguridad; lo que hay que hacer es provocar el error y hacer `console.log(err)`. Medido: en 4 rondas, 1 `P2034` y 3 `DriverAdapterError`; dentro del servicio de `race.ts` salió `DriverAdapterError` las 6 veces. El comentario de `isSerializationFailure` en el repo ("sin adapter, como P2034") se queda corto; vale lo de esta sección. Contraste con §4.5: el `P2002` sí llegaba traducido. Si preguntan por `SELECT … FOR UPDATE`: es otra solución válida (bloqueo pesimista), pero Prisma no la expone sin SQL crudo; no la desarrolles hoy.

### 6.3 Demo guiada: la carrera en tu portátil (15 min)

Todos con el código de `s2-checkpoint`. **Si vas al día, sigue en tu rama** y trae solo los ficheros que no has escrito tú (bloque de abajo). **Si vas tarde**, la receta "Cambiar de rama" con `origin/s2-checkpoint` (la rama se llama `mi-s2-cp` porque `mi-s2` puede existir ya):

```bash
git add -A && git commit -m "wip: mi trabajo"   # guarda lo tuyo (si hay algo)
git fetch origin
git switch -c mi-s2-cp origin/s2-checkpoint     # mi-s2 ya existe: otro nombre
npm install
npx prisma generate
npx prisma migrate dev   # desde tu rama pedirá reset (esperado): npx prisma migrate reset y npm run seed
```

Si vienes de tu propia rama, `migrate dev` **pedirá reset**: es lo esperado (tus migraciones tienen otro timestamp que las del repo). Después, `npm run seed`.

Si vas al día, sigue en tu rama y trae solo los ficheros que no has escrito tú (no toca tu `queries.ts` ni tu seed):

```bash
git fetch origin
git checkout origin/s2-checkpoint -- src/services src/errors.ts src/playground/race.ts src/playground/n-plus-one.ts
```

```bash
npx tsx src/playground/race.ts
```

```text
Ingenua     : inscrito | inscrito → 2 inscritos / 1 plaza
Serializable: inscrito | rechazado (Curso completo) → 1 inscritos / 1 plaza
```

(El orden de `inscrito`/`rechazado` en la segunda línea puede variar.)

1. Ejecútalo y comprueba las dos líneas.
2. Abre `src/services/enrollments.service.ts` y localiza las dos diferencias entre `enrollStudentNaive` y `enrollStudent`: el `isolationLevel` y el bucle de reintento.
3. En `race.ts`, cambia los dos `latencyMs: 100` por `latencyMs: 0` y ejecuta varias veces. ¿Sigue sobrevendiendo la ingenua?

**Con `latencyMs: 0`… ¿la transacción ayuda? No.** Lo medido:

| Versión | Sin latencia | Con 100 ms |
|---|---|---|
| ✗ La de la IA, sin transacción | sobrevende **9 de 10** veces (medido aparte: `race.ts` no la trae) | — (no tiene `latencyMs`) |
| ✗ Ingenua, con `$transaction` | suele dar 1/1 (12 de 12) | 2/1 |
| ✓ `Serializable` + reintento | 1/1 | 1/1 |

La transacción no lo arregla: solo cambia los tiempos y la ventana se ve menos. El fallo sigue ahí: **leer y escribir por separado con READ COMMITTED**. Lo cierra `Serializable`. Que no lo veas en local no significa que no exista: en producción la ventana se abre sola.

> 🧑‍🏫 **Profesor:** con `latencyMs: 0` muchos verán `1 inscritos` en la ingenua y concluirán que funciona (o que "la transacción ayuda": el `BEGIN` y la conexión propia de cada transacción cambian los tiempos y separan las dos peticiones por casualidad, no las aíslan). Es la lección: que no lo veas en local no significa que no exista; en producción la ventana se abre sola. Vuelve a poner el 100 antes de seguir. **Plan B** (`npx prisma dev`): aquí no les funciona — PGlite serializa las conexiones, la ingenua no sobrevende y la `Serializable` falla con `25001`. Que miren tu pantalla.

---

## 7. N+1: contar queries (10 min)

Volvemos a `listStudents`. Para saber cuántas queries lanza no hay que adivinar: se cuentan, con el logging por eventos de Prisma. Es lo que hace `src/playground/n-plus-one.ts` (está en el checkpoint, solo con la versión N+1: `❌ N+1 (query por alumno): 4 queries`). En la práctica lo montas tú:

```ts
// src/playground/list-students.ts
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js'; // dos ../

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  log: [{ emit: 'event', level: 'query' }],
});

let queries = 0;
prisma.$on('query', () => { queries++; });
```

Desde `src/playground` el cliente generado está dos niveles arriba (`../../generated/…`, con `.js`). Es un cliente propio: el `prisma` de `db.ts` no cuenta queries.

`include` **no hace un JOIN**: lanza 2 queries fijas (las filas principales, y luego las relacionadas con `WHERE … IN (...)`), las tenga quien las tenga. Y `_count` resuelve el número en 1.

> 🧑‍🏫 **Profesor:** `n-plus-one.ts` del checkpoint solo trae la versión N+1 (4 queries); puedes ejecutarlo para confirmar el 4, pero el 2 y el 1 lo descubren ellos en la práctica. Pide predicciones: *"¿cuántas queries lanzará `listStudents` con los 3 alumnos del seed? ¿Y con `include`?"* (muchos dirán 1 con un JOIN). Si alguien ha leído sobre `relationLoadStrategy: 'join'`: en Prisma 7 es una *preview feature* (`relationJoins`) y falla si no se activa en el generator; no lo enseñamos como disponible.

---

## 8. Práctica: medir y arreglar el N+1 de la IA (30 min)

**Enunciado para el alumno:**

Sobre tu rama, con el seed de hoy cargado. Si te has quedado atrás: `s2-checkpoint` (ver [Tu rama y los puntos de recuperación](#tu-rama-y-los-puntos-de-recuperación)).

1. Crea `src/playground/list-students.ts` con el cliente que cuenta queries de §7 y esta función para medir:

   ```ts
   // sigue en src/playground/list-students.ts
   async function measure(label: string, fn: () => Promise<unknown>) {
     queries = 0;
     const result = await fn();
     console.log(`${label}: ${queries} queries`, JSON.stringify(result));
   }
   // al final del fichero, como en queries.ts
   async function main() {
     await measure('IA (bucle)', listStudents); // + una por versión tuya
   }
   main().finally(() => prisma.$disconnect());
   ```

   Ejecuta con `npx tsx src/playground/list-students.ts`.

2. Copia dentro `listStudents` de la IA (el bloque de §6 o el canal; si pasaste a `mi-s2-cp`, el fichero `s2-listado-y-aforo.ia.ts` se quedó en tu rama `mi-s2`), usando **este** `prisma`, y mídela.
3. Escribe una versión con `include` que devuelva lo mismo (`{ name, enrollments }`) y mídela.
4. Escribe una versión con `_count` que devuelva lo mismo y mídela.
5. Extra: crea un cuarto alumno (con Prisma Studio o un `upsert`), vuelve a medir las tres y **bórralo al terminar**: el seed solo resetea los cursos de Marta, así que el alumno extra sobrevive a `npm run seed` y desde ahí todo daría 5/2/1.

Pista: si los arrays salen en distinto orden, ¿qué le falta a `findMany`? ¿Atascado montando el contador? El cliente de `n-plus-one.ts` del checkpoint te vale; su `measure` no (es `() => Promise<void>` y no imprime el resultado): usa el de arriba.

**Criterio de "hecho":** `npx tsx src/playground/list-students.ts` imprime **4 → 2 → 1** queries, y las tres versiones devuelven el mismo array. En el extra, la de la IA pasa a 5 y las tuyas no se mueven.

> 🧑‍🏫 **Profesor:** circula por la sala. Bloqueos típicos: (a) medir con el `prisma` de `db.js` → siempre 0 queries; (b) imports sin `.js` → `ERR_MODULE_NOT_FOUND`; (c) olvidar `npx prisma generate` tras la migración (`prisma.enrollment` "no existe"); (d) la versión con `include` devuelve el array de inscripciones en vez del número — no "devuelve lo mismo"; (e) sin `orderBy`, cada versión puede devolver los alumnos en otro orden (la de `_count` suele salir distinta) y "el mismo array" falla: `orderBy: { id: 'asc' }` en las tres. Si alguien se atasca montando el contador, `n-plus-one.ts` del checkpoint tiene el cliente (solo con la versión N+1; su `measure` no imprime el resultado, que usen el del enunciado). Quien pasó a `mi-s2-cp` ya no tiene el fichero de la IA en el árbol: que copie `listStudents` de la slide o del canal. Su trabajo es medir *la función de la IA* y reescribirla.

---

## 9. Puesta en común, cierre y adelanto (15 min)

### 9.1 La solución (4 → 2 → 1)

La solución completa está en `origin/s2-end` (= `s3-start`): `src/playground/list-students.ts`. Las tres versiones llevan `orderBy: { id: 'asc' }`, también la de la IA: sin orden, PostgreSQL no garantiza en qué orden devuelve las filas, y la versión con `_count` (otra query, con otro plan) devolvía los alumnos en otro orden. Así el criterio "las tres devuelven el mismo array" fallaba aunque los números estuvieran bien.

```ts
// ❌ La de la IA: 1 query + 1 por alumno
async function listStudents() {
  const students = await prisma.user.findMany({ where: { role: 'STUDENT' }, orderBy: { id: 'asc' } });
  const result = [];
  for (const s of students) {
    const enrollments = await prisma.enrollment.findMany({ where: { userId: s.id } });
    result.push({ name: s.name, enrollments: enrollments.length });
  }
  return result;
}

// ✓ include: 2 queries fijas, da igual cuántos alumnos haya
async function listStudentsInclude() {
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { id: 'asc' }, // sin orden, cada versión puede devolverlos en un orden distinto
    include: { enrollments: true },
  });
  return students.map((s) => ({ name: s.name, enrollments: s.enrollments.length }));
}

// ✓ _count: 1 query, el número lo calcula la base de datos
async function listStudentsCount() {
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { id: 'asc' }, // sin orden, cada versión puede devolverlos en un orden distinto
    select: { name: true, _count: { select: { enrollments: true } } },
  });
  return students.map((s) => ({ name: s.name, enrollments: s._count.enrollments }));
}

async function main() {
  await measure('IA (bucle)', listStudents);
  await measure('include', listStudentsInclude);
  await measure('_count', listStudentsCount);
}

main().finally(() => prisma.$disconnect());
```

```text
IA (bucle): 4 queries [{"name":"Luis","enrollments":1},{"name":"Sara","enrollments":1},{"name":"Omar","enrollments":2}]
include: 2 queries [{"name":"Luis","enrollments":1},{"name":"Sara","enrollments":1},{"name":"Omar","enrollments":2}]
_count: 1 queries [{"name":"Luis","enrollments":1},{"name":"Sara","enrollments":1},{"name":"Omar","enrollments":2}]
```

(Omar tiene 2: la `CANCELLED` del seed y la de "SQL para backend" del `upsert` de §4.4. `_count` cuenta también las canceladas.)

Con los 3 alumnos del seed: 1 + 3 = 4. Con 1.000 alumnos serían 1.001. Lo que escala con N es el bucle, no el número exacto.

**La lección del código de IA de hoy:** las dos funciones compilaban y daban el resultado correcto con tres alumnos y un usuario a la vez. Sus fallos solo aparecen al crecer: con más filas (N+1) o con más usuarios simultáneos (aforo). "Funciona en mi máquina" no es una prueba: **mídelo** — cuenta las queries, lanza las peticiones a la vez.

### 9.2 Resumen pedido a los alumnos (no lo digas tú)

- Cuándo una relación N:M necesita modelo explícito.
- Diferencia entre `include` y `select`, y cuántas queries lanza `include`.
- Por qué el `orderBy` necesita desempate, y cuándo usar cursor.
- Por qué una `$transaction` no impidió la sobreventa, y qué sí lo hizo.

### 9.3 Adelanto sesión 3 (mañana, 26 nov)

Exponemos todo esto como una **API REST** con Express — endpoints, capas (controlador/servicio/repositorio), validación con Zod y manejo de errores centralizado. Los `ConflictError`/`NotFoundError` de hoy se convertirán en 409/404 (y `src/errors.ts` pasará a `src/errors/app-error.ts`). Punto de partida común: rama `origin/s3-start` = final de hoy (= `s2-end`, que además trae la solución de la práctica). **No hay tarea para casa.**

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo `academia-api` distribuido (GitHub o zip en el campus) con las ramas `s2-start`, `s2-checkpoint`, `s2-end` y `s3-start` (`s2-end` = `s3-start` trae la solución `src/playground/list-students.ts`; el checkpoint no)
- [ ] Comprobada en un clon limpio la receta "Cambiar de rama" con `origin/s2-start` y `origin/s2-checkpoint`, y `npm run seed` dos veces (idempotente: `Seed OK: 3 cursos, 3 inscripciones`)
- [ ] `npx tsx src/playground/race.ts` probado (2 inscritos / 1 plaza → Curso completo, 1/1), con captura de respaldo para el Plan B
- [ ] `npx tsx src/playground/n-plus-one.ts` del checkpoint probado (`❌ N+1 (query por alumno): 4 queries`) y `list-students.ts` de `s2-end` (4 / 2 / 1, mismo array)
- [ ] `src/seed-manual.ts` de `origin/s2-checkpoint` listo para pegar en el canal (§3.4)
- [ ] `ia-review/s2-listado-y-aforo.ia.ts` listo para pegar en el canal
- [ ] Enunciado de la práctica (sección 8) copiable en el canal de la clase
