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

  it('el trazado serpentea con curvas frecuentes', () => {
    let turn = 0;
    for (let i = 2; i < stage.path.length; i++) {
      const a1 = Math.atan2(stage.path[i - 1].y - stage.path[i - 2].y, stage.path[i - 1].x - stage.path[i - 2].x);
      const a2 = Math.atan2(stage.path[i].y - stage.path[i - 1].y, stage.path[i].x - stage.path[i - 1].x);
      turn += Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
    }
    expect(turn).toBeGreaterThan(35);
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

  it('la ruta va de un borde al opuesto', () => {
    for (const seed of [0x1234abcd, 0x0dacab12, 42, 777]) {
      const s = generateStage(seed, 3);
      const first = s.path[0];
      const last = s.path[s.path.length - 1];
      const advance = Math.max(Math.abs(last.x - first.x), Math.abs(last.y - first.y));
      expect(advance, `semilla 0x${seed.toString(16)}`).toBeGreaterThan(s.worldSize * 0.7);
      const border = Math.min(first.x, first.y, s.worldSize - first.x, s.worldSize - first.y);
      expect(border).toBeLessThan(s.worldSize * 0.12);
      const endBorder = Math.min(last.x, last.y, s.worldSize - last.x, s.worldSize - last.y);
      expect(endBorder).toBeLessThan(s.worldSize * 0.12);
    }
  });
});
