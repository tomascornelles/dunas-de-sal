import { CHECKPOINTS_PER_STAGE } from './config.js';

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

function arrowTowards(dx, dy, heading = 0) {
  // La pista gira en pantalla: la flecha indica la dirección relativa al coche.
  // heading 0 = norte en coordenadas de juego, que en atan2 es -PI/2.
  const carAngle = heading - Math.PI / 2;
  const angle = Math.atan2(dy, dx) - carAngle;
  const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return ARROWS[index];
}

export function getRoadbook(world, stage, vehicle, heading = 0) {
  const targets = world.checkpoints.map((checkpoint, i) => ({
    label: `${i + 1}`,
    x: checkpoint.x,
    y: checkpoint.y,
  }));
  targets.push({ label: 'META', x: world.finish.x, y: world.finish.y });

  return targets.map((target, i) => {
    const dx = target.x - vehicle.x;
    const dy = target.y - vehicle.y;
    const distance = Math.max(0, Math.round(Math.hypot(dx, dy) / 10));
    let state = '--';
    if (i < stage.checkpointIndex) state = 'HECHO';
    else if (i === stage.checkpointIndex) state = '>>';
    else if (i === CHECKPOINTS_PER_STAGE) state = 'BLOQ';
    return { label: target.label, distance, arrow: arrowTowards(dx, dy, heading), state };
  });
}

export function getNextTarget(world, stage, vehicle, heading = 0) {
  const rows = getRoadbook(world, stage, vehicle, heading);
  return rows[Math.min(stage.checkpointIndex, rows.length - 1)];
}
