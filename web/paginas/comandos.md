---
title: Chuleta de comandos
description: Prisma, git, la base de datos, curl y los errores que más salen en clase
---

Todo se ejecuta en la carpeta del proyecto (`academia-api`). **Windows: en Git Bash**, no en PowerShell.

## Arrancar el día

```bash title="📋 De cero a la API arrancada"
docker compose up -d      # levanta PostgreSQL (o: npm run db:up)
npm install               # por si la rama trae dependencias nuevas
npx prisma generate       # regenera el cliente de Prisma
npm run dev               # API en http://localhost:3000 (se recarga sola al guardar)
```

En otra terminal:

```bash title="📋 Comprobar que todo está bien"
npm run typecheck         # TypeScript sin errores
npm run seed              # datos de ejemplo (se puede repetir)
npx tsx checks/s4.ts      # el check de la sesión (cambia el número: s3, s4…)
```

## Prisma

| Comando | Para qué |
|---|---|
| `npx prisma generate` | Regenera el cliente tras cambiar `schema.prisma` o cambiar de rama. Si TypeScript dice que un modelo o campo «no existe», es esto. |
| `npx prisma migrate dev --name algo` | Crea una migración con tus cambios del schema y la aplica. |
| `npx prisma migrate dev` | Aplica las migraciones pendientes de la rama. |
| `npx prisma migrate status` | Qué migraciones tiene la base y cuáles faltan. |
| `npx prisma migrate reset` | **Borra la base**, aplica todas las migraciones desde cero. Después: `npm run seed`. |
| `npx prisma studio` | Abre la base en el navegador para ver y editar filas (o `npm run db:studio`). |
| `npx prisma format` | Ordena y valida `schema.prisma`. |

`migrate dev` pide reset al cambiar de tu rama a una del repo: es normal (tus migraciones tienen otra fecha). Acepta, o lanza `npx prisma migrate reset`, y después `npm run seed`.

## Git: ramas del curso

En tu clon, las ramas del curso existen como `origin/…`: por eso siempre `git fetch` primero.

```bash title="📋 Guardar lo tuyo"
git add -A && git commit -m "wip: mi trabajo"
```

```bash title="📋 Saltar a una rama del curso (receta «Cambiar de rama»)"
git fetch origin
git switch -c mi-s4 origin/s4-start       # o origin/s4-checkpoint, origin/s4-end…
npm install && npx prisma generate
npx prisma migrate dev                    # si pide reset: npx prisma migrate reset
npm run seed
```

```bash title="📋 Traer un solo fichero de otra rama, sin cambiar de rama"
git fetch origin
git checkout origin/s4-checkpoint -- src/ruta/del/fichero.ts
```

```bash title="📋 Ver qué has cambiado"
git status                          # ficheros cambiados
git diff                            # qué líneas
git diff origin/s4-checkpoint -- src  # tu código frente al de referencia
git log --oneline -5                # últimos commits
```

Ramas de cada sesión: `sN-start` (punto de partida), `sN-checkpoint` (antes de la práctica), `sN-end` (solución, se publica al terminar la clase).

## Base de datos (Docker)

| Comando | Para qué |
|---|---|
| `docker compose up -d` | Arranca PostgreSQL. |
| `docker compose ps` | ¿Está arrancado? Debe decir `healthy`. |
| `docker compose logs db` | Por qué no arranca. |
| `docker compose down` | Lo para (los datos se quedan). |
| `docker compose down -v` | Lo para **y borra los datos**. Después: `npx prisma migrate dev` y `npm run seed`. |

## curl

```bash title="📋 URL base y login (usuarios del seed: contraseña Passw0rd!)"
export API=http://localhost:3000/api/v1

TOKEN=$(curl -s -X POST $API/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"marta@academia.dev","password":"Passw0rd!"}' \
  | sed -E 's/.*"token":"([^"]+)".*/\1/')
echo $TOKEN
```

```bash title="📋 Peticiones típicas"
curl -i $API/courses                                   # GET (-i enseña el código de estado)
curl -i -X POST $API/courses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"Mi curso","price":19.99,"published":true}'   # antes de la práctica de la S4, añade "instructorId":<id>
curl -i -X PATCH $API/courses/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"price":29.99}'
curl -i -X DELETE $API/courses/1 -H "Authorization: Bearer $TOKEN"
```

Usuarios del seed (todos con `Passw0rd!`): `marta@` y `pablo@` (INSTRUCTOR), `admin@` (ADMIN), `luis@`, `sara@` y `omar@` (STUDENT), todos `@academia.dev`.

## Errores que más salen

| Ves esto | Qué pasa y qué hacer |
|---|---|
| `ERR_MODULE_NOT_FOUND` | Un import sin `.js` al final (`'./db.js'`, no `'./db'`), o una ruta mal escrita. |
| `does not provide an export named 'Request'` | Los tipos van con `import type { Request, Response } from 'express'`. |
| `Property 'course' does not exist` / un modelo «no existe» | `npx prisma generate`. |
| `Can't reach database server` | Docker no está arrancado: `docker compose up -d`. |
| `EADDRINUSE: address already in use :::3000` | Ya tienes la API arrancada en otra terminal. Ciérrala o usa `PORT=3001 npm run dev` (y `API=http://localhost:3001/api/v1`). |
| `JWT_SECRET` en un error al arrancar | Falta en `.env` o es corto. Genera uno: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` y pégalo como `JWT_SECRET="…"`. |
| `pchstr must contain a $ as first char` | El usuario tiene una contraseña sin hashear de un seed antiguo: `npm run seed`. |
| `401 Missing or malformed token` | Falta la cabecera `Authorization: Bearer $TOKEN`, o `$TOKEN` está vacío (`echo $TOKEN`). |
| `migrate dev` pide reset | Normal al venir de tu rama: `npx prisma migrate reset` y `npm run seed`. |
| `500` donde esperabas un `400` | Falta validar la entrada o el `errorHandler` no está como último `app.use()`. |
