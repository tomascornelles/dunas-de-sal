import type { CarState } from '../types';
import { project, VIEW_SCALE, worldRotationForHeading, type Camera } from './topdown';

/** Siluetas teñidas ya generadas, para no recrear el canvas en cada fotograma. */
const shadowCache = new WeakMap<CanvasImageSource, HTMLCanvasElement>();

/** Copia del sprite con el mismo alfa (contorno) en color sombra. */
function shadowSprite(image: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const cached = shadowCache.get(image);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#120d09';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  shadowCache.set(image, canvas);
  return canvas;
}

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
): void {
  const p = project(car.x, car.y, cam, cx, cy);
  const w = size.width * VIEW_SCALE;
  const h = size.height * VIEW_SCALE;
  const shake = car.shake * 3;
  const jx = (Math.random() - 0.5) * shake;
  const jy = (Math.random() - 0.5) * shake;
  const facingOffset = size.width > size.height ? -Math.PI / 2 : 0;
  const rotation = carScreenRotation(car.angle, facingOffset);

  // La sombra es el mismo contorno del coche, desplazado 4 px hacia abajo en pantalla.
  // El desplazamiento se aplica ya girado el sprite: R(facingOffset) · (4·sin, 4·cos) = (0, 4).
  if (image) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.translate(p.x + jx, p.y + jy);
    ctx.rotate(rotation);
    ctx.translate(4 * Math.sin(facingOffset), 4 * Math.cos(facingOffset));
    ctx.drawImage(shadowSprite(image, size.width, size.height), -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#1a120c';
    ctx.beginPath();
    const long = Math.max(w, h);
    ctx.ellipse(p.x + 4 * Math.sin(facingOffset) + jx, p.y + 4 * Math.cos(facingOffset) + jy,
      long * 0.46, long * 0.26, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x + jx, p.y + jy);
  // Compensa el giro del mundo para que el frente quede arriba.
  void cameraRelative;
  ctx.rotate(rotation);
  if (image) {
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = '#c82830';
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

/** Giro local del sprite que deja su frente arriba tras aplicar el giro del mundo. */
export function carScreenRotation(angle: number, facingOffset = 0): number {
  return -worldRotationForHeading(angle) + facingOffset;
}

/** Frente del sprite en coordenadas de pantalla (para tests). */
export function spriteFront(screenRotation: number): { x: number; y: number } {
  return { x: Math.sin(screenRotation), y: -Math.cos(screenRotation) };
}
