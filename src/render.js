import { FRAME_H, FRAME_W } from './config.js';
import { drawWorld } from './world.js';
import { getRoadbook } from './roadbook.js';
import { formatTime } from './format.js';
import { viewport } from './viewport.js';
import { drawParticles } from './particles.js';

function bar(ctx, x, y, w, h, value, color) {
  ctx.fillStyle = '#4A3428';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, value))), h);
  ctx.strokeStyle = '#1A1410';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawCompactHud(ctx, vehicle, stage) {
  ctx.fillStyle = 'rgba(26, 20, 16, 0.78)';
  ctx.fillRect(3, 3, 104, 52);
  ctx.fillStyle = '#F5E6C8';
  ctx.font = '7px monospace';
  ctx.fillText(`E${stage.stageNumber}/${stage.routeLength}  ${formatTime(stage.elapsed)}`, 7, 12);
  bar(ctx, 7, 16, 92, 5, stage.fuel / 100, '#D4A017');
  bar(ctx, 7, 25, 92, 5, stage.wear / 100, '#C0392B');
  ctx.fillText(`CP ${stage.checkpointIndex}/5 · ${Math.round(Math.abs(vehicle.speed))} km/h`, 7, 36);
  ctx.fillText(`F:${stage.kits?.fuel ?? 0} G:${stage.kits?.repair ?? 0} · ${stage.credits ?? 0}cr`, 7, 46);
}

function drawHud(ctx, vehicle, world, stage) {
  if (viewport.width < 300) {
    drawCompactHud(ctx, vehicle, stage);
    return;
  }

  ctx.fillStyle = 'rgba(26, 20, 16, 0.78)';
  ctx.fillRect(3, 3, 128, 64);
  ctx.fillStyle = '#F5E6C8';
  ctx.font = '8px monospace';
  ctx.fillText(`ETAPA ${stage.stageNumber}/${stage.routeLength}`, 7, 12);
  ctx.fillText('COMBUSTIBLE', 7, 21);
  ctx.fillText('DESGASTE', 7, 33);
  bar(ctx, 66, 14, 60, 6, stage.fuel / 100, '#D4A017');
  bar(ctx, 66, 26, 60, 6, stage.wear / 100, '#C0392B');
  ctx.fillText(`${Math.round(Math.abs(vehicle.speed))} km/h  ${formatTime(stage.elapsed)}`, 7, 47);
  ctx.fillText(`F:${stage.kits?.fuel ?? 0} G:${stage.kits?.repair ?? 0} · ${stage.credits ?? 0}cr`, 7, 59);

  const panelX = viewport.width - 116;
  ctx.fillStyle = 'rgba(26, 20, 16, 0.78)';
  ctx.fillRect(panelX, 3, 113, 76);
  ctx.fillStyle = '#F5E6C8';
  ctx.font = '8px monospace';
  ctx.fillText('ROADBOOK', panelX + 4, 12);

  getRoadbook(world, stage, vehicle).forEach((row, i) => {
    const y = 22 + i * 9;
    ctx.fillStyle = i < stage.checkpointIndex ? '#7A5C45' : '#F5E6C8';
    ctx.fillText(`${row.label.padEnd(4)} ${String(row.distance).padStart(3)}m ${row.arrow} ${row.state}`, panelX + 4, y);
  });

  ctx.fillStyle = '#E8C38A';
  ctx.font = '7px monospace';
  ctx.fillText('P: PAUSA', 4, viewport.height - 4);
}

export function render(ctx, assets, vehicle, camera, world, stage, particles = []) {
  drawWorld(ctx, assets, world, camera);
  drawParticles(ctx, particles, camera);

  const sx = vehicle.dir * FRAME_W;
  const sy = vehicle.index * 2 * FRAME_H + vehicle.frame * FRAME_H;
  ctx.drawImage(
    assets.vehicles,
    sx, sy, FRAME_W, FRAME_H,
    Math.round(vehicle.x - camera.x - FRAME_W / 2),
    Math.round(vehicle.y - camera.y - FRAME_H / 2),
    FRAME_W, FRAME_H,
  );

  drawHud(ctx, vehicle, world, stage);
}
