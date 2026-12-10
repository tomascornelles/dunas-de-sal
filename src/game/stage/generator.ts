import { hash2, mulberry32, randInt, randRange, shuffle } from '../../core/rng';
import { SURFACE, type Checkpoint, type Obstacle, type StageData, type SurfaceCode, type Vec } from '../types';

const TILE = 64;
const GRID = 520;

function catmull(p0: Vec, p1: Vec, p2: Vec, p3: Vec, t: number): Vec {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

interface Section {
  from: number;
  to: number;
  surface: SurfaceCode;
}

function buildSections(rng: () => number): Section[] {
  const kinds = shuffle(rng, [
    SURFACE.DIRT, SURFACE.ROCK, SURFACE.SAND, SURFACE.DUNE,
    SURFACE.RAVINE, SURFACE.DIRT, SURFACE.ROCK, SURFACE.SAND, SURFACE.UNMARKED,
  ]);
  const weights = kinds.map((k) =>
    k === SURFACE.UNMARKED ? randRange(rng, 0.45, 0.7) // tramo sin pista marcada
      : k === SURFACE.DUNE ? randRange(rng, 0.85, 1.15)
        : k === SURFACE.RAVINE ? randRange(rng, 0.7, 1.05)
          : randRange(rng, 0.75, 1.3));
  const total = weights.reduce((a, b) => a + b, 0);
  const out: Section[] = [];
  let acc = 0;
  for (let i = 0; i < kinds.length; i++) {
    out.push({ from: acc / total, to: (acc + weights[i]) / total, surface: kinds[i] });
    acc += weights[i];
  }
  return out;
}

function sectionAt(sections: Section[], fraction: number): SurfaceCode {
  for (const s of sections) if (fraction >= s.from && fraction < s.to) return s.surface;
  return sections[sections.length - 1].surface;
}

function heightFor(surface: SurfaceCode, tx: number, ty: number, seed: number): number {
  const n = hash2(tx, ty, seed);
  if (surface === SURFACE.DUNE) {
    const wave = 0.5 + 0.5 * Math.sin(tx * 0.085 + seed * 0.00007) * Math.cos(ty * 0.07);
    return wave * 105 + n * 14;
  }
  if (surface === SURFACE.WALL) return 70 + n * 35;
  if (surface === SURFACE.RAVINE) return n * 6;
  return n * 10;
}

/** Genera una etapa completa y determinista a partir de una semilla. */
export function generateStage(seed: number, stageNumber: number): StageData {
  const rng = mulberry32(seed >>> 0);
  const targetTiles = randInt(rng, 330, 450);
  const nodes: Vec[] = [];

  let x = GRID * randRange(rng, 0.18, 0.34);
  let y = GRID * randRange(rng, 0.36, 0.64);
  let heading = randRange(rng, -0.55, 0.55);
  nodes.push({ x, y });

  let travelled = 0;
  let guard = 0;
  while (travelled < targetTiles && guard++ < 160) {
    heading += randRange(rng, -1.15, 1.15);
    // Chicanes y horquillas naturales que cortan la marcha.
    if (guard % 6 === 0 && rng() < 0.55) heading += (rng() < 0.5 ? 1 : -1) * randRange(rng, 1.6, 2.5);
    const margin = 24;
    if (x < margin) heading = randRange(rng, -0.5, 0.5);
    else if (x > GRID - margin) heading = Math.PI + randRange(rng, -0.5, 0.5);
    if (y < margin) heading = Math.PI / 2 + randRange(rng, -0.5, 0.5);
    else if (y > GRID - margin) heading = -Math.PI / 2 + randRange(rng, -0.5, 0.5);

    const step = randRange(rng, 9, 15);
    x = Math.max(12, Math.min(GRID - 12, x + Math.cos(heading) * step));
    y = Math.max(12, Math.min(GRID - 12, y + Math.sin(heading) * step));
    nodes.push({ x, y });
    travelled += step;
  }

  const path: Vec[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const p0 = nodes[Math.max(0, i - 1)];
    const p1 = nodes[i];
    const p2 = nodes[i + 1];
    const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
    for (let s = 0; s < 4; s++) path.push(catmull(p0, p1, p2, p3, s / 4));
  }
  path.push(nodes[nodes.length - 1]);
  for (const p of path) {
    p.x *= TILE;
    p.y *= TILE;
  }

  let pathLength = 0;
  for (let i = 1; i < path.length; i++) pathLength += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);

  const sections = buildSections(rng);
  const tiles = new Uint8Array(GRID * GRID);
  const heights = new Float32Array(GRID * GRID);
  const trackMask = new Uint8Array(GRID * GRID);
  const obstacles: Obstacle[] = [];

  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const surface = sectionAt(sections, i / path.length);
    const halfTiles = surface === SURFACE.DUNE ? randRange(rng, 4.0, 5.2)
      : surface === SURFACE.RAVINE ? randRange(rng, 2.2, 2.8)
        : surface === SURFACE.UNMARKED ? randRange(rng, 2.2, 3.0)
          : randRange(rng, 2.0, 2.8);
    const half = halfTiles * TILE;
    const tx0 = Math.max(0, Math.floor(p.x / TILE - halfTiles - 1));
    const tx1 = Math.min(GRID - 1, Math.ceil(p.x / TILE + halfTiles + 1));
    const ty0 = Math.max(0, Math.floor(p.y / TILE - halfTiles - 1));
    const ty1 = Math.min(GRID - 1, Math.ceil(p.y / TILE + halfTiles + 1));

    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const d = Math.hypot((tx + 0.5) * TILE - p.x, (ty + 0.5) * TILE - p.y);
        if (d <= half) {
          const idx = ty * GRID + tx;
          tiles[idx] = surface;
          trackMask[idx] = 1;
          heights[idx] = heightFor(surface, tx, ty, seed);
        } else if (surface === SURFACE.RAVINE && d <= half + 1.8 * TILE) {
          const idx = ty * GRID + tx;
          if (!trackMask[idx] && tiles[idx] === SURFACE.OFFROAD) {
            tiles[idx] = SURFACE.WALL;
            heights[idx] = heightFor(SURFACE.WALL, tx, ty, seed);
          }
        }
      }
    }

    if (i % 12 === 0 && i > 0 && i < path.length - 1) {
      const prev = path[i - 2 < 0 ? 0 : i - 2];
      const next = path[i + 2 >= path.length ? path.length - 1 : i + 2];
      const ang = Math.atan2(next.y - prev.y, next.x - prev.x) + Math.PI / 2;
      if (surface === SURFACE.RAVINE || surface === SURFACE.ROCK || (surface === SURFACE.DIRT && rng() < 0.3)) {
        const side = rng() < 0.5 ? 1 : -1;
        const off = surface === SURFACE.RAVINE ? randRange(rng, half * 0.62, half * 0.9) : randRange(rng, half * 0.5, half * 0.8);
        obstacles.push({
          x: p.x + Math.cos(ang) * off * side,
          y: p.y + Math.sin(ang) * off * side,
          r: randRange(rng, 18, surface === SURFACE.RAVINE ? 30 : 28),
        });
      }
    }
  }

  const cpCount = Math.max(4, Math.min(8, Math.round(pathLength / (38 * TILE))));
  const checkpoints: Checkpoint[] = [];
  for (let j = 1; j <= cpCount; j++) {
    const idx = Math.min(path.length - 1, Math.floor((path.length * j) / cpCount));
    const p = path[idx];
    const prev = path[Math.max(0, idx - 2)];
    const next = path[Math.min(path.length - 1, idx + 2)];
    const dir = Math.atan2(next.y - prev.y, next.x - prev.x);
    checkpoints.push({
      x: p.x, y: p.y, r: 4.6 * TILE,
      index: j - 1, finish: j === cpCount,
      tx: Math.cos(dir), ty: Math.sin(dir),
    });
  }

  const angle = Math.atan2(path[1].y - path[0].y, path[1].x - path[0].x);

  return {
    seed, stageNumber, nameIndex: randInt(rng, 0, 7),
    tiles, heights, grid: GRID, tileSize: TILE,
    path, pathLength, checkpoints, obstacles,
    start: { x: path[0].x, y: path[0].y, angle },
    parTime: pathLength / 220,
    worldSize: GRID * TILE,
  };
}

export function tileAt(stage: StageData, x: number, y: number): SurfaceCode {
  const tx = Math.floor(x / stage.tileSize);
  const ty = Math.floor(y / stage.tileSize);
  if (tx < 0 || ty < 0 || tx >= stage.grid || ty >= stage.grid) return SURFACE.WALL;
  return stage.tiles[ty * stage.grid + tx] as SurfaceCode;
}

export function heightAt(stage: StageData, x: number, y: number): number {
  const tx = Math.floor(x / stage.tileSize);
  const ty = Math.floor(y / stage.tileSize);
  if (tx < 0 || ty < 0 || tx >= stage.grid || ty >= stage.grid) return 0;
  return stage.heights[ty * stage.grid + tx];
}
