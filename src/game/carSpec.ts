import { CAR_RADIUS } from './constants';
import { setupEffects } from './setup';
import type { CarSetup } from './types';

export type DriveTrain = 'FWD' | 'RWD' | 'AWD';

/**
 * Datos de un coche. La imagen se mide en píxeles y 1 px = 1 unidad del mundo
 * (~0,1 m), así que un coche de 4 m mide 40 px de largo. El depósito cuenta
 * como peso extra: a depósito lleno el coche pesa más y acelera/frena peor.
 */
export interface CarSpec {
  name: string;
  mass: number;       // kg en vacío
  power: number;      // CV
  tank: number;       // litros (100 = depósito estándar)
  drivetrain: DriveTrain;
  length: number;     // px del sprite = unidades del mundo
  width: number;      // px del sprite = unidades del mundo
  // Valores derivados del tren motriz, no editables por el jugador.
  braking: number;
  handling: number;
  aero: number;
  reliability: number;
}

export type SpecKey = 'mass' | 'power' | 'tank';

export const SPEC_LIMITS: Record<SpecKey, { min: number; max: number; step: number; unit: string }> = {
  mass: { min: 600, max: 3200, step: 25, unit: 'kg' },
  power: { min: 80, max: 650, step: 10, unit: 'CV' },
  tank: { min: 40, max: 220, step: 5, unit: 'L' },
};

export const DRIVETRAINS: readonly DriveTrain[] = ['FWD', 'RWD', 'AWD'];

/** Rasgos de conducción inherentes a cada tren motriz. */
const DRIVE_TUNING: Record<DriveTrain, { braking: number; handling: number; aero: number; reliability: number }> = {
  FWD: { braking: 108, handling: 112, aero: 96, reliability: 104 },
  RWD: { braking: 104, handling: 100, aero: 98, reliability: 100 },
  AWD: { braking: 105, handling: 98, aero: 104, reliability: 112 },
};

export const BASE_SPEC: CarSpec = {
  name: 'Coche Dakar',
  mass: 1200,
  power: 220,
  tank: 100,
  drivetrain: 'AWD',
  length: 36,
  width: 18,
  ...DRIVE_TUNING.AWD,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function num(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
}

/** Normaliza una spec guardada o introducida por el jugador. */
export function normalizeSpec(raw: unknown): CarSpec {
  const s = (raw ?? {}) as Partial<CarSpec>;
  const drivetrain = DRIVETRAINS.includes(s.drivetrain as DriveTrain) ? s.drivetrain as DriveTrain : BASE_SPEC.drivetrain;
  const out: CarSpec = { ...BASE_SPEC, ...DRIVE_TUNING[drivetrain], drivetrain };
  for (const key of Object.keys(SPEC_LIMITS) as SpecKey[]) {
    const { min, max } = SPEC_LIMITS[key];
    out[key] = num(s[key], BASE_SPEC[key], min, max);
  }
  out.name = typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 24) : BASE_SPEC.name;
  out.length = num(s.length, BASE_SPEC.length, 12, 200);
  out.width = num(s.width, BASE_SPEC.width, 8, 200);
  out.braking = num(s.braking, out.braking, 60, 150);
  out.handling = num(s.handling, out.handling, 60, 150);
  out.aero = num(s.aero, out.aero, 60, 150);
  out.reliability = num(s.reliability, out.reliability, 60, 150);
  return out;
}

/** Factores derivados que usa la física. 1,0 = coche base con depósito lleno. */
export interface CarPhysics {
  drive: number;
  grip: number;
  brake: number;
  steer: number;
  drag: number;
  stability: number;
  topSpeed: number;
  inertia: number;
  wear: number;
  damage: number;
  fuel: number;
  capacity: number;
  radius: number;
  drivetrain: DriveTrain;
  tractionLimit: number;
  frontGrip: number;
  rearGrip: number;
  oversteer: number;
}

const FUEL_KG_PER_LITER = 0.75;
const BASE_MASS = BASE_SPEC.mass + BASE_SPEC.tank * FUEL_KG_PER_LITER;

