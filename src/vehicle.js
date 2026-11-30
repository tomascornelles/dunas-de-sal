import { CAR_IMAGE_SIZE, CAR_STATS, MAP_TILES, TILE } from './config.js';

const WORLD_W = MAP_TILES * TILE;
const WORLD_H = MAP_TILES * TILE;
const TWO_PI = Math.PI * 2;
const EIGHTH = Math.PI / 4;
const STEER_RESPONSE = 3.5;
const STEER_CURVE = 1.6;
const OFF_ROAD_DRAG = 1.8;

export function createVehicle(carId, angle = 0) {
  return {
    id: carId,
    stats: CAR_STATS,
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    angle,
    speed: 0,
    steer: 0,
    dir: 0,
    size: CAR_IMAGE_SIZE,
  };
}

export function updateVehicle(vehicle, input, dt, offRoad = false) {
  const stats = vehicle.stats;
  const throttle = input.isDown('throttle');
  const brake = input.isDown('brake');

  if (throttle) vehicle.speed += stats.accel * dt;
  if (brake) vehicle.speed -= stats.brake * dt;
  if (!throttle && !brake) vehicle.speed -= vehicle.speed * stats.drag * dt;
  if (offRoad) vehicle.speed -= vehicle.speed * OFF_ROAD_DRAG * dt;
  vehicle.speed = Math.max(-stats.reverse, Math.min(stats.maxSpeed, vehicle.speed));

  const targetSteer = input.axis?.('steer')
    ?? ((input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0));
  vehicle.steer += (targetSteer - vehicle.steer) * Math.min(1, dt * STEER_RESPONSE);
  vehicle.steer = Math.max(-1, Math.min(1, vehicle.steer));

  if (Math.abs(vehicle.steer) > 0.01 && Math.abs(vehicle.speed) > 1) {
    const factor = Math.min(1, Math.abs(vehicle.speed) / 25) * (vehicle.speed < 0 ? -1 : 1);
    const curved = Math.sign(vehicle.steer) * Math.abs(vehicle.steer) ** STEER_CURVE;
    vehicle.angle += curved * stats.turn * factor * dt;
  }
  vehicle.angle = ((vehicle.angle % TWO_PI) + TWO_PI) % TWO_PI;

  vehicle.x += Math.sin(vehicle.angle) * vehicle.speed * dt;
  vehicle.y -= Math.cos(vehicle.angle) * vehicle.speed * dt;
  vehicle.x = Math.max(8, Math.min(WORLD_W - 8, vehicle.x));
  vehicle.y = Math.max(8, Math.min(WORLD_H - 8, vehicle.y));

  vehicle.dir = Math.round(vehicle.angle / EIGHTH) % 8;
}
