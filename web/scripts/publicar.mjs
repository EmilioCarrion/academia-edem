// Uso: npm run publicar s3   → publica las soluciones de la sesión 3 (después de la clase)
import fs from 'node:fs';
const id = process.argv[2];
const f = new URL('../publicacion.json', import.meta.url);
const pub = JSON.parse(fs.readFileSync(f, 'utf8'));
if (!pub[id]) { console.error('Uso: npm run publicar s1|s2|…|s6'); process.exit(1); }
pub[id].soluciones = true;
fs.writeFileSync(f, JSON.stringify(pub, null, 2) + '\n');
console.log(`${id}: soluciones publicadas. Ahora: git commit -am "Publica soluciones ${id}" && git push`);
