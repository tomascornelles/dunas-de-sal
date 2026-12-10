import { describe, expect, it } from 'vitest';
import { DEFAULT_SETUP, normalizeSetup, setupEffects } from '../src/game/setup';
import { generateStage } from '../src/game/stage/generator';
import { createCar, stepCar } from '../src/game/physics/car';
import { GEAR_RATIOS, MAX_RPM } from '../src/game/physics/vehicle';
import { SURFACE, type CarSetup, type StageData } from '../src/game/types';

/** Pista llana sintética para medir la punta sin colisiones ni muros. */
function flatStage(): StageData {
  const grid = 360;
  return {
    seed: 1, stageNumber: 1, nameIndex: 0,
    tiles: new Uint8Array(grid * grid).fill(SURFACE.DIRT),
    heights: new Float32Array(grid * grid),
    grid, tileSize: 64,
    path: [{ x: 1000, y: 1000 }, { x: 2000, y: 1000 }],
    pathLength: 1000, checkpoints: [], obstacles: [],
    start: { x: 1000, y: 1000, angle: 0 }, parTime: 10, worldSize: grid * 64,
  };
}

const stage = generateStage(0x1234abcd, 1);
const full = { engine: 100, wheels: 100, suspension: 100, tank: 100 };

function drive(setup: CarSetup, frames = 240, steer = 0) {
  const car = createCar(stage.start, full, 100);
  for (let i = 0; i < frames; i++) {
    stepCar(car, stage, { steer, gas: 1, brake: 0 }, 1 / 60, setup);
  }
  return car;
}

describe('preparación Dakar', () => {
  it('normaliza valores y aplica el setup por defecto', () => {
    expect(normalizeSetup(null)).toEqual(DEFAULT_SETUP);
    expect(normalizeSetup({ tires: 'invalid', pressure: 'alta' }).tires).toBe('mixto');
    expect(normalizeSetup({ tires: 'arena' }).tires).toBe('arena');
    expect(normalizeSetup({ drivetrain: '4wd' } as never)).toEqual(DEFAULT_SETUP);
  });

  it('los neumáticos de arena y roca se especializan por terreno', () => {
    const arena = setupEffects({ ...DEFAULT_SETUP, tires: 'arena' });
    const roca = setupEffects({ ...DEFAULT_SETUP, tires: 'roca' });
    expect(arena.surfaceGrip[SURFACE.DUNE]!).toBeGreaterThan(roca.surfaceGrip[SURFACE.DUNE]!);
    expect(roca.surfaceGrip[SURFACE.RAVINE]!).toBeGreaterThan(arena.surfaceGrip[SURFACE.RAVINE]!);
    expect(arena.tireWear).toBeGreaterThan(roca.tireWear);
  });

  it('la presión baja da tracción en arena y la alta en piedra', () => {
    const baja = setupEffects({ ...DEFAULT_SETUP, pressure: 'baja' });
    const alta = setupEffects({ ...DEFAULT_SETUP, pressure: 'alta' });
    expect(baja.surfaceGrip[SURFACE.SAND]!).toBeGreaterThan(alta.surfaceGrip[SURFACE.SAND]!);
    expect(alta.surfaceGrip[SURFACE.ROCK]!).toBeGreaterThan(baja.surfaceGrip[SURFACE.ROCK]!);
    expect(baja.tireWear).toBeGreaterThan(alta.tireWear);
  });

  it('suspensión, diferencial, protección y autonomía compensan sus efectos', () => {
    expect(setupEffects({ ...DEFAULT_SETUP, suspension: 'blanda' }).roughGrip).toBeGreaterThan(setupEffects({ ...DEFAULT_SETUP, suspension: 'reforzada' }).roughGrip);
    expect(setupEffects({ ...DEFAULT_SETUP, differential: 'bloqueado' }).traction).toBeGreaterThan(setupEffects({ ...DEFAULT_SETUP, differential: 'libre' }).traction);
    expect(setupEffects({ ...DEFAULT_SETUP, differential: 'bloqueado' }).turnIn).toBeLessThan(1);
    expect(setupEffects({ ...DEFAULT_SETUP, protection: 'reforzada' }).damageTaken).toBeLessThan(setupEffects({ ...DEFAULT_SETUP, protection: 'ligera' }).damageTaken);
    expect(setupEffects({ ...DEFAULT_SETUP, protection: 'reforzada' }).accel).toBeLessThan(setupEffects({ ...DEFAULT_SETUP, protection: 'ligera' }).accel);
    expect(setupEffects({ ...DEFAULT_SETUP, range: 'grande' }).fuelCapacity).toBe(135);
    expect(setupEffects({ ...DEFAULT_SETUP, range: 'ligero' }).fuelCapacity).toBe(85);
  });

  it('el desarrollo corto acelera más y el largo alcanza más punta', () => {
    const flat = flatStage();
    const run = (setup: CarSetup, frames: number) => {
      const car = createCar(flat.start, full, 100);
      for (let i = 0; i < frames; i++) stepCar(car, flat, { steer: 0, gas: 1, brake: 0 }, 1 / 60, setup);
      return car;
    };
    const short = run({ ...DEFAULT_SETUP, gearing: 'corto' }, 90);
    const long = run({ ...DEFAULT_SETUP, gearing: 'largo' }, 90);
    expect(short.distance).toBeGreaterThan(long.distance);
    expect(run({ ...DEFAULT_SETUP, gearing: 'largo' }, 900).speed).toBeGreaterThan(run({ ...DEFAULT_SETUP, gearing: 'corto' }, 900).speed);
  });

  it('los neumáticos de arena se desgastan más que los de roca', () => {
    const arena = drive({ ...DEFAULT_SETUP, tires: 'arena' }, 300, 0.3);
    const roca = drive({ ...DEFAULT_SETUP, tires: 'roca' }, 300, 0.3);
    expect(arena.parts.wheels).toBeLessThan(roca.parts.wheels);
  });

  it('la protección reforzada reduce el daño por impacto', () => {
    const crashStage: StageData = {
      ...flatStage(),
      obstacles: [{ x: 1300, y: 1000, r: 120 }],
    };
    const run = (setup: CarSetup) => {
      const car = createCar(crashStage.start, full, 100);
      for (let i = 0; i < 180; i++) stepCar(car, crashStage, { steer: 0, gas: 1, brake: 0 }, 1 / 60, setup);
      return car;
    };
    const light = run({ ...DEFAULT_SETUP, protection: 'ligera' });
    const reinforced = run({ ...DEFAULT_SETUP, protection: 'reforzada' });
    expect(reinforced.parts.suspension).toBeGreaterThan(light.parts.suspension + 0.5);
  });
});

