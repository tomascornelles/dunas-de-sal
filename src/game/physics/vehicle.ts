import { MAX_SPEED } from '../constants';
import { heightAt, tileAt } from '../stage/generator';
import { SURFACE_PROPS } from '../stage/surfaces';
import { applyCollision, applyPropHit, applyWear } from '../systems/damage';
import { propAt } from '../stage/props';
import { setupEffects, DEFAULT_SETUP } from '../setup';
import { BASE_SPEC, derivePhysics, type CarSpec } from '../carSpec';
import { obstacleHit, touchesWall, type CarMask } from './collision';
import { SURFACE, type CarSetup, type CarState, type StageData, type SurfaceCode } from '../types';
import type { InputState } from '../../core/input';

/** Modelo dinámico de bicicleta: fuerzas de neumático, círculo de fricción y caja de cambios. */
export const GEAR_RATIOS = [3.3, 2.35, 1.78, 1.38, 1.08, 0.86] as const;
export const IDLE_RPM = 900;
export const MAX_RPM = 7200;
const SHIFT_UP = 6200;
const SHIFT_DOWN = 2750;

const LF = 16;
const LR = 16;
const IZ = 185;
const MAX_STEER = 1.0;
const BASE_ENGINE = 34;
const RPM_PER_SPEED = 16;
const DRAG_K = 0.00013;
const BASE_LAT_GRIP = 125;
/** Fuera del corredor el coche come velocidad, pero puede seguir avanzando despacio. */
const OFFROAD_BRAKE_FROM = 140;
const OFFROAD_BRAKE = 0.9;

export interface VehicleStepResult {
  collision: number;
  surface: SurfaceCode;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function angleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function escapeWall(stage: StageData, x: number, y: number): { x: number; y: number } | null {
  const tile = stage.tileSize;
  for (let radius = 1; radius <= 5; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const nx = x + dx * tile;
        const ny = y + dy * tile;
        if (tileAt(stage, nx, ny) !== SURFACE.WALL) return { x: nx + tile / 2, y: ny + tile / 2 };
      }
    }
  }
  return null;
}

function torqueAt(rpm: number): number {
  const x = clamp((rpm - IDLE_RPM) / (MAX_RPM - IDLE_RPM), 0, 1);
  return 0.72 + 0.42 * Math.sin(Math.PI * x);
}

