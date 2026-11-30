import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARS, CAR_IMAGE_SIZE, CAR_BODY_WIDTH, CAR_COLLISION_RADIUS, CAR_STATS,
  SCALES, DEFAULT_SCALE, ROUTE_LENGTHS,
  TERRAIN_IDS, OBJECT_IDS, UI_IDS, PROP_IDS,
  MAP_TILES, CHECKPOINTS_PER_STAGE,
} from '../src/config.js';

test('los cinco coches del rally están fijados', () => {
  assert.deepEqual(CARS.map((car) => car.name), [
    'AUDI Quattro S1',
    'PEUGEOT 205 T16',
    'MITSUBISHI Pajero Evo',
    'NISSAN Navara',
    'VOLKSWAGEN Touraeg',
  ]);
  assert.equal(new Set(CARS.map((car) => car.id)).size, 5);
});

test('formato de imagen y colisión del coche', () => {
  assert.equal(CAR_IMAGE_SIZE, 36);
  assert.equal(CAR_BODY_WIDTH, 18);
  assert.equal(CAR_COLLISION_RADIUS, 9);
  assert.equal(CAR_STATS.maxSpeed, 70);
});

test('constantes de juego coherentes', () => {
  assert.deepEqual(SCALES, [1, 2, 3, 4]);
  assert.equal(DEFAULT_SCALE, 3);
  assert.deepEqual(ROUTE_LENGTHS, [1, 5, 10, 15, 20]);
  assert.equal(TERRAIN_IDS.length, 8);
  assert.equal(OBJECT_IDS.length, 8);
  assert.equal(UI_IDS.length, 8);
  assert.deepEqual(PROP_IDS, ['archStart', 'archFinish']);
  assert.equal(MAP_TILES, 320);
  assert.equal(CHECKPOINTS_PER_STAGE, 5);
});