describe('dinámica del vehículo', () => {
  it('la caja de cambios sube de marcha y las rpm siguen al régimen', () => {
    const car = createCar(stage.start, full, 100);
    let maxGear = 0;
    for (let i = 0; i < 600; i++) {
      stepCar(car, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
      maxGear = Math.max(maxGear, car.gear);
      expect(car.rpm).toBeGreaterThanOrEqual(900);
      expect(car.rpm).toBeLessThanOrEqual(MAX_RPM);
    }
    expect(maxGear).toBeGreaterThan(0);
    expect(maxGear).toBeLessThan(GEAR_RATIOS.length);
  });

  it('girar genera guiñada y fuerza lateral', () => {
    const straight = drive(DEFAULT_SETUP, 180, 0);
    const turning = drive(DEFAULT_SETUP, 180, 1);
    expect(Math.abs(turning.yawRate)).toBeGreaterThan(0.05);
    expect(Math.abs(turning.gLat)).toBeGreaterThan(Math.abs(straight.gLat));
    expect(turning.angle).not.toBeCloseTo(straight.angle, 1);
  });

  it('en top view la velocidad sigue al morro sin deriva lateral', () => {
    const car = createCar(stage.start, full, 100);
    for (let i = 0; i < 200; i++) stepCar(car, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
    for (let i = 0; i < 40; i++) stepCar(car, stage, { steer: 1, gas: 1, brake: 0 }, 1 / 60);
    const delta = Math.atan2(Math.sin(car.moveAngle - car.angle), Math.cos(car.moveAngle - car.angle));
    expect(Math.abs(delta)).toBeLessThan(0.01);
    expect(car.slip).toBeGreaterThan(0);
  });
});
