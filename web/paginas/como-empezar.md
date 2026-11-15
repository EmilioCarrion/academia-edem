---
title: Cómo empezar
description: Lo que necesitas instalado y cómo conseguir el proyecto
---

## Lo que necesitas

- **Node.js 24** o superior (`node -v`).
- **Docker Desktop** arrancado (la base de datos PostgreSQL corre en un contenedor). Si Docker no te funciona, el plan B de la sesión 1 usa `npx prisma dev`.
- **Git**. En Windows, usa **Git Bash** para todo el bloque (no PowerShell).
- Un editor (VS Code o el que uses).

## El proyecto

Trabajamos todo el bloque sobre el mismo proyecto, **AcademIA**. Clónalo una vez el primer día:

```bash title="📋 Clonar el proyecto"
git clone URL-DEL-REPO academia-api
cd academia-api
git switch -c mi-trabajo origin/s1-start
```

:::caution[Pendiente]
La URL del repositorio se publica antes de la primera clase.
:::

Cada sesión tiene ramas de rescate: `sN-start` (inicio) y `sN-checkpoint` (lo hecho en clase justo antes de la práctica). Si te quedas atrás, cada sesión explica la receta «Cambiar de rama».

## Las slides

Las slides de cada sesión (versión para alumnos, sin soluciones) están en el campus.
