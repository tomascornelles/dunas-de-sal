import {
  MAP_TILES, TILE,
  OBJECT_IDS, OBJECT_CELL, OBJECT_COLS, OBJECT_DRAW_SIZE,
  PROP_IDS, PROP_CELL_W, PROP_CELL_H, PROP_COLS, ROAD_TILE_BASE, CAR_COLLISION_RADIUS,
  VILLAGE_IDS, VILLAGE_CELL, VILLAGE_COLS,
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

// Diferencia angular mínima entre dos rumbos (en radianes).
function angleDelta(from, to) {
  let delta = (to - from + Math.PI) % TWO_PI;
  if (delta < 0) delta += TWO_PI;
  return delta - Math.PI;
}

// Trazado orgánico: el rumbo cambia de forma continua y suave; la pista
// se curva como un rally en lugar de seguir tramos rectos de ocho rumbos.
export function generatePath(rnd) {
  const margin = 24;
  const min = margin;
  const max = MAP_TILES - 1 - margin;
  const target = 700 + Math.floor(rnd() * 180);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const path = [];
    const visited = new Map();
    const key = (x, y) => y * MAP_TILES + x;
    const nearOldPath = (x, y, radius = 4) => {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (dx * dx + dy * dy > radius * radius) continue;
          const order = visited.get(key(x + dx, y + dy));
          if (order != null && order < path.length - 24) return true;
        }
      }
      return false;
    };

    const edge = Math.floor(rnd() * 4);
    const across = min + 16 + Math.floor(rnd() * (max - min - 32));
    let x = edge === 0 ? min : edge === 2 ? max : across;
    let y = edge === 1 ? min : edge === 3 ? max : across;
    let heading = [0, Math.PI / 2, Math.PI, -Math.PI / 2][edge] + (rnd() - 0.5) * 0.6;
    let steps = 0;
    const waypoints = [];

    path.push({ x: Math.round(x), y: Math.round(y) });
    visited.set(key(Math.round(x), Math.round(y)), 0);

    const addWaypoint = () => {
      for (let tryIndex = 0; tryIndex < 50; tryIndex += 1) {
        const wx = min + 18 + rnd() * (max - min - 36);
        const wy = min + 18 + rnd() * (max - min - 36);
        if (Math.hypot(wx - x, wy - y) > 28 && Math.hypot(wx - x, wy - y) < 70
          && !nearOldPath(Math.round(wx), Math.round(wy), 5)) {
          waypoints.push({ x: wx, y: wy });
          return;
        }
      }
      waypoints.push({ x: (min + max) / 2, y: (min + max) / 2 });
    };
    addWaypoint();

    while (path.length < target && steps < target * 6) {
      steps += 1;
      const goal = waypoints[0];
      if (Math.hypot(goal.x - x, goal.y - y) < 10) {
        waypoints.shift();
        addWaypoint();
      }

      const nextGoal = waypoints[0];
      let dirX = nextGoal.x - x;
      let dirY = nextGoal.y - y;
      const goalLength = Math.hypot(dirX, dirY) || 1;
      dirX /= goalLength;
      dirY /= goalLength;

      // Los tramos anteriores repelen el rumbo: la pista no se pisa a sí misma.
      let repelX = 0;
      let repelY = 0;
      const cx = Math.round(x);
      const cy = Math.round(y);
      for (let dy = -6; dy <= 6; dy += 1) {
        for (let dx = -6; dx <= 6; dx += 1) {
          const order = visited.get(key(cx + dx, cy + dy));
          if (order == null || order >= path.length - 24) continue;
          const distanceSq = dx * dx + dy * dy;
          if (distanceSq === 0 || distanceSq > 36) continue;
          const weight = 1 / distanceSq;
          repelX -= dx * weight;
          repelY -= dy * weight;
        }
      }
      const repelLength = Math.hypot(repelX, repelY);
      if (repelLength > 0) {
        dirX += (repelX / repelLength) * 1.6;
        dirY += (repelY / repelLength) * 1.6;
      }
      if (x < min + 10) dirX += 1.5;
      if (x > max - 10) dirX -= 1.5;
      if (y < min + 10) dirY += 1.5;
      if (y > max - 10) dirY -= 1.5;

      const desired = Math.atan2(dirY, dirX);
      // Giro limitado por paso: curvas suaves, nunca esquinas de 90°.
      heading += clamp(angleDelta(heading, desired), -0.18, 0.18);
      heading += (rnd() - 0.5) * 0.1;

      const nx = x + Math.cos(heading);
      const ny = y + Math.sin(heading);
      if (nx < min || nx > max || ny < min || ny > max) continue;
      const rx = Math.round(nx);
      const ry = Math.round(ny);
      if (nearOldPath(rx, ry)) continue;

      x = nx;
      y = ny;
      const last = path[path.length - 1];
      if (rx !== last.x || ry !== last.y) {
        path.push({ x: rx, y: ry });
        visited.set(key(rx, ry), path.length - 1);
      }
    }

    const first = path[0];
    const last = path[path.length - 1];
    if (path.length >= target * 0.9 && Math.hypot(last.x - first.x, last.y - first.y) > 80) return path;
  }

  // Respaldo determinista por si la caminata aleatoria se queda encerrada.
  const fallback = [];
  for (let ty = min; ty <= max; ty += 1) {
    const leftToRight = (ty - min) % 2 === 0;
    for (let step = 0; step <= max - min; step += 1) {
      const tx = leftToRight ? min + step : max - step;
      fallback.push({ x: tx, y: ty });
    }
  }
  return fallback.slice(0, target);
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

  // 2.trazado aleatorio con giros; margen de 24 tiles sin pista en los bordes.
  const margin = 24;
  const min = margin;
  const max = MAP_TILES - 1 - margin;
  const path = generatePath(rnd);
  for (const point of path) carve(point.x, point.y);

  for (let i = 0; i < road.length; i += 1) {
    if (road[i]) tiles[i] = rnd() < 0.15 ? 5 : 4;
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

  // 3b.checkpoints: tres sobre la pista y dos en dunas fuera de ella.
  const checkpoints = [];
  const offRoadCheckpoints = new Set([1, 3]);
  for (let i = 1; i <= 5; i += 1) {
    const pathIndex = Math.floor((path.length * i) / 6);
    const point = path[pathIndex];
    let tx = point.x;
    let ty = point.y;
    let offRoad = false;

    if (offRoadCheckpoints.has(i)) {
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
      offRoad = true;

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

  // 3d.obstáculos en el desierto: más densos cuanto más avanza la ruta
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
    if (object.type === 'village') continue;
    if (nearby(object.x, object.y)) drawObject(ctx, assets.objects, object.type, object.x, object.y, camera);
  }
  for (const village of world.villages) {
    if (nearby(village.x, village.y)) drawVillage(ctx, assets.villages, village.variant, village.x, village.y, camera);
  }
  for (const pickup of world.pickups) {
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
