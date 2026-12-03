import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorld, resolveCollisions, isOnRoad, createCamera, updateCamera, WORLD_W, WORLD_H,
} from '../src/world.js';
import { MAP_TILES, TILE, CAR_COLLISION_RADIUS } from '../src/config.js';

const world = createWorld(12345, 0);
const roadTiles = () => {
  const tiles = [];
  for (let ty = 0; ty < MAP_TILES; ty += 1) {
    for (let tx = 0; tx < MAP_TILES; tx += 1) {
      if (world.road[ty * MAP_TILES + tx]) tiles.push([tx, ty]);
    }
  }
  return tiles;
};

test('el mundo es determinista para la misma semilla', () => {
  const other = createWorld(12345, 0);
  assert.deepEqual(world.tiles, other.tiles);
  assert.deepEqual(world.road, other.road);
  assert.deepEqual(world.obstacles, other.obstacles);
  assert.deepEqual(world.start, other.start);
  assert.deepEqual(world.finish, other.finish);
});

test('semillas distintas generan mundos distintos', () => {
  assert.notDeepEqual(world.tiles, createWorld(999, 0).tiles);
  assert.notDeepEqual(world.checkpoints, createWorld(999, 0).checkpoints);
});

test('etapas posteriores tienen más obstáculos', () => {
  assert.ok(createWorld(12345, 1).obstacles.length > world.obstacles.length);
});

test('dimensiones del mapa', () => {
  assert.equal(world.tiles.length, MAP_TILES * MAP_TILES);
  assert.equal(WORLD_W, 5120);
  assert.equal(WORLD_H, 5120);
});

test('la pista respeta el margen de 24 tiles en los cuatro bordes', () => {
  const tiles = roadTiles();
  assert.ok(tiles.length > 1000 && tiles.length < 4000, `pista demasiado ancha o corta: ${tiles.length}`);
  const xs = tiles.map(([x]) => x);
  const ys = tiles.map(([, y]) => y);
  assert.ok(Math.min(...xs) >= 20, `margen izquierdo: ${Math.min(...xs)}`);
  assert.ok(MAP_TILES - 1 - Math.max(...xs) >= 20);
  assert.ok(Math.min(...ys) >= 20, `margen superior: ${Math.min(...ys)}`);
  assert.ok(MAP_TILES - 1 - Math.max(...ys) >= 20);
});

test('hay zonas de maniobra con grandes obstáculos sólidos', () => {
  const withZones = [1, 2, 3, 4, 5, 6].map((seed) => createWorld(seed, 0));
  assert.ok(withZones.some((other) => other.largeObstacles.length > 0));
  for (const other of withZones) {
    assert.ok(other.largeObstacles.length <= 6);
    for (const large of other.largeObstacles) {
      assert.ok(large.size >= 64 && large.size <= 96);
      assert.ok(large.variant >= 0 && large.variant < 3);
      assert.ok(other.obstacles.some((obstacle) => obstacle.type === 'large'
        && obstacle.solid && obstacle.x === large.x && obstacle.y === large.y));
    }
  }
});

test('los grandes obstáculos están sobre el trazado y alternan lados', () => {
  const zones = [1, 3, 4, 6, 7, 8, 9].map((seed) => createWorld(seed, 0))
    .filter((other) => other.largeObstacles.length > 0);
  assert.ok(zones.length >= 3);
  assert.ok(zones.reduce((total, other) => total + other.largeObstacles.length, 0) >= 6);
  for (const other of zones) {
    for (const large of other.largeObstacles) {
      const nearest = Math.min(...other.path.map((point) => Math.hypot(
        point.x * TILE + TILE / 2 - large.x,
        point.y * TILE + TILE / 2 - large.y,
      )));
      assert.ok(nearest < TILE * 2.5, `obstáculo lejos del trazado: ${nearest}`);
      assert.ok(large.side === 1 || large.side === -1);
      assert.ok(large.pathIndex >= 0 && large.pathIndex < other.path.length);
    }
    for (let i = 1; i < other.largeObstacles.length; i += 1) {
      const a = other.largeObstacles[i - 1];
      const b = other.largeObstacles[i];
      if (Math.abs(a.pathIndex - b.pathIndex) <= 12) assert.notEqual(a.side, b.side);
    }
  }
});

