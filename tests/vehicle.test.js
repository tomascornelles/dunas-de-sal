import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicle, updateVehicle } from '../src/vehicle.js';
import { VEHICLE_STATS } from '../src/config.js';

const input = (...actions) => ({
  isDown: (action) => actions.includes(action),
});

test('createVehicle guarda identidad, fila del atlas y estadísticas', () => {
  const vehicle = createVehicle('moto', 0, VEHICLE_STATS.moto);
  assert.equal(vehicle.id, 'moto');
  assert.equal(vehicle.index, 0);
  assert.equal(vehicle.stats, VEHICLE_STATS.moto);
  assert.equal(vehicle.speed, 0);
  assert.equal(vehicle.angle, 0);
});

test('acelerar, frenar y marcha atrás', () => {
  const vehicle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  updateVehicle(vehicle, input('throttle'), 1);
  assert.equal(vehicle.speed, 60);

  updateVehicle(vehicle, input('brake'), 1);
  assert.equal(vehicle.speed, -26);
});

test('sin entradas hay rozamiento y la velocidad se limita', () => {
  const vehicle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  vehicle.speed = 60;
  updateVehicle(vehicle, input(), 1);
  assert.ok(Math.abs(vehicle.speed - 6) < 0.001);

  updateVehicle(vehicle, input('throttle'), 10);
  assert.equal(vehicle.speed, 70);
});

test('fuera de pista hay más rozamiento y se pierde velocidad', () => {
  const onRoad = createVehicle('rover', 3, VEHICLE_STATS.rover);
  const offRoad = createVehicle('rover', 3, VEHICLE_STATS.rover);
  onRoad.speed = 60;
  offRoad.speed = 60;
  updateVehicle(onRoad, input('throttle'), 0.5, false);
  updateVehicle(offRoad, input('throttle'), 0.5, true);
  assert.ok(offRoad.speed < onRoad.speed);

  const coasting = createVehicle('rover', 3, VEHICLE_STATS.rover);
  coasting.speed = 60;
  updateVehicle(coasting, input(), 0.5, true);
  assert.ok(coasting.speed < 60 * (1 - VEHICLE_STATS.rover.drag * 0.5));
});

test('solo se gira cuando el vehículo se mueve', () => {
  const stopped = createVehicle('rover', 3, VEHICLE_STATS.rover);
  updateVehicle(stopped, input('right'), 0.5);
  assert.equal(stopped.angle, 0);

  const moving = createVehicle('rover', 3, VEHICLE_STATS.rover);
  moving.speed = 40;
  updateVehicle(moving, input('right'), 0.5);
  assert.ok(moving.angle > 0);
});

test('la dirección se mapea a 8 frame y el sentido cambia en reversa', () => {
  const vehicle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  vehicle.angle = Math.PI / 2;
  vehicle.speed = 30;
  updateVehicle(vehicle, input(), 0.016);
  assert.equal(vehicle.dir, 2);

  vehicle.angle = Math.PI;
  vehicle.speed = -20;
  updateVehicle(vehicle, input('right'), 0.1);
  assert.ok(vehicle.angle < Math.PI);
});

test('el radio se cierra progresivamente con la intensidad del giro', () => {
  const gentle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  const hard = createVehicle('rover', 3, VEHICLE_STATS.rover);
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
  const vehicle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  vehicle.speed = 50;
  const steering = input('right');
  updateVehicle(vehicle, steering, 0.016);
  const firstStep = vehicle.angle;
  for (let i = 0; i < 30; i += 1) updateVehicle(vehicle, steering, 0.016);
  assert.ok(vehicle.angle > firstStep * 3);
  assert.ok(vehicle.steer > 0.8 && vehicle.steer <= 1);
});

test('el frame de animación alterna solo en movimiento', () => {
  const vehicle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  vehicle.speed = 70;
  updateVehicle(vehicle, input(), 0.2);
  assert.equal(vehicle.frame, 1);
  updateVehicle(vehicle, input(), 0.12);
  assert.equal(vehicle.frame, 0);
});

test('el vehículo no sale del mapa', () => {
  const vehicle = createVehicle('rover', 3, VEHICLE_STATS.rover);
  vehicle.x = 99999;
  vehicle.y = -99999;
  updateVehicle(vehicle, input(), 0.016);
  assert.ok(vehicle.x <= 5120 - 8);
  assert.ok(vehicle.y >= 8);
});
