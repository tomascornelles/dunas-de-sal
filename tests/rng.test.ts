import { describe, expect, it } from 'vitest';
import { hash2, mulberry32, randomSeed, shuffle } from '../src/core/rng';

describe('RNG', () => {
  it('es determinista para la misma semilla', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('produce valores en [0, 1)', () => {
    const rng = mulberry32(randomSeed());
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('baraja de forma determinista conservando los elementos', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = shuffle(mulberry32(99), items);
    const b = shuffle(mulberry32(99), items);
    expect(a).toEqual(b);
    expect(a.slice().sort((x, y) => x - y)).toEqual(items);
  });

  it('hash2 es estable', () => {
    expect(hash2(4, 9, 7)).toBe(hash2(4, 9, 7));
    expect(hash2(4, 9, 7)).not.toBe(hash2(9, 4, 7));
  });
});
