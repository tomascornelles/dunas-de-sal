import { describe, expect, it } from 'vitest';
import { generateStage } from '../src/game/stage/generator';
import { createCar, stepCar } from '../src/game/physics/car';
import { SURFACE, type SurfaceCode } from '../src/game/types';

function speedAfter(surface: SurfaceCode, seconds: number): number {
  const stage = generateStage(0x1234abcd, 3);
  stage.tiles.fill(surface);
  stage.heights.fill(0);
  stage.obstacles = [];
  const car = createCar({ x: stage.worldSize / 2, y: stage.worldSize / 2, angle: 0 },
    { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
  for (let i = 0; i < 60 * seconds; i++) {
    stepCar(car, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
  }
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
});
