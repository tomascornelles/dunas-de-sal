import {
  MAP_TILES, TILE,
  OBJECT_IDS, OBJECT_CELL, OBJECT_COLS, OBJECT_DRAW_SIZE,
  PROP_IDS, PROP_CELL_W, PROP_CELL_H, PROP_COLS, ROAD_TILE_BASE, CAR_COLLISION_RADIUS,
  VILLAGE_IDS, VILLAGE_CELL, VILLAGE_COLS,
  LARGE_OBSTACLE_CELL, LARGE_OBSTACLE_SIZES,
} from './config.js';
import { mulberry32 } from './rng.js';
import { viewport } from './viewport.js';

export const WORLD_W = MAP_TILES * TILE;
export const WORLD_H = MAP_TILES * TILE;

const objectCell = Object.fromEntries(OBJECT_IDS.map((id, i) => [id, i]));
const propCell = Object.fromEntries(PROP_IDS.map((id, i) => [id, i]));
const index = (x, y) => y * MAP_TILES + x;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const TWO_PI = Math.PI * 2;

function cubic(a, b, c, d, t) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

// Trazado de rally: va de un borde a otro con una curva amplia (arco o S)
// y meandros suaves. La progresión a lo largo del eje es monótona, así que
// la pista nunca se cruza ni forma nudos.
export function generatePath(rnd) {
  const min = 24;
  const max = MAP_TILES - 1 - 24;

  const pointOnEdge = (edge) => {
    const across = min + 20 + rnd() * (max - min - 40);
    if (edge === 0) return { x: min, y: across };
    if (edge === 1) return { x: across, y: min };
    if (edge === 2) return { x: max, y: across };
    return { x: across, y: max };
  };

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const startEdge = Math.floor(rnd() * 4);
    const choice = rnd();
    const endEdge = choice < 0.55 ? (startEdge + 2) % 4
      : choice < 0.78 ? (startEdge + 1) % 4 : (startEdge + 3) % 4;
    const start = pointOnEdge(startEdge);
    const finish = pointOnEdge(endEdge);
    const dx = finish.x - start.x;
    const dy = finish.y - start.y;
    const straight = Math.hypot(dx, dy);
    if (straight < 230) continue;

    const normalX = -dy / straight;
    const normalY = dx / straight;
    const sign = rnd() < 0.5 ? -1 : 1;
    const bend = (130 + rnd() * 70) * sign;
    const bend2 = (rnd() < 0.7 ? -sign : sign) * (110 + rnd() * 70);
    const control = (at, offset) => ({
      x: clamp(start.x + dx * at + normalX * offset, min + 6, max - 6),
      y: clamp(start.y + dy * at + normalY * offset, min + 6, max - 6),
    });
    const c1 = control(0.32, bend);
    const c2 = control(0.68, bend2);

    const cycles1 = 1.8 + rnd() * 0.8;
    const cycles2 = 3 + rnd() * 1.2;
    const phase1 = rnd() * TWO_PI;
    const phase2 = rnd() * TWO_PI;
    const amp1 = 28 + rnd() * 14;
    const amp2 = 9 + rnd() * 6;

    const samples = 2400;
    const step = 1 / samples;
    const raw = [];
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      const bx = cubic(start.x, c1.x, c2.x, finish.x, t);
      const by = cubic(start.y, c1.y, c2.y, finish.y, t);
      const tx = cubic(start.x, c1.x, c2.x, finish.x, Math.min(1, t + step))
        - cubic(start.x, c1.x, c2.x, finish.x, Math.max(0, t - step));
      const ty = cubic(start.y, c1.y, c2.y, finish.y, Math.min(1, t + step))
        - cubic(start.y, c1.y, c2.y, finish.y, Math.max(0, t - step));
      const tangentLength = Math.hypot(tx, ty) || 1;
      const taper = Math.min(1, t * 12, (1 - t) * 12);
      let lateral = (amp1 * Math.sin(TWO_PI * cycles1 * t + phase1)
        + amp2 * Math.sin(TWO_PI * cycles2 * t + phase2)) * taper;
      const normalXHere = -ty / tangentLength;
      const normalYHere = tx / tangentLength;
      const room = Math.min(
        (bx - min) / Math.max(0.01, Math.abs(normalXHere)),
        (max - bx) / Math.max(0.01, Math.abs(normalXHere)),
        (by - min) / Math.max(0.01, Math.abs(normalYHere)),
        (max - by) / Math.max(0.01, Math.abs(normalYHere)),
      );
      lateral = clamp(lateral, -room, room);
      raw.push({
        x: bx + normalXHere * lateral,
        y: by + normalYHere * lateral,
      });
    }

    // Remuestreo a un tile por punto para que el recorrido sea uniforme.
    const path = [{ x: Math.round(raw[0].x), y: Math.round(raw[0].y) }];
    let accumulated = 0;
    let previous = raw[0];
    for (let i = 1; i < raw.length; i += 1) {
      const current = raw[i];
      accumulated += Math.hypot(current.x - previous.x, current.y - previous.y);
      previous = current;
      if (accumulated < 1) continue;
      accumulated -= 1;
      const x = Math.round(current.x);
      const y = Math.round(current.y);
      const last = path[path.length - 1];
      if (x !== last.x || y !== last.y) path.push({ x, y });
    }

    if (path.length >= 470 && path.length <= 620
      && Math.hypot(path[0].x - path[path.length - 1].x,
        path[0].y - path[path.length - 1].y) > 120) return path;
  }

  // Respaldo determinista: onda suave de izquierda a derecha por el centro.
  const fallback = [];
  const middle = (min + max) / 2;
  for (let tx = min; tx <= max; tx += 1) {
    const ty = clamp(Math.round(middle + Math.sin((tx - min) / 32) * 55), min, max);
    fallback.push({ x: tx, y: ty });
  }
  return fallback;
}

