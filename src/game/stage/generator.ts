import { hash2, mulberry32, randInt, randRange, shuffle } from '../../core/rng';
import { SURFACE, type Checkpoint, type Obstacle, type StageData, type SurfaceCode, type Vec } from '../types';

const TILE = 64;
const GRID = 520;
const MARGIN = 42;

function catmull(p0: Vec, p1: Vec, p2: Vec, p3: Vec, t: number): Vec {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

type RouteKind = 'fast' | 'tech' | 'open';

interface Section {
  from: number;
  to: number;
  kind: RouteKind;
  surface: SurfaceCode;
}

interface SectionSpec {
  kind: RouteKind;
  surface: SurfaceCode;
  weight: number;
}

/** Tramos alternos: rectas rápidas, curvas cerradas y zonas abiertas sin pista. */
function buildSections(rng: () => number): Section[] {
  const fast = (): SectionSpec => ({
    kind: 'fast', surface: rng() < 0.5 ? SURFACE.DIRT : SURFACE.SAND, weight: randRange(rng, 0.45, 0.7),
  });
  const middle: SectionSpec[] = shuffle(rng, [
    { kind: 'tech', surface: SURFACE.ROCK, weight: randRange(rng, 1.3, 1.7) },
    { kind: 'tech', surface: SURFACE.DIRT, weight: randRange(rng, 1.2, 1.6) },
    { kind: 'tech', surface: SURFACE.RAVINE, weight: randRange(rng, 1, 1.4) },
    { kind: 'tech', surface: SURFACE.ROCK, weight: randRange(rng, 1.1, 1.5) },
    { kind: 'open', surface: SURFACE.UNMARKED, weight: randRange(rng, 0.4, 0.6) },
    { kind: 'open', surface: SURFACE.DUNE, weight: randRange(rng, 0.5, 0.7) },
  ]);
  // La salida siempre es tierra firme: arranca limpia y con buen agarre.
  const specs: SectionSpec[] = [{ kind: 'fast', surface: SURFACE.DIRT, weight: 0.8 }, ...middle, fast()];
  const total = specs.reduce((sum, section) => sum + section.weight, 0);
  const out: Section[] = [];
  let acc = 0;
  for (const spec of specs) {
    const from = acc / total;
    acc += spec.weight;
    out.push({ from, to: acc / total, kind: spec.kind, surface: spec.surface });
  }
  return out;
}

function sectionAt(sections: Section[], fraction: number): Section {
  for (const section of sections) {
    if (fraction >= section.from && fraction < section.to) return section;
  }
  return sections[sections.length - 1];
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

/** Nodos de una ruta de un borde al opuesto, con curvas según el tramo. */
function buildNodes(rng: () => number, sections: Section[]): { nodes: Vec[]; horizontal: boolean } {
  const horizontal = rng() < 0.5;
  const cross = randRange(rng, GRID * 0.32, GRID * 0.68);
  const span = GRID - MARGIN * 2;
  const steps = randInt(rng, 110, 150);
  const advance = span / steps;
  let lateral = cross;
  let slope = randRange(rng, -0.1, 0.1);
  const nodes: Vec[] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const section = sectionAt(sections, Math.min(0.9999, f));
    if (section.kind === 'fast') {
      slope += randRange(rng, -0.11, 0.11);
      slope *= 0.96;
    } else if (section.kind === 'tech') {
      // Horquillas frecuentes: el tramo técnico serpentea de verdad.
      if (i % 5 === 0 && rng() < 0.72) slope = -slope * randRange(rng, 0.6, 1.2);
      slope += randRange(rng, -0.7, 0.7);
      slope *= 0.83;
    } else {
      slope += randRange(rng, -0.3, 0.3);
      slope *= 0.88;
    }
    // Onda de fondo: curvas amplias y continuas además de las horquillas.
    slope += Math.sin(f * Math.PI * 5 + cross * 0.01) * 0.12;
    // Tracción muy suave hacia el centro para que la meta quede cerca del borde opuesto.
    slope += (GRID / 2 - lateral) * 0.00035;
    slope = Math.max(-2.1, Math.min(2.1, slope));
    lateral += slope * advance;
    if (lateral < MARGIN) { lateral = MARGIN; slope = Math.abs(slope) * 0.5; }
    if (lateral > GRID - MARGIN) { lateral = GRID - MARGIN; slope = -Math.abs(slope) * 0.5; }
    nodes.push(horizontal
      ? { x: MARGIN + f * span, y: lateral }
      : { x: lateral, y: MARGIN + f * span });
  }
  return { nodes, horizontal };
}

/** Genera una etapa completa y determinista a partir de una semilla. */
export function generateStage(seed: number, stageNumber: number): StageData {
  const rng = mulberry32(seed >>> 0);
  const sections = buildSections(rng);
  const { nodes } = buildNodes(rng, sections);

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

  const tiles = new Uint8Array(GRID * GRID);
  const heights = new Float32Array(GRID * GRID);
  const trackMask = new Uint8Array(GRID * GRID);
  const obstacles: Obstacle[] = [];

  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const section = sectionAt(sections, i / Math.max(1, path.length - 1));
    // Las zonas abiertas (sin pista) dibujan una franja ancha, no un corredor estrecho.
    const halfTiles = section.kind === 'open' ? randRange(rng, 3.5, 4.5)
      : section.surface === SURFACE.DUNE ? randRange(rng, 1.8, 2.2)
        : section.surface === SURFACE.RAVINE ? randRange(rng, 1.1, 1.5)
          : section.kind === 'tech' ? randRange(rng, 1.0, 1.4)
            : randRange(rng, 1.2, 1.6);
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
          tiles[idx] = section.surface;
          trackMask[idx] = 1;
          heights[idx] = heightFor(section.surface, tx, ty, seed);
        } else if (section.surface === SURFACE.RAVINE && d <= half + 1.8 * TILE) {
          const idx = ty * GRID + tx;
          if (!trackMask[idx] && tiles[idx] === SURFACE.OFFROAD) {
            tiles[idx] = SURFACE.WALL;
            heights[idx] = heightFor(SURFACE.WALL, tx, ty, seed);
          }
        }
      }
    }

    if (i % 12 === 0 && i > 0 && i < path.length - 1
      && (section.kind === 'tech' || section.surface === SURFACE.RAVINE
        || (section.surface === SURFACE.DIRT && rng() < 0.3))) {
      const prev = path[i - 2 < 0 ? 0 : i - 2];
      const next = path[i + 2 >= path.length ? path.length - 1 : i + 2];
      const ang = Math.atan2(next.y - prev.y, next.x - prev.x) + Math.PI / 2;
      const side = rng() < 0.5 ? 1 : -1;
      const off = section.surface === SURFACE.RAVINE ? randRange(rng, half * 0.62, half * 0.9)
        : randRange(rng, half * 0.5, half * 0.8);
      obstacles.push({
        x: p.x + Math.cos(ang) * off * side,
        y: p.y + Math.sin(ang) * off * side,
        r: randRange(rng, 18, section.surface === SURFACE.RAVINE ? 30 : 28),
      });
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
