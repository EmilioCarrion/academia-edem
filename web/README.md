# Web del curso (AcademIA · Backend)

Web estática con lo que los alumnos copian en clase. **No se escribe a mano**: se
genera desde los documentos de sesión (`../materiales/bloque-1-orm-api-seguridad/`).

```bash
npm install
npm run dev          # http://localhost:4321 (regenera desde los docs al arrancar)
npm run build        # genera y compila en dist/
npm run comprobar    # IDs y código de slides ↔ docs cuadran
npm run publicar s3  # después de la clase 3: publica sus soluciones (luego commit + push)
```

## Marcas en los documentos

| Marca | Efecto en la web |
|---|---|
| `<!-- copia S4-07: descripción -->` antes de un bloque ``` | bloque copiable con ID; sale también en la chuleta |
| `<!-- alumno:fuera -->` … `<!-- /alumno:fuera -->` | no sale (timing, checklist, carga…) |
| `<!-- solucion -->` … `<!-- /solucion -->` | solo sale cuando la sesión está publicada |
| citas `> 🧑‍🏫 Profesor: …` | no salen nunca |

En las slides, el mismo bloque lleva `<code data-copia="S4-07">` y la etiqueta
`<span class="copy-id">📋 S4·07</span>`.

## Publicación en Cloudflare

Se despliega como Worker con assets estáticos (`wrangler.jsonc`), que es lo que Cloudflare
recomienda hoy en lugar de Pages:

```bash
npx wrangler login          # una vez
npm run build && npx wrangler deploy
```

URL: https://edem.emiliocarrion.com (dominio propio en `wrangler.jsonc`; workers.dev desactivado)

## Ritmo de publicación

- Día 1: web con las 6 sesiones, soluciones ocultas.
- Al terminar cada clase: `npm run publicar sN` + `herramientas/repo-alumnos.sh sN` + `npm run build && npx wrangler deploy`.