export function createWorld(seed, stageIndex = 0) {
  const rnd = mulberry32(seed);
  const tiles = new Uint8Array(MAP_TILES * MAP_TILES);
  const road = new Uint8Array(MAP_TILES * MAP_TILES);

  // 1.arena con variantes
  for (let i = 0; i < tiles.length; i += 1) {
    const r = rnd();
    tiles[i] = r < 0.55 ? 0 : r < 0.85 ? 1 : r < 0.95 ? 2 : 3;
  }

  function carve(x, y, radius = 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= MAP_TILES || ty >= MAP_TILES) continue;
        if (dx * dx + dy * dy <= radius * radius + 1) road[index(tx, ty)] = 1;
      }
    }
  }

  function nearRoad(x, y, radius = 3) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= MAP_TILES || ty >= MAP_TILES) continue;
        if (road[index(tx, ty)]) return true;
      }
    }
    return false;
  }

  // 2.trazado con perfil irregular: anchura variable, bordes deshilachados
  //    y huecos donde la pista desaparece entre dunas.
  const margin = 24;
  const min = margin;
  const max = MAP_TILES - 1 - margin;
  const path = generatePath(rnd);
  const phaseA = rnd() * TWO_PI;
  const phaseB = rnd() * TWO_PI;
  const phaseC = rnd() * TWO_PI;
  const phaseD = rnd() * TWO_PI;

  const protectedIndices = new Set([
    0,
    path.length - 1,
    ...Array.from({ length: 5 }, (_, i) => Math.floor((path.length * (i + 1)) / 6)),
  ]);
  // 2b.tramo entre dos pistas: la pista termina, la bandera queda en el
  //     desierto y vuelve a aparecer ~65 tiles más adelante. Se elige un CP
  //     central para que quepan las dos piernas sin tragarse sus vecinos.
  const detourCheckpoint = 2 + Math.floor(rnd() * 3);
  const detourPathIndex = Math.floor((path.length * detourCheckpoint) / 6);
  const halfLength = Math.min(60 + Math.floor(rnd() * 9), Math.floor(path.length / 6) - 10);
  const detour = {
    checkpointIndex: detourCheckpoint,
    checkpointPathIndex: detourPathIndex,
    from: Math.max(10, detourPathIndex - halfLength),
    to: Math.min(path.length - 11, detourPathIndex + halfLength),
    halfLength,
  };

  const gaps = [[detour.from, detour.to]];
  for (let attempts = 0; attempts < 40 && gaps.length < 8; attempts += 1) {
    const from = 10 + Math.floor(rnd() * (path.length - 30));
    const length = 4 + Math.floor(rnd() * 9);
    let touchesCheckpoint = false;
    for (let i = from - 8; i < from + length + 8; i += 1) {
      if (protectedIndices.has(i)) touchesCheckpoint = true;
    }
    if (touchesCheckpoint) continue;
    if (gaps.some(([a, b]) => from < b + 10 && from + length > a - 10)) continue;
    gaps.push([from, from + length]);
  }

  const core = new Uint8Array(MAP_TILES * MAP_TILES);
  path.forEach((point, i) => {
    if (gaps.some(([from, to]) => i >= from && i < to)) return;
    const wave = Math.sin(i * 0.045 + phaseA) * 0.6 + Math.sin(i * 0.013 + phaseB) * 0.4;
    const radius = wave > 0.45 ? 2 : wave < -0.45 ? 0 : 1;
    carve(point.x, point.y, radius);
    core[index(point.x, point.y)] = 1;
  });

  // Los bordes se erosionan: la pista no es una franja perfecta de 3 tiles.
  for (let i = 0; i < road.length; i += 1) {
    if (!road[i] || core[i]) continue;
    const tx = i % MAP_TILES;
    const ty = Math.floor(i / MAP_TILES);
    let missing = 0;
    if (!road[index(tx - 1, ty)]) missing += 1;
    if (!road[index(tx + 1, ty)]) missing += 1;
    if (!road[index(tx, ty - 1)]) missing += 1;
    if (!road[index(tx, ty + 1)]) missing += 1;
    if (missing && rnd() < missing * 0.12) road[i] = 0;
  }

  // Desgaste en parches amplios, no tile a tile.
  for (let i = 0; i < road.length; i += 1) {
    if (!road[i]) continue;
    const tx = i % MAP_TILES;
    const ty = Math.floor(i / MAP_TILES);
    const wear = Math.sin(tx * 0.11 + phaseC) + Math.sin(ty * 0.08 + phaseD)
      + Math.sin((tx + ty) * 0.05 + phaseA);
    tiles[i] = wear > 0.5 ? 5 : 4;
  }

  // 3.arcos de salida y meta
  const startPoint = path[0];
  const endPoint = path[path.length - 1];
  const startPx = { x: startPoint.x * TILE + TILE / 2, y: startPoint.y * TILE + TILE / 2 };
  const finishPx = { x: endPoint.x * TILE + TILE / 2, y: endPoint.y * TILE + TILE / 2 };
  const arches = [
    { type: 'archStart', x: startPx.x, y: startPx.y },
    { type: 'archFinish', x: finishPx.x, y: finishPx.y },
  ];

  // 3b.checkpoints: cuatro sobre la pista y el del tramo entre pistas en dunas.
  const checkpoints = [];
  const offRoadIndex = detour.checkpointIndex;
  for (let i = 1; i <= 5; i += 1) {
    const pathIndex = Math.floor((path.length * i) / 6);
    const point = path[pathIndex];
    let tx = point.x;
    let ty = point.y;
    let offRoad = false;

    if (i === offRoadIndex) {
      const previous = path[Math.max(0, pathIndex - 1)];
      const nextPoint = path[Math.min(path.length - 1, pathIndex + 1)];
      const dx = nextPoint.x - previous.x;
      const dy = nextPoint.y - previous.y;
      const length = Math.hypot(dx, dy) || 1;
      const side = rnd() < 0.5 ? 1 : -1;
      let placed = false;
      for (let distance = 6; distance <= 10 && !placed; distance += 1) {
        for (const sign of [side, -side]) {
          const candidateX = clamp(Math.round(point.x + (-dy / length) * sign * distance), margin + 3, MAP_TILES - margin - 4);
          const candidateY = clamp(Math.round(point.y + (dx / length) * sign * distance), margin + 3, MAP_TILES - margin - 4);
          if (nearRoad(candidateX, candidateY, 2)) continue;
          tx = candidateX;
          ty = candidateY;
          placed = true;
          break;
        }
      }
      offRoad = placed;
      if (placed) {
        for (let oy = -2; oy <= 2; oy += 1) {
          for (let ox = -2; ox <= 2; ox += 1) {
            const cx = tx + ox;
            const cy = ty + oy;
            if (cx >= 0 && cy >= 0 && cx < MAP_TILES && cy < MAP_TILES) {
              tiles[cy * MAP_TILES + cx] = 3;
            }
          }
        }
      }
    }

    checkpoints.push({
      x: tx * TILE + TILE / 2,
      y: ty * TILE + TILE / 2,
      passed: false,
      offRoad,
    });
  }

  // 3c.poblados cerca del camino, incluidos salida y meta (sprites editables en villages.png)
  const villages = [];
  const obstacles = [];
  const villagePathIndices = [
    0,
    ...Array.from({ length: 5 }, (_, i) => Math.floor((path.length * (i + 1)) / 6)),
    path.length - 1,
  ];
  villagePathIndices.forEach((pathIndex, i) => {
    const point = path[pathIndex];
    const phase = rnd() * Math.PI * 2;
    let tx = point.x;
    let ty = point.y;
    let placed = false;
    const offsets = [];
    for (let distance = 6; distance <= 30 && !placed; distance += 1) {
      for (let step = 0; step < 16; step += 1) {
        const angle = phase + (step * Math.PI) / 8;
        offsets.push([Math.cos(angle) * distance, Math.sin(angle) * distance]);
      }
    }
    for (const [offsetX, offsetY] of offsets) {
      if (placed) break;
      const candidateX = clamp(Math.round(point.x + offsetX), margin + 7, MAP_TILES - margin - 8);
      const candidateY = clamp(Math.round(point.y + offsetY), margin + 7, MAP_TILES - margin - 8);
      if (nearRoad(candidateX, candidateY, 4)) continue;
      const candidatePx = candidateX * TILE + TILE / 2;
      const candidatePy = candidateY * TILE + TILE / 2;
      // Las banderas de checkpoint no pueden quedar debajo de una casa.
      if (checkpoints.some((checkpoint) => Math.hypot(
        checkpoint.x - candidatePx, checkpoint.y - candidatePy,
      ) < VILLAGE_CELL * 0.9)) continue;
      if (arches.some((arch) => Math.hypot(arch.x - candidatePx, arch.y - candidatePy)
        < VILLAGE_CELL * 0.7)) continue;
      if (villages.some((village) => Math.hypot(village.x - candidatePx, village.y - candidatePy)
        < VILLAGE_CELL)) continue;
      tx = candidateX;
      ty = candidateY;
      placed = true;
    }
    const vx = tx * TILE + TILE / 2;
    const vy = ty * TILE + TILE / 2;
    villages.push({ variant: i % VILLAGE_IDS.length, x: vx, y: vy });
    obstacles.push({
      type: 'village', x: vx, y: vy, radius: VILLAGE_CELL * 0.42, solid: true,
    });
  });

  // 3d.zonas de maniobra: montañas, barrancos y dunas grandes sobre el trazado,
  //     alternando lados a 2 tiles de la línea central para hacer esquivar
  //     al coche. Nunca tapan checkpoints ni caen en los huecos de pista.
  const largeObstacles = [];
  const zoneCount = rnd() < 0.6 ? 1 + Math.floor(rnd() * 2) : 0;
  for (let zone = 0; zone < zoneCount; zone += 1) {
    const centreIndex = 25 + Math.floor(rnd() * (path.length - 50));
    const previous = path[Math.max(0, centreIndex - 1)];
    const nextPoint = path[Math.min(path.length - 1, centreIndex + 1)];
    const dx = nextPoint.x - previous.x;
    const dy = nextPoint.y - previous.y;
    const length = Math.hypot(dx, dy) || 1;
    const side = rnd() < 0.5 ? 1 : -1;
    const count = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < count; i += 1) {
      const indexAt = clamp(
        Math.round(centreIndex + (i - (count - 1) / 2) * 9),
        10,
        path.length - 11,
      );
      if (gaps.some(([from, to]) => indexAt >= from && indexAt < to)) continue;
      const point = path[indexAt];
      const variant = Math.floor(rnd() * LARGE_OBSTACLE_SIZES.length);
      const size = LARGE_OBSTACLE_SIZES[variant];
      const radius = size * 0.4;
      const offset = 2;
      const sign = i % 2 === 0 ? side : -side;
      const tx = Math.round(point.x + (-dy / length) * sign * offset);
      const ty = Math.round(point.y + (dx / length) * sign * offset);
      if (tx < 2 || ty < 2 || tx >= MAP_TILES - 2 || ty >= MAP_TILES - 2) continue;
      const px = tx * TILE + TILE / 2;
      const py = ty * TILE + TILE / 2;
      if (checkpoints.some((checkpoint) => Math.hypot(
        checkpoint.x - px, checkpoint.y - py,
      ) < radius + TILE * 3)) continue;
      if (arches.some((arch) => Math.hypot(arch.x - px, arch.y - py) < radius + 32)) continue;
      if (villages.some((village) => Math.hypot(village.x - px, village.y - py)
        < radius + VILLAGE_CELL * 0.5)) continue;
      if (largeObstacles.some((other) => Math.hypot(other.x - px, other.y - py)
        < other.radius + radius + 8)) continue;
      largeObstacles.push({
        variant, x: px, y: py, size, radius,
        type: `large-${LARGE_OBSTACLE_SIZES[variant]}`,
        pathIndex: indexAt, side: sign,
      });
      obstacles.push({ type: 'large', x: px, y: py, radius, solid: true });
    }
  }

  // 3e.obstáculos en el desierto: más densos cuanto más avanza la ruta
  const attempts = 1400 + stageIndex * 300;
  for (let i = 0; i < attempts; i += 1) {
    const tx = 3 + Math.floor(rnd() * (MAP_TILES - 6));
    const ty = 3 + Math.floor(rnd() * (MAP_TILES - 6));
    if (nearRoad(tx, ty)) continue;
    if (Math.hypot(tx - path[0].x, ty - path[0].y) < 6) continue;

    const px = tx * TILE + TILE / 2;
    const py = ty * TILE + TILE / 2;
    if (checkpoints.some((checkpoint) => Math.hypot(
      checkpoint.x - px, checkpoint.y - py,
    ) < TILE * 3)) continue;
    if (villages.some((village) => Math.hypot(village.x - px, village.y - py) < VILLAGE_CELL)) continue;
    if (largeObstacles.some((large) => Math.hypot(large.x - px, large.y - py) < large.radius + 16)) continue;
    if (obstacles.some((other) => Math.hypot(other.x - px, other.y - py) < 24)) continue;

    const r = rnd();
    const type = r < 0.4 ? 'rock' : r < 0.7 ? 'cactus' : r < 0.9 ? 'palmera' : 'arbusto';
    obstacles.push({
      type,
      x: px,
      y: py,
      radius: type === 'palmera' ? 6 : type === 'arbusto' ? 7 : 9,
      solid: type !== 'arbusto',
    });
  }

  // 4.pickups cerca del camino (la lógica de consumo llega en la fase 4)
  const pickups = [];
  for (let i = 0; i < 14; i += 1) {
    const point = path[Math.floor(rnd() * path.length)];
    const tx = clamp(point.x + Math.floor(rnd() * 5) - 2, 2, MAP_TILES - 3);
    const ty = clamp(point.y + Math.floor(rnd() * 5) - 2, 2, MAP_TILES - 3);
    pickups.push({
      type: i < 10 ? 'barril' : 'chatarra',
      x: tx * TILE + TILE / 2,
      y: ty * TILE + TILE / 2,
      collected: false,
    });
  }

  // meta
  const last = path[path.length - 1];
  const first = path[0];
  const next = path[1] || first;
  const startAngle = Math.atan2(next.x - first.x, first.y - next.y);

  return {
    seed,
    startAngle,
    stageIndex,
    tiles,
    road,
    path,
    obstacles,
    arches,
    villages,
    largeObstacles,
    detour,
    dropsEnabled: true,
    pickups,
    checkpoints,
    start: { x: path[0].x * TILE + TILE / 2, y: path[0].y * TILE + TILE / 2 },
    finish: { x: last.x * TILE + TILE / 2, y: last.y * TILE + TILE / 2 },
  };
}

