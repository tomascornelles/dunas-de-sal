import type { CarState } from '../types';
import { project, VIEW_SCALE, worldRotationForHeading, type Camera } from './topdown';

/** Dibuja el sprite directamente sobre el suelo: 1 px del PNG = 1 unidad del mundo. */
export function drawCarTopDown(
  ctx: CanvasRenderingContext2D,
  car: CarState,
  cam: Camera,
  cx: number,
  cy: number,
  image: CanvasImageSource | null,
  size: { width: number; height: number } = { width: 36, height: 36 },
  cameraRelative = false,
  invertRotation = false,
): void {
  const p = project(car.x, car.y, cam, cx, cy);
  const w = size.width * VIEW_SCALE;
  const h = size.height * VIEW_SCALE;
  const shake = car.shake * 3;
  const jx = (Math.random() - 0.5) * shake;
  const jy = (Math.random() - 0.5) * shake;

  // Sombra bajo el coche para que no parezca flotar sobre la tesela.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#1a120c';
  ctx.beginPath();
  const long = Math.max(w, h);
  ctx.ellipse(p.x + 3 + jx, p.y + 4 + jy, long * 0.46, long * 0.26,
    invertRotation ? -car.angle : car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Si el sprite es más ancho que alto, su frente se supone a la derecha: se gira 90° para que mire arriba.
  const facingOffset = size.width > size.height ? -Math.PI / 2 : 0;
  ctx.save();
  ctx.translate(p.x + jx, p.y + jy);
  // Compensa el giro del mundo (también si está invertido) para que el frente quede arriba.
  void cameraRelative;
  ctx.rotate(carScreenRotation(car.angle, invertRotation, facingOffset));
  if (image) {
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = '#c82830';
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

/** Giro local del sprite que deja su frente arriba tras aplicar el giro del mundo. */
export function carScreenRotation(angle: number, invert = false, facingOffset = 0): number {
  return -worldRotationForHeading(angle, invert) + facingOffset;
}

/** Frente del sprite en coordenadas de pantalla (para tests). */
export function spriteFront(screenRotation: number): { x: number; y: number } {
  return { x: Math.sin(screenRotation), y: -Math.cos(screenRotation) };
}
