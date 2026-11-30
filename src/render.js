import { CAR_IMAGE_SIZE } from './config.js';
import { drawWorld, drawArches, ANCHOR_Y } from './world.js';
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
  } else {
    // La silueta gira con el coche, pero el desplazamiento siempre es hacia abajo en pantalla.
    ctx.save();
    ctx.translate(anchorX, anchorY + 6);
    ctx.rotate(vehicle.angle);
    ctx.globalAlpha = 0.45;
    ctx.filter = 'brightness(0)';
    ctx.drawImage(
      image,
      -CAR_IMAGE_SIZE / 2,
      -CAR_IMAGE_SIZE / 2,
      CAR_IMAGE_SIZE,
      CAR_IMAGE_SIZE,
    );
    ctx.restore();

    // Capa intermedia: coche desplazado 3 px antes del coche principal.
    ctx.save();
    ctx.translate(anchorX, anchorY + 3);
    ctx.rotate(vehicle.angle);
    ctx.globalAlpha = 0.75;
    ctx.filter = 'brightness(0.15)';
    ctx.drawImage(
      image,
      -CAR_IMAGE_SIZE / 2,
      -CAR_IMAGE_SIZE / 2,
      CAR_IMAGE_SIZE,
      CAR_IMAGE_SIZE,
    );
    ctx.restore();

    ctx.save();
    ctx.translate(anchorX, anchorY);
    ctx.rotate(vehicle.angle);
    ctx.drawImage(
      image,
      -CAR_IMAGE_SIZE / 2,
      -CAR_IMAGE_SIZE / 2,
      CAR_IMAGE_SIZE,
      CAR_IMAGE_SIZE,
    );
    ctx.restore();
  }

  // Encima del coche: el vehículo pasa por debajo de los arcos.
  drawArches(ctx, assets, world, camera);
}
