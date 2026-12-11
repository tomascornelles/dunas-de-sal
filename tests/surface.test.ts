import { describe, expect, it } from 'vitest';
import { generateStage } from '../src/game/stage/generator';
import { createCar, stepCar } from '../src/game/physics/car';
import { SURFACE, type CarState, type StageData, type SurfaceCode } from '../src/game/types';

function flatStage(surface: SurfaceCode): StageData {
  const stage = generateStage(0x1234abcd, 3);
  stage.tiles.fill(surface);
  stage.heights.fill(0);
  stage.obstacles = [];
  return stage;
}

function makeCar(stage: StageData): CarState {
  return createCar({ x: stage.worldSize / 2, y: stage.worldSize / 2, angle: 0 },
    { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
}

function accelerate(car: CarState, stage: StageData, seconds: number): void {
  for (let i = 0; i < 60 * seconds; i++) stepCar(car, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
}

function speedAfter(surface: SurfaceCode, seconds: number): number {
  const stage = flatStage(surface);
  const car = makeCar(stage);
  accelerate(car, stage, seconds);
  return car.speed;
}

describe('penalización por superficie', () => {
  it('fuera de pista acelera y alcanza menos velocidad que en pista', () => {
    const dirt = speedAfter(SURFACE.DIRT, 10);
    const offroad = speedAfter(SURFACE.OFFROAD, 10);
    expect(offroad).toBeLessThan(dirt * 0.8);
    expect(speedAfter(SURFACE.OFFROAD, 2)).toBeLessThan(speedAfter(SURFACE.DIRT, 2) * 0.85);
  });

  it('las dunas son más lentas que la tierra', () => {
    expect(speedAfter(SURFACE.DUNE, 10)).toBeLessThan(speedAfter(SURFACE.DIRT, 10) * 0.85);
  });

  it('salir de la pista a alta velocidad frena al coche, sin dejarlo parado', () => {
    const stage = flatStage(SURFACE.DIRT);
    const car = makeCar(stage);
    accelerate(car, stage, 10);
    const initial = car.speed;
    stage.tiles.fill(SURFACE.OFFROAD);
    accelerate(car, stage, 0.5);
    expect(car.speed).toBeLessThan(initial * 0.8);
    accelerate(car, stage, 10);
    expect(car.speed).toBeGreaterThan(100);
  });
});
