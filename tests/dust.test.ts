import { describe, expect, it } from 'vitest';
import { Renderer } from '../src/game/render/renderer';
import type { Assets } from '../src/game/render/assets';
import { generateStage } from '../src/game/stage/generator';
import { createCar } from '../src/game/physics/car';
import { BASE_SPEC } from '../src/game/carSpec';

function makeRenderer(): Renderer {
  (globalThis as { window?: unknown }).window = {
    innerWidth: 800, innerHeight: 600, devicePixelRatio: 1, addEventListener() {},
  };
  const canvas = {
    getContext: () => ({ setTransform() {} }),
    style: {}, width: 0, height: 0,
  } as unknown as HTMLCanvasElement;
  return new Renderer(canvas, {} as Assets);
}

function movingCar(reverse: boolean) {
  const stage = generateStage(0x1234abcd, 1);
  const car = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, BASE_SPEC.tank);
  const sign = reverse ? -1 : 1;
  car.vx = Math.cos(car.angle) * 60 * sign;
  car.vy = Math.sin(car.angle) * 60 * sign;
  car.speed = 60;
  car.dust = 1;
  car.wheelspin = 0;
  car.shake = 0;
  return car;
}

function particles(renderer: Renderer): { x: number; y: number; vx: number; vy: number }[] {
  return (renderer as unknown as { particles: { x: number; y: number; vx: number; vy: number }[] }).particles;
}

describe('polvo del coche', () => {
  it('adelante sale por detrás en marcha normal', () => {
    const renderer = makeRenderer();
    renderer.updateParticles(generateStage(0x1234abcd, 1), movingCar(false), 1 / 60);
    const dust = particles(renderer);
    expect(dust.length).toBeGreaterThan(0);
    expect(dust.every((p) => p.y > 0 && p.vy > 0)).toBe(true);
  });

  it('en marcha atrás sale por delante', () => {
    const renderer = makeRenderer();
    renderer.updateParticles(generateStage(0x1234abcd, 1), movingCar(true), 1 / 60);
    const dust = particles(renderer);
    expect(dust.length).toBeGreaterThan(0);
    expect(dust.every((p) => p.y < 0 && p.vy < 0)).toBe(true);
  });
});
