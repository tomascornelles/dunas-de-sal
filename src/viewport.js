import { DEFAULT_SCALE } from './config.js';

// La resolución interna se adapta a la ventana: más píxeles visibles, sin estirar.
export const viewport = {
  width: 320,
  height: 180,
  scale: DEFAULT_SCALE,
};

export function resizeViewport(canvas, scale = viewport.scale) {
  viewport.scale = scale;
  viewport.width = Math.max(1, Math.floor(window.innerWidth / scale));
  viewport.height = Math.max(1, Math.floor(window.innerHeight / scale));

  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return viewport;
}
