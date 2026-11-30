import { CAR_IMAGE_SIZE, CAR_STATS } from './config.js';
import { drawWorld, ANCHOR_Y } from './world.js';
import { drawParticles } from './particles.js';
import { viewport } from './viewport.js';

const TILE_MARGIN = 32;

// El coche apunta siempre arriba: se rota el mundo alrededor de él.
export function render(ctx, assets, vehicle, world, particles) {
  const anchorX = viewport.width / 2;
  const anchorY = viewport.height * ANCHOR_Y;
  const radius = Math.hypot(viewport.width, viewport.height) / 2 + TILE_MARGIN;
  const speedRatio = Math.min(1, Math.abs(vehicle.speed) / CAR_STATS.maxSpeed);
  const time = performance.now() / 1000;
  const shake = speedRatio * 2.2;
  const offsetX = Math.sin(time * 26) * shake;
  const offsetY = Math.cos(time * 21) * shake;

  ctx.save();
  ctx.translate(anchorX + offsetX, anchorY + offsetY);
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
      Math.round(anchorX + offsetX - CAR_IMAGE_SIZE / 2),
      Math.round(anchorY + offsetY - CAR_IMAGE_SIZE / 2),
      CAR_IMAGE_SIZE,
      CAR_IMAGE_SIZE,
    );
  } else {
    ctx.fillStyle = '#C0392B';
    ctx.fillRect(
      Math.round(anchorX + offsetX - 9), Math.round(anchorY + offsetY - 18), 18, 36,
    );
  }

  if (speedRatio > 0.45) {
    ctx.globalAlpha = (speedRatio - 0.45) * 0.75;
    ctx.strokeStyle = '#F5E6C8';
    ctx.lineWidth = 1;
    const length = 16 + speedRatio * 46;
    for (let i = 0; i < 7; i += 1) {
      const y = ((i * 53 + time * 320) % (viewport.height + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(viewport.width - 2, y);
      ctx.lineTo(viewport.width - 2 - length, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, viewport.height - y);
      ctx.lineTo(2 + length, viewport.height - y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
