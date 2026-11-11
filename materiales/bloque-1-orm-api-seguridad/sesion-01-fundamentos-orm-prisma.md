# Sesión 1 — Fundamentos de ORMs + Prisma

**Bloque:** ORMs, APIs REST y Seguridad
**Fecha:** Lunes 23 de noviembre · 15:30–19:30 (4h)
**Stack:** Node.js ≥ 24, TypeScript, Prisma 7, PostgreSQL 16, Docker

> Convención del documento: el contenido normal es lo que ve el alumno (teoría, código, ejercicios). Los bloques marcados con `🧑‍🏫 Profesor` son notas solo para ti: timing, qué remarcar, preguntas para lanzar, errores típicos.

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Explicar qué es un ORM y qué problema resuelve frente a SQL puro.
2. Justificar cuándo usar un ORM y cuándo NO (trade-offs).
3. Configurar Prisma 7 en un proyecto Node/TypeScript contra PostgreSQL.
4. Definir modelos en `schema.prisma`, generar migraciones y el cliente.
5. Hacer operaciones CRUD básicas con Prisma Client.
6. Revisar código CRUD generado por IA y detectar por qué no funciona con su versión.

**Proyecto guía del bloque:** vamos a construir **AcademIA**, una plataforma simple de cursos online (usuarios, cursos, inscripciones). Este mismo dominio se usará en las 5 sesiones del bloque y en la sesión de testing, así que lo que se monte hoy se reutiliza hasta diciembre.

> 🧑‍🏫 **Profesor:** deja esto muy claro al principio — "lo que hagáis hoy no se tira, es la base del resto del bloque". Sube el nivel de atención en el setup porque si alguien se queda atascado en Docker/Prisma hoy, arrastra el problema 5 sesiones.

> 🧑‍🏫 **Profesor:** existe un repo de referencia `academia-api` con una rama por sesión: `sN-start` (punto de partida) y `sN-end` (solución). Hoy se parte de cero (`s1-start` solo tiene el README) y `s1-end` se destapa al cierre. Quien se quede atrás puede engancharse el miércoles con `git checkout s2-start` (ver §9). El repo es **privado por ahora**: cómo se distribuye a los alumnos está pendiente de cerrar con coordinación.

---

## Requisitos previos / setup antes de clase

Enviar esto por el canal de la clase 2-3 días antes:

- **Node.js ≥ 24** instalado → comprobad `node --version`
- **Docker Desktop** instalado y arrancando → comprobad `docker --version`
- Descargad ya la imagen de PostgreSQL (pesa, mejor en casa que con la wifi de clase): `docker pull postgres:16`
- **git** instalado
- Extensión de VS Code: **Prisma** (`Prisma.prisma`)
- Cliente de DB opcional para inspección visual: TablePlus / DBeaver / pgAdmin (no obligatorio, usaremos Prisma Studio)

> 🧑‍🏫 **Profesor:** manda un mensaje el día antes pidiendo que confirmen `node --version` (≥ 24), `docker --version` y que el `docker pull postgres:16` terminó. Cada minuto de setup roto en clase es un minuto menos de contenido.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Bienvenida y contexto: ¿por qué un ORM ahora? |
| 15:40–16:00 | 20 min | ¿Qué es un ORM? |
| 16:00–16:10 | 10 min | Panorama de ORMs en Node (comparativa) |
| 16:10–16:40 | 30 min | Setup: PostgreSQL con Docker + Prisma 7 init |
| 16:40–16:50 | 10 min | TypeScript mínimo |
| 16:50–17:05 | 15 min | ☕ Descanso |
| 17:05–17:35 | 30 min | `schema.prisma`: modelos y tipos |
| 17:35–18:05 | 30 min | Migraciones, `prisma generate` y Prisma Studio |
| 18:05–18:35 | 30 min | Prisma Client: CRUD revisando código generado por IA |
| 18:35–18:45 | 10 min | ☕ Descanso |
| 18:45–19:20 | 35 min | Práctica guiada: modelar AcademIA |
| 19:20–19:30 | 10 min | Cierre, dudas, adelanto sesión 2 |

---

## 1. Bienvenida y contexto (10 min)

Hasta ahora en el módulo de fundamentos habéis trabajado con SQL directo (`SELECT`, `INSERT`, joins a mano) y con MongoDB (driver nativo o Mongoose). Hoy damos un paso más: en el mundo real, la mayoría de backends en Node no escriben SQL a mano para el día a día — usan un **ORM**.

