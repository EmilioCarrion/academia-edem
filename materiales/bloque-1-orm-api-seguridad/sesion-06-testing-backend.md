# Sesión 6 — Testing Backend

**Fecha:** Lunes 14 de diciembre · 15:30–19:30 (4h)
**Stack:** Node.js, TypeScript, Vitest, Supertest, Prisma
**Continúa de:** [Sesión 5 — OWASP API Security Top 10 y hardening](./sesion-05-owasp-hardening.md)

> Convención: contenido normal = lo que ve el alumno. Bloques `🧑‍🏫 Profesor` = notas solo para ti (timing, qué remarcar, errores típicos, preguntas para lanzar).

---

## Objetivos de la sesión

Al terminar, el alumno debe ser capaz de:

1. Explicar la pirámide de testing y por qué no todos los tests deben ser del mismo tipo.
2. Configurar Vitest en un proyecto Node/TypeScript.
3. Escribir tests unitarios de la capa de servicios mockeando el repositorio.
4. Escribir tests de integración con Supertest contra la API real (sin levantar un puerto).
5. Testear rutas protegidas por JWT generando tokens válidos en los tests.
6. Gestionar una base de datos de test de forma limpia entre ejecuciones.

Han pasado casi dos semanas desde la sesión 5. Hoy no se añade funcionalidad nueva a AcademIA — se testea todo lo que ya existe: CRUD, autenticación, autorización (RBAC + ownership) y las protecciones de la sesión 5.

---

## Timing de la sesión (240 min)

| Hora | Duración | Bloque |
|---|---|---|
| 15:30–15:40 | 10 min | Bienvenida: por qué testear (retomando la arquitectura en capas) |
| 15:40–16:00 | 20 min | La pirámide de testing |
| 16:00–16:30 | 30 min | Setup de Vitest |
| 16:30–16:45 | 15 min | ☕ Descanso |
| 16:45–17:20 | 35 min | Unit testing de servicios (mockeando el repositorio) |
| 17:20–17:50 | 30 min | Integration testing con Supertest |
| 17:50–18:00 | 10 min | ☕ Descanso |
| 18:00–18:25 | 25 min | Testear rutas protegidas por JWT |
| 18:25–18:45 | 20 min | Base de datos de test: estrategias de limpieza |
| 18:45–18:55 | 10 min | Cobertura de código y mención de CI |
| 18:55–19:20 | 25 min | Práctica final: suite completa |
| 19:20–19:30 | 10 min | Cierre del bloque |

---

## 1. Bienvenida: por qué testear (10 min)

> 🧑‍🏫 **Profesor:** empieza recuperando literalmente la promesa que hiciste el 1 de diciembre: *"dijimos que la arquitectura en capas y separar `app.ts` de `server.ts` no era gratis, que se pagaba sola más adelante — hoy es el día en que se cobra esa inversión"*. Pregunta quién ha tocado el proyecto en las dos semanas de por medio y quién llega con la última versión funcionando; resuelve bloqueos de setup ahora, no durante la sesión.

**Por qué importa testear una API y no solo "probarla a mano con Postman":**

- Un test corre en segundos, de forma repetible, y no depende de que alguien recuerde probar el caso límite.
- Detecta regresiones: cuando cambiéis algo en la sesión 5 dentro de 3 meses, sabréis al instante si rompisteis la autorización de la sesión 4.
- Es documentación viva: un test bien nombrado explica qué se espera del sistema mejor que un comentario.

---

## 2. La pirámide de testing (20 min)

```
        /\
       /e2e\          ← pocos, lentos, cubren el flujo completo (navegador incluido)
      /------\
     /integr. \       ← testean varias piezas juntas (API + DB real)
    /----------\
   /   unit     \     ← muchos, rápidos, aíslan una sola pieza (mocks)
  /--------------\
```