test('un tramo entre dos pistas deja la bandera en el desierto', () => {
  for (let seed = 1; seed <= 10; seed += 1) {
    const other = createWorld(seed, 0);
    const { detour } = other;
    assert.ok(detour, `semilla ${seed} sin tramo entre pistas`);
    assert.ok(detour.to - detour.from >= 110 && detour.to - detour.from <= 145,
      `semilla ${seed}: longitud ${detour.to - detour.from}`);
    const onRoad = (i) => isOnRoad(other,
      other.path[i].x * TILE + TILE / 2, other.path[i].y * TILE + TILE / 2);
    assert.ok(onRoad(detour.from - 1) && onRoad(detour.to), `semilla ${seed}: pista a los lados`);
    assert.ok(!onRoad(detour.checkpointPathIndex), `semilla ${seed}: bandera sobre la pista`);
    for (let i = detour.from + 3; i < detour.to - 3; i += 1) {
      assert.equal(onRoad(i), false, `semilla ${seed}: pista dentro del tramo en ${i}`);
    }
    const flag = other.checkpoints[detour.checkpointIndex - 1];
    assert.equal(flag.offRoad, true);
    assert.equal(other.checkpoints.filter((cp) => cp.offRoad).length, 1);
    const legBefore = detour.checkpointPathIndex - detour.from;
    const legAfter = detour.to - detour.checkpointPathIndex;
    assert.ok(legBefore >= 55 && legBefore <= 75, `semilla ${seed}: ida ${legBefore} tiles`);
    assert.ok(legAfter >= 55 && legAfter <= 75, `semilla ${seed}: vuelta ${legAfter} tiles`);
    const centre = other.path[detour.checkpointPathIndex];
    const flagOffset = Math.hypot(flag.x - (centre.x * TILE + TILE / 2),
      flag.y - (centre.y * TILE + TILE / 2));
    assert.ok(flagOffset > TILE * 4 && flagOffset < TILE * 12,
      `semilla ${seed}: bandera a ${flagOffset} px del eje`);
  }
});

test('la pista tiene anchura irregular y tramos donde desaparece', () => {
  const gaps = world.path.filter((point) => !isOnRoad(
    world, point.x * TILE + TILE / 2, point.y * TILE + TILE / 2,
  ));
  assert.ok(gaps.length >= 110 && gaps.length <= 240, `huecos: ${gaps.length}`);

  let narrow = 0;
  let wide = 0;
  for (let i = 0; i < world.road.length; i += 1) {
    if (!world.road[i]) continue;
    const x = i % MAP_TILES;
    const y = Math.floor(i / MAP_TILES);
    let neighbours = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = (y + dy) * MAP_TILES + x + dx;
      if (j >= 0 && j < world.road.length && world.road[j]) neighbours += 1;
    }
    if (neighbours <= 1) narrow += 1;
    if (neighbours >= 4) wide += 1;
  }
  assert.ok(narrow > 30, `tramos estrechos: ${narrow}`);
  assert.ok(wide > 100, `tramos anchos: ${wide}`);
});

test('casi todos los checkpoints están en pista; como máximo uno lejos', () => {
  assert.equal(world.checkpoints.length, 5);
  const offRoad = world.checkpoints.filter((checkpoint) => checkpoint.offRoad);
  assert.ok(offRoad.length <= 1);
  assert.ok(world.checkpoints.length - offRoad.length >= 4);
  assert.ok(offRoad.every((checkpoint) => !isOnRoad(world, checkpoint.x, checkpoint.y)));
  for (const checkpoint of offRoad) {
    const tx = Math.floor(checkpoint.x / TILE);
    const ty = Math.floor(checkpoint.y / TILE);
    assert.equal(world.tiles[ty * MAP_TILES + tx], 3);
  }
  assert.notDeepEqual(world.checkpoints[0], world.checkpoints[4]);
  assert.equal(isOnRoad(world, world.finish.x, world.finish.y), true);
});

test('un checkpoint de cinco queda en el tramo entre pistas', () => {
  let offRoad = 0;
  let total = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const other = createWorld(seed, 0);
    offRoad += other.checkpoints.filter((checkpoint) => checkpoint.offRoad).length;
    total += other.checkpoints.length;
  }
  assert.ok(offRoad / total > 0.15 && offRoad / total < 0.25, `proporción ${offRoad / total}`);
});

test('hay 14 pickups: 10 de combustible y 4 de reparación', () => {
  assert.equal(world.pickups.length, 14);
  assert.equal(world.pickups.filter((p) => p.type === 'barril').length, 10);
  assert.equal(world.pickups.filter((p) => p.type === 'chatarra').length, 4);
  assert.ok(world.pickups.every((p) => !p.collected));
});

test('los obstáculos no se solapan y marcan correctamente su solidez', () => {
  assert.ok(world.obstacles.length > 1000);
  assert.ok(world.obstacles.some((o) => o.solid));
  assert.ok(world.obstacles.some((o) => !o.solid));
  for (let i = 0; i < world.obstacles.length; i += 1) {
    const a = world.obstacles[i];
    assert.ok(a.x >= 0 && a.x <= WORLD_W && a.y >= 0 && a.y <= WORLD_H);
    assert.equal(a.solid, a.type !== 'arbusto');
    for (let j = i + 1; j < world.obstacles.length; j += 1) {
      const b = world.obstacles[j];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 24);
    }
  }
});

test('la pista tiene arcos de salida y meta', () => {
  assert.equal(world.arches.length, 2);
  assert.deepEqual(world.arches.map((arch) => arch.type), ['archStart', 'archFinish']);
  assert.deepEqual(world.arches[0], { type: 'archStart', ...world.start });
  assert.deepEqual(world.arches[1], { type: 'archFinish', ...world.finish });
});

