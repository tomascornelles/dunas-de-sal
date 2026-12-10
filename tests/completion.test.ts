import { describe, expect, it } from 'vitest';
import { generateStage } from '../src/game/stage/generator';
import { createCar, stepCar } from '../src/game/physics/car';
import { PART_KEYS, SURFACE, type CarState, type StageData } from '../src/game/types';

function angleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function nearestPathIndex(stage: StageData, x: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < stage.path.length; i++) {
    const d = (stage.path[i].x - x) ** 2 + (stage.path[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Comprueba por BFS que existe un corredor sin muros hasta cada control. */
function reachable(stage: StageData, from: { x: number; y: number }, to: { x: number; y: number }): boolean {
  const tile = stage.tileSize;
  const sx = Math.floor(from.x / tile);
  const sy = Math.floor(from.y / tile);
  const tx = Math.floor(to.x / tile);
  const ty = Math.floor(to.y / tile);
  const seen = new Uint8Array(stage.grid * stage.grid);
  const queue = new Int32Array(stage.grid * stage.grid);
  let head = 0;
  let tail = 0;
  const start = sy * stage.grid + sx;
  queue[tail++] = start;
  seen[start] = 1;
  const target = ty * stage.grid + tx;
  while (head < tail) {
    const cell = queue[head++];
    if (cell === target) return true;
    const x = cell % stage.grid;
    const y = Math.floor(cell / stage.grid);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= stage.grid || ny >= stage.grid) continue;
      const idx = ny * stage.grid + nx;
      if (seen[idx] || stage.tiles[idx] === SURFACE.WALL) continue;
      seen[idx] = 1;
      queue[tail++] = idx;
    }
  }
  return false;
}

/** Piloto de persecución: sigue la pista, frena en curvas y apunta a la puerta siguiente. */
function autoDrive(stage: StageData, car: CarState): { finished: boolean; time: number; checkpoints: number } {
  const dt = 1 / 60;
  const path = stage.path;
  const cpIndex = stage.checkpoints.map((cp) => nearestPathIndex(stage, cp.x, cp.y));
  let stuck = 0;
  let recovering = 0;

  for (let frame = 0; frame < 60 * 300; frame++) {
    const nearest = nearestPathIndex(stage, car.x, car.y);
    const cp = stage.checkpoints[car.checkpointIndex];
    const gatePassed = cp && Math.hypot(cp.x - car.x, cp.y - car.y) < cp.r;

    const lookahead = 100 + Math.max(0, car.speed) * 0.55;
    let idx = nearest;
    let acc = 0;
    while (idx < path.length - 1 && acc < lookahead) {
      acc += Math.hypot(path[idx + 1].x - path[idx].x, path[idx + 1].y - path[idx].y);
      idx++;
    }
    const gi = cpIndex[car.checkpointIndex];
    const target = cp && !gatePassed
      ? (nearest > gi + 2 ? path[Math.max(0, gi - 3)] : path[Math.min(gi, nearest + 4)])
      : path[idx];

    const desired = Math.atan2(target.y - car.y, target.x - car.x);
    const steer = Math.max(-1, Math.min(1, angleDelta(car.angle, desired) * 2.5));
    const aheadA = path[Math.min(path.length - 1, idx)];
    const aheadB = path[Math.min(path.length - 1, idx + 3)];
    const curvature = Math.abs(angleDelta(
      Math.atan2(aheadA.y - car.y, aheadA.x - car.x),
      Math.atan2(aheadB.y - aheadA.y, aheadB.x - aheadA.x),
    ));
    const targetSpeed = 290 * (1 - Math.min(0.8, curvature * 2.2));
    let gas = car.speed < targetSpeed ? 1 : 0;
    let brake = car.speed > targetSpeed * 1.08 ? 1 : 0;

    stuck = car.speed < 10 ? stuck + dt : 0;
    if (stuck > 1.5 && recovering <= 0) { recovering = 1.2; stuck = 0; }
    if (recovering > 0) { recovering -= dt; gas = 0; brake = 1; }

    stepCar(car, stage, { steer, gas, brake }, dt);

    const gate = stage.checkpoints[car.checkpointIndex];
    if (gate && Math.hypot(car.x - gate.x, car.y - gate.y) < gate.r) {
      car.checkpointIndex++;
      if (gate.finish) return { finished: true, time: frame * dt, checkpoints: car.checkpointIndex };
    }
    if (car.fuel <= 0 || PART_KEYS.some((k) => car.parts[k] <= 0)) {
      return { finished: false, time: frame * dt, checkpoints: car.checkpointIndex };
    }
  }
  return { finished: false, time: 300, checkpoints: car.checkpointIndex };
}

describe('completabilidad', () => {
  it('todos los controles son alcanzables sin cruzar muros', () => {
    const seeds = [0x1234abcd, 0x55aa55aa, 0x0dacab12, 1, 42, 777, 2024, 0xfeedbeef];
    for (const seed of seeds) {
      const stage = generateStage(seed, 3);
      for (const cp of stage.checkpoints) {
        expect(reachable(stage, stage.start, cp), `semilla 0x${seed.toString(16)}, control ${cp.index}`).toBe(true);
      }
    }
  });

  it('el coche avanza y supera varios controles con el piloto automático', () => {
    const stage = generateStage(0x1234abcd, 3);
    const car = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
    const result = autoDrive(stage, car);
    expect(result.checkpoints, `solo ${result.checkpoints}/${stage.checkpoints.length} controles`).toBeGreaterThanOrEqual(3);
    expect(result.time).toBeGreaterThan(10);
  });
});
