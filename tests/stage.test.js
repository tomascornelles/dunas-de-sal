import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage, resetStage, updateStage } from '../src/stage.js';
import { createWorld } from '../src/world.js';
import { TILE } from '../src/config.js';

const world = createWorld(12345, 0);
const TILE_OUTSIDE = 10;
const makeVehicle = (x, y, speed = 0) => ({
  id: 'rover', stats: { maxSpeed: 70 }, x, y, speed,
});

test('createStage empieza lleno y en marcha', () => {
  const stage = createStage(1, 5);
  assert.equal(stage.fuel, 100);
  assert.equal(stage.wear, 0);
  assert.equal(stage.elapsed, 0);
  assert.equal(stage.checkpointIndex, 0);
  assert.equal(stage.status, 'running');
});

test('createStage restaura un estado guardado', () => {
  const stage = createStage(2, 5, { fuel: 42, wear: 17, elapsed: 30, checkpointIndex: 3 });
  assert.equal(stage.fuel, 42);
  assert.equal(stage.wear, 17);
  assert.equal(stage.elapsed, 30);
  assert.equal(stage.checkpointIndex, 3);
});

test('resetStage devuelve 100/0 y desmarca pickups y checkpoints', () => {
  world.pickups[0].collected = true;
  world.checkpoints[0].passed = true;
  const stage = resetStage(world);
  assert.equal(stage.fuel, 100);
  assert.equal(stage.wear, 0);
  assert.ok(world.pickups.every((p) => !p.collected));
  assert.ok(world.checkpoints.every((c) => !c.passed));
});

test('el combustible baja más al conducir que parado', () => {
  const local = createWorld(777, 0);
  for (const pickup of local.pickups) pickup.collected = true;
  const moving = createStage();
  const idle = createStage();
  updateStage(moving, local, makeVehicle(local.start.x, local.start.y, 60), false, 1);
  updateStage(idle, local, makeVehicle(local.start.x, local.start.y, 0), false, 1);
  assert.ok(moving.fuel < idle.fuel);
});

test('el combustible nunca baja de cero', () => {
  const local = createWorld(777, 0);
  for (const pickup of local.pickups) pickup.collected = true;
  const stage = createStage();
  stage.fuel = 0.01;
  updateStage(stage, local, makeVehicle(local.start.x, local.start.y, 60), false, 1);
  assert.equal(stage.fuel, 0);
  assert.equal(stage.status, 'lost');
});

test('sin drops los pickups no repostan ni se recogen', () => {
  const local = createWorld(777, 0);
  const pickup = local.pickups.find((item) => item.type === 'barril');
  local.dropsEnabled = false;
  const stage = createStage();
  stage.fuel = 40;
  updateStage(stage, local, makeVehicle(pickup.x, pickup.y, 0), false, 0.016);
  assert.ok(stage.fuel > 39.99, `repostó sin drops: ${stage.fuel}`);
  assert.equal(pickup.collected, false);
});

test('los golpes tienen cooldown y el desgaste no supera 100', () => {
  const stage = createStage();
  const vehicle = makeVehicle(world.start.x, world.start.y, 60);
  updateStage(stage, world, vehicle, true, 0.016);
  const afterFirst = stage.wear;
  for (let i = 0; i < 20; i += 1) updateStage(stage, world, vehicle, true, 0.016);
  assert.equal(stage.wear, afterFirst);

  updateStage(stage, world, vehicle, true, 0.6);
  assert.ok(stage.wear > afterFirst);
  stage.wear = 99.9;
  updateStage(stage, world, vehicle, true, 0.6);
  assert.equal(stage.wear, 100);
  assert.equal(stage.status, 'lost');
});

test('fuera de pista desgasta solo si el vehículo se mueve', () => {
  const moving = createStage();
  const idle = createStage();
  const point = { x: TILE_OUTSIDE, y: TILE_OUTSIDE };
  updateStage(moving, world, makeVehicle(point.x, point.y, 40), false, 1);
  updateStage(idle, world, makeVehicle(point.x, point.y, 0), false, 1);
  assert.ok(moving.wear > 0);
  assert.equal(idle.wear, 0);
});

test('los barriles repostan y la chatarra repara, una sola vez', () => {
  const stage = createStage();
  const barrel = world.pickups.find((p) => p.type === 'barril');
  stage.fuel = 40;
  updateStage(stage, world, makeVehicle(barrel.x, barrel.y), false, 0.016);
  assert.ok(stage.fuel >= 69 && stage.fuel <= 70);
  const fuelAfter = stage.fuel;
  updateStage(stage, world, makeVehicle(barrel.x, barrel.y), false, 0.016);
  assert.ok(stage.fuel <= fuelAfter);

  const scrap = world.pickups.find((p) => p.type === 'chatarra');
  stage.wear = 50;
  updateStage(stage, world, makeVehicle(scrap.x, scrap.y), false, 0.016);
  assert.equal(stage.wear, 25);
});

test('los pickups se recogen a 24 px pero no a 26 px', () => {
  const barrel = world.pickups.find((p) => p.type === 'barril');
  for (const pickup of world.pickups) pickup.collected = pickup !== barrel;

  const near = createStage();
  near.fuel = 40;
  updateStage(near, world, makeVehicle(barrel.x + 23, barrel.y), false, 0.016);
  assert.ok(near.fuel > 69);

  barrel.collected = false;
  const far = createStage();
  far.fuel = 40;
  updateStage(far, world, makeVehicle(barrel.x + 26, barrel.y), false, 0.016);
  assert.ok(far.fuel < 40);
  assert.ok(!barrel.collected);
});

test('los checkpoints solo cuentan en orden', () => {
  const stage = createStage();
  const [first, second] = world.checkpoints;
  updateStage(stage, world, makeVehicle(second.x, second.y), false, 0.016);
  assert.equal(stage.checkpointIndex, 0);
  updateStage(stage, world, makeVehicle(first.x, first.y), false, 0.016);
  assert.equal(stage.checkpointIndex, 1);
  updateStage(stage, world, makeVehicle(second.x, second.y), false, 0.016);
  assert.equal(stage.checkpointIndex, 2);
});

test('un checkpoint se marca al pasar por una tile colindante', () => {
  const stage = createStage();
  const checkpoint = world.checkpoints[0];
  updateStage(stage, world, makeVehicle(checkpoint.x + TILE * 1.5, checkpoint.y), false, 0.016);
  assert.equal(stage.checkpointIndex, 1);
});

test('la meta no valida hasta pasar los 5 checkpoints', () => {
  const stage = createStage();
  updateStage(stage, world, makeVehicle(world.finish.x, world.finish.y), false, 0.016);
  assert.equal(stage.status, 'running');

  for (const checkpoint of world.checkpoints) {
    stage.hitCooldown = 0;
    updateStage(stage, world, makeVehicle(checkpoint.x, checkpoint.y), false, 0.016);
  }
  assert.equal(stage.checkpointIndex, 5);
  updateStage(stage, world, makeVehicle(world.finish.x, world.finish.y), false, 0.016);
  assert.equal(stage.status, 'won');
});

test('un stage terminado ya no acumula tiempo', () => {
  const stage = createStage();
  stage.status = 'won';
  updateStage(stage, world, makeVehicle(world.start.x, world.start.y, 60), false, 1);
  assert.equal(stage.elapsed, 0);
});
