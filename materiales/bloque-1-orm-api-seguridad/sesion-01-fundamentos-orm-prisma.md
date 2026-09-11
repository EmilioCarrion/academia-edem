# Sesión 1 — Fundamentos de ORMs + Prisma

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Lunes 23 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js, TypeScript, Prisma, PostgreSQL, Docker

> Convención del documento: el contenido normal es lo que ve el alumno (teoría, código, ejercicios). Los bloques marcados con `🧑‍🏫 Profesor` son notas solo para ti: timing, qué remarcar, preguntas para lanzar, errores típicos.

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Explicar qué es un ORM y qué problema resuelve frente a SQL puro.
2. Justificar cuándo usar un ORM y cuándo NO (trade-offs).
3. Configurar Prisma en un proyecto Node/TypeScript contra PostgreSQL.
4. Definir modelos en `schema.prisma` y generar migraciones.
5. Hacer operaciones CRUD básicas con Prisma Client.

**Proyecto guía del bloque:** vamos a construir **AcademIA**, una plataforma simple de cursos online (usuarios, cursos, inscripciones). Este mismo dominio se usará en las 5 sesiones del bloque y en la sesión de testing, así que lo que se monte hoy se reutiliza hasta diciembre.

> 🧑‍🏫 **Profesor:** deja esto muy claro al principio — "lo que hagáis hoy no se tira, es la base del resto del bloque". Sube el nivel de atención en el setup porque si alguien se queda atascado en Docker/Prisma hoy, arrastra el problema 5 sesiones.

---

## Requisitos previos / setup antes de clase

Enviar esto por el canal de la clase 2-3 días antes:

- Node.js ≥ 20 instalado
- Docker Desktop instalado y arrancando correctamente
- Extensión de VS Code: **Prisma** (`Prisma.prisma`)
- Cliente de DB opcional para inspección visual: TablePlus / DBeaver / pgAdmin (no obligatorio, usaremos Prisma Studio)

> 🧑‍🏫 **Profesor:** manda un mensaje el día antes pidiendo que confirmen `docker --version` y `node --version` funcionando. Cada minuto de setup roto en clase es un minuto menos de contenido.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:45 | 15 min | Bienvenida y contexto: ¿por qué un ORM ahora? |
| 15:45–16:05 | 20 min | ¿Qué es un ORM? |
| 16:05–16:20 | 15 min | Panorama de ORMs en Node (comparativa) |
| 16:20–16:50 | 30 min | Setup: PostgreSQL con Docker + Prisma init |
| 16:50–17:05 | 15 min | ☕ Descanso |
| 17:05–17:35 | 30 min | `schema.prisma`: modelos y tipos |
| 17:35–18:05 | 30 min | Migraciones + Prisma Studio |
| 18:05–18:35 | 30 min | Prisma Client: CRUD básico |
| 18:35–18:45 | 10 min | ☕ Descanso |
| 18:45–19:20 | 35 min | Práctica guiada: modelar AcademIA |
| 19:20–19:30 | 10 min | Cierre, dudas, adelanto sesión 2 |

---

## 1. Bienvenida y contexto (15 min)

Hasta ahora en el módulo de fundamentos habéis trabajado con SQL directo (`SELECT`, `INSERT`, joins a mano) y con MongoDB desde el driver nativo. Hoy damos un paso más: en el mundo real, la mayoría de backends en Node no escriben SQL a mano para el día a día — usan un **ORM**.

> 🧑‍🏫 **Profesor:** arranca con una pregunta abierta, no con la definición. *"¿Quién ha escrito ya una query con 3 JOINs a mano? ¿Cómo de cómodo os sentisteis manteniendo eso cuando cambiaba el modelo de datos?"* Deja que se quejen un poco de lo tedioso que es mantener SQL a mano y de ahí conecta con "para eso existen los ORMs".

Ejemplo rápido para poner en contexto (no se ejecuta, solo se muestra):

