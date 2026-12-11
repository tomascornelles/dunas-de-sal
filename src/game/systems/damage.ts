import { SURFACE_PROPS } from '../stage/surfaces';
import { PART_KEYS, type CarState, type GameOverReason, type Parts, type PartKey, type SurfaceCode } from '../types';

export const PART_COSTS: Record<PartKey, number> = {
  engine: 1800,
  wheels: 900,
  suspension: 1100,
  tank: 700,
};

export const FUEL_COST_FULL = 700;
export const MIN_CONDITION = 15;

const BASE_WEAR: Record<PartKey, number> = {
  engine: 0.12,
  wheels: 0.15,
  suspension: 0.12,
  tank: 0.02,
};

const SURFACE_WEAR: Record<PartKey, Partial<Record<SurfaceCode, number>>> = {
  engine: { [4]: 1.5, [0]: 1.4 },
  wheels: { [2]: 1.6, [5]: 1.7, [3]: 1.1, [0]: 1.9 },
  suspension: { [4]: 1.9, [5]: 1.8, [2]: 1.3, [0]: 2.0 },
  tank: { [5]: 1.5, [2]: 1.3 },
};

export function repairCost(part: PartKey, from: number, to: number): number {
  return Math.ceil((PART_COSTS[part] * Math.max(0, to - from)) / 100);
}

export function refuelCost(from: number, to: number): number {
  return Math.ceil((FUEL_COST_FULL * Math.max(0, to - from)) / 100);
}

export interface ConditionHolder {
  parts: Parts;
  fuel: number;
}

export function minimumRepairCost(car: ConditionHolder): number {
  let cost = refuelCost(car.fuel, MIN_CONDITION);
  for (const key of PART_KEYS) cost += repairCost(key, car.parts[key], MIN_CONDITION);
  return cost;
}

export function canStart(car: ConditionHolder): boolean {
  return car.fuel >= MIN_CONDITION && PART_KEYS.every((key) => car.parts[key] >= MIN_CONDITION);
}

export interface WearMods {
  tireWear: number;
  suspensionWear: number;
  engineWear: number;
  fuel: number;
}

const NEUTRAL_MODS: WearMods = { tireWear: 1, suspensionWear: 1, engineWear: 1, fuel: 1 };

export function applyWear(
  car: CarState,
  surface: SurfaceCode,
  dt: number,
  throttle: number,
  speedRatio: number,
  mods: WearMods = NEUTRAL_MODS,
): void {
  const props = SURFACE_PROPS[surface];
  const strain = (0.32 + speedRatio * 0.85 + throttle * 0.3) * props.wear;
  const partMod: Record<PartKey, number> = {
    engine: mods.engineWear,
    wheels: mods.tireWear,
    suspension: mods.suspensionWear,
    tank: 1,
  };
  for (const key of PART_KEYS) {
    const mult = SURFACE_WEAR[key][surface] ?? 1;
    const engineFactor = key === 'engine' ? 0.55 + throttle * 0.9 : 1;
    car.parts[key] = Math.max(0, car.parts[key] - BASE_WEAR[key] * strain * mult * engineFactor * partMod[key] * dt);
  }
  const fuelRate = (0.055 + throttle * 0.33 + speedRatio * 0.18) * (surface === 4 || surface === 0 ? 1.3 : 1) * mods.fuel;
  car.fuel = Math.max(0, car.fuel - fuelRate * dt);
}

export function applyCollision(car: CarState, severity: number): void {
  car.parts.engine = Math.max(0, car.parts.engine - severity * 4);
  car.parts.wheels = Math.max(0, car.parts.wheels - severity * 6);
  car.parts.suspension = Math.max(0, car.parts.suspension - severity * 8);
  car.parts.tank = Math.max(0, car.parts.tank - severity * 2);
  car.fuel = Math.max(0, car.fuel - severity * 0.8);
  car.shake = Math.min(1, car.shake + severity);
}

/** Daño leve al pasar por encima de piedras pequeñas y vegetación del decorado. */
export function applyPropHit(car: CarState, severity = 1): void {
  car.parts.wheels = Math.max(0, car.parts.wheels - 0.7 * severity);
  car.parts.suspension = Math.max(0, car.parts.suspension - 0.5 * severity);
  car.shake = Math.min(1, car.shake + 0.25 * severity);
}

export function checkBreakdown(car: CarState): GameOverReason | null {
  if (car.fuel <= 0) return 'fuel';
  if (PART_KEYS.some((key) => car.parts[key] <= 0)) return 'broken';
  return null;
}

export function repairPart(car: CarState, part: PartKey, amount: number): void {
  car.parts[part] = Math.min(100, car.parts[part] + amount);
}

export function refuel(car: CarState, amount: number): void {
  car.fuel = Math.min(100, car.fuel + amount);
}