| Tipo | Qué prueba | Velocidad | Confianza que da | Hoy |
|---|---|---|---|---|
| **Unit** | Una función/clase aislada, dependencias mockeadas | Muy rápida (ms) | Baja-media: prueba la lógica en aislamiento, no la integración real | Sí — capa de servicios |
| **Integration** | Varias capas juntas (rutas → controller → service → repo → DB real) | Media (decenas-cientos de ms) | Alta: prueba el comportamiento real del sistema | Sí — con Supertest |
| **E2E** | Todo el sistema, incluido un navegador/cliente real | Lenta (segundos) | Muy alta, pero frágil y cara de mantener | No — fuera de alcance de un curso de backend |

**Regla práctica para dar a clase:** muchos tests unitarios rápidos en la base de la pirámide, menos tests de integración cubriendo los flujos críticos, y e2e solo para los caminos más importantes de todo el sistema (normalmente cosa del equipo de frontend/QA, no del backend en solitario).

> 🧑‍🏫 **Profesor:** pregunta con intención: *"¿por qué no hacer solo tests de integración, si dan más confianza?"* → porque son más lentos y más difíciles de aislar (si falla uno, cuesta más saber cuál de las 4 capas involucradas es la culpable). La combinación de ambos tipos es lo que da velocidad + confianza a la vez. Ningún tipo sustituye al otro.

---

## 3. Setup de Vitest (30 min)

### 3.1 Instalación

```bash
npm install -D vitest supertest @types/supertest
```

### 3.2 Configuración mínima

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false, // preferimos imports explícitos de describe/it/expect
  },
});
```

```json
// package.json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

### 3.3 Primer test, sintaxis básica

```ts
// src/utils/slugify.test.ts
import { describe, it, expect } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
  it('convierte espacios en guiones y pasa a minúsculas', () => {
    expect(slugify('Testing con Vitest')).toBe('testing-con-vitest');
  });

  it('elimina caracteres especiales', () => {
    expect(slugify('Node.js & TypeScript!')).toBe('nodejs-typescript');
  });
});
```

```bash
npm run test
```

> 🧑‍🏫 **Profesor:** empieza con un caso sintético y sin dependencias (como este `slugify`) antes de meterte con mocks o DB — el objetivo de este bloque es solo que vean el ciclo `escribir test → npm run test → ver verde/rojo` funcionando, sin ruido añadido. Si no tenéis una función tan simple a mano en AcademIA, créala como excusa para este ejemplo (es útil de verdad: un slug para URLs de curso).

**Sintaxis clave:**

- `describe` agrupa tests relacionados (normalmente por función o módulo).
- `it` (o `test`, son alias) define un caso concreto.
- `expect(valor).matcher(esperado)` — matchers comunes: `.toBe()` (igualdad estricta), `.toEqual()` (igualdad profunda de objetos), `.toThrow()`, `.toHaveBeenCalledWith()`.

---

## 4. Unit testing de servicios (mockeando el repositorio) (35 min)

Aquí es donde se cobra la arquitectura en capas de la sesión 3: vamos a testear `coursesService.updateCourse` **sin tocar la base de datos ni Express**, mockeando `coursesRepository`.

### 4.1 `vi.mock` para sustituir el módulo del repositorio

