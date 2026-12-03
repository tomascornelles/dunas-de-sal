import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CAR_NAMES, CAR_IMAGE_SIZE, CAR_BODY_WIDTH, CAR_COLLISION_RADIUS,
  CAR_STATS, KMH_PER_PX, carIdFromName,
  SCALES, DEFAULT_SCALE, ROUTE_LENGTHS,
  TERRAIN_IDS, OBJECT_IDS, UI_IDS, PROP_IDS, OBJECT_CELL, OBJECT_DRAW_SIZE,
  MAP_TILES, CHECKPOINTS_PER_STAGE,
} from '../src/config.js';

test('los nombres iniciales de los coches sirven para los placeholders', () => {
  assert.deepEqual(DEFAULT_CAR_NAMES, [
    'AUDI Quattro S1',
    'PEUGEOT 205 T16',
    'MITSUBISHI Pajero Evo',
    'NISSAN Navara',
    'VOLKSWAGEN Touraeg',
  ]);
  assert.equal(carIdFromName('AUDI Quattro S1'), 'audi-quattro-s1');
  assert.equal(carIdFromName('Peugeot 205 T16.png'), 'peugeot-205-t16-png');
});

test('formato de imagen, colisión y velocidad máxima', () => {
  assert.equal(CAR_IMAGE_SIZE, 36);
  assert.equal(CAR_BODY_WIDTH, 18);
  assert.equal(CAR_COLLISION_RADIUS, 9);
  assert.equal(Math.round(CAR_STATS.maxSpeed * KMH_PER_PX), 189);
});

test('constantes de juego coherentes', () => {
  assert.deepEqual(SCALES, [1, 2, 3, 4]);
  assert.equal(DEFAULT_SCALE, 3);
  assert.deepEqual(ROUTE_LENGTHS, [1, 5, 10, 15, 20]);
  assert.equal(TERRAIN_IDS.length, 8);
  assert.equal(OBJECT_IDS.length, 8);
  assert.equal(OBJECT_CELL, 32);
  assert.equal(OBJECT_DRAW_SIZE, 16);
  assert.equal(UI_IDS.length, 12);
  assert.deepEqual(PROP_IDS, ['archStart', 'archFinish']);
  assert.equal(MAP_TILES, 320);
  assert.equal(CHECKPOINTS_PER_STAGE, 5);
});