// El coche se ancla a 1/3 del borde inferior (2/3 de la altura desde arriba).
export const ANCHOR_Y = 2 / 3;

export function createCamera(world) {
  return {
    x: world.start.x - viewport.width / 2,
    y: world.start.y - viewport.height * ANCHOR_Y,
  };
}

export function updateCamera(camera, vehicle) {
  camera.x = vehicle.x - viewport.width / 2;
  camera.y = vehicle.y - viewport.height * ANCHOR_Y;
}

export function isOnRoad(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_TILES || ty >= MAP_TILES) return false;
  return world.road[index(tx, ty)] === 1;
}

export function resolveCollisions(vehicle, world) {
  let collided = false;
  for (const object of world.obstacles) {
    if (!object.solid) continue;
    const dx = vehicle.x - object.x;
    const dy = vehicle.y - object.y;
    const minimum = object.radius + CAR_COLLISION_RADIUS;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq >= minimum * minimum) continue;

    let distance = Math.sqrt(distanceSq);
    let nx = dx;
    let ny = dy;
    if (distance < 0.001) {
      nx = 1;
      ny = 0;
      distance = 1;
    }
    vehicle.x = object.x + (nx / distance) * minimum;
    vehicle.y = object.y + (ny / distance) * minimum;
    vehicle.speed *= 0.2;
    collided = true;
  }
  vehicle.x = clamp(vehicle.x, 8, WORLD_W - 8);
  vehicle.y = clamp(vehicle.y, 8, WORLD_H - 8);
  return collided;
}

