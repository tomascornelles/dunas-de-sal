// Genera el manifiesto de coches de assets/vehicles a partir de los archivos presentes.
// El nombre mostrado en el garaje es el nombre de archivo sin extensión.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'assets', 'vehicles');
mkdirSync(DIR, { recursive: true });

const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
const files = readdirSync(DIR)
  .filter((file) => IMAGE_EXT.test(file))
  .sort((a, b) => a.localeCompare(b, 'es'));

// Nombre legible a partir del archivo: sin extensión, sin guiones/subrayados,
// espacios colapsados y primera letra de cada palabra en mayúscula.
function sanitizeName(file) {
  return file
    .replace(IMAGE_EXT, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

const manifest = files.map((file) => ({
  file,
  name: sanitizeName(file),
}));

const manifestPath = path.join(DIR, 'manifest.json');
const content = `${JSON.stringify(manifest, null, 2)}\n`;
let previous = '';
try {
  previous = readFileSync(manifestPath, 'utf8');
} catch {
  previous = null;
}
if (previous === content) {
  console.log(`Manifiesto sin cambios (${files.length} coches)`);
} else {
  writeFileSync(manifestPath, content);
  console.log(`Manifiesto actualizado (${files.length} coches)`);
}
console.log(`Coches en assets/vehicles: ${files.length}`);
for (const car of manifest) console.log(`  ${car.name}`);
