import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeIndexedDB } from './helpers/mock-idb.js';

installFakeIndexedDB();
const { loadVehicleCatalog, DEFAULT_STATS } = await import('../src/catalog.js');
const storage = await import('../src/storage.js');

test('el catálogo incluye los 6 vehículos fijos con índices y estadísticas', async () => {
  const catalog = await loadVehicleCatalog();
  assert.equal(catalog.length, 6);
  assert.deepEqual(catalog.map((vehicle) => vehicle.index), [0, 1, 2, 3, 4, 5]);
  assert.ok(catalog.every((vehicle) => !vehicle.custom && vehicle.stats.maxSpeed > 0));
});

test('los vehículos creados se añaden con índice posterior', async () => {
  await storage.saveVehicle({
    id: 'custom-x', name: 'Coche X',
    accel: 80, maxSpeed: 99, reverse: 20, brake: 100, turn: 2, drag: 1,
  });
  const catalog = await loadVehicleCatalog();
  assert.equal(catalog.length, 7);
  const custom = catalog[6];
  assert.equal(custom.id, 'custom-x');
  assert.equal(custom.index, 6);
  assert.equal(custom.custom, true);
  assert.equal(custom.stats.maxSpeed, 99);
});

test('DEFAULT_STATS sirve como plantilla del formulario', () => {
  assert.equal(DEFAULT_STATS.maxSpeed, 70);
  assert.equal(DEFAULT_STATS.accel, 60);
});