```ts
// src/services/courses.service.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { coursesService } from './courses.service';
import { coursesRepository } from '../repositories/courses.repository';
import { AppError } from '../errors/app-error';

vi.mock('../repositories/courses.repository');

describe('coursesService.updateCourse', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lanza 403 si el usuario no es el dueño del curso ni admin', async () => {
    vi.mocked(coursesRepository.findById).mockResolvedValue({
      id: 1,
      instructorId: 99,
    } as any);

    await expect(
      coursesService.updateCourse(1, 42, 'INSTRUCTOR', { title: 'Nuevo título' }),
    ).rejects.toThrow(AppError);
  });

  it('actualiza el curso cuando el usuario es el dueño', async () => {
    vi.mocked(coursesRepository.findById).mockResolvedValue({
      id: 1,
      instructorId: 42,
    } as any);
    vi.mocked(coursesRepository.update).mockResolvedValue({
      id: 1,
      title: 'Nuevo título',
    } as any);

    const result = await coursesService.updateCourse(1, 42, 'INSTRUCTOR', { title: 'Nuevo título' });

    expect(result.title).toBe('Nuevo título');
    expect(coursesRepository.update).toHaveBeenCalledWith(1, { title: 'Nuevo título' });
  });

  it('permite actualizar a un ADMIN aunque no sea el dueño', async () => {
    vi.mocked(coursesRepository.findById).mockResolvedValue({
      id: 1,
      instructorId: 99,
    } as any);
    vi.mocked(coursesRepository.update).mockResolvedValue({ id: 1 } as any);

    await expect(
      coursesService.updateCourse(1, 42, 'ADMIN', { title: 'x' }),
    ).resolves.toBeDefined();
  });
});
```

> 🧑‍🏫 **Profesor:** el `as any` en los mocks es intencional y hay que justificarlo en voz alta: en un test unitario no necesitamos un objeto `Course` completo y válido, solo los campos que la función bajo test realmente usa (`instructorId`). Forzar un objeto completo para satisfacer a TypeScript sería ruido innecesario en el test. Es un trade-off aceptado, no un descuido.

**El tercer test es el más importante de remarcar:** cubre exactamente la regla de negocio "ownership O admin" de la sesión 4 — es la prueba de que la lógica de autorización a nivel de dato funciona, con la ventaja de que corre en milisegundos sin tocar Postgres.

> 🧑‍🏫 **Profesor:** pregunta para comprobar comprensión: *"¿qué pasaría si en vez de mockear el repositorio, mockeáramos directamente `PrismaClient`?"* → seguiría siendo un test unitario válido, pero más acoplado a los detalles de Prisma (nombres de métodos como `findUniqueOrThrow`) en vez de a la interfaz que vosotros diseñasteis (`findById`). Mockear vuestra propia capa de abstracción da tests más estables ante cambios de implementación.

---

## 5. Integration testing con Supertest (30 min)

Los tests de integración prueban la pila completa: ruta → middleware → controller → service → repository → **Prisma real** contra una base de datos de test.

### 5.1 Por qué funciona sin levantar un puerto

Recordad la sesión 3: `app.ts` exporta la app de Express **sin** `app.listen()`. Supertest puede envolver esa app directamente y simular requests HTTP en memoria, sin abrir ningún puerto real.

```ts
// src/routes/courses.routes.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../db';

describe('GET /api/v1/courses', () => {
  beforeEach(async () => {
    await prisma.enrollment.deleteMany();
    await prisma.course.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();
  });

  it('devuelve solo los cursos publicados', async () => {
    const instructor = await prisma.user.create({
      data: { email: 'i@test.dev', name: 'Instructor', password: 'x', role: 'INSTRUCTOR' },
    });
    await prisma.course.create({
      data: { title: 'Curso publicado', price: 10, published: true, instructorId: instructor.id },
    });
    await prisma.course.create({
      data: { title: 'Curso borrador', price: 10, published: false, instructorId: instructor.id },
    });

    const res = await request(app).get('/api/v1/courses');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Curso publicado');
  });
});
```

> 🧑‍🏫 **Profesor:** que quede explícito el contraste con la sección 4: aquí **sí** hay una base de datos real de por medio (`prisma.user.create` de verdad inserta una fila). Es justo la parte de la pirámide que da más confianza porque prueba el sistema tal como se comporta de verdad, incluidas las constraints de la sesión 2 (`@@unique`, FKs) que un mock nunca podría detectar si estuvieran rotas.

### 5.2 Probar un caso de error de forma integrada

```ts
it('devuelve 404 al pedir un curso inexistente', async () => {
  const res = await request(app).get('/api/v1/courses/999999');
  expect(res.status).toBe(404);
});
```