function drawObject(ctx, sheet, type, x, y, camera) {
  const cell = objectCell[type];
  const sx = (cell % OBJECT_COLS) * OBJECT_CELL;
  const sy = Math.floor(cell / OBJECT_COLS) * OBJECT_CELL;
  const px = Math.round(x - camera.x - OBJECT_DRAW_SIZE / 2);
  const py = Math.round(y - camera.y - OBJECT_DRAW_SIZE / 2);
  if (px < -OBJECT_DRAW_SIZE || py < -OBJECT_DRAW_SIZE
    || px > viewport.width || py > viewport.height) return;
  ctx.drawImage(sheet, sx, sy, OBJECT_CELL, OBJECT_CELL, px, py, OBJECT_DRAW_SIZE, OBJECT_DRAW_SIZE);
}

function hasRoad(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_TILES || ty >= MAP_TILES) return false;
  return world.road[index(tx, ty)] === 1;
}

function roadMask(world, tx, ty) {
  let mask = 0;
  if (hasRoad(world, tx, ty - 1)) mask |= 1;
  if (hasRoad(world, tx + 1, ty)) mask |= 2;
  if (hasRoad(world, tx, ty + 1)) mask |= 4;
  if (hasRoad(world, tx - 1, ty)) mask |= 8;
  return mask;
}