```sql
-- Sin ORM: SQL a mano
SELECT u.id, u.name, c.title
FROM users u
JOIN enrollments e ON e.user_id = u.id
JOIN courses c ON c.id = e.course_id
WHERE u.id = 1;
```

```ts
// Con ORM: Prisma
const user = await prisma.user.findUnique({
  where: { id: 1 },
  include: { enrollments: { include: { course: true } } },
});
```

Misma información, pero la segunda versión es type-safe, autocompletada por el editor, y si cambias el schema, TypeScript te avisa de lo que rompes.

---

## 2. ¿Qué es un ORM? (20 min)

**ORM = Object-Relational Mapping.** Es una capa que traduce entre:

- Tu código (objetos/clases en JS/TS)
- Las filas y tablas de una base de datos relacional

En lugar de escribir SQL, describes tus datos como **modelos** y el ORM genera las queries por ti.

### Ventajas

- **Productividad**: menos código repetitivo (boilerplate) para CRUD.
- **Type-safety**: con Prisma, el cliente generado conoce tu schema — autocompletado y errores en tiempo de compilación.
- **Migraciones versionadas**: los cambios de schema quedan en el historial de git, no en la cabeza de alguien.
- **Portabilidad relativa**: cambiar de PostgreSQL a MySQL es (en teoría) un cambio de configuración, no reescribir todas las queries.
- **Protección contra inyección SQL** por defecto (parametrización automática).

### Desventajas / cuándo NO usar un ORM

- **Queries muy complejas** (reportes, agregaciones pesadas, window functions) — a veces el SQL generado es ineficiente y toca bajar a SQL raw.
- **Curva de abstracción**: si no entiendes qué SQL genera tu ORM por debajo, puedes tener sorpresas de rendimiento (el clásico problema N+1).
- **Overhead** en proyectos muy pequeños o scripts puntuales, donde un `pg` client a pelo es más simple.

> 🧑‍🏫 **Profesor:** aquí es el momento de matar el mito de "el ORM es siempre mejor". Menciona explícitamente el **problema N+1** aunque lo profundicéis en la sesión 2 — solo plantar la semilla: *"Si iteras una lista de usuarios y por cada uno haces una query para sus cursos, son N+1 queries en vez de 1. Los ORMs no te libran de pensar en esto."*

**Pregunta para lanzar a clase:** *"¿Un ORM os protege de inyección SQL al 100%?"* → Respuesta: no del todo, si usas queries raw dentro del ORM (`$queryRawUnsafe` en Prisma) el riesgo vuelve. Se retoma en la sesión 5 (seguridad).

---

## 3. Panorama de ORMs/query builders en Node (15 min)

| Herramienta | Tipo | Puntos fuertes | Cuándo se usa |
|---|---|---|---|
| **Prisma** | ORM | Type-safety excelente, DX moderna, migraciones declarativas | Estándar de facto en proyectos Node/TS nuevos |
| **Sequelize** | ORM | Maduro, muy extendido, más flexible en runtime | Proyectos legacy, equipos que vienen de JS puro |
| **TypeORM** | ORM | Basado en decorators, estilo similar a Hibernate/Java | Equipos con background OOP/Java |
| **Drizzle** | Query builder type-safe | Muy ligero, SQL-like, control fino | Proyectos que quieren type-safety sin "magia" |
| **Knex** | Query builder | Solo construcción de queries, sin modelado | Cuando quieres control total del SQL |
| **Mongoose** | ODM (no relacional) | El que ya conocéis de MongoDB | Bases de datos documentales |

**Por qué Prisma en este curso:**

- Es el que más está pidiendo el mercado ahora mismo en ofertas Node/TS.
- El DX (schema declarativo + cliente autogenerado + Prisma Studio) reduce fricción para aprender el concepto de ORM sin pelearte con la herramienta.
- Migraciones de primera clase, algo que Sequelize/TypeORM hacen peor out-of-the-box.