export function stepVehicle(
  car: CarState,
  stage: StageData,
  input: InputState,
  dt: number,
  setup: CarSetup = DEFAULT_SETUP,
  spec: CarSpec = BASE_SPEC,
  mask: CarMask | null = null,
): VehicleStepResult {
  const fx = setupEffects(setup);
  const p = derivePhysics(spec, car.fuel);
  const surface = tileAt(stage, car.x, car.y);
  const props = SURFACE_PROPS[surface];
  const yaw = car.angle;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  let vLong = car.vx * cosY + car.vy * sinY;
  const vLat = -car.vx * sinY + car.vy * cosY;
  const speed = Math.hypot(car.vx, car.vy);

  // --- Caja de cambios automática (el desarrollo escala las relaciones) ---
  const ratio = GEAR_RATIOS[car.gear] * fx.accel;
  car.rpm = clamp(IDLE_RPM + Math.abs(vLong) * ratio * RPM_PER_SPEED + (speed < 5 ? input.gas * 700 : 0), IDLE_RPM, MAX_RPM);
  car.shiftTimer = Math.max(0, car.shiftTimer - dt);
  if (car.shiftTimer === 0) {
    if (car.rpm > SHIFT_UP && car.gear < GEAR_RATIOS.length - 1 && vLong > 0) {
      car.gear++; car.shiftTimer = 0.12;
    } else if (car.rpm < SHIFT_DOWN && car.gear > 0 && vLong >= 0) {
      car.gear--; car.shiftTimer = 0.1;
    }
  }

  // --- Capacidad de agarre ---
  const wearFactor = 0.65 + 0.35 * (car.parts.wheels / 100);
  const roughBonus = props.rough > 0.6 ? fx.roughGrip : 1;
  const maxLat = BASE_LAT_GRIP * props.grip * fx.tireGrip * roughBonus * wearFactor * p.grip * (fx.surfaceGrip[surface] ?? 1);
  car.grip = Math.min(1, maxLat / (BASE_LAT_GRIP * 1.3));

  // --- Dirección y bloqueo de ruedas ---
  const brakeDemand = 190 * p.brake * input.brake;
  const lock = clamp((brakeDemand - maxLat * 1.25) / Math.max(1, maxLat), 0, 0.7);
  const steerTarget = input.steer * MAX_STEER / (1 + speed / 520) * (1 - 0.4 * lock) * fx.turnIn * p.steer;
  car.steerAngle += (steerTarget - car.steerAngle) * Math.min(1, dt * 14);

  // --- Fuerzas longitudinales ---
  let drive = 0;
  if (car.shiftTimer === 0 && input.gas > 0) {
    drive = BASE_ENGINE * (ratio / GEAR_RATIOS[GEAR_RATIOS.length - 1]) * torqueAt(car.rpm) * input.gas;
    drive *= 0.45 + 0.55 * (car.parts.engine / 100);
    drive *= p.drive;
    drive *= props.accel;
    drive *= clamp((MAX_RPM - car.rpm) / 700, 0, 1);
    // Empuje inicial hacia delante al estar retrocediendo.
    if (vLong < -1) drive += 75 * input.gas;
  }
  const tractionLimit = maxLat * 1.1 * fx.traction * p.tractionLimit;
  car.wheelspin = Math.max(0, (drive - tractionLimit) / Math.max(1, drive));
  drive = Math.min(drive, tractionLimit);

  // Cada superficie limita su propia punta: fuera de pista la rodadura frena al coche.
  const topFactor = Math.pow(fx.topSpeed, 2.5) / p.topSpeed * Math.max(0.15, props.speed);
  const dragForce = (DRAG_K * vLong * Math.abs(vLong) + (0.006 + props.wear * 0.003) * vLong + Math.sign(vLong) * props.rough * 3) * p.drag / topFactor;
  // Al ir marcha atrás, pisar el acelerador frena con más fuerza antes de avanzar.
  const reverseBrake = vLong < -20 && input.gas > 0 ? 240 * input.gas : 0;
  let aLong = drive - (vLong > -2 ? brakeDemand : 0) + reverseBrake - dragForce;
  if (surface === SURFACE.OFFROAD) aLong -= Math.max(0, vLong - OFFROAD_BRAKE_FROM) * OFFROAD_BRAKE;

  // Marcha atrás al frenar detenido
  if (input.brake > 0 && vLong < 3) aLong -= 42 * input.brake;

  // Pendiente (dunas / desniveles)
  const h0 = heightAt(stage, car.x, car.y);
  const ahead = 26;
  const h1 = heightAt(stage, car.x + Math.cos(car.moveAngle) * ahead, car.y + Math.sin(car.moveAngle) * ahead);
  const slope = clamp((h1 - h0) / ahead, -0.8, 0.8);
  aLong -= 55 * slope / Math.sqrt(p.inertia);

  // --- Neumáticos: ángulos de deslizamiento y círculo de fricción ---
  const vSafe = Math.max(18, Math.abs(vLong));
  // Al ir marcha atrás el volante invierte su efecto sobre la guiñada, como en un coche real.
  const travelSign = vLong < -1 ? -1 : 1;
  const slipF = Math.atan2(vLat + car.yawRate * LF, vSafe) - car.steerAngle * travelSign;
  const slipR = Math.atan2(vLat - car.yawRate * LR, vSafe);
  const speedFactor = 0.25 + 0.75 * Math.min(1, Math.abs(vLong) / 30);
  const gripFactor = maxLat / BASE_LAT_GRIP;
  const CF = 560 * gripFactor * p.frontGrip * (1 + (fx.turnIn - 1) * input.brake);
  const CR = 620 * gripFactor * p.rearGrip;
  const transfer = clamp(aLong, -70, 70) * 0.0024;
  const loadF = clamp(0.5 - transfer, 0.28, 0.72);
  const loadR = 1 - loadF;
  const latBudget = 1 - 0.32 * Math.min(1, Math.abs(aLong) / 70);
  let fyF = clamp(-CF * slipF, -maxLat * loadF * latBudget, maxLat * loadF * latBudget) * speedFactor;
  let fyR = clamp(-CR * slipR, -maxLat * loadR * latBudget, maxLat * loadR * latBudget) * speedFactor;
  fyF *= 1 - 0.55 * lock;
  fyR *= 1 - 0.3 * lock;

  const aLat = fyF * Math.cos(car.steerAngle) + fyR;
  // Asistencia arcade: mantiene la guiñada ágil incluso a alta velocidad.
  const yawAssist = input.steer * travelSign * p.steer * 1.2 * Math.min(1, Math.abs(vLong) / 40);
  // RWD con exceso de potencia: el eje trasero suelta y el coche se cruza; FWD subvira.
  const powerYaw = p.oversteer * input.gas * car.steerAngle * travelSign * Math.min(1, Math.abs(vLong) / 30) * (1 + car.wheelspin * 0.5);
  const yawAccel = (fyF * Math.cos(car.steerAngle) * LF - fyR * LR) / (IZ * p.inertia) + yawAssist + powerYaw - car.yawRate * (0.6 + 0.3 * fx.stability * p.stability);

  // --- Integración ---
  car.vx += (aLong * cosY - aLat * sinY) * dt;
  car.vy += (aLong * sinY + aLat * cosY) * dt;
  car.yawRate = clamp(car.yawRate + yawAccel * dt, -2.6 * p.steer, 2.6 * p.steer);
  car.angle += car.yawRate * dt;
  const oldX = car.x;
  const oldY = car.y;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.distance += Math.hypot(car.x - oldX, car.y - oldY);
  car.speed = Math.hypot(car.vx, car.vy);
  // Arcade: la velocidad tiende a seguir al morro, reduciendo el derrape.
  if (car.speed > 1) {
    const vAngle = Math.atan2(car.vy, car.vx);
    const backwards = car.vx * cosY + car.vy * sinY < 0;
    const target = backwards ? car.angle + Math.PI : car.angle;
    // Top view clásico: la marcha se alinea al instante con el morro, sin deriva lateral.
    const aligned = vAngle + angleDelta(vAngle, target);
    car.vx = Math.cos(aligned) * car.speed;
    car.vy = Math.sin(aligned) * car.speed;
  }
  car.moveAngle = car.speed > 1 ? Math.atan2(car.vy, car.vx) : car.angle;
  car.gLong = aLong / 90;
  car.gLat = aLat / 90;
  car.slip = Math.abs(slipF) + Math.abs(slipR);

  // --- Colisiones con impulso ---
  let collision = 0;
  const limit = stage.worldSize - p.radius;
  if (car.x < p.radius || car.y < p.radius || car.x > limit || car.y > limit) {
    car.x = clamp(car.x, p.radius, limit);
    car.y = clamp(car.y, p.radius, limit);
    collision = Math.max(collision, Math.min(1, car.speed / MAX_SPEED));
    car.vx = -car.vx * 0.25;
    car.vy = -car.vy * 0.25;
  }
  const onWall = mask ? touchesWall(stage, car, mask) : tileAt(stage, car.x, car.y) === SURFACE.WALL;
  if (onWall) {
    const wasOnWall = mask
      ? touchesWall(stage, { x: oldX, y: oldY, angle: car.angle }, mask)
      : tileAt(stage, oldX, oldY) === SURFACE.WALL;
    if (wasOnWall) {
      const escape = escapeWall(stage, oldX, oldY);
      if (escape) { car.x = escape.x; car.y = escape.y; }
    } else {
      car.x = oldX; car.y = oldY;
    }
    collision = Math.max(collision, Math.min(1, car.speed / MAX_SPEED));
    car.vx = -car.vx * 0.28;
    car.vy = -car.vy * 0.28;
    car.yawRate *= 0.4;
  }
  for (const o of stage.obstacles) {
    const ox = car.x - o.x;
    const oy = car.y - o.y;
    let hit = null as ReturnType<typeof obstacleHit>;
    if (mask) {
      if (Math.abs(ox) > o.r + p.radius + 4 || Math.abs(oy) > o.r + p.radius + 4) continue;
      hit = obstacleHit(car, mask, o);
    } else {
      const minDist = o.r + p.radius;
      if (Math.abs(ox) > minDist || Math.abs(oy) > minDist) continue;
      const d = Math.hypot(ox, oy);
      if (d < minDist && d > 0) {
        hit = { nx: ox / d, ny: oy / d, depth: minDist - d };
      }
    }
    if (!hit) continue;
    car.x += hit.nx * (hit.depth + 0.5);
    car.y += hit.ny * (hit.depth + 0.5);
    const vn = car.vx * hit.nx + car.vy * hit.ny;
    collision = Math.max(collision, Math.min(1, Math.abs(vn) / MAX_SPEED));
    if (vn < 0) { car.vx -= 1.25 * vn * hit.nx; car.vy -= 1.25 * vn * hit.ny; }
    car.vx *= 0.85;
    car.vy *= 0.85;
    car.yawRate *= 0.7;
  }

  car.collisionCooldown = Math.max(0, car.collisionCooldown - dt);
  if (collision > 0.08 && car.collisionCooldown <= 0) {
    applyCollision(car, collision * 0.3 * fx.damageTaken * p.damage);
    car.collisionCooldown = 0.7;
  }

  // Pisar piedras pequeñas y vegetación añade un desgaste leve, sin apenas frenar.
  car.propCooldown = Math.max(0, car.propCooldown - dt);
  if (car.propCooldown <= 0 && car.speed > 20) {
    const tile = stage.tileSize;
    const tx = Math.floor(car.x / tile);
    const ty = Math.floor(car.y / tile);
    let hit = false;
    for (let dy = -1; dy <= 1 && !hit; dy++) {
      for (let dx = -1; dx <= 1 && !hit; dx++) {
        const prop = propAt(stage, tx + dx, ty + dy);
        if (prop && Math.hypot(car.x - prop.x, car.y - prop.y) < prop.r + p.radius) hit = true;
      }
    }
    if (hit) {
      applyPropHit(car, 0.5 + Math.min(1, car.speed / 300));
      car.propCooldown = 0.5;
    }
  }

  // --- Desgaste, temperatura y combustible ---
  applyWear(car, surface, dt, input.gas, car.speed / MAX_SPEED, {
    tireWear: fx.tireWear * p.wear * (1 + car.slip * 2.5 + car.wheelspin),
    suspensionWear: fx.suspensionWear * p.wear,
    engineWear: fx.engineWear * p.wear,
    fuel: fx.fuel * p.fuel,
  });
  car.parts.wheels = Math.max(0, car.parts.wheels - (car.slip * 0.3 + car.wheelspin * 1.5) * dt * fx.tireWear * p.wear);
  car.temp = clamp(car.temp + dt * ((car.rpm / MAX_RPM) * (0.8 + input.gas) * 5 * (0.9 + 0.1 * p.drive + 0.05 * (p.inertia - 1)) - (car.speed / 90) * 2.2 - (car.temp - 25) * 0.06), 20, 120);
  if (car.temp > 90) car.parts.engine = Math.max(0, car.parts.engine - (car.temp - 90) * 0.02 * dt);
  car.dust = Math.max(0, Math.min(1.6, car.dust + dt * ((car.speed / MAX_SPEED) * (0.5 + props.rough) * 4.5 + car.wheelspin * 2 - 0.25)));
  car.shake = Math.max(0, car.shake - dt * 1.8);
  car.lastSurface = surface;
  car.boosting = 0;

  return { collision, surface };
}