> 🧑‍🏫 **Profesor:** arranca con una pregunta abierta, no con la definición. *"¿Quién ha escrito ya una query con 3 JOINs a mano? ¿Cómo de cómodo os sentisteis manteniendo eso cuando cambiaba el modelo de datos?"* Deja que se quejen un poco de lo tedioso que es mantener SQL a mano y de ahí conecta con "para eso existen los ORMs".

> 🧑‍🏫 **Profesor:** confirma con el profesor del bloque Node si vieron MongoDB con el driver nativo o con Mongoose, y ajusta esta frase y la fila de Mongoose de §3.

Ejemplo rápido para poner en contexto (no se ejecuta, solo se muestra):

```sql
-- Sin ORM: SQL a mano
SELECT * FROM "Course" WHERE "published" = true;
```

```ts
// Con ORM: Prisma
const published = await prisma.course.findMany({ where: { published: true } });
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

## 3. Panorama de ORMs/query builders en Node (10 min)

| Herramienta | Tipo | Puntos fuertes | Cuándo se usa |
|---|---|---|---|
| **Prisma** | ORM | Type-safety excelente, DX moderna, migraciones declarativas | Estándar de facto en proyectos Node/TS nuevos |
| **Sequelize** | ORM | Maduro, muy extendido, más flexible en runtime | Proyectos legacy, equipos que vienen de JS puro |
| **TypeORM** | ORM | Basado en decorators, estilo similar a Hibernate/Java | Equipos con background OOP/Java |
| **Drizzle** | Query builder type-safe | Muy ligero, SQL-like, control fino | Proyectos que quieren type-safety sin "magia" |
| **Knex** | Query builder | Solo construcción de queries, sin modelado | Cuando quieres control total del SQL |
| **Mongoose** | ODM (no relacional) | Modelos y validación sobre MongoDB | Bases de datos documentales |

**Por qué Prisma en este curso:** es de los más pedidos en ofertas Node/TS, el schema declarativo + cliente autogenerado + Prisma Studio reduce fricción para aprender el concepto de ORM, y las migraciones son de primera clase.

> 🧑‍🏫 **Profesor:** 10 minutos, no más: es contexto de mercado, no hay que memorizarlo. Si alguien pregunta "¿y por qué no Drizzle?", respuesta honesta: es una alternativa muy válida y más ligera, pero Prisma tiene mejor curva de aprendizaje para quien empieza.

---

## 4. Setup: PostgreSQL con Docker + Prisma 7 init (30 min)

### 4.1 Crear el proyecto y el repo git

```bash
mkdir academia-api && cd academia-api
git init
npm init -y
npm pkg set type=module
```

`"type": "module"` es obligatorio: Prisma 7 genera el cliente como ES modules.

### 4.2 Levantar PostgreSQL con Docker Compose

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
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U academia"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  academia_pgdata:
```

```bash
docker compose up -d
docker compose ps   # esperad a ver (healthy) en STATUS
```

El `healthcheck` con `pg_isready` es lo que hace que `docker compose ps` diga `healthy`: sin él solo sabes que el contenedor arrancó, no que Postgres acepta conexiones.

> 🧑‍🏫 **Profesor:** error típico → puerto 5432 ya ocupado porque alguien tiene Postgres instalado en local. Solución rápida: cambiar el mapeo a `"5433:5432"` y ajustar el `DATABASE_URL` en consecuencia. Ten esto preparado como respuesta rápida, va a pasar en al menos 2-3 portátiles.

> 🧑‍🏫 **Profesor:** usamos `postgres:16` a propósito. La última es la 18, pero cambia la ruta del volumen (`/var/lib/postgresql`); si alguien sube de versión por su cuenta, que sepa que el `volumes:` también cambia.

### 4.3 Instalar dependencias (Prisma 7 fijado)

```bash
npm i -D prisma@7 typescript tsx @types/node
npm i @prisma/client@7 @prisma/adapter-pg pg dotenv
```

- `prisma` (CLI) y `@prisma/client` **fijados a la 7**. Sin el `@7`, hoy `npm` instala la 8, que está en release candidate.
- `typescript` + `@types/node`: tipos. `tsx`: ejecuta `.ts` directamente, sin compilar.
- `@prisma/adapter-pg` + `pg`: en Prisma 7 el cliente se conecta a Postgres a través de un *driver adapter*, es obligatorio.
- `dotenv`: Prisma 7 ya **no** carga el `.env` solo.

