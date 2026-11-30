import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('assets/vehicles/manifest.json', 'utf8'));

test('el manifiesto lista los coches con nombres saneados', () => {
  assert.deepEqual(manifest.map((car) => car.name), [
    'Audi Quattro S1',
    'Mg 6r4',
    'Mitsubishi Lancer WRC05',
    'Mitsubishi Pajero Evo',
    'Nissan Navara',
    'Peugeot 205 T16',
    'Volkswagen Touareg',
  ]);
  assert.ok(manifest.every((car) => car.file && car.name));
  assert.ok(manifest.every((car) => !car.name.includes('_') && !car.name.includes('-')));
});

test('los PNG de coche existen y son de 36×36', () => {
  for (const car of manifest) {
    const buffer = readFileSync(`assets/vehicles/${car.file}`);
    assert.equal(buffer.readUInt32BE(16), 36, car.file);
    assert.equal(buffer.readUInt32BE(20), 36, car.file);
  }
});
