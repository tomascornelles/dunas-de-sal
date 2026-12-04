import { CHECKPOINTS_PER_STAGE, CAR_STATS, TILE } from './config.js';
import { isOnRoad } from './world.js';

// Basta con pasar por cualquiera de las 8 tiles colindantes al checkpoint.
const CP_RADIUS = TILE * 2;
export function createStage(stageNumber = 1, routeLength = 20, saved = null) {
  return {
    stageNumber,
    routeLength,
    fuel: saved?.fuel ?? 100,
    wear: saved?.wear ?? 0,
    elapsed: saved?.elapsed ?? 0,
    checkpointIndex: saved?.checkpointIndex ?? 0,
    hitCooldown: 0,
    status: 'running',
    reason: '',
  };
}

// Al ganar una etapa se guarda la partida antes de avanzar el índice: el taller
// necesita los datos de la etapa recién terminada. Si se recarga o se vuelve al
// menú desde el taller, continuar reanudaría esa etapa ya ganada y volvería a
// repartir premios. En ese caso se arranca la siguiente desde cero, conservando
// combustible y desgaste (incluidas las compras del taller).
export function resumePlan(run, saved) {
  const finished = saved && saved.checkpointIndex >= CHECKPOINTS_PER_STAGE;
  if (finished && run.stageIndex + 1 < run.routeLength) {
    return {
      advance: true,
      state: {
        fuel: saved.fuel,
        wear: saved.wear,
        elapsed: 0,
        checkpointIndex: 0,
        fresh: true,
      },
    };
  }
  return { advance: false, state: saved };
}

// Recuperación automática al 100 % entre etapas: provisional, se gamificará después.
export function resetStage(world) {
  for (const checkpoint of world.checkpoints) checkpoint.passed = false;
  return createStage(world.stageIndex + 1, 20);
}

export function updateStage(stage, world, vehicle, collided, dt) {
  if (stage.status !== 'running') return;

  stage.elapsed += dt;
  const maxSpeed = vehicle.stats?.maxSpeed ?? CAR_STATS.maxSpeed;
  const moving = Math.abs(vehicle.speed) > 1;

  const burn = moving ? 0.6 + 0.9 * (Math.abs(vehicle.speed) / maxSpeed) : 0.12;
  stage.fuel = Math.max(0, stage.fuel - burn * dt);

  stage.hitCooldown = Math.max(0, stage.hitCooldown - dt);
  if (collided && moving && stage.hitCooldown === 0) {
    stage.wear = Math.min(100, stage.wear + Math.min(8, 2 + Math.abs(vehicle.speed) * 0.08));
    stage.hitCooldown = 0.5;
  }
  if (moving && !isOnRoad(world, vehicle.x, vehicle.y)) {
    stage.wear = Math.min(100, stage.wear + 0.6 * dt);
  }

  const next = world.checkpoints[stage.checkpointIndex];
  if (next && Math.hypot(vehicle.x - next.x, vehicle.y - next.y) < CP_RADIUS) {
    next.passed = true;
    stage.checkpointIndex += 1;
  }

  const finished = stage.checkpointIndex >= CHECKPOINTS_PER_STAGE
    && Math.hypot(vehicle.x - world.finish.x, vehicle.y - world.finish.y) < 18;
  if (finished) {
    stage.status = 'won';
    return;
  }

  if (stage.fuel <= 0) {
    stage.status = 'lost';
    stage.reason = 'Sin combustible';
    return;
  }
  if (stage.wear >= 100) {
    stage.status = 'lost';
    stage.reason = 'Vehiculo destruido';
  }
}