> 🧑‍🏫 **Profesor:** dos avisos que van a salir y no son errores. (1) npm 11 bloquea por defecto los scripts de instalación de las dependencias y muestra avisos de "allow-scripts": para este stack es inocuo, `migrate`, `generate`, `tsx` (y `argon2` en la sesión 4) funcionan igual. (2) `npm i typescript` instala TypeScript 7; para nosotros es transparente.

### 4.4 Inicializar Prisma

```bash
npx prisma init --datasource-provider postgresql
```

Esto genera:

```
prisma/
  schema.prisma       ← modelos
prisma7.config.ts     ← configuración de Prisma (incluida la URL de la DB)
.env                  ← DATABASE_URL
.gitignore
```

En `.env` (y copia el mismo contenido a `.env.example`, que sí se sube a git como plantilla):

```
DATABASE_URL="postgresql://academia:academia@localhost:5432/academia"
```

`prisma7.config.ts` (generado; no hace falta tocarlo):

```ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
```

> 🧑‍🏫 **Profesor:** `prisma init` también deja en el proyecto carpetas de *skills* para agentes de IA (`.claude/`, `.agents/`, `.windsurf/`, `skills-lock.json`). Úsalo para el hilo de IA: *"vuestras herramientas ya escriben instrucciones para agentes en vuestro repo: miradlas antes de commitearlas"*. Abrid una en clase, leedla, y decidid. En el repo de referencia se borraron: `rm -rf .claude .agents .windsurf skills-lock.json`.

### 4.5 `.gitignore` y primer commit

Comprobad que el `.gitignore` generado contiene al menos:

```
node_modules
.env
/generated/prisma
```

```bash
cat .gitignore
git add .
git status          # .env NO debe aparecer en la lista
git commit -m "Setup inicial: Postgres + Prisma 7"
```

> 🧑‍🏫 **Profesor:** buenas prácticas desde ya, aunque la sesión de seguridad sea en diciembre: `.env` fuera de git desde el primer commit. Pídeles que lo comprueben en vivo con `git status` antes de hacer el commit; si `.env` aparece, se para todo hasta arreglarlo.

---

## 5. TypeScript mínimo (10 min)

