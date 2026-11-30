import { MAP_TILES, TILE, VEHICLE_STATS } from './config.js';

const WORLD_W = MAP_TILES * TILE;
const WORLD_H = MAP_TILES * TILE;
const TWO_PI = Math.PI * 2;
const EIGHTH = Math.PI / 4;
const STEER_RESPONSE = 3.5;
const STEER_CURVE = 1.6;
const OFF_ROAD_DRAG = 1.8;

export function createVehicle(id = 'rover', index = 0, stats = VEHICLE_STATS.rover) {
  return {
    id,
    index,
    stats,
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    angle: 0,
    speed: 0,
    steer: 0,
    dir: 0,
    frame: 0,
    animTime: 0,
  };
}

export function updateVehicle(vehicle, input, dt, offRoad = false) {
  const stats = vehicle.stats || VEHICLE_STATS[vehicle.id] || VEHICLE_STATS.rover;

  if (input.isDown('throttle')) vehicle.speed += stats.accel * dt;
  if (input.isDown('brake')) vehicle.speed -= stats.brake * dt;
  if (!input.isDown('throttle') && !input.isDown('brake')) {
    vehicle.speed -= vehicle.speed * stats.drag * dt;
  }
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
  vehicle.animTime += dt * Math.min(1, Math.abs(vehicle.speed) / 30);
  vehicle.frame = Math.floor(vehicle.animTime / 0.12) % 2;
}