> 🧑‍🏫 **Profesor:** no te enrolles mucho aquí, es contexto de mercado, no hay que memorizarlo. Si alguien pregunta "¿y por qué no Drizzle?", respuesta honesta: es una alternativa muy válida y más ligera, pero Prisma tiene mejor curva de aprendizaje para quien empieza y es lo que vais a ver más en ofertas de trabajo junior ahora mismo.

---

## 4. Setup: PostgreSQL con Docker + Prisma init (30 min)

### 4.1 Levantar PostgreSQL con Docker Compose

Crear `docker-compose.yml` en la raíz del proyecto:

```yaml
services:
  db:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_USER: academia
      POSTGRES_PASSWORD: academia
      POSTGRES_DB: academia
    ports:
      - "5432:5432"
    volumes:
      - academia_pgdata:/var/lib/postgresql/data

volumes:
  academia_pgdata:
```

```bash
docker compose up -d
docker compose ps   # comprobar que está healthy
```

> 🧑‍🏫 **Profesor:** error típico → puerto 5432 ya ocupado porque alguien tiene Postgres instalado en local. Solución rápida: cambiar el mapeo a `"5433:5432"` y ajustar el `DATABASE_URL` en consecuencia. Ten esto preparado como respuesta rápida, va a pasar en al menos 2-3 portátiles.

### 4.2 Inicializar el proyecto Node

```bash
mkdir academia-api && cd academia-api
npm init -y
npm install prisma --save-dev
npm install @prisma/client
npx prisma init
```

Esto genera:

```
prisma/
  schema.prisma
.env
```

### 4.3 Configurar la conexión

En `.env`:

```
DATABASE_URL="postgresql://academia:academia@localhost:5432/academia?schema=public"
```

> 🧑‍🏫 **Profesor:** aprovecha para remarcar buenas prácticas desde ya, aunque la sesión de seguridad sea en diciembre: `.env` va en `.gitignore` desde el primer commit. Pide que lo comprueben ahora mismo, en vivo: `cat .gitignore`.

---

## 5. `schema.prisma`: modelos y tipos (30 min)

Estructura base del archivo (ya generada por `prisma init`, solo falta el datasource que confirmamos y añadir el generator):

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

### Primer modelo: `User`

```prisma
model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String
  password  String
  role      Role     @default(STUDENT)
  createdAt DateTime @default(now())
}

enum Role {
  STUDENT
  INSTRUCTOR
  ADMIN
}
```

Explicar campo a campo:

- `@id` → clave primaria.
- `@default(autoincrement())` → equivalente a `SERIAL` en Postgres.
- `@unique` → constraint de unicidad a nivel de DB, no solo validación en código.
- `enum` → Prisma lo traduce a un tipo `ENUM` nativo de Postgres.
- `@default(now())` → timestamp automático en el `INSERT`.

### Segundo modelo con relación simple: `Course`

```prisma
model Course {
  id           Int      @id @default(autoincrement())
  title        String
  description  String?
  price        Decimal  @db.Decimal(10, 2)
  createdAt    DateTime @default(now())

  instructorId Int
  instructor   User     @relation(fields: [instructorId], references: [id])
}
```

> 🧑‍🏫 **Profesor:** este es el primer contacto con relaciones (1:N Course→User como instructor). No profundices en `include`/queries anidadas todavía — eso es el grueso de la sesión 2. Aquí el objetivo es solo que entiendan que `@relation` declara una FK. Si preguntan por relaciones N:M (como `Enrollment`), diles literalmente: *"llegamos el miércoles, hoy solo dejamos el terreno preparado"*.

**Tipos más comunes en Prisma** (tabla de referencia rápida):

| Prisma | PostgreSQL | Uso típico |
|---|---|---|
| `String` | `TEXT` / `VARCHAR` | texto |
| `Int` | `INTEGER` | ids, contadores |
| `Decimal` | `DECIMAL` | dinero (nunca `Float` para precios) |
| `Boolean` | `BOOLEAN` | flags |
| `DateTime` | `TIMESTAMP` | fechas |
| `Json` | `JSONB` | datos semi-estructurados |

