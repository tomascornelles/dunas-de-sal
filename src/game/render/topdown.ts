/** Proyección ortográfica desde arriba: el eje X del mundo es la pantalla X y el Y es la Y. */
export const VIEW_SCALE = 1.25;

export interface Camera {
  x: number;
  y: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/** se ignora la altura: en vista superior solo importa la posición sobre el suelo. */
export function project(wx: number, wy: number, cam: Camera, cx: number, cy: number): ScreenPoint {
  return {
    x: cx + (wx - cam.x) * VIEW_SCALE,
    y: cy + (wy - cam.y) * VIEW_SCALE,
  };
}

export function unproject(sx: number, sy: number, cam: Camera, cx: number, cy: number): { x: number; y: number } {
  return {
    x: cam.x + (sx - cx) / VIEW_SCALE,
    y: cam.y + (sy - cy) / VIEW_SCALE,
  };
}

/** El sprite mira hacia arriba (−Y de pantalla); se gira para alinearlo con el rumbo del mundo. */
export function spriteRotationForHeading(angle: number): number {
  return angle + Math.PI / 2;
}

/** Giro global del mundo para que el rumbo del coche quede arriba en pantalla. */
export function worldRotationForHeading(angle: number, invert = false): number {
  return spriteRotationForHeading(angle) * (invert ? 1 : -1);
}
