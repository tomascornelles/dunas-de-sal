import { describe, expect, it } from 'vitest';
import { initialMoney, stagePrize } from '../src/game/systems/economy';
import { INITIAL_MONEY } from '../src/game/constants';
import type { StageResult } from '../src/game/types';

const base: StageResult = {
  time: 120, checkpoints: 6, totalCheckpoints: 6, distance: 15000, prize: 0,
};

describe('economía', () => {
  it('el presupuesto inicial es fijo', () => {
    expect(initialMoney()).toBe(INITIAL_MONEY);
    expect(initialMoney()).toBeGreaterThan(0);
  });

  it('el premio incluye checkpoints y bonificación de tiempo', () => {
    const slow = stagePrize({ ...base, time: 200 }, 120);
    const onTime = stagePrize({ ...base, time: 120 }, 120);
    const fast = stagePrize({ ...base, time: 60 }, 120);
    expect(onTime).toBe(slow);
    expect(fast).toBeGreaterThan(slow);
    expect(slow).toBe(1500 + 160 * 6);
  });

  it('el premio es múltiplo de 10', () => {
    expect(stagePrize(base, 130) % 10).toBe(0);
  });
});