function drawProp(ctx, sheet, type, x, y, camera) {
  const cell = propCell[type];
  const sx = (cell % PROP_COLS) * PROP_CELL_W;
  const sy = Math.floor(cell / PROP_COLS) * PROP_CELL_H;
  const width = PROP_CELL_W * 2;
  const px = Math.round(x - camera.x - width / 2);
  const py = Math.round(y - camera.y - PROP_CELL_H + 8);
  if (px < -width || py < -PROP_CELL_H || px > viewport.width || py > viewport.height) return;
  ctx.drawImage(sheet, sx, sy, PROP_CELL_W, PROP_CELL_H, px, py, width, PROP_CELL_H);
}

function drawVillage(ctx, sheet, variant, x, y, camera) {
  const sx = (variant % VILLAGE_COLS) * VILLAGE_CELL;
  const px = Math.round(x - camera.x - VILLAGE_CELL / 2);
  const py = Math.round(y - camera.y - VILLAGE_CELL / 2);
  if (px < -VILLAGE_CELL || py < -VILLAGE_CELL || px > viewport.width || py > viewport.height) return;
  ctx.drawImage(sheet, sx, 0, VILLAGE_CELL, VILLAGE_CELL, px, py, VILLAGE_CELL, VILLAGE_CELL);
}