Lo justo para leer y escribir el código de este bloque. Configuración (`tsconfig.json` en la raíz):

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true,
    "noEmit": true
  },
  "include": ["src", "prisma7.config.ts"]
}
```

Y un script en `package.json` para comprobar tipos:

```json
"scripts": {
  "typecheck": "tsc --noEmit"
},
```

Cinco ideas que vais a ver hoy:

1. **Anotaciones de tipo**: `name: string`, `id: number`. Con `strict: true`, TypeScript se queja si algo puede ser `undefined` o `null` y no lo compruebas.
2. **Tipos que no escribes tú**: Prisma genera los tipos a partir del schema. `findUnique` devuelve `User | null`, y por eso hay que escribir `found?.name` (optional chaining).
3. **`async`/`await`**: todas las operaciones de Prisma devuelven promesas.
4. **ES modules con extensión `.js`**: con `NodeNext`, los imports relativos llevan `.js` aunque el archivo sea `.ts` → `import { prisma } from './db.js';`. Es el error número uno del primer día.
5. **Ejecutar vs comprobar**: `npx tsx src/archivo.ts` ejecuta (no comprueba tipos); `npm run typecheck` comprueba tipos (no ejecuta).

> 🧑‍🏫 **Profesor:** **pendiente de confirmar con coordinación** si han visto TypeScript en el bloque Node. Si ya lo dominan, reduce esto a los puntos 4 y 5 (los que más se atascan) y regala los minutos al setup. Si no lo han visto, no profundices más: el tipado lo irán absorbiendo leyendo lo que genera Prisma.

---

## 6. `schema.prisma`: modelos y tipos (30 min)

Estructura base del archivo (generada por `prisma init`):

```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
}
```

Dos cambios respecto a lo que veréis en tutoriales antiguos (Prisma ≤ 6):

- El generator es `prisma-client` y escribe el cliente en `generated/prisma` (dentro de vuestro proyecto, ignorado en git), no en `node_modules`.
- El `datasource` ya no lleva `url`: la URL vive en `prisma7.config.ts`.

### Primer modelo: `User`

```prisma
model User {
  id            Int      @id @default(autoincrement())
  email         String   @unique
  name          String
  password      String
  role          Role     @default(STUDENT)
  createdAt     DateTime @default(now())

  coursesTaught Course[]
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
- `coursesTaught Course[]` → el lado "muchos" de la relación con `Course` (ver abajo). No crea ninguna columna: solo le dice a Prisma que desde un usuario se puede navegar a sus cursos.

### Segundo modelo con relación simple: `Course`

```prisma
model Course {
  id           Int      @id @default(autoincrement())
  title        String
  description  String?
  price        Decimal  @db.Decimal(10, 2)
  level        Level    @default(BEGINNER)
  createdAt    DateTime @default(now())

  instructorId Int
  instructor   User     @relation(fields: [instructorId], references: [id])
}

enum Level {
  BEGINNER
  INTERMEDIATE
  ADVANCED
}
```

> 🧑‍🏫 **Profesor:** este es el primer contacto con relaciones (1:N User→Course como instructor). Remarca que Prisma **exige los dos lados**: `instructor` en `Course` (el que tiene la FK) y `coursesTaught` en `User`. Si alguien olvida `coursesTaught`, la migración falla con un error de validación del schema; `npx prisma format` lo añade solo. No profundices en `include`/queries anidadas todavía — eso es el grueso de la sesión 2. Si preguntan por N:M (como las inscripciones), diles literalmente: *"llegamos el miércoles, hoy solo dejamos el terreno preparado"*.

> 🧑‍🏫 **Profesor:** `level` es parte del modelo base, no un extra: las sesiones 2 y 3 lo usan (filtros del listado). Que nadie se lo salte.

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

## 7. Migraciones, `prisma generate` y Prisma Studio (30 min)

### 7.1 Crear la primera migración

```bash
npx prisma migrate dev --name init
npx prisma generate
```

Qué hacen estos comandos (explicarlo paso a paso, es importante que no sea "magia"):

1. `migrate dev` compara el `schema.prisma` con el estado actual de la DB.
2. Genera un archivo SQL en `prisma/migrations/<timestamp>_init/migration.sql`.
3. Ejecuta ese SQL contra la base de datos.
4. `generate` crea el Prisma Client con los tipos de vuestro schema en `generated/prisma`. **En Prisma 7, `migrate dev` ya no lo hace**: después de cada migración, `npx prisma generate`.

Mostrar el SQL generado (fragmento):

```sql
-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'INSTRUCTOR', 'ADMIN');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

> 🧑‍🏫 **Profesor:** este es un momento clave — abre el archivo `.sql` generado en pantalla y léelo con ellos. El objetivo pedagógico es que vean que **no es magia**, es SQL real y versionado en git. Fíjate con ellos en que `coursesTaught` no aparece en ninguna tabla (solo existe en Prisma) y en que `@unique` es un índice. Pregunta: *"¿Qué pasaría si dos personas del equipo generan migraciones en paralelo sobre el mismo schema?"* → gancho para hablar de conflictos de migración (se puede resolver ahora brevemente: hay que rebasar y regenerar, igual que con cualquier archivo versionado).

> 🧑‍🏫 **Profesor:** el olvido de `prisma generate` es EL error del bloque: el schema dice una cosa y el cliente otra, y TypeScript se queja de campos "que no existen". Repítelo cada vez que haya una migración.

### 7.2 Prisma Studio — inspección visual

```bash
npx prisma studio
```

Abre una UI en `localhost:5555` para ver/editar filas directamente. Útil para depurar sin salir del flujo de Prisma.

> 🧑‍🏫 **Profesor:** deja 5 minutos para que todos abran Studio y creen una fila de `User` a mano, así ven el dato reflejado antes de tocar código. Ayuda a que "confíen" en que la DB está realmente ahí.

### 7.3 `migrate dev` vs `migrate deploy` (mención breve)

- `migrate dev`: uso en desarrollo local, interactivo, puede resetear la DB si detecta conflictos.
- `migrate deploy`: uso en CI/CD y producción, solo aplica migraciones pendientes, no pregunta nada.

> 🧑‍🏫 **Profesor:** solo mencionarlo, no hay que practicarlo hoy. Se retoma cuando lleguéis al bloque de DevOps/CI-CD más adelante en el máster.

Commit: `git add . && git commit -m "Modelos User y Course"`.

---

## 8. Prisma Client: CRUD revisando código generado por IA (30 min)

Le hemos pedido a un asistente de IA: *"Escríbeme un script con Prisma que haga create, read, update y delete de un usuario en mi proyecto AcademIA"*. Esto es lo que devolvió (`s1-crud.ia.ts`, lo tenéis en el canal):

```ts
import { PrismaClient } from '@prisma/client';

async function createUser(email: string, name: string) {
  const prisma = new PrismaClient();
  return prisma.user.create({
    data: { email, name, password: 'ana1234', role: 'INSTRUCTOR' },
  });
}

async function getUser(email: string) {
  const prisma = new PrismaClient();
  return prisma.user.findFirst({ where: { email } });
}

async function renameUser(id: number, name: string) {
  const prisma = new PrismaClient();
  try {
    return await prisma.user.update({ where: { id }, data: { name } });
  } catch (e) {
    console.log('Error');
  }
}

async function deleteUser(id: number) {
  const prisma = new PrismaClient();
  await prisma.user.delete({ where: { id } });
}

const user = await createUser('ana@academia.dev', 'Ana');
console.log(await getUser(user.email));
await renameUser(user.id, 'Ana García');
await deleteUser(user.id);
```

### 8.1 Revisión (10 min: 5 individual + 5 en parejas)

¿Lo aceptaríais en una PR? Revisadlo **antes de ejecutarlo** con esta checklist:

- [ ] ¿La forma de importar y crear el cliente coincide con la versión de Prisma que tenéis instalada? (mirad `package.json`)
- [ ] ¿Cuántas instancias de `PrismaClient` se crean? ¿Qué pasaría en una API con cientos de peticiones?
- [ ] `email` es `@unique`: ¿es el método de búsqueda adecuado?
- [ ] ¿Hay datos sensibles en claro?
- [ ] Si una operación falla, ¿se entera alguien?
- [ ] ¿Se cierra la conexión? ¿Tiene estructura de script?

### 8.2 Ejecutarlo

Guardadlo como `src/crud.ia.ts` y:

```bash
npx tsx src/crud.ia.ts
```

```
SyntaxError: … does not provide an export named 'PrismaClient'
```

No arranca. Es la API de Prisma ≤ 6: la IA ha aprendido de código antiguo y **no sabe qué versión tenéis instalada; vosotros sí**.

> 🧑‍🏫 **Profesor:** la clave completa está en `ia-review/CLAVE-PROFESOR.md` (S1). Fallos: (1) import/`new PrismaClient()` sin adapter → no arranca en Prisma 7 (el más valioso: *"leed el changelog"*); (2) una instancia por función → cada una abre su pool, conexiones agotadas en una API; (3) `findFirst` sobre un campo `@unique` → `findUnique`; (4) contraseña en claro (se arregla en la sesión 4 con Argon2id); (5) `catch { console.log('Error') }` se traga el error y `renameUser` devuelve `undefined`; (6) sin `main()` ni `$disconnect()`. Si alguien quiere generar el suyo en vivo con su asistente, perfecto como extra: que lo compare con este.

### 8.3 Corregirlo (10 min)

Primero, **una sola instancia** del cliente para todo el proyecto, con el adapter de Postgres (`src/db.ts`):

```ts
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// Una sola instancia para toda la aplicación (no una por request).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });
```

El cliente se importa del código **generado** (`../generated/prisma/client.js`), no de `@prisma/client`.

Ahora escribid vuestro `src/crud.ts`. Solución de referencia:

```ts
// Ejecutar: npx tsx src/crud.ts
import { prisma } from './db.js';

async function main() {
  // Create
  const user = await prisma.user.create({
    data: {
      email: `ana+${Date.now()}@academia.dev`, // único en cada ejecución
      name: 'Ana',
      password: 'hashed-password-placeholder', // sesión 4: Argon2id
      role: 'INSTRUCTOR',
    },
  });
  console.log('create →', user);

  // Read: uno por clave única, muchos con filtro
  const found = await prisma.user.findUnique({ where: { email: user.email } });
  const instructors = await prisma.user.findMany({ where: { role: 'INSTRUCTOR' } });
  console.log('findUnique →', found?.name, '| instructores:', instructors.length);

  // Si no existe → null (no excepción)
  const maybeUser = await prisma.user.findUnique({ where: { id: 999_999 } });
  console.log('id inexistente →', maybeUser);

  // Update
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: 'Ana García' },
  });
  console.log('update →', updated.name);

  // Count
  console.log('total usuarios →', await prisma.user.count());

  // Delete
  await prisma.user.delete({ where: { id: user.id } });
  console.log('delete → ok');
}

