// Comprueba que slides y documentos usan los mismos bloques copiables.
// Uso: node scripts/comprobar.mjs [s4]
// - Cada <code data-copia="S4-07"> del deck tiene su <!-- copia S4-07: … --> en el doc, y al revés.
// - Las líneas de código de la slide están contenidas en el bloque del doc (la slide puede recortar con "// …").
// - Los IDs van en orden y sin huecos: S4-01, S4-02…
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const decks = path.join(root, 'presentaciones');
const docs = path.join(root, 'materiales/bloque-1-orm-api-seguridad');
const solo = process.argv[2];
const dec = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const norm = (l) => l.trim().replace(/\s+/g, ' ');
let errores = 0;
const mal = (m) => { errores++; console.log('  ✗ ' + m); };
for (let n = 1; n <= 6; n++) {
  if (solo && solo !== `s${n}`) continue;
  const deck = fs.readFileSync(path.join(decks, fs.readdirSync(decks).find((f) => f.startsWith(`sesion-0${n}`) && f.endsWith('.html'))), 'utf8');
  const doc = fs.readFileSync(path.join(docs, fs.readdirSync(docs).find((f) => f.startsWith(`sesion-0${n}`))), 'utf8');
  const enDeck = new Map();
  for (const m of deck.matchAll(/<code[^>]*data-copia="(S\d-\d+)"[^>]*>([\s\S]*?)<\/code>/g)) enDeck.set(m[1], [...(enDeck.get(m[1]) ?? []), dec(m[2])]);
  const visibles = new Set([...deck.matchAll(/class="copy-id"[^>]*>[^<]*?(S\d)·(\d+)/g)].map((m) => `${m[1]}-${m[2]}`));
  const enDoc = new Map();
  const lines = doc.split('\n');
  lines.forEach((l, i) => {
    const m = l.match(/^<!--\s*copia\s+(S\d-\d+)\s*:/); if (!m) return;
    let j = i + 1; while (lines[j]?.trim() === '') j++;
    const f = lines[j]?.match(/^(\s*)(```+)/); if (!f) { mal(`${m[1]}: en el doc la marca no va seguida de un bloque de código`); return; }
    let k = j + 1; while (k < lines.length && !lines[k].startsWith(f[1] + f[2])) k++;
    if (enDoc.has(m[1])) mal(`${m[1]}: ID repetido en el doc`);
    enDoc.set(m[1], lines.slice(j + 1, k).join('\n'));
  });
  console.log(`S${n}: ${enDoc.size} bloques en el doc · ${enDeck.size} en el deck`);
  const ids = [...enDoc.keys()];
  ids.forEach((id, i) => { if (id !== `S${n}-${String(i + 1).padStart(2, '0')}`) mal(`${id}: el orden/numeración del doc no es correlativo (esperaba S${n}-${String(i + 1).padStart(2, '0')})`); });
  for (const id of enDeck.keys()) {
    if (!enDoc.has(id)) { mal(`${id}: está en el deck pero no en el doc`); continue; }
    if (!visibles.has(id)) mal(`${id}: el deck tiene data-copia pero no la etiqueta visible <span class="copy-id">📋 ${id.replace('-', '·')}</span>`);
    const docLines = new Set(enDoc.get(id).split('\n').map(norm).filter(Boolean));
    const sobran = enDeck.get(id).join('\n').split('\n').map(norm).filter((l) => l && !/^(\/\/|#)\s*…/.test(l) && !/^\/\/ \.\.\./.test(l) && !docLines.has(l));
    if (sobran.length) mal(`${id}: líneas de la slide que no están en el doc: ${sobran.slice(0, 3).map((s) => JSON.stringify(s)).join(' | ')}${sobran.length > 3 ? ` (+${sobran.length - 3})` : ''}`);
  }
  for (const id of enDoc.keys()) if (!enDeck.has(id)) console.log(`  · ${id}: solo en el doc (bien si es un bloque que la slide no muestra, p. ej. un fichero entero)`);
}
console.log(errores ? `\n${errores} problemas` : '\nTodo cuadra');
process.exit(errores ? 1 : 0);
