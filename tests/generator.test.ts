import { describe, expect, it } from 'vitest';
import { generateStage, tileAt } from '../src/game/stage/generator';
import { SURFACE, type SurfaceCode } from '../src/game/types';

describe('generador de etapas', () => {
  const stage = generateStage(0x1234abcd, 7);

  it('es determinista', () => {
    const other = generateStage(0x1234abcd, 7);
    expect(Array.from(stage.tiles)).toEqual(Array.from(other.tiles));
    expect(stage.path.length).toBe(other.path.length);
    expect(stage.checkpoints).toEqual(other.checkpoints);
  });

  it('semillas distintas producen etapas distintas', () => {
    const other = generateStage(0xabcd1234, 7);
    expect(Array.from(stage.tiles)).not.toEqual(Array.from(other.tiles));
  });

  it('incluye todos los terrenos y muros', () => {
    const counts = new Map<SurfaceCode, number>();
    for (const raw of stage.tiles) {
      const code = raw as SurfaceCode;
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    const expected: SurfaceCode[] = [SURFACE.DIRT, SURFACE.ROCK, SURFACE.SAND, SURFACE.DUNE, SURFACE.RAVINE, SURFACE.WALL, SURFACE.UNMARKED];
    for (const code of expected) {
      expect(counts.get(code) ?? 0).toBeGreaterThan(0);
    }
  });

  it('la ruta tiene una longitud razonable para ~2 minutos', () => {
    expect(stage.pathLength).toBeGreaterThan(16000);
    expect(stage.pathLength).toBeLessThan(42000);
    expect(stage.parTime).toBeGreaterThan(60);
    expect(stage.parTime).toBeLessThan(220);
  });

  it('los checkpoints están ordenados y sobre la pista', () => {
    expect(stage.checkpoints.length).toBeGreaterThanOrEqual(4);
    expect(stage.checkpoints.length).toBeLessThanOrEqual(8);
    stage.checkpoints.forEach((cp, i) => {
      expect(cp.index).toBe(i);
      expect(cp.finish).toBe(i === stage.checkpoints.length - 1);
      expect(tileAt(stage, cp.x, cp.y)).not.toBe(SURFACE.WALL);
    });
  });

  it('hay obstáculos y la salida es válida', () => {
    expect(stage.obstacles.length).toBeGreaterThan(0);
    expect(tileAt(stage, stage.start.x, stage.start.y)).not.toBe(SURFACE.WALL);
  });
});
