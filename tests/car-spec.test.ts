import { describe, expect, it } from 'vitest';
import {
  BASE_SPEC, derivePhysics, fuelCapacity, lengthInMeters, normalizeSpec, totalMass,
} from '../src/game/carSpec';
import { DEFAULT_SETUP } from '../src/game/setup';
import { generateStage } from '../src/game/stage/generator';
import { createCar, stepCar } from '../src/game/physics/car';
import { CAR_MODELS } from '../src/game/cars';

function parts() {
  return { engine: 100, wheels: 100, suspension: 100, tank: 100 };
}

function drive(spec = BASE_SPEC): { speed: number; slip: number; yaw: number } {
  const stage = generateStage(0x1234abcd, 1);
  const car = createCar(stage.start, parts(), spec.tank);
  for (let i = 0; i < 120; i++) {
    stepCar(car, stage, { steer: 0.6, gas: 1, brake: 0 }, 1 / 60, DEFAULT_SETUP, spec);
  }
  return { speed: car.speed, slip: car.slip, yaw: Math.abs(car.yawRate) };
}

describe('datos del coche', () => {
  it('normaliza y limita los parámetros', () => {
    const spec = normalizeSpec({
      mass: 99999, power: -5, tank: 500, drivetrain: 'XYZ',
      name: '  Mi camión  ', length: 100, width: 40,
    });
    expect(spec.mass).toBe(3200);
    expect(spec.power).toBe(80);
    expect(spec.tank).toBe(220);
    expect(spec.drivetrain).toBe('AWD');
    expect(spec.name).toBe('Mi camión');
    expect(spec.length).toBe(100);
    expect(spec.width).toBe(40);
    expect(normalizeSpec(null)).toEqual(BASE_SPEC);
  });

  it('1 px del sprite = 1 unidad del mundo ≈ 0,1 m', () => {
    expect(lengthInMeters({ ...BASE_SPEC, length: 40 })).toBeCloseTo(4);
    expect(lengthInMeters({ ...BASE_SPEC, length: 100 })).toBeCloseTo(10);
  });

  it('el depósito suma peso y empeora la relación peso/potencia', () => {
    const spec = { ...BASE_SPEC, power: 260, tank: 160 };
    expect(totalMass(spec, 0)).toBe(1200);
    expect(totalMass(spec, 160)).toBe(1320);
    expect(derivePhysics(spec, 160).drive).toBeLessThan(derivePhysics(spec, 0).drive);
    expect(derivePhysics(spec, 160).brake).toBeLessThan(derivePhysics(spec, 0).brake);
  });

  it('un coche corto y ligero gira más que uno largo y pesado', () => {
    const longHeavySpec = { ...BASE_SPEC, mass: 2600, length: 70 };
    const shortLightSpec = { ...BASE_SPEC, mass: 800, length: 20 };
    const longHeavy = derivePhysics(longHeavySpec);
    const shortLight = derivePhysics(shortLightSpec);
    expect(shortLight.steer).toBeGreaterThan(longHeavy.steer * 1.5);
    expect(shortLight.inertia).toBeLessThan(longHeavy.inertia);
    expect(drive(shortLightSpec).yaw).toBeGreaterThan(drive(longHeavySpec).yaw);
  });

  it('el depósito del coche escala la capacidad del setup', () => {
    expect(fuelCapacity(DEFAULT_SETUP, BASE_SPEC)).toBe(100);
    expect(fuelCapacity(DEFAULT_SETUP, { ...BASE_SPEC, tank: 180 })).toBe(180);
  });

  it('la tracción FWD/RWD/AWD cambia el modo de conducir', () => {
    const hot = { ...BASE_SPEC, mass: 700, power: 600, tank: 100 };
    const rwd = derivePhysics({ ...hot, drivetrain: 'RWD' });
    const fwd = derivePhysics({ ...hot, drivetrain: 'FWD' });
    const awd = derivePhysics({ ...hot, drivetrain: 'AWD' });
    expect(rwd.tractionLimit).toBeLessThan(awd.tractionLimit);
    expect(rwd.rearGrip).toBeLessThan(awd.rearGrip);
    expect(rwd.oversteer).toBeGreaterThan(0);
    expect(fwd.frontGrip).toBeLessThan(awd.frontGrip);
    expect(fwd.oversteer).toBeLessThan(0);
    const rwdDrive = drive({ ...hot, drivetrain: 'RWD' });
    const awdDrive = drive({ ...hot, drivetrain: 'AWD' });
    expect(rwdDrive.slip).toBeGreaterThan(awdDrive.slip);
  });

  it('la velocidad se alinea al instante con el rumbo (top view clásico)', () => {
    const stage = generateStage(0x1234abcd, 1);
    const car = createCar(stage.start, parts(), 100);
    car.angle = 0.8;
    car.vx = 100; car.vy = -100; // dirección anterior, distinta del morro
    stepCar(car, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60, DEFAULT_SETUP, BASE_SPEC);
    const delta = Math.atan2(Math.sin(car.moveAngle - car.angle), Math.cos(car.moveAngle - car.angle));
    expect(Math.abs(delta)).toBeLessThan(0.01);
  });

  it('cada modelo tiene perfiles distintos', () => {
    const signatures = CAR_MODELS.map((m) =>
      `${m.spec.mass}:${m.spec.power}:${m.spec.tank}:${m.spec.drivetrain}`);
    expect(new Set(signatures).size).toBe(CAR_MODELS.length);
    const audi = drive(CAR_MODELS[0].spec);
    const peugeot = drive(CAR_MODELS[1].spec);
    expect(peugeot.speed).toBeGreaterThan(audi.speed);
  });
});