---

## 6. Testear rutas protegidas por JWT (25 min)

Para probar endpoints con `requireAuth`/`requireRole`, necesitamos generar tokens válidos dentro de los tests — sin pasar por un login real cada vez.

```ts
// src/test-utils/auth.ts
import jwt from 'jsonwebtoken';

export function generateTestToken(payload: { sub: string; role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' }) {
  return jwt.sign(payload, process.env.JWT_SECRET!, { expiresIn: '1h' });
}
```

```ts
// src/routes/courses.routes.test.ts (continuación)
import { generateTestToken } from '../test-utils/auth';

describe('POST /api/v1/courses', () => {
  it('devuelve 401 sin token', async () => {
    const res = await request(app).post('/api/v1/courses').send({ title: 'x', price: 10 });
    expect(res.status).toBe(401);
  });

  it('devuelve 403 si el token es de un STUDENT', async () => {
    const token = generateTestToken({ sub: '1', role: 'STUDENT' });

    const res = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'x', price: 10 });

    expect(res.status).toBe(403);
  });

  it('crea el curso con token de INSTRUCTOR', async () => {
    const instructor = await prisma.user.create({
      data: { email: 'i2@test.dev', name: 'I', password: 'x', role: 'INSTRUCTOR' },
    });
    const token = generateTestToken({ sub: String(instructor.id), role: 'INSTRUCTOR' });

    const res = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Nuevo curso', price: 49.99 });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Nuevo curso');
  });
});
```

> 🧑‍🏫 **Profesor:** aquí es donde muchos alumnos redescubren en vivo un bug si lo tienen: si el `JWT_SECRET` de test no coincide con el que usa la app al arrancar (por ejemplo, si `.env.test` no se carga bien), `jwt.verify` fallará con `401` en TODOS los tests protegidos aunque el resto del código esté bien. Ten este diagnóstico preparado como primera pregunta ante cualquier `401` inesperado en esta sección: *"¿estáis seguros de que el proceso de test está leyendo el mismo `JWT_SECRET`?"*

---

## 7. Base de datos de test: estrategias de limpieza (20 min)

### 7.1 Base de datos separada, nunca la de desarrollo

```
# .env.test
DATABASE_URL="postgresql://academia:academia@localhost:5432/academia_test?schema=public"
```

Los tests **nunca** deben correr contra la misma base de datos que usáis para desarrollar a mano — un `deleteMany()` en el `beforeEach` os borraría los datos con los que estabais trabajando.

```bash
# Antes de correr tests: aplicar el schema a la DB de test
DATABASE_URL="postgresql://academia:academia@localhost:5432/academia_test" npx prisma migrate deploy
```

### 7.2 Limpiar entre tests: `deleteMany` respetando el orden de FKs

Como vimos en el ejemplo de la sección 5, hay que borrar en orden inverso a como se crean las relaciones (primero lo que depende de otras tablas, al final lo independiente):

```
Enrollment → Course → Category → User
```

Si se borra `User` antes que `Course`, la base de datos rechaza el borrado por la foreign key — otra vez las constraints de la sesión 2 haciendo su trabajo, ahora en el contexto de testing.

### 7.3 Alternativa más avanzada (mención): transacciones con rollback

Una técnica más rápida (evita repetir `deleteMany` en cada test) es envolver cada test en una transacción de Prisma que se revierte al final, de forma que nunca llega a persistirse nada. Es más compleja de configurar con Prisma (requiere interceptar el cliente) y la dejamos fuera de alcance hoy — con `deleteMany` en `beforeEach` es más que suficiente para el volumen de datos de este proyecto.

> 🧑‍🏫 **Profesor:** no hay que implementar esta alternativa, solo que sepan que existe para cuando trabajen en proyectos con suites de cientos de tests donde el `deleteMany` empieza a notarse en velocidad.

