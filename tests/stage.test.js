import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage, resetStage, resumePlan, updateStage } from '../src/stage.js';
import { createWorld } from '../src/world.js';
import { CHECKPOINTS_PER_STAGE, TILE } from '../src/config.js';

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

test('resetStage devuelve 100/0 y desmarca los checkpoints', () => {
  world.checkpoints[0].passed = true;
  const stage = resetStage(world);
  assert.equal(stage.fuel, 100);
  assert.equal(stage.wear, 0);
  assert.ok(world.checkpoints.every((c) => !c.passed));
});

test('el combustible baja más al conducir que parado', () => {
  const local = createWorld(777, 0);
  const moving = createStage();
  const idle = createStage();
  updateStage(moving, local, makeVehicle(local.start.x, local.start.y, 60), false, 1);
  updateStage(idle, local, makeVehicle(local.start.x, local.start.y, 0), false, 1);
  assert.ok(moving.fuel < idle.fuel);
});

test('el combustible nunca baja de cero', () => {
  const local = createWorld(777, 0);
  const stage = createStage();
  stage.fuel = 0.01;
  updateStage(stage, local, makeVehicle(local.start.x, local.start.y, 60), false, 1);
  assert.equal(stage.fuel, 0);
  assert.equal(stage.status, 'lost');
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

test('reanudar una etapa ya ganada empieza la siguiente sin repetir premios', () => {
  const run = { stageIndex: 1, routeLength: 5 };
  const saved = { checkpointIndex: CHECKPOINTS_PER_STAGE, fuel: 72, wear: 13, elapsed: 80 };
  const plan = resumePlan(run, saved);
  assert.equal(plan.advance, true);
  assert.deepEqual(plan.state, {
    fuel: 72, wear: 13, elapsed: 0, checkpointIndex: 0, fresh: true,
  });
  const stage = createStage(run.stageIndex + 2, run.routeLength, plan.state);
  assert.equal(stage.elapsed, 0);
  assert.equal(stage.checkpointIndex, 0);
  assert.equal(stage.fuel, 72);
  assert.equal(stage.wear, 13);
});

test('reanudar una etapa a medias conserva el estado guardado', () => {
  const run = { stageIndex: 1, routeLength: 5 };
  const saved = { checkpointIndex: 3, fuel: 72, wear: 13, elapsed: 40 };
  const plan = resumePlan(run, saved);
  assert.equal(plan.advance, false);
  assert.equal(plan.state, saved);
});