> 🧑‍🏫 **Profesor:** remarca fuerte lo de `Decimal` vs `Float` para dinero — es un error clásico que arrastran de otros cursos. Con `Float` un precio de `19.99` puede acabar como `19.990000000000002` por representación binaria. Este es un buen "dato curioso" que se queda grabado.

---

## 6. Migraciones + Prisma Studio (30 min)

### 6.1 Crear la primera migración

```bash
npx prisma migrate dev --name init
```

Qué hace este comando (explicarlo paso a paso, es importante que no sea "magia"):

1. Compara el `schema.prisma` con el estado actual de la DB.
2. Genera un archivo SQL en `prisma/migrations/<timestamp>_init/migration.sql`.
3. Ejecuta ese SQL contra la base de datos.
4. Regenera el Prisma Client con los tipos actualizados.

Mostrar el SQL generado:

```sql
-- Abrir prisma/migrations/xxxx_init/migration.sql y leerlo en clase
CREATE TABLE "User" (...);
CREATE TABLE "Course" (...);
```

> 🧑‍🏫 **Profesor:** este es un momento clave — abre el archivo `.sql` generado en pantalla y léelo con ellos. El objetivo pedagógico es que vean que **no es magia**, es SQL real y versionado en git. Pregunta: *"¿Qué pasaría si dos personas del equipo generan migraciones en paralelo sobre el mismo schema?"* → gancho para hablar de conflictos de migración (se puede resolver ahora brevemente: hay que rebasar y regenerar, igual que con cualquier archivo versionado).

### 6.2 Prisma Studio — inspección visual

```bash
npx prisma studio
```

Abre una UI en `localhost:5555` para ver/editar filas directamente. Útil para depurar sin salir del flujo de Prisma.

> 🧑‍🏫 **Profesor:** deja 5 minutos para que todos abran Studio y creen una fila de `User` a mano, así ven el dato reflejado antes de tocar código. Ayuda a que "confíen" en que la DB está realmente ahí.

### 6.3 `migrate dev` vs `migrate deploy` (mención breve)

- `migrate dev`: uso en desarrollo local, interactivo, puede resetear la DB si detecta conflictos.
- `migrate deploy`: uso en CI/CD y producción, solo aplica migraciones pendientes, no pregunta nada.

> 🧑‍🏫 **Profesor:** solo mencionarlo, no hay que practicarlo hoy. Se retoma cuando lleguéis al bloque de DevOps/CI-CD más adelante en el máster.

---

## 7. Prisma Client: CRUD básico (30 min)

Instanciar el cliente (`src/db.ts`):

```ts
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
```

> 🧑‍🏫 **Profesor:** remarca que `PrismaClient` debe instanciarse **una sola vez** y reutilizarse (patrón singleton), no crear una instancia nueva por request — si no, se agotan las conexiones a la DB. Esto conecta directamente con problemas reales de producción.

### Create

```ts
const user = await prisma.user.create({
  data: {
    email: 'ana@academia.dev',
    name: 'Ana',
    password: 'hashed-password-placeholder',
    role: 'INSTRUCTOR',
  },
});
```

> 🧑‍🏫 **Profesor:** el `password` en texto plano es intencional por ahora — anuncia explícitamente *"esto es un placeholder, en la sesión 4 lo hasheamos con bcrypt, hoy nos centramos solo en el ORM"*. Que quede dicho en voz alta para que nadie se lleve la costumbre de guardar contraseñas en claro.

### Read

```ts
// Buscar uno por clave única
const user = await prisma.user.findUnique({ where: { email: 'ana@academia.dev' } });

// Buscar muchos con filtro
const instructors = await prisma.user.findMany({ where: { role: 'INSTRUCTOR' } });

// Buscar por id o null si no existe
const maybeUser = await prisma.user.findUnique({ where: { id: 999 } });
```