---

## 8. Cobertura de código y mención de CI (10 min)

```bash
npm install -D @vitest/coverage-v8
```

```json
{
  "scripts": {
    "test:coverage": "vitest run --coverage"
  }
}
```

La cobertura dice **qué líneas se ejecutaron** durante los tests, no si la lógica es correcta — un test sin ningún `expect` útil puede dar 100% de cobertura y no comprobar nada. Es una métrica de guía, no un objetivo en sí mismo.

**CI (mención breve):** en un proyecto real, esta suite se ejecuta automáticamente en cada push (GitHub Actions u otro), y un PR no se puede fusionar si los tests fallan. Esto se retoma con detalle en el bloque de DevOps del máster — hoy solo hace falta saber que todo lo que acabáis de escribir está pensado para correr así, sin intervención manual.

---

## 9. Práctica final: suite completa (25 min)

**Enunciado para el alumno:**

Sobre vuestro proyecto AcademIA, entregar una suite que incluya como mínimo:

1. **2 tests unitarios** de `coursesService` (mockeando el repositorio) — al menos uno debe cubrir un caso de error (403 por ownership, o el error de curso completo de `enrollStudent` de la sesión 2).
2. **3 tests de integración** con Supertest:
   - Un `GET` público que no requiere token.
   - Un endpoint protegido probado sin token (`401`).
   - El mismo endpoint protegido probado con el rol incorrecto (`403`) y con el rol/ownership correcto (`200`/`201`).
3. Limpieza de datos entre tests con `beforeEach` respetando el orden de FKs.

**Criterio de "hecho":** `npm run test` pasa en verde de principio a fin, sin dejar datos residuales entre ejecuciones (correr la suite dos veces seguidas debe dar el mismo resultado).

> 🧑‍🏫 **Profesor:** el criterio de "correr dos veces seguidas" es deliberado — es la forma más rápida de detectar un `beforeEach` mal ordenado o un test que depende del orden de ejecución de otro (un anti-patrón común y silencioso). Haz que todos lo prueben explícitamente antes de dar la práctica por terminada.

---

## 10. Cierre del bloque (10 min)

Con esto se completa el recorrido: **ORMs → APIs REST → Autenticación/Autorización → Seguridad → Testing**. Cada sesión añadió una capa sobre la misma base de código (AcademIA), y hoy esa base queda verificada automáticamente.

Preguntas de cierre para lanzar a la clase (no las respondas tú, que las respondan entre ellos):

- ¿Por qué un test unitario que mockea el repositorio no habría detectado un `@@unique` roto?
- ¿Por qué un test de integración sí lo detecta?
- Si tuvierais que elegir solo 3 tests para todo el proyecto por falta de tiempo, ¿cuáles serían y por qué?

> 🧑‍🏫 **Profesor:** la última pregunta no tiene una respuesta única — el objetivo es que prioricen razonando en términos de riesgo/impacto (probablemente: login exitoso, un caso de autorización fallida, y un CRUD básico), no que memoricen "los 3 tests correctos". Es un buen cierre porque obliga a sintetizar todo el bloque en una decisión concreta.

---

## Checklist de materiales para el profesor (antes de la sesión)

- [ ] Repo de referencia con la suite completa resuelta (unit + integration + auth) para comparar
- [ ] Base de datos `academia_test` creada y con las migraciones aplicadas de antemano, probado en tu máquina
- [ ] `.env.test` de ejemplo preparado para repartir (con `JWT_SECRET` de test, no el de producción/desarrollo)
- [ ] Caso preparado de `401` provocado a propósito por `JWT_SECRET` mal cargado, para la demo de diagnóstico de la sección 6
- [ ] Enunciado de la práctica final (sección 9) copiable en el canal de la clase
- [ ] Recordatorio de traer el proyecto de AcademIA actualizado hasta la sesión 5 (mandado con antelación, ver checklist de la sesión 5)