test('la densidad de obstáculos crece con el índice de etapa', () => {
  assert.ok(createWorld(12345, 1).obstacles.length > world.obstacles.length);
});

test('hay siete poblados, sólidos y fuera de la pista', () => {
  assert.equal(world.villages.length, 7);
  assert.equal(world.obstacles.filter((obstacle) => obstacle.type === 'village').length, 7);
  assert.ok(world.villages.every((village) => village.variant >= 0 && village.variant < 3));
  assert.ok(world.villages.every((village) => !isOnRoad(world, village.x, village.y)));
});

test('ninguna bandera de checkpoint se solapa con un obstáculo', () => {
  const flagRadius = TILE / 2;
  for (const checkpoint of world.checkpoints) {
    for (const obstacle of world.obstacles) {
      const distance = Math.hypot(checkpoint.x - obstacle.x, checkpoint.y - obstacle.y);
      assert.ok(distance >= obstacle.radius + flagRadius,
        `checkpoint sobre ${obstacle.type}: ${distance}`);
    }
  }
});

test('la salida apunta en la dirección inicial del trazado', () => {
  const [first, second] = world.path;
  const expected = Math.atan2(second.x - first.x, first.y - second.y);
  assert.ok(Math.abs(world.startAngle - expected) < 1e-9);
  const aheadX = world.start.x + Math.sin(world.startAngle) * TILE;
  const aheadY = world.start.y - Math.cos(world.startAngle) * TILE;
  assert.equal(isOnRoad(world, aheadX, aheadY), true);
});

test('rutas distintas serpentean y respetan el margen', () => {
  const routes = [1, 2, 3, 4, 5].map((seed) => createWorld(seed, 0));
  const shapes = new Set(routes.map((route) => route.path.slice(0, 60)
    .map((point) => `${point.x},${point.y}`).join(';')));
  assert.equal(shapes.size, routes.length);
  assert.ok(routes.every((route) => route.path.length >= 400 && route.path.length <= 700));
  assert.ok(routes.every((route) => {
    let turns = 0;
    for (let i = 2; i < route.path.length; i += 1) {
      const a = route.path[i - 1];
      const b = route.path[i];
      const c = route.path[i + 1] || b;
      if (`${Math.sign(b.x - a.x)},${Math.sign(b.y - a.y)}`
        !== `${Math.sign(c.x - b.x)},${Math.sign(c.y - b.y)}`) turns += 1;
    }
    return turns > 10;
  }));
  for (const route of routes) {
    for (const point of route.path) {
      assert.ok(point.x >= 20 && point.x <= MAP_TILES - 21);
      assert.ok(point.y >= 20 && point.y <= MAP_TILES - 21);
    }
  }
});

test('isOnRoad distingue pista de desierto', () => {
  assert.equal(isOnRoad(world, world.start.x, world.start.y), true);
  assert.equal(isOnRoad(world, TILE / 2, TILE / 2), false);
});

test('resolveCollions empuja fuera del obstáculo y reduce velocidad', () => {
  const obstacle = world.obstacles.find((o) => o.solid && o.type !== 'wall');
  const vehicle = { x: obstacle.x + 2, y: obstacle.y + 2, speed: 60 };
  assert.equal(resolveCollisions(vehicle, world), true);
  assert.ok(Math.hypot(vehicle.x - obstacle.x, vehicle.y - obstacle.y) >= obstacle.radius);
  assert.ok(vehicle.speed < 60);
});

test('resolveCollisions maneja el caso exacto del centro', () => {
  const obstacle = world.obstacles.find((o) => o.solid && o.type !== 'wall');
  const vehicle = { x: obstacle.x, y: obstacle.y, speed: 50 };
  resolveCollisions(vehicle, world);
  const distance = Math.hypot(vehicle.x - obstacle.x, vehicle.y - obstacle.y);
  assert.ok(Math.abs(distance - (obstacle.radius + CAR_COLLISION_RADIUS)) < 1);
});

test('resolveCollisions ignora arbustos y objetos lejanos', () => {
  const bush = world.obstacles.find((o) => !o.solid);
  const vehicle = { x: bush.x, y: bush.y, speed: 70 };
  assert.equal(resolveCollisions(vehicle, world), false);
  assert.equal(vehicle.speed, 70);
});

test('resolveCollisions mantiene el vehículo dentro del mapa', () => {
  const vehicle = { x: -50, y: WORLD_H + 50, speed: 10 };
  resolveCollisions(vehicle, world);
  assert.ok(vehicle.x >= 8 && vehicle.x <= WORLD_W - 8);
  assert.ok(vehicle.y >= 8 && vehicle.y <= WORLD_H - 8);
});

test('la cámara centra el vehículo sin límites ni suavizado', () => {
  const camera = createCamera(world);
  assert.equal(camera.x, world.start.x - 160);
  assert.equal(camera.y, world.start.y - 120);

  const vehicle = { x: -100, y: WORLD_H + 100 };
  updateCamera(camera, vehicle, 0.016);
  assert.equal(camera.x, -100 - 160);
  assert.equal(camera.y, WORLD_H + 100 - 120);
});
