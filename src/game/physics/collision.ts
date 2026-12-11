import { tileAt } from '../stage/generator';
import { SURFACE, type CarState, type StageData } from '../types';

/**
 * Máscara de píxeles opacos del sprite del coche. 1 px = 1 unidad del mundo,
 * así que las muestras están en coordenadas del mundo relativas al centro.
 */
export interface CarMask {
  width: number;
  height: number;
  samples: { x: number; y: number }[];
  rotated: boolean;
}

export interface Hit {
  nx: number;
  ny: number;
  depth: number;
}

/** El sprite tiene sombra y píxeles de borde que no deben chocar. */
export const COLLISION_SCALE = 0.72;

/** Mismas muestras que usa el renderizador: giro del sprite + posible giro de 90°. */
export function carWorldSamples(car: Pick<CarState, 'x' | 'y' | 'angle'>, mask: CarMask): { x: number; y: number }[] {
  const theta = car.angle + Math.PI / 2 + (mask.rotated ? -Math.PI / 2 : 0);
  const co = Math.cos(theta) * COLLISION_SCALE;
  const si = Math.sin(theta) * COLLISION_SCALE;
  return mask.samples.map((s) => ({
    x: car.x + s.x * co - s.y * si,
    y: car.y + s.x * si + s.y * co,
  }));
}

export function touchesWall(stage: StageData, car: Pick<CarState, 'x' | 'y' | 'angle'>, mask: CarMask): boolean {
  for (const p of carWorldSamples(car, mask)) {
    if (tileAt(stage, p.x, p.y) === SURFACE.WALL) return true;
  }
  return false;
}

/** Colisión con un obstáculo circular usando solo los píxeles opacos del coche. */
export function obstacleHit(
  car: Pick<CarState, 'x' | 'y' | 'angle'>,
  mask: CarMask,
  obstacle: { x: number; y: number; r: number },
): Hit | null {
  let best: Hit | null = null;
  for (const p of carWorldSamples(car, mask)) {
    const dx = p.x - obstacle.x;
    const dy = p.y - obstacle.y;
    const d = Math.hypot(dx, dy);
    if (d >= obstacle.r) continue;
    const depth = obstacle.r - d;
    if (!best || depth > best.depth) {
      best = { nx: d > 0.001 ? dx / d : 1, ny: d > 0.001 ? dy / d : 0, depth };
    }
  }
  return best;
}
