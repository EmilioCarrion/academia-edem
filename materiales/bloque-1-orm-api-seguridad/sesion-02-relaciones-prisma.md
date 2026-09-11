# Sesión 2 — Prisma avanzado: relaciones, queries, paginación y transacciones

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Miércoles 25 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js, TypeScript, Prisma, PostgreSQL, Docker
**Continúa de:** [Sesión 1 — Fundamentos de ORMs + Prisma](./sesion-01-fundamentos-orm-prisma.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Modelar relaciones 1:N y N:M en Prisma, y decidir cuándo una N:M necesita un modelo explícito.
2. Escribir queries con relaciones anidadas (`include`, `select`, nested writes con `connect`/`create`).
3. Implementar paginación offset-based y cursor-based, y explicar cuándo usar cada una.
4. Usar transacciones (`$transaction`) para operaciones que deben ser atómicas.
5. Identificar y evitar el problema N+1.

Seguimos sobre **AcademIA**, el mismo proyecto de la sesión 1. Si alguien no completó el setup el lunes, resolverlo en los primeros minutos, no arrastrarlo.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Repaso sesión 1 y estado del setup |
| 15:40–16:10 | 30 min | Relaciones en Prisma: 1:1, 1:N, N:M (teoría) |
| 16:10–16:40 | 30 min | Modelar N:M explícito: `Enrollment` |
| 16:40–16:55 | 15 min | ☕ Descanso |
| 16:55–17:25 | 30 min | Migración + actualizar seed |
| 17:25–18:00 | 35 min | Queries con relaciones: `include`, `select`, nested writes |
| 18:00–18:10 | 10 min | ☕ Descanso |
| 18:10–18:35 | 25 min | Paginación: offset vs cursor |
| 18:35–19:00 | 25 min | Transacciones + el problema N+1 |
| 19:00–19:20 | 20 min | Práctica guiada |
| 19:20–19:30 | 10 min | Cierre y adelanto sesión 3 |

---

## 1. Repaso sesión 1 y estado del setup (10 min)

> 🧑‍🏫 **Profesor:** no lo hagas tú — pide a 2-3 personas al azar que expliquen en voz alta: *"¿qué es un ORM?"* y *"¿qué genera `prisma migrate dev`?"*. Es la forma más rápida de detectar si alguien se quedó atrás el lunes. Aprovecha para preguntar quién no terminó la práctica de `Category` + `published` — si son muchos, dales 10 min extra ahora mismo en vez de construir sobre una base rota.

---

## 2. Relaciones en Prisma (30 min)

Repaso rápido de los tres tipos de relación y cómo se representan en una base de datos relacional antes de verlo en Prisma:

### 2.1 Uno a uno (1:1)

Un `User` tiene como mucho un `Profile`. La FK vive en cualquiera de los dos lados, normalmente en el "lado dependiente".

```prisma
model Profile {
  id     Int    @id @default(autoincrement())
  bio    String?
  userId Int    @unique
  user   User   @relation(fields: [userId], references: [id])
}
```

El `@unique` en `userId` es lo que convierte una relación 1:N en una 1:1 — sin él, un `User` podría tener múltiples `Profile`.

> 🧑‍🏫 **Profesor:** no vamos a implementar `Profile` en AcademIA hoy, es solo para que el concepto quede claro por contraste con 1:N. Si sobra tiempo al final, es un buen ejercicio extra.

### 2.2 Uno a muchos (1:N) — ya la vimos con `Course.instructor`

```prisma
model Course {
  id           Int  @id @default(autoincrement())
  instructorId Int
  instructor   User @relation(fields: [instructorId], references: [id])
}
```

Hoy añadimos una segunda 1:N: `Category` → `Course` (una categoría tiene muchos cursos, un curso pertenece a una categoría).

```prisma
model Category {
  id      Int      @id @default(autoincrement())
  name    String   @unique
  courses Course[]
}

model Course {
  // ...campos ya existentes (title, description, price, published, level)
  categoryId Int?
  category   Category? @relation(fields: [categoryId], references: [id])
}
```

`categoryId` es opcional (`Int?`) — un curso puede no tener categoría asignada todavía. Remarcar que esto es una decisión de negocio, no una limitación técnica.

### 2.3 Muchos a muchos (N:M): implícita vs explícita

Un `User` (estudiante) puede inscribirse en muchos `Course`, y un `Course` puede tener muchos `User` inscritos. Prisma soporta dos formas:

**Implícita** (Prisma gestiona la tabla intermedia por ti, no la ves):

```prisma
model User {
  enrolledCourses Course[] @relation("Enrollments")
}
model Course {
  enrolledStudents User[] @relation("Enrollments")
}
```

Válida solo si la relación **no necesita datos propios** (solo conecta dos ids).

**Explícita** (tú defines la tabla intermedia como modelo):

```prisma
model Enrollment {
  userId   Int
  courseId Int
  user     User   @relation(fields: [userId], references: [id])
  course   Course @relation(fields: [courseId], references: [id])
}
```

**Pregunta para lanzar a clase:** *"¿Cuándo NO nos sirve la forma implícita para inscripciones?"*

Respuesta esperada: en cuanto queremos guardar algo sobre *la inscripción en sí* — fecha de inscripción, estado (activa/completada/cancelada), nota final — necesitamos una tabla con esos campos propios. Eso obliga a la forma explícita. Es exactamente nuestro caso con `Enrollment`.

> 🧑‍🏫 **Profesor:** este es el punto pedagógico central del bloque de relaciones. No te quedes solo en la sintaxis — asegúrate de que entienden el criterio de decisión (¿la relación necesita datos propios? → explícita) porque es transferible a Sequelize, TypeORM o cualquier ORM que usen en el futuro.

---

## 3. Modelar N:M explícito: `Enrollment` (30 min)

Vamos a añadir al `schema.prisma`:

```prisma
model Enrollment {
  id         Int              @id @default(autoincrement())
  userId     Int
  courseId   Int
  status     EnrollmentStatus @default(ACTIVE)
  grade      Int?
  enrolledAt DateTime         @default(now())

  user       User             @relation(fields: [userId], references: [id])
  course     Course           @relation(fields: [courseId], references: [id])

  @@unique([userId, courseId])
}

enum EnrollmentStatus {
  ACTIVE
  COMPLETED
  CANCELLED
}
```

Y en `User` y `Course` añadimos el lado inverso de la relación:

```prisma
model User {
  // ...campos existentes
  enrollments Enrollment[]
}

model Course {
  // ...campos existentes
  maxSeats    Int          @default(20)
  enrollments Enrollment[]
}
```

Explicar cada pieza nueva:

- **`@@unique([userId, courseId])`**: constraint compuesta — un mismo usuario no puede inscribirse dos veces en el mismo curso. Es una regla de negocio aplicada a nivel de base de datos, no solo en el código.
- **`maxSeats`**: lo añadimos ahora porque lo vamos a usar en el apartado de transacciones para controlar el aforo.
- **`grade`** es opcional (`Int?`) porque no existe hasta que el curso se completa.

> 🧑‍🏫 **Profesor:** pregunta *"¿por qué `@@unique` y no simplemente comprobarlo en el código antes de crear la fila?"* → gancho para introducir el concepto de **condición de carrera** (race condition): si dos requests llegan casi a la vez, ambos pueden pasar la comprobación en código antes de que ninguno haya insertado. La constraint en DB es la única garantía real. Esto se conecta directamente con las transacciones más adelante.

---

## 4. Migración + actualizar seed (30 min)

```bash
npx prisma migrate dev --name add_enrollments
```

Revisar en pantalla el SQL generado — en concreto la clave foránea compuesta y el `UNIQUE` constraint:

```sql
CREATE TABLE "Enrollment" (...);
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_userId_courseId_key" UNIQUE ("userId", "courseId");
```

### Actualizar el script de seed

Extender `src/seed-manual.ts` de la sesión 1 para que, además de lo ya creado, incluya inscripciones:

```ts
const student = await prisma.user.create({
  data: { email: 'luis@academia.dev', name: 'Luis', password: 'placeholder', role: 'STUDENT' },
});

const enrollment = await prisma.enrollment.create({
  data: {
    userId: student.id,
    courseId: course.id, // el curso creado antes
    status: 'ACTIVE',
  },
});
```

> 🧑‍🏫 **Profesor:** haz que ejecuten el seed dos veces seguidas sin limpiar la DB. Van a ver el error de `@@unique` violado en el segundo `enrollment.create` con el mismo `userId`/`courseId` — es la demo perfecta y en vivo de por qué la constraint importa. Aprovecha el error real en vez de simularlo.

---

## 5. Queries con relaciones (35 min)

### 5.1 `include` — traer relaciones completas

```ts
const userWithCourses = await prisma.user.findUnique({
  where: { id: student.id },
  include: {
    enrollments: {
      include: { course: true },
    },
  },
});
```

### 5.2 `select` — traer solo lo necesario (más eficiente que `include` a lo bruto)

```ts
const courseTitles = await prisma.enrollment.findMany({
  where: { userId: student.id },
  select: {
    status: true,
    course: { select: { title: true, price: true } },
  },
});
```

> 🧑‍🏫 **Profesor:** remarca la diferencia de intención: `include` = "todo lo del modelo actual + esta relación", `select` = "solo estos campos, nada más". En proyectos reales, `select` es preferible cuando el payload de respuesta de una API debe ser controlado (menos datos viajando, menos riesgo de exponer campos sensibles sin querer — se conecta con la sesión 5 de seguridad, "excessive data exposure").

### 5.3 Filtrar por campos de una relación

```ts
// Cursos de la categoría "Backend" que están publicados
const backendCourses = await prisma.course.findMany({
  where: {
    published: true,
    category: { name: 'Backend' },
  },
});

// Usuarios con al menos una inscripción completada
const gradedStudents = await prisma.user.findMany({
  where: {
    enrollments: { some: { status: 'COMPLETED' } },
  },
});
```

### 5.4 Nested writes: `connect` vs `create`

```ts
// connect: relacionar con un registro que YA existe
const newEnrollment = await prisma.enrollment.create({
  data: {
    status: 'ACTIVE',
    user: { connect: { id: student.id } },
    course: { connect: { id: course.id } },
  },
});

// create anidado: crear el curso y su categoría en la misma operación
const newCourse = await prisma.course.create({
  data: {
    title: 'Testing con Vitest',
    price: 199.99,
    instructor: { connect: { id: instructor.id } },
    category: {
      connectOrCreate: {
        where: { name: 'Testing' },
        create: { name: 'Testing' },
      },
    },
  },
});
```

> 🧑‍🏫 **Profesor:** `connectOrCreate` suele generar un "ajá" en clase — es muy útil en formularios donde el usuario puede escribir una categoría nueva o elegir una existente. Vale la pena pararse aquí 2-3 minutos con un ejemplo hablado (un formulario de alta de curso).

### 5.5 Contar relaciones sin traerlas (`_count`)

```ts
const coursesWithEnrollmentCount = await prisma.course.findMany({
  select: {
    title: true,
    _count: { select: { enrollments: true } },
  },
});
```

Muy útil para dashboards ("cuántos inscritos tiene cada curso") sin tener que traer todas las filas de `Enrollment` y contarlas en memoria.

---

## 6. Paginación: offset vs cursor (25 min)

### 6.1 Offset-based (`skip` / `take`)

```ts
const page = 2;
const pageSize = 10;

const courses = await prisma.course.findMany({
  skip: (page - 1) * pageSize,
  take: pageSize,
  orderBy: { createdAt: 'desc' },
});
```

- **Pros:** simple, permite "ir a la página 5" directamente.
- **Contras:** si se insertan/borran filas mientras alguien pagina, puede ver duplicados o saltarse elementos (la famosa "page drift"). Además, `skip` grande en tablas enormes es lento porque la DB tiene que recorrer y descartar filas.

### 6.2 Cursor-based (`cursor` / `take`)

```ts
const courses = await prisma.course.findMany({
  take: 10,
  skip: 1, // saltar el propio cursor
  cursor: { id: lastSeenCourseId },
  orderBy: { id: 'asc' },
});
```

- **Pros:** estable ante inserciones/borrados concurrentes, más eficiente en tablas grandes (usa el índice de la clave, no cuenta filas).
- **Contras:** no puedes "saltar a la página 5" directamente, solo avanzar/retroceder desde un punto conocido.

**Regla práctica para dar a clase:** *listados con scroll infinito o feeds → cursor-based. Paneles de administración con paginación numerada clásica → offset-based suele ser aceptable si la tabla no es gigante.*

> 🧑‍🏫 **Profesor:** si hay tiempo, pide que implementen ambas contra `Course` y comparen el resultado en consola. Si no hay tiempo, al menos que quede clara la tabla de decisión — se van a topar con esto en el bloque de APIs REST (sesión 3) al diseñar el endpoint de listado.

---

## 7. Transacciones y el problema N+1 (25 min)

### 7.1 Transacciones: forma en array vs interactiva

**Forma en array** — varias operaciones independientes que deben ejecutarse todas o ninguna:

```ts
await prisma.$transaction([
  prisma.enrollment.create({ data: { userId, courseId, status: 'ACTIVE' } }),
  prisma.course.update({ where: { id: courseId }, data: { /* ej. contador */ } }),
]);
```

**Forma interactiva** — cuando una operación depende del resultado de la anterior (nuestro caso: comprobar aforo antes de inscribir):

```ts
async function enrollStudent(userId: number, courseId: number) {
  return prisma.$transaction(async (tx) => {
    const course = await tx.course.findUniqueOrThrow({ where: { id: courseId } });
    const currentEnrollments = await tx.enrollment.count({ where: { courseId } });

    if (currentEnrollments >= course.maxSeats) {
      throw new Error('Curso completo');
    }

    return tx.enrollment.create({
      data: { userId, courseId, status: 'ACTIVE' },
    });
  });
}
```

> 🧑‍🏫 **Profesor:** conecta esto explícitamente con la pregunta de la sección 3 sobre condiciones de carrera. Aquí la transacción no elimina el riesgo por sí sola frente a un `@@unique` (eso lo evita duplicados exactos), pero sí evita que el conteo de aforo quede inconsistente si dos inscripciones ocurren casi a la vez sobre el mismo curso — todo se lee y escribe dentro de la misma transacción aislada. Si alguien pregunta por niveles de aislamiento (`isolation levels`), es correcto decir *"existen, Prisma permite configurarlos, pero es un tema para profundizar más adelante — hoy os quedáis con: si varias operaciones deben ser atómicas, van dentro de `$transaction`"*.

### 7.2 El problema N+1

**Código malo** (1 query para los usuarios + N queries, una por usuario):

```ts
const users = await prisma.user.findMany({ where: { role: 'STUDENT' } });

for (const u of users) {
  // ❌ Una query nueva por cada usuario del loop
  const enrollments = await prisma.enrollment.findMany({ where: { userId: u.id } });
  console.log(u.name, enrollments.length);
}
```

Con 100 estudiantes, esto son **101 queries** a la base de datos.

**Código correcto** (1 sola query con `include`):

```ts
const users = await prisma.user.findMany({
  where: { role: 'STUDENT' },
  include: { enrollments: true },
});

for (const u of users) {
  console.log(u.name, u.enrollments.length);
}
```

**Cómo detectarlo en la práctica:** activar el logging de queries de Prisma y contar cuántas se disparan:

```ts
export const prisma = new PrismaClient({
  log: ['query'],
});
```

> 🧑‍🏫 **Profesor:** esto es una demo en vivo obligatoria, no solo teoría. Ejecuta primero la versión mala con el logging activado y que vean en la terminal la ráfaga de queries repetidas. Luego la versión buena y que vean **una sola query** con el `JOIN`/`include`. El contraste visual en la terminal es lo que hace que el concepto se quede.

---

## 8. Práctica guiada (20 min)

**Enunciado para el alumno:**

Sobre `academia-api`, con lo visto hoy:

1. Crear al menos 3 inscripciones (`Enrollment`) distintas usando `connect`, cubriendo los 3 estados (`ACTIVE`, `COMPLETED`, `CANCELLED`).
2. Escribir una query que devuelva, para cada curso, su título y su número de inscritos usando `_count` (sin traer las filas de `Enrollment` completas).
3. Implementar `enrollStudent(userId, courseId)` tal como se ha visto en la sección 7.1, y probarla intentando inscribir a más estudiantes que `maxSeats` en un curso con `maxSeats: 1` — debe lanzar el error de curso completo.
4. Activar `log: ['query']` y comprobar que el punto 2 genera **una sola query**, no N+1.

**Criterio de "hecho":** el intento de inscripción número 2 sobre un curso con `maxSeats: 1` falla de forma controlada (no revienta el proceso, se captura el error).

> 🧑‍🏫 **Profesor:** con solo 20 minutos, este ejercicio es ambicioso — si vas corto de tiempo, prioriza los puntos 1 y 3 (son los que conectan directamente con lo aprendido hoy sobre transacciones) y deja el punto 4 como tarea para antes del jueves.

---

## 9. Cierre y adelanto de la sesión 3 (10 min)

Resumen pedido a los alumnos (no lo digas tú):

- Cuándo una relación N:M necesita modelo explícito.
- Diferencia entre `include` y `select`.
- Por qué usar cursor-based en listados grandes.
- Qué es el problema N+1 y cómo se ve en los logs.

**Adelanto sesión 3 (26 nov):** vamos a exponer todo esto como una **API REST** de verdad con Express — diseño de endpoints, capas (controlador/servicio/repositorio), validación con Zod y manejo de errores centralizado. El modelo de datos de hoy es exactamente lo que se va a exponer mañana.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo de referencia con el schema actualizado (`Category`, `Enrollment`, `EnrollmentStatus`) y el seed extendido
- [ ] Preparado el ejemplo de logging de queries (`log: ['query']`) probado de antemano, con capturas de respaldo por si el live-demo falla
- [ ] Script de seed que fuerce el error de `@@unique` listo para ejecutar dos veces en vivo
- [ ] Curso de prueba con `maxSeats: 1` preparado para la demo de transacciones
- [ ] Enunciado de la práctica (sección 8) copiable en el canal de la clase
