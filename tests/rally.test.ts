import { describe, expect, it } from 'vitest';
import {
  RIVALS, STAGE_COUNTS, normalizeDifficulty, normalizeStageCount, rivalStageTimes,
  stageStandings, standings, type RallyResult,
} from '../src/game/rally';
import { podiumBonus } from '../src/game/systems/economy';

describe('rally por etapas', () => {
  it('ofrece 1, 5, 10, 20 etapas y sin fin', () => {
    expect(STAGE_COUNTS).toEqual([1, 5, 10, 20, 0]);
    expect(normalizeStageCount(10)).toBe(10);
    expect(normalizeStageCount(0)).toBe(0);
    expect(normalizeStageCount(7)).toBe(0);
    expect(normalizeStageCount(undefined)).toBe(0);
    expect(normalizeDifficulty('dificil')).toBe('dificil');
    expect(normalizeDifficulty('otro')).toBe('normal');
  });

  it('tiene 19 rivales únicos ordenados de más rápido a más lento', () => {
    expect(RIVALS).toHaveLength(19);
    expect(new Set(RIVALS.map((r) => r.name)).size).toBe(19);
    for (let i = 1; i < RIVALS.length; i++) {
      expect(RIVALS[i].pace).toBeGreaterThan(RIVALS[i - 1].pace);
    }
  });

  it('genera 19 tiempos deterministas por etapa a partir del tiempo par', () => {
    const a = rivalStageTimes(0x0dacab12, 120, 'facil');
    const b = rivalStageTimes(0x0dacab12, 120, 'facil');
    expect(a).toEqual(b);
    expect(a).toHaveLength(19);
    a.forEach((time, i) => {
      expect(time).toBeGreaterThan(120 * RIVALS[i].pace * 0.85 * 0.96);
      expect(time).toBeLessThan(120 * RIVALS[i].pace * 0.85 * 1.04);
    });
    expect(rivalStageTimes(0x1234abcd, 120, 'facil')).not.toEqual(a);
  });

  it('los niveles superiores hacen a los rivales más rápidos', () => {
    const easy = rivalStageTimes(0x0dacab12, 120, 'facil');
    const normal = rivalStageTimes(0x0dacab12, 120, 'normal');
    const hard = rivalStageTimes(0x0dacab12, 120, 'dificil');
    const extreme = rivalStageTimes(0x0dacab12, 120, 'extremo');
    expect(normal[0]).toBeLessThan(easy[0]);
    expect(hard[0]).toBeLessThan(normal[0]);
    expect(extreme[0]).toBeLessThan(hard[0]);
  });
});

describe('clasificación del rally', () => {
  const results: RallyResult[] = [
    { player: 140, rivals: rivalStageTimes(101, 120) },
    { player: 125, rivals: rivalStageTimes(202, 110) },
  ];

  it('ordena a los 20 participantes por tiempo acumulado', () => {
    const rows = standings(results);
    expect(rows).toHaveLength(20);
    expect(rows.filter((r) => r.player)).toHaveLength(1);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].total).toBeGreaterThanOrEqual(rows[i - 1].total);
      expect(rows[i].position).toBe(i + 1);
      expect(rows[i].gap).toBeCloseTo(rows[i].total - rows[0].total);
    }
    expect(rows[0].gap).toBe(0);
    expect(rows[0].last).not.toBeNull();
  });

  it('acumula los tiempos de todas las etapas y el del jugador', () => {
    const rows = standings(results);
    const me = rows.find((r) => r.player)!;
    expect(me.total).toBe(265);
    expect(me.last).toBe(125);
    expect(rows.find((r) => r.name === RIVALS[0].name)!.total)
      .toBeCloseTo(results[0].rivals[0] + results[1].rivals[0]);
  });

  it('la clasificación por etapa se ordena por el tiempo de la última etapa', () => {
    const stage = stageStandings(results);
    expect(stage).toHaveLength(20);
    for (let i = 1; i < stage.length; i++) {
      expect(stage[i].total).toBeGreaterThanOrEqual(stage[i - 1].total);
      expect(stage[i].position).toBe(i + 1);
    }
    expect(stage.find((r) => r.player)!.last).toBe(125);
    expect(stage[0].total).toBeCloseTo(Math.min(125, ...results[1].rivals));
  });

  it('da bonus solo a los tres primeros', () => {
    expect(podiumBonus(1)).toBe(5000);
    expect(podiumBonus(2)).toBe(2500);
    expect(podiumBonus(3)).toBe(1000);
    expect(podiumBonus(4)).toBe(0);
    expect(podiumBonus(20)).toBe(0);
  });
});
