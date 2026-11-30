import { CAR_IMAGE_SIZE } from './config.js';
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
  const image = assets.cars?.[vehicle.id];
  if (image) {
    ctx.drawImage(
      image,
      Math.round(anchorX - CAR_IMAGE_SIZE / 2),
      Math.round(anchorY - CAR_IMAGE_SIZE / 2),
      CAR_IMAGE_SIZE,
      CAR_IMAGE_SIZE,
    );
  } else {
    ctx.fillStyle = '#C0392B';
    ctx.fillRect(
      Math.round(anchorX - 9), Math.round(anchorY - 18), 18, 36,
    );
  }
}