function drawLargeObstacle(ctx, sheet, obstacle, camera) {
  const sx = (obstacle.variant % LARGE_OBSTACLE_SIZES.length) * LARGE_OBSTACLE_CELL;
  const px = Math.round(obstacle.x - camera.x - obstacle.size / 2);
  const py = Math.round(obstacle.y - camera.y - obstacle.size / 2);
  if (px < -obstacle.size || py < -obstacle.size
    || px > viewport.width || py > viewport.height) return;
  ctx.drawImage(
    sheet, sx, 0, LARGE_OBSTACLE_CELL, LARGE_OBSTACLE_CELL,
    px, py, obstacle.size, obstacle.size,
  );
}

// Mundo fijo en pantalla: la cámara sigue al coche, que está en el centro.
export function drawWorld(ctx, assets, world, camera) {
  const startX = Math.max(0, Math.floor(camera.x / TILE));
  const startY = Math.max(0, Math.floor(camera.y / TILE));
  const endX = Math.min(MAP_TILES, Math.ceil((camera.x + viewport.width) / TILE));
  const endY = Math.min(MAP_TILES, Math.ceil((camera.y + viewport.height) / TILE));

  for (let ty = startY; ty < endY; ty += 1) {
    for (let tx = startX; tx < endX; tx += 1) {
      const isRoad = world.road[index(tx, ty)] === 1;
      const tile = isRoad
        ? (ROAD_TILE_BASE + roadMask(world, tx, ty)) * TILE
        : world.tiles[index(tx, ty)] * TILE;
      ctx.drawImage(
        assets.terrain, tile, 0, TILE, TILE,
        Math.round(tx * TILE - camera.x), Math.round(ty * TILE - camera.y), TILE, TILE,
      );
    }
  }

  const centerX = camera.x + viewport.width / 2;
  const centerY = camera.y + viewport.height / 2;
  const limit = Math.hypot(viewport.width, viewport.height) / 2 + OBJECT_CELL;
  const nearby = (x, y) => Math.hypot(x - centerX, y - centerY) < limit;

  for (const object of world.obstacles) {
    if (object.type === 'village' || object.type === 'large') continue;
    if (nearby(object.x, object.y)) drawObject(ctx, assets.objects, object.type, object.x, object.y, camera);
  }
  for (const large of world.largeObstacles) {
    if (nearby(large.x, large.y)) drawLargeObstacle(ctx, assets.largeObstacles, large, camera);
  }
  for (const village of world.villages) {
    if (nearby(village.x, village.y)) drawVillage(ctx, assets.villages, village.variant, village.x, village.y, camera);
  }
  for (const pickup of world.dropsEnabled === false ? [] : world.pickups) {
    if (!pickup.collected && nearby(pickup.x, pickup.y)) {
      drawObject(ctx, assets.objects, pickup.type, pickup.x, pickup.y, camera);
    }
  }
  world.checkpoints.forEach((checkpoint) => {
    if (nearby(checkpoint.x, checkpoint.y)) {
      drawObject(ctx, assets.objects, 'checkpoint', checkpoint.x, checkpoint.y, camera);
    }
  });
  // La meta se marca solo con su arco, sin bandera de checkpoint.
}

// Se dibuja después del coche: el vehículo pasa por debajo de los arcos.
export function drawArches(ctx, assets, world, camera) {
  const centerX = camera.x + viewport.width / 2;
  const centerY = camera.y + viewport.height / 2;
  const limit = Math.hypot(viewport.width, viewport.height) / 2 + PROP_CELL_W;
  for (const arch of world.arches) {
    if (Math.hypot(arch.x - centerX, arch.y - centerY) < limit) {
      drawProp(ctx, assets.props, arch.type, arch.x, arch.y, camera);
    }
  }
}
