// Genera las páginas de la web a partir de los documentos de cada sesión.
// Fuente única: materiales/bloque-1-orm-api-seguridad/sesion-0N-*.md
//
// Marcas que entiende (comentarios HTML en el .md, invisibles en GitHub):
//   <!-- alumno:fuera --> … <!-- /alumno:fuera -->   no sale en la web (timing, checklist…)
//   <!-- solucion --> … <!-- /solucion -->           solo sale si la sesión tiene soluciones: true
//   <!-- copia S4-07: descripción -->                justo antes de un bloque ``` → bloque copiable con ID
// Además se quitan siempre las citas del profesor (líneas "> 🧑‍🏫 …" y su continuación).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const docsDir = path.resolve(root, '../materiales/bloque-1-orm-api-seguridad');
const outDir = path.join(root, 'src/content/docs');
const pub = JSON.parse(fs.readFileSync(path.join(root, 'publicacion.json'), 'utf8'));

const SESIONES = {
  s1: { fecha: 'lun 23 nov', corto: 'ORM y Prisma' },
  s2: { fecha: 'mié 25 nov', corto: 'Relaciones y transacciones' },
  s3: { fecha: 'jue 26 nov', corto: 'APIs REST' },
  s4: { fecha: 'lun 30 nov', corto: 'Autenticación y autorización' },
  s5: { fecha: 'mar 1 dic', corto: 'OWASP y hardening' },
  s6: { fecha: 'lun 14 dic', corto: 'Testing backend' },
};

function quitarProfesor(lines) {
  const out = [];
  let dentro = false;
  for (const l of lines) {
    if (/^>\s*🧑‍🏫/.test(l)) { dentro = true; continue; }
    if (dentro && /^>/.test(l)) continue;
    dentro = false;
    out.push(l);
  }
  return out;
}

function quitarBloques(text, tag, mantener) {
  const re = new RegExp(`<!--\\s*${tag}\\s*-->([\\s\\S]*?)<!--\\s*/${tag}\\s*-->`, 'g');
  return text.replace(re, (_m, dentro) => (mantener ? dentro : ''));
}

function procesar(id, md) {
  const sol = pub[id]?.soluciones === true;
  let text = md.replace(/\r\n/g, '\n');
  text = quitarBloques(text, 'alumno:fuera', false);
  text = text.replace(/<!--\s*solucion\s*-->([\s\S]*?)<!--\s*\/solucion\s*-->/g, (_m, dentro) =>
    sol ? dentro : '\n:::note[Solución]\nSe publica al terminar la clase.\n:::\n');
  let lines = quitarProfesor(text.split('\n'));
  // los tiempos de clase de los títulos son cosa del profesor: "## 5. Login (35 min, code-along)" → "## 5. Login"
  let enCodigo = false;
  lines = lines.map((l) => {
    if (/^\s*```/.test(l)) enCodigo = !enCodigo;
    return !enCodigo && /^#{2,4} /.test(l) ? l.replace(/\s*\([^)]*\bmin\b[^)]*\)\s*$/, '') : l;
  });
  // título: el primer "# " pasa al frontmatter
  const h1 = lines.findIndex((l) => /^# /.test(l));
  const titulo = h1 >= 0 ? lines[h1].replace(/^# /, '').trim() : id.toUpperCase();
  if (h1 >= 0) lines.splice(h1, 1);
  // bloques copiables
  const bloques = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^<!--\s*copia\s+(S\d-\d+)\s*:\s*(.*?)\s*-->$/);
    if (!m) continue;
    const [, cid, desc] = m;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === '') j++;
    const fence = lines[j]?.match(/^(\s*)(```+)(\S*)(.*)$/);
    if (!fence) throw new Error(`${id}: la marca ${cid} no va seguida de un bloque de código`);
    const [, indent, ticks, lang] = fence;
    const etiqueta = `📋 ${cid.replace('-', '·')} · ${desc}`.replace(/"/g, "'");
    lines[j] = `${indent}${ticks}${lang || 'text'} title="${etiqueta}"`;
    let k = j + 1;
    while (k < lines.length && !lines[k].startsWith(indent + ticks)) k++;
    bloques.push({ cid, desc, lang: lang || 'text', code: lines.slice(j + 1, k).map((l) => l.slice(indent.length)).join('\n') });
    lines[i] = `<a id="${cid.toLowerCase()}"></a>`;
  }
  return { titulo, cuerpo: lines.join('\n').replace(/\n{3,}/g, '\n\n'), bloques, sol };
}

// node scripts/generar.mjs s4 → solo esa sesión (para trabajar en paralelo sin pisarse)
const solo = process.argv[2];
if (!solo) fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const ficheros = fs.readdirSync(docsDir).filter((f) => /^sesion-0\d-.*\.md$/.test(f) && (!solo || f.startsWith(`sesion-0${solo.slice(1)}`))).sort();
const resumen = [];
for (const f of ficheros) {
  const id = `s${f.match(/^sesion-0(\d)/)[1]}`;
  const meta = SESIONES[id];
  const { titulo, cuerpo, bloques, sol } = procesar(id, fs.readFileSync(path.join(docsDir, f), 'utf8'));
  const dir = path.join(outDir, id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const n = Number(id.slice(1));
  fs.writeFileSync(path.join(dir, 'index.md'),
    `---\ntitle: "${titulo.replace(/"/g, "'")}"\ndescription: "Sesión ${n} · ${meta.fecha}"\nsidebar:\n  label: Documento\n  order: 2\n---\n\n` +
    `:::tip[En clase]\nLos bloques para copiar están en la [chuleta](/${id}/chuleta/). Cada uno tiene un ID (📋 S${n}·07) que verás en la slide.\n:::\n\n${cuerpo}\n`);
  const chuleta = bloques.length
    ? bloques.map((b) => `## 📋 ${b.cid.replace('-', '·')} · ${b.desc}\n\n\`\`\`${b.lang}\n${b.code}\n\`\`\`\n`).join('\n')
    : ':::note\nTodavía no hay bloques marcados para copiar en esta sesión.\n:::\n';
  fs.writeFileSync(path.join(dir, 'chuleta.md'),
    `---\ntitle: "Sesión ${n} · chuleta"\ndescription: "${meta.corto} · bloques para copiar, en el orden de las slides"\nsidebar:\n  label: Chuleta (bloques para copiar)\n  order: 1\n---\n\nEn el orden de las slides. Copia con el botón de cada bloque; si la slide dice «teclea», esas líneas van a mano.\n\n${chuleta}`);
  resumen.push(`${id}: ${bloques.length} bloques copiables · soluciones ${sol ? 'publicadas' : 'ocultas'}`);
}
// páginas fijas
for (const extra of fs.readdirSync(path.join(root, 'paginas'))) {
  fs.copyFileSync(path.join(root, 'paginas', extra), path.join(outDir, extra));
}
console.log(resumen.join('\n'));