main().finally(() => prisma.$disconnect());
```

Las operaciones, en una línea cada una:

- **`create`**: inserta una fila y devuelve el objeto creado (con su `id`). Si el `email` ya existe, falla (constraint `@unique`): por eso el `Date.now()` en el email, para poder ejecutar el script varias veces.
- **`findUnique`**: busca por un campo `@id` o `@unique`. Devuelve el objeto o `null` si no existe, nunca lanza.
- **`findMany`**: lista con filtro (`where`). Devuelve un array, vacío si no hay coincidencias.
- **`update`**: modifica por clave única. Si no existe la fila, **lanza** error (no devuelve `null`).
- **`count`**: cuenta filas, con o sin `where`.
- **`delete`**: borra por clave única; también lanza si no existe.
- **`main().finally(() => prisma.$disconnect())`**: la plantilla de todos nuestros scripts. Envuelve el código en una función y cierra la conexión pase lo que pase, para que el proceso termine.

```bash
npx tsx src/crud.ts
rm src/crud.ia.ts   # no se commitea: rompería el typecheck
```

> 🧑‍🏫 **Profesor:** 10 min de puesta en común: que cada pareja diga un fallo que encontró y cuál se le escapó. Insiste en que todo el mundo ejecute `crud.ts` contra su propia DB, no solo que lo vea en pantalla. Cierre: *"La IA no es el problema; el problema es aceptar código que no sabes revisar. Hoy habéis revisado."*

---

## 9. Práctica guiada: modelar AcademIA (35 min)

**Enunciado para el alumno:**

Vais a extender el schema de `academia-api` añadiendo lo necesario para representar el catálogo de cursos. Con lo visto hoy:

1. Añadir al modelo `Course` un campo `published` booleano, `false` por defecto.
2. Crear un modelo `Category` (`id`, `name` único) — **sin relacionarlo todavía con `Course`**: lo haremos el miércoles (sesión 2), cuando una categoría tenga muchos cursos (1:N).
3. Generar la migración y el cliente:
   ```bash
   npx prisma migrate dev --name add_category_and_published
   npx prisma generate
   ```
4. Escribir un script `src/seed-manual.ts` que:
   - Cree 1 instructor.
   - Cree 2 cursos de ese instructor, uno publicado y otro no, con distinto `level`.
   - Cree 2 categorías.
   - Haga un `findMany` de cursos publicados y lo imprima por consola.
   - **Se pueda ejecutar dos veces seguidas** sin fallar ni duplicar datos (pista: `email` y `name` son `@unique` → `upsert`).
5. Ejecutarlo con `npx tsx src/seed-manual.ts`, dos veces.

**Criterio de "hecho":**

- El script corre sin errores y la salida por consola muestra solo el curso publicado.
- Se puede ejecutar dos veces seguidas sin error, y en Prisma Studio no hay usuarios, cursos ni categorías duplicados.
- Commit hecho (`git status` limpio, sin `.env`).

> 🧑‍🏫 **Profesor:** circula por la sala en estos 35 minutos, no te sientes. Bloqueos típicos: (a) olvidar `npx prisma generate` tras migrar → TypeScript dice que `published` o `prisma.category` no existen; (b) `create` en vez de `upsert` → la segunda ejecución falla con `P2002` (violación de `@unique`), que es justo lo que el criterio de "hecho" quiere provocar; (c) `Course` no tiene ningún campo único aparte del `id`, así que no admite `upsert` por título: la solución de referencia borra los cursos de ese instructor y los vuelve a crear; (d) el `Decimal` de `price` llega como `Prisma.Decimal`, no como `number` de JS — si alguien intenta sumarlo o compararlo como número plano, dará error o comportamiento raro.

**Extensión para quien termine antes:**

- Imprimir también solo los cursos publicados de nivel `BEGINNER` (dos condiciones en el mismo `where`).
- Mirar en `prisma/migrations/` el SQL de la segunda migración: ¿qué `ALTER TABLE` ha generado `published`?

**Solución de referencia** (destapar al final):

```ts
// Sesión 1 · Práctica guiada. Ejecutar: npx tsx src/seed-manual.ts
// Se puede ejecutar varias veces seguidas: upsert no duplica.
import { prisma } from './db.js';