### Update

```ts
const updated = await prisma.user.update({
  where: { id: user.id },
  data: { name: 'Ana García' },
});
```

### Delete

```ts
await prisma.user.delete({ where: { id: user.id } });
```

### Contar y comprobar existencia

```ts
const total = await prisma.user.count();
const exists = await prisma.user.findUnique({ where: { email: 'ana@academia.dev' } }) !== null;
```

> 🧑‍🏫 **Profesor:** haz que todo el mundo ejecute create → read → update → delete en vivo contra su propia DB, no solo que lo vean en pantalla. Es la parte que más fija el aprendizaje de hoy.

---

## 8. Práctica guiada: modelar AcademIA (35 min)

**Enunciado para el alumno:**

Vais a extender el schema de `academia-api` añadiendo lo necesario para representar el catálogo de cursos. Con lo visto hoy:

1. Añadir al modelo `Course` un campo `published: Boolean` (por defecto `false`).
2. Crear un modelo `Category` (`id`, `name` único) — **sin relacionarlo todavía con `Course`**, eso se hace mañana/miércoles cuando veamos relaciones N:M en profundidad.
3. Generar la migración correspondiente (`npx prisma migrate dev --name add_category_and_published`).
4. Escribir un script `src/seed-manual.ts` que:
   - Cree 1 instructor.
   - Cree 2 cursos asociados a ese instructor, uno `published: true` y otro `false`.
   - Cree 2 categorías.
   - Haga un `findMany` de cursos publicados y lo imprima por consola.
5. Ejecutarlo con `npx tsx src/seed-manual.ts` (o `ts-node`, según lo que tengáis configurado en el máster).

**Criterio de "hecho":** el script corre sin errores y la salida por consola muestra solo el curso `published: true`.

> 🧑‍🏫 **Profesor:** circula por la sala en estos 35 minutos, no te sientes. Los bloqueos típicos son: (a) olvidar volver a generar el cliente tras migrar — normalmente `migrate dev` ya lo hace solo, pero si alguien corre `prisma generate` a mano y luego migra en otro orden se lía; (b) el `Decimal` de `price` da un tipo especial de Prisma (`Prisma.Decimal`) que no es un `number` de JS directo — si alguien intenta sumarlo o compararlo como número plano, dará error o comportamiento raro. Tenlo anotado como ayuda rápida.

**Extensión opcional para quien termine antes:**

- Añadir un campo `level` a `Course` como `enum` (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`).
- Filtrar en el script los cursos por `level`.

---

## 9. Cierre y adelanto de la sesión 2 (10 min)

Resumen de lo aprendido hoy (pedir que lo digan ellos, no darlo tú):

- Qué es un ORM y cuándo NO usarlo.
- Prisma: schema → migración → cliente.
- CRUD básico con Prisma Client.

**Adelanto sesión 2 (25 nov):** relaciones 1:N y N:M "de verdad" (la tabla `Enrollment` que conecta `User` y `Course`), `include`/`select`, paginación, transacciones y el problema N+1 en detalle.

> 🧑‍🏫 **Profesor:** cierra pidiendo que **no borren su Docker/DB** — el miércoles se sigue trabajando sobre la misma base de `academia-api`. Si alguien tuvo problemas de setup hoy, resuélvelo antes del miércoles (canal de dudas / 15 min antes de la próxima clase), no dejes que se acumule.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo base `academia-api` de referencia con la solución completa, para comparar si algo falla en clase
- [ ] `docker-compose.yml` de referencia probado en tu máquina
- [ ] Slides/demo en vivo del apartado 4 (setup) preparado para compartir pantalla
- [ ] Enunciado de la práctica (sección 8) copiable en el canal de la clase
- [ ] Snippet de solución de la práctica guardado aparte, por si hay que destaparlo al final