export function fuelMass(fuel: number): number {
  return Math.max(0, fuel) * FUEL_KG_PER_LITER;
}

export function totalMass(spec: CarSpec, fuel: number): number {
  return spec.mass + fuelMass(fuel);
}

export function derivePhysics(spec: CarSpec, fuel = spec.tank): CarPhysics {
  // El carburante engorda el coche: afecta a empuje, frenada e inercia en cada instante.
  const mass = totalMass(spec, fuel) / BASE_MASS;
  const powerWeight = spec.power / BASE_SPEC.power / mass;
  const aero = spec.aero / 100;
  const trust = spec.reliability / 100;
  const excess = clamp(powerWeight - 1, 0, 3);

  let tractionLimit: number;
  let frontGrip: number;
  let rearGrip: number;
  let oversteer: number;
  if (spec.drivetrain === 'RWD') {
    // Toda la potencia va al eje trasero: con mucho par y poco peso, el coche se cruza.
    tractionLimit = clamp(1 - 0.3 * excess, 0.35, 1.05);
    frontGrip = 1.04;
    rearGrip = tractionLimit;
    oversteer = 0.55 * excess;
  } else if (spec.drivetrain === 'FWD') {
    // El eje delantero reparte dirección y tracción: subvira al acelerar fuerte.
    tractionLimit = clamp(1 - 0.12 * excess, 0.55, 1.1);
    frontGrip = clamp(1 - 0.22 * excess, 0.45, 1.05);
    rearGrip = 1.06;
    oversteer = -0.18 * excess;
  } else {
    tractionLimit = 1.12;
    frontGrip = 1;
    rearGrip = 1;
    oversteer = 0;
  }

  // Coche corto y ligero = Radio de giro menor. El largo castiga la inercia de
  // guiñada (brazo de palanca) y el peso reduce la capacidad de girar.
  const size = clamp(BASE_SPEC.length / spec.length, 0.55, 1.8);
  const lightness = clamp(1 / Math.pow(mass, 0.15), 0.8, 1.25);

  return {
    drive: clamp(powerWeight, 0.3, 3.2),
    grip: clamp((spec.drivetrain === 'AWD' ? 1.1 : spec.drivetrain === 'FWD' ? 1 : 0.95) * (0.9 + 0.1 * mass), 0.4, 1.8),
    brake: clamp(spec.braking / 100 / Math.pow(mass, 0.45), 0.35, 2),
    steer: clamp(spec.handling / 100 / Math.pow(mass, 0.25) * size * lightness, 0.5, 2.1),
    drag: clamp(aero, 0.5, 1.8),
    stability: clamp(aero, 0.6, 1.7),
    topSpeed: clamp(Math.sqrt(powerWeight) / Math.pow(aero, 0.25), 0.55, 1.8),
    inertia: clamp(mass * Math.pow(spec.length / BASE_SPEC.length, 1.5), 0.35, 3),
    wear: clamp(Math.pow(mass, 0.35) / trust * tractionLimit, 0.4, 2.8),
    damage: clamp(Math.pow(mass, 0.4) / trust, 0.4, 2.8),
    fuel: clamp(0.55 + 0.45 * powerWeight + 0.25 * (mass - 1) + (spec.drivetrain === 'AWD' ? 0.12 : 0), 0.5, 2.6),
    capacity: spec.tank / BASE_SPEC.tank,
    radius: CAR_RADIUS * clamp(Math.max(spec.length, spec.width / 1.6) / BASE_SPEC.length, 0.6, 3),
    drivetrain: spec.drivetrain,
    tractionLimit,
    frontGrip,
    rearGrip,
    oversteer,
  };
}

/** Capacidad real del depósito: ajuste de autonomía × depósito del coche. */
export function fuelCapacity(setup: CarSetup, spec: CarSpec): number {
  return setupEffects(setup).fuelCapacity * spec.tank / BASE_SPEC.tank;
}

/** Longitud en metros derivada de los píxeles del sprite (10 px ≈ 1 m). */
export function lengthInMeters(spec: CarSpec): number {
  return spec.length / 10;
}
