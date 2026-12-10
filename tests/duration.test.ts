import { describe, expect, it } from 'vitest';
import { generateStage } from '../src/game/stage/generator';
import { STAGE_MAX_SECONDS, STAGE_MIN_SECONDS } from '../src/game/constants';

describe('duración de etapas', () => {
  it('mantiene tiempos objetivo en un rango amplio de semillas', () => {
    const pars: number[] = [];
    for (let i = 0; i < 40; i++) {
      const stage = generateStage((i * 2654435761) >>> 0, i + 1);
      pars.push(stage.parTime);
    }
    const min = Math.min(...pars);
    const max = Math.max(...pars);
    console.log(`parTime: min=${min.toFixed(1)}s max=${max.toFixed(1)}s media=${(pars.reduce((a, b) => a + b, 0) / pars.length).toFixed(1)}s`);
    expect(min).toBeGreaterThan(STAGE_MIN_SECONDS * 0.6);
    expect(max).toBeLessThan(STAGE_MAX_SECONDS * 1.5);
  });
});