async function main() {
  const instructor = await prisma.user.upsert({
    where: { email: 'marta@academia.dev' },
    update: {},
    create: {
      email: 'marta@academia.dev',
      name: 'Marta',
      password: 'hashed-password-placeholder',
      role: 'INSTRUCTOR',
    },
  });

  // Course no tiene ningún campo único aparte del id: limpiamos los de este instructor
  await prisma.course.deleteMany({ where: { instructorId: instructor.id } });
  await prisma.course.createMany({
    data: [
      { title: 'TypeScript desde cero', price: 49.99, published: true, level: 'BEGINNER', instructorId: instructor.id },
      { title: 'Prisma avanzado', price: 79.99, published: false, level: 'ADVANCED', instructorId: instructor.id },
    ],
  });

  for (const name of ['Backend', 'Bases de datos']) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  const published = await prisma.course.findMany({ where: { published: true } });
  console.log(published);
}

main().finally(() => prisma.$disconnect());
```

---

## 10. Cierre y adelanto de la sesión 2 (10 min)

Resumen de lo aprendido hoy (pedir que lo digan ellos, no darlo tú):

- Qué es un ORM y cuándo NO usarlo.
- Prisma 7: schema → `migrate dev` → `generate` → cliente.
- CRUD básico con Prisma Client, y por qué hay que revisar lo que genera la IA.

**Adelanto sesión 2 (miércoles 25 nov):** relaciones 1:N (`Category` → `Course`) y N:M "de verdad" (la tabla `Enrollment` que conecta `User` y `Course`), `include`/`select`, paginación, transacciones y el problema N+1 en detalle.

> 🧑‍🏫 **Profesor:** cierra pidiendo que **no borren su Docker/DB** — el miércoles se sigue trabajando sobre la misma base de `academia-api`. Si alguien tuvo problemas de setup hoy, resuélvelo antes del miércoles (canal de dudas / 15 min antes de la próxima clase), no dejes que se acumule.

> 🧑‍🏫 **Profesor:** destapa ahora `s1-end`. Para quien se quede atrás, la red de seguridad es la rama `s2-start` del repo de referencia (idéntica a `s1-end`). Cada rama es una foto del proyecto al empezar esa sesión; `git checkout s2-start` cambia todos los archivos a esa foto. Después, como dice el README: `npm install`, `cp .env.example .env`, `docker compose up -d`, `npx prisma migrate dev`, `npx prisma generate`. Ojo: las carpetas de migración llevan el timestamp de quien las generó, así que las de la rama no coinciden con las que cada alumno tiene aplicadas en su DB y `migrate dev` pedirá resetear la base: es esperado, acepta (solo se pierden datos de prueba) y vuelve a ejecutar el seed. Pendiente con coordinación cómo se reparte el repo (ahora es privado).

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo de referencia `academia-api`: rama `s1-end` clonada y probada en tu máquina (`docker compose up -d`, `npx prisma migrate dev`, `npx prisma generate`, `npx tsx src/crud.ts`, `npx tsx src/seed-manual.ts` dos veces)
- [ ] `docker pull postgres:16` hecho en tu portátil (por si hay que pasar la imagen a alguien)
- [ ] Mensaje previo enviado: Node ≥ 24, Docker, `docker pull postgres:16`, extensión Prisma
- [ ] `ia-review/s1-crud.ia.ts` listo para pegar en el canal en §8, y `CLAVE-PROFESOR.md` (S1) a mano
- [ ] Confirmado con coordinación si los alumnos han visto TypeScript (ajusta §5)
- [ ] Confirmado con el profesor del bloque Node: MongoDB con driver nativo o con Mongoose (ajusta §1 y §3)
- [ ] Decidido con coordinación cómo se distribuye el repo (`s2-start`) a los alumnos
- [ ] Slides/demo en vivo del apartado 4 (setup) preparado para compartir pantalla
- [ ] Enunciado de la práctica (sección 9) copiable en el canal de la clase
- [ ] Solución de la práctica (`src/seed-manual.ts` de `s1-end`) guardada aparte, por si hay que destaparla al final
