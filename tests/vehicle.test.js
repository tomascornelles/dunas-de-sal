import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicle, updateVehicle } from '../src/vehicle.js';
import { CAR_STATS } from '../src/config.js';

const input = (...actions) => ({
  isDown: (action) => actions.includes(action),
});

test('createVehicle guarda el coche, el ángulo inicial y las estadísticas', () => {
  const vehicle = createVehicle('audi-quattro-s1', Math.PI / 2);
  assert.equal(vehicle.id, 'audi-quattro-s1');
  assert.equal(vehicle.stats, CAR_STATS);
  assert.equal(vehicle.angle, Math.PI / 2);
  assert.equal(vehicle.speed, 0);
  assert.equal(vehicle.size, 36);
});

test('acelerar, frenar y marcha atrás', () => {
  const vehicle = createVehicle('peugeot-205-t16');
  updateVehicle(vehicle, input('throttle'), 1);
  assert.equal(vehicle.speed, CAR_STATS.accel);
  updateVehicle(vehicle, input('brake'), 1);
  assert.equal(vehicle.speed, Math.max(-CAR_STATS.reverse, CAR_STATS.accel - CAR_STATS.brake));
});

test('sin entradas hay rozamiento y la velocidad se limita', () => {
  const vehicle = createVehicle('nissan-navara');
  vehicle.speed = 60;
  updateVehicle(vehicle, input(), 1);
  assert.ok(Math.abs(vehicle.speed - 6) < 0.001);
  updateVehicle(vehicle, input('throttle'), 10);
  assert.equal(vehicle.speed, CAR_STATS.maxSpeed);
});

test('fuera de pista hay más rozamiento y se pierde velocidad', () => {
  const onRoad = createVehicle('mitsubishi-pajero-evo');
  const offRoad = createVehicle('mitsubishi-pajero-evo');
  onRoad.speed = 60;
  offRoad.speed = 60;
  updateVehicle(onRoad, input('throttle'), 0.5, false);
  updateVehicle(offRoad, input('throttle'), 0.5, true);
  assert.ok(offRoad.speed < onRoad.speed);
});

test('solo se gira cuando el vehículo se mueve', () => {
  const stopped = createVehicle('volkswagen-touraeg');
  updateVehicle(stopped, input('right'), 0.5);
  assert.equal(stopped.angle, 0);
  const moving = createVehicle('volkswagen-touraeg');
  moving.speed = 40;
  updateVehicle(moving, input('right'), 0.5);
  assert.ok(moving.angle > 0);
});

test('el radio se cierra progresivamente con la intensidad del giro', () => {
  const gentle = createVehicle('audi-quattro-s1');
  const hard = createVehicle('audi-quattro-s1');
  gentle.speed = 60;
  hard.speed = 60;
  const softInput = { isDown: () => false, axis: () => 0.3 };
  const fullInput = { isDown: () => false, axis: () => 1 };
  for (let i = 0; i < 30; i += 1) {
    updateVehicle(gentle, softInput, 0.016);
    updateVehicle(hard, fullInput, 0.016);
  }
  assert.ok(gentle.angle > 0);
  assert.ok(hard.angle > gentle.angle * 5);
});

test('el giro se suaviza en lugar de aplicarse de golpe', () => {
  const vehicle = createVehicle('audi-quattro-s1');
  vehicle.speed = 50;
  const steering = input('right');
  updateVehicle(vehicle, steering, 0.016);
  const firstStep = vehicle.angle;
  for (let i = 0; i < 30; i += 1) updateVehicle(vehicle, steering, 0.016);
  assert.ok(vehicle.angle > firstStep * 3);
  assert.ok(vehicle.steer > 0.8 && vehicle.steer <= 1);
});

test('el vehículo no sale del mapa', () => {
  const vehicle = createVehicle('nissan-navara');
  vehicle.x = 99999;
  vehicle.y = -99999;
  updateVehicle(vehicle, input(), 0.016);
  assert.ok(vehicle.x <= 5120 - 8);
  assert.ok(vehicle.y >= 8);
});
