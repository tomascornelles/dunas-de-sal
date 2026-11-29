import test from 'node:test';
import assert from 'node:assert/strict';
import { getRoadbook, getNextTarget } from '../src/roadbook.js';

function fakeWorld(targets) {
  return {
    checkpoints: targets.slice(0, 5).map(([x, y]) => ({ x, y })),
    finish: { x: targets[5][0], y: targets[5][1] },
  };
}

test('el roadbook tiene 5 checkpoints y la meta', () => {
  const world = fakeWorld(Array.from({ length: 6 }, () => [100, 100]));
  const rows = getRoadbook(world, { checkpointIndex: 0 }, { x: 0, y: 0 });
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map((row) => row.label), ['1', '2', '3', '4', '5', 'META']);
});

test('las distancias se convierten a metros y se redondean', () => {
  const world = fakeWorld([[50, 0], [0, 0], [0, 0], [0, 0], [0, 0], [125, 0]]);
  const rows = getRoadbook(world, { checkpointIndex: 0 }, { x: 0, y: 0 });
  assert.equal(rows[0].distance, 5);
  assert.equal(rows[5].distance, 13);
});

test('las flechas cubren las 8 direcciones', () => {
  const targets = [
    [0, -10], [7, -7], [10, 0], [7, 7],
    [0, 10], [-7, 7],
  ];
  const world = fakeWorld(targets);
  const rows = getRoadbook(world, { checkpointIndex: 0 }, { x: 0, y: 0 });
  assert.deepEqual(rows.map((row) => row.arrow), ['↑', '↗', '→', '↘', '↓', '↙']);

  const west = fakeWorld([[-10, 0], [-7, -7], [0, 0], [0, 0], [0, 0], [0, 0]]);
  const westRows = getRoadbook(west, { checkpointIndex: 0 }, { x: 0, y: 0 });
  assert.equal(westRows[0].arrow, '←');
  assert.equal(westRows[1].arrow, '↖');
});

test('las flechas son relativas al rumbo del coche', () => {
  const world = fakeWorld([[0, -100], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
  const vehicle = { x: 0, y: 0 };
  assert.equal(getRoadbook(world, { checkpointIndex: 0 }, vehicle, 0)[0].arrow, '↑');
  assert.equal(getRoadbook(world, { checkpointIndex: 0 }, vehicle, Math.PI / 2)[0].arrow, '←');
  assert.equal(getRoadbook(world, { checkpointIndex: 0 }, vehicle, Math.PI)[0].arrow, '↓');
});

test('getNextTarget devuelve solo el objetivo actual y luego la meta', () => {
  const world = fakeWorld(Array.from({ length: 6 }, () => [100, 100]));
  const vehicle = { x: 0, y: 0 };
  assert.equal(getNextTarget(world, { checkpointIndex: 0 }, vehicle).label, '1');
  assert.equal(getNextTarget(world, { checkpointIndex: 3 }, vehicle).label, '4');
  assert.equal(getNextTarget(world, { checkpointIndex: 5 }, vehicle).label, 'META');
});

test('los estados reflejan checkpoints pasados, activo, bloqueado y pendiente', () => {
  const world = fakeWorld(Array.from({ length: 6 }, () => [100, 100]));
  const rows = getRoadbook(world, { checkpointIndex: 2 }, { x: 0, y: 0 });
  assert.equal(rows[0].state, 'HECHO');
  assert.equal(rows[1].state, 'HECHO');
  assert.equal(rows[2].state, '>>');
  assert.equal(rows[3].state, '--');
  assert.equal(rows[5].state, 'BLOQ');

  const finalRows = getRoadbook(world, { checkpointIndex: 5 }, { x: 0, y: 0 });
  assert.equal(finalRows[5].state, '>>');
});
