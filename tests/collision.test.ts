import { describe, expect, it } from 'vitest';
import { carWorldSamples, COLLISION_SCALE, obstacleHit, type CarMask } from '../src/game/physics/collision';

const car = { x: 100, y: 100, angle: 0 };
// Solo dos píxeles opacos: el centro del sprite es transparente.
const mask: CarMask = {
  width: 36,
  height: 36,
  samples: [{ x: 0, y: -15 }, { x: 0, y: 15 }],
  rotated: false,
};

describe('colisión por píxeles opacos', () => {
  it('las muestras siguen el giro del sprite en el mundo', () => {
    const samples = carWorldSamples(car, mask);
    expect(samples).toHaveLength(2);
    expect(Math.hypot(samples[0].x - car.x, samples[0].y - car.y)).toBeCloseTo(15 * COLLISION_SCALE);
    expect(samples[0].x).toBeGreaterThan(car.x);
    expect(samples[1].x).toBeLessThan(car.x);
  });

  it('choca con un obstáculo sobre un píxel opaco', () => {
    const samples = carWorldSamples(car, mask);
    const hit = obstacleHit(car, mask, { x: samples[0].x, y: samples[0].y, r: 6 });
    expect(hit).not.toBeNull();
    expect(hit!.depth).toBeCloseTo(6);
  });

  it('no choca si el obstáculo cae sobre píxeles transparentes', () => {
    expect(obstacleHit(car, mask, { x: car.x, y: car.y, r: 6 })).toBeNull();
  });

  it('un sprite horizontal gira 90° antes de muestrearse', () => {
    const wide: CarMask = { width: 40, height: 12, samples: [{ x: 18, y: 0 }], rotated: true };
    const sample = carWorldSamples(car, wide)[0];
    expect(sample.y).toBeCloseTo(car.y);
    expect(sample.x).toBeGreaterThan(car.x);
  });
});
