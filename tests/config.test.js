import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_SLOTS, buildAssetSlots, SCALES, DEFAULT_SCALE,
  ROUTE_LENGTHS, VEHICLE_IDS, TERRAIN_IDS, OBJECT_IDS, UI_IDS,
  FRAME_W, FRAME_H, MAP_TILES, CHECKPOINTS_PER_STAGE,
} from '../src/config.js';

test('catálogo base: 6 coches, 8 tiles, 8 objetos, 8 iconos UI, 2 PWA y 6 sonidos', () => {
  const byCategory = (category) => ASSET_SLOTS.filter((slot) => slot.category === category);
  assert.equal(byCategory('Coches').length, 6);
  assert.equal(byCategory('Terreno').length, 8);
  assert.equal(byCategory('Obstáculos').length, 8);
  assert.equal(byCategory('Interfaz').length, 8);
  assert.equal(byCategory('Iconos').length, 2);
  assert.equal(byCategory('Sonidos').length, 6);
  assert.equal(byCategory('Pista').length, 2);
  assert.equal(ASSET_SLOTS.length, 40);
});

test('buildAssetSlots añade coches personalizados sin duplicar IDs', () => {
  const slots = buildAssetSlots([{ id: 'custom-x', name: 'Coche X' }]);
  assert.equal(slots.length, ASSET_SLOTS.length + 1);
  const custom = slots.find((slot) => slot.id === 'vehicle-custom-x');
  assert.deepEqual(
    { x: custom.x, y: custom.y, w: custom.w, h: custom.h },
    { x: 0, y: 6 * 48, w: 128, h: 48 },
  );
  assert.equal(new Set(slots.map((slot) => slot.id)).size, slots.length);
});

test('constantes de juego coherentes', () => {
  assert.deepEqual(SCALES, [1, 2, 3, 4]);
  assert.equal(DEFAULT_SCALE, 3);
  assert.deepEqual(ROUTE_LENGTHS, [1, 5, 10, 15, 20]);
  assert.equal(VEHICLE_IDS.length, 6);
  assert.equal(TERRAIN_IDS.length, 8);
  assert.equal(OBJECT_IDS.length, 8);
  assert.equal(UI_IDS.length, 8);
  assert.equal(FRAME_W, 16);
  assert.equal(FRAME_H, 24);
  assert.equal(MAP_TILES, 320);
  assert.equal(CHECKPOINTS_PER_STAGE, 5);
});
