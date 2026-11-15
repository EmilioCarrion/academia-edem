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

## Publicación en Cloudflare Pages (una vez)

1. Cloudflare → Workers & Pages → Create → Pages → **Connect to Git** → repo `academia-edem`.
2. Production branch: `publicado` (la web solo cambia cuando haces push a esa rama).
3. Build settings: Framework preset **Astro** · Root directory **`web`** ·
   Build command `npm run build` · Output directory `dist`.
4. Variable de entorno (opcional, `.node-version` ya fija Node 24): `NODE_VERSION=24`.

Publicar cambios: `git push origin research-edem-web-dev:publicado`.

Alternativa sin conectar GitHub: `npm run build && npx wrangler pages deploy dist --project-name academia-edem`.

## Ritmo de publicación

- Día 1: web con las 6 sesiones, soluciones ocultas.
- Al terminar cada clase: `npm run publicar sN` + `herramientas/repo-alumnos.sh sN` + push a `publicado`.
