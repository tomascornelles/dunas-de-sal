import {
  MAP_TILES, TILE,
  OBJECT_IDS, OBJECT_CELL, OBJECT_COLS,
  PROP_IDS, PROP_CELL_W, PROP_CELL_H, PROP_COLS,
} from './config.js';
import { mulberry32, stageSeed } from './rng.js';
import { viewport } from './viewport.js';

export const WORLD_W = MAP_TILES * TILE;
export const WORLD_H = MAP_TILES * TILE;

const objectCell = Object.fromEntries(OBJECT_IDS.map((id, i) => [id, i]));
const propCell = Object.fromEntries(PROP_IDS.map((id, i) => [id, i]));
const index = (x, y) => y * MAP_TILES + x;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createWorld(baseSeed, stageIndex = 0) {
  const seed = stageSeed(baseSeed, stageIndex);
  const rnd = mulberry32(seed);
  const tiles = new Uint8Array(MAP_TILES * MAP_TILES);
  const road = new Uint8Array(MAP_TILES * MAP_TILES);

  // 1.arena con variantes
  for (let i = 0; i < tiles.length; i += 1) {
    const r = rnd();
    tiles[i] = r < 0.55 ? 0 : r < 0.85 ? 1 : r < 0.95 ? 2 : 3;
  }

  function carve(x, y, radius = 2) {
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

  // 2.trazado serpenteante: ida al este, bajada y vuelta al oeste.
  // Margen de 24 tiles sin pista en los cuatro bordes del mapa.
  const margin = 24;
  const min = margin;
  const max = MAP_TILES - 1 - margin;
  const rowA = margin + 30;
  const rowB = max - 30;
  const path = [];
  const add = (tx, ty) => {
    path.push({ x: tx, y: ty });
    carve(tx, ty);
  };

  let y = rowA;
  for (let x = min; x <= max; x += 1) {
    add(x, y);
    const drift = Math.round((rowA - y) * 0.12 + (rnd() * 7 - 3));
    y = clamp(y + clamp(drift, -4, 4), rowA - 5, rowA + 5);
  }

  y = rowA;
  while (y < rowB) {
    add(max, y);
    y += 1;
  }

  for (let x = max; x >= min; x -= 1) {
    add(x, y);
    const drift = Math.round((rowB - y) * 0.12 + (rnd() * 7 - 3));
    y = clamp(y + clamp(drift, -4, 4), rowB - 5, rowB + 5);
  }

  for (let i = 0; i < road.length; i += 1) {
    if (road[i]) tiles[i] = rnd() < 0.15 ? 5 : 4;
  }

  // 3.muros de piedra continuos a ambos lados de la pista y arcos de salida/meta
  const startPoint = path[0];
  const endPoint = path[path.length - 1];
  const startPx = { x: startPoint.x * TILE + TILE / 2, y: startPoint.y * TILE + TILE / 2 };
  const finishPx = { x: endPoint.x * TILE + TILE / 2, y: endPoint.y * TILE + TILE / 2 };
  const arches = [
    { type: 'archStart', x: startPx.x, y: startPx.y },
    { type: 'archFinish', x: finishPx.x, y: finishPx.y },
  ];

  const obstacles = [];
  for (let i = 0; i < path.length; i += 1) {
    const previous = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) continue;

    const px = path[i].x * TILE + TILE / 2;
    const py = path[i].y * TILE + TILE / 2;
    if (Math.hypot(px - startPx.x, py - startPx.y) < 48) continue;
    if (Math.hypot(px - finishPx.x, py - finishPx.y) < 48) continue;

    for (const sign of [1, -1]) {
      obstacles.push({
        type: 'wall',
        x: px + (-dy / length) * sign * 48,
        y: py + (dx / length) * sign * 48,
        radius: 12,
        solid: true,
      });
    }
  }

  // 3b.obstáculos en el desierto: más densos cuanto más avanza la ruta
  const attempts = 1400 + stageIndex * 300;
  for (let i = 0; i < attempts; i += 1) {
    const tx = 3 + Math.floor(rnd() * (MAP_TILES - 6));
    const ty = 3 + Math.floor(rnd() * (MAP_TILES - 6));
    if (nearRoad(tx, ty)) continue;
    if (Math.hypot(tx - path[0].x, ty - path[0].y) < 6) continue;

    const px = tx * TILE + TILE / 2;
    const py = ty * TILE + TILE / 2;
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

  // 5.checkpoints y meta
  const checkpoints = [];
  for (let i = 1; i <= 5; i += 1) {
    const point = path[Math.floor((path.length * i) / 6)];
    checkpoints.push({
      x: point.x * TILE + TILE / 2,
      y: point.y * TILE + TILE / 2,
      passed: false,
    });
  }
  const last = path[path.length - 1];

  return {
    seed,
    stageIndex,
    tiles,
    road,
    obstacles,
    arches,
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
    const minimum = object.radius + 7;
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

function drawObject(ctx, sheet, type, x, y) {
  const cell = objectCell[type];
  const sx = (cell % OBJECT_COLS) * OBJECT_CELL;
  const sy = Math.floor(cell / OBJECT_COLS) * OBJECT_CELL;
  ctx.drawImage(
    sheet, sx, sy, OBJECT_CELL, OBJECT_CELL,
    Math.round(x - OBJECT_CELL / 2), Math.round(y - OBJECT_CELL / 2), OBJECT_CELL, OBJECT_CELL,
  );
}

function drawProp(ctx, sheet, type, x, y) {
  const cell = propCell[type];
  const sx = (cell % PROP_COLS) * PROP_CELL_W;
  const sy = Math.floor(cell / PROP_COLS) * PROP_CELL_H;
  const scale = type === 'wall' ? 0.75 : 1;
  const width = PROP_CELL_W * scale;
  const height = PROP_CELL_H * scale;
  ctx.drawImage(
    sheet, sx, sy, PROP_CELL_W, PROP_CELL_H,
    Math.round(x - width / 2), Math.round(y - height + 8 * scale),
    width, height,
  );
}

// Dibuja en coordenadas de mundo; render.js aplica la rotación de la pista.
export function drawWorld(ctx, assets, world, vehicle, radius) {
  const startX = Math.max(0, Math.floor((vehicle.x - radius) / TILE));
  const startY = Math.max(0, Math.floor((vehicle.y - radius) / TILE));
  const endX = Math.min(MAP_TILES, Math.ceil((vehicle.x + radius) / TILE));
  const endY = Math.min(MAP_TILES, Math.ceil((vehicle.y + radius) / TILE));
  const limit = radius + OBJECT_CELL;

  for (let ty = startY; ty < endY; ty += 1) {
    for (let tx = startX; tx < endX; tx += 1) {
      const tile = world.tiles[index(tx, ty)] * TILE;
      ctx.drawImage(
        assets.terrain, tile, 0, TILE, TILE,
        tx * TILE, ty * TILE, TILE, TILE,
      );
    }
  }

  const nearby = (x, y) => Math.hypot(x - vehicle.x, y - vehicle.y) < limit;
  for (const object of world.obstacles) {
    if (!nearby(object.x, object.y)) continue;
    if (object.type === 'wall') drawProp(ctx, assets.props, 'wall', object.x, object.y);
    else drawObject(ctx, assets.objects, object.type, object.x, object.y);
  }
  for (const arch of world.arches) {
    if (nearby(arch.x, arch.y)) drawProp(ctx, assets.props, arch.type, arch.x, arch.y);
  }
  for (const pickup of world.pickups) {
    if (!pickup.collected && nearby(pickup.x, pickup.y)) {
      drawObject(ctx, assets.objects, pickup.type, pickup.x, pickup.y);
    }
  }
  world.checkpoints.forEach((checkpoint) => {
    if (nearby(checkpoint.x, checkpoint.y)) {
      drawObject(ctx, assets.objects, 'checkpoint', checkpoint.x, checkpoint.y);
    }
  });
  if (nearby(world.finish.x, world.finish.y)) {
    drawObject(ctx, assets.objects, 'bandera', world.finish.x, world.finish.y);
  }
}
