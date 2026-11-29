import { FRAME_H, FRAME_W } from './config.js';
import { drawWorld, ANCHOR_Y } from './world.js';
import { drawParticles } from './particles.js';
import { viewport } from './viewport.js';

const TILE_MARGIN = 32;

// El coche apunta siempre arriba: se rota el mundo alrededor de él.
export function render(ctx, assets, vehicle, world, particles) {
  const anchorX = viewport.width / 2;
  const anchorY = viewport.height * ANCHOR_Y;
  const radius = Math.hypot(viewport.width, viewport.height) / 2 + TILE_MARGIN;

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(-vehicle.angle);
  ctx.translate(-vehicle.x, -vehicle.y);
  ctx.imageSmoothingEnabled = true;
  drawWorld(ctx, assets, world, vehicle, radius);
  drawParticles(ctx, particles);
  ctx.restore();

  ctx.imageSmoothingEnabled = false;
  const sy = vehicle.index * 2 * FRAME_H + vehicle.frame * FRAME_H;
  ctx.drawImage(
    assets.vehicles,
    0, sy, FRAME_W, FRAME_H,
    Math.round(anchorX - FRAME_W / 2), Math.round(anchorY - FRAME_H / 2), FRAME_W, FRAME_H,
  );
}
