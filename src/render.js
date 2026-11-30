import { CAR_IMAGE_SIZE } from './config.js';
import { drawWorld, ANCHOR_Y } from './world.js';
import { drawParticles } from './particles.js';
import { viewport } from './viewport.js';

// El mapa queda fijo; el coche se mantiene centrado y gira sobre sí mismo.
export function render(ctx, assets, vehicle, world, camera, particles) {
  const anchorX = viewport.width / 2;
  const anchorY = viewport.height * ANCHOR_Y;

  drawWorld(ctx, assets, world, camera);
  drawParticles(ctx, particles, camera);

  const image = assets.cars?.[vehicle.id];
  if (!image) {
    ctx.fillStyle = '#C0392B';
    ctx.fillRect(Math.round(anchorX - 9), Math.round(anchorY - 18), 18, 36);
    return;
  }

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(vehicle.angle);

  // Sombra con el mismo perfil, rotando con el coche.
  ctx.globalAlpha = 0.45;
  ctx.filter = 'brightness(0)';
  ctx.drawImage(
    image,
    -CAR_IMAGE_SIZE / 2,
    -CAR_IMAGE_SIZE / 2 + 6,
    CAR_IMAGE_SIZE,
    CAR_IMAGE_SIZE,
  );
  ctx.filter = 'none';
  ctx.globalAlpha = 1;

  ctx.drawImage(
    image,
    -CAR_IMAGE_SIZE / 2,
    -CAR_IMAGE_SIZE / 2,
    CAR_IMAGE_SIZE,
    CAR_IMAGE_SIZE,
  );
  ctx.restore();
}
