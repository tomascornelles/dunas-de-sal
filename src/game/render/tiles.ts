import { mulberry32 } from '../../core/rng';
import { SURFACE, type SurfaceCode } from '../types';
import { SURFACE_PROPS } from '../stage/surfaces';

/** Parches de terreno de 80×80 con 8 px de margen orgánico sobre una losa de 64. */
const SIZE = 80;
export const TILE_SPRITE_SIZE = SIZE;

function shade(color: string, amount: number): string {
  const m = color.match(/(\d+),\s*(\d+),\s*(\d+)/);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + amount))));
  if (!m) return color;
  return `rgb(${c(Number(m[1]))},${c(Number(m[2]))},${c(Number(m[3]))})`;
}

function makeTile(code: SurfaceCode, variant: number, mask = 0): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const colors = SURFACE_PROPS[code].colors;
  const rgb = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const avg = [0, 1, 2].map((i) => Math.round(colors.reduce((s, c) => s + rgb(c)[i], 0) / colors.length));
  const own = rgb(colors[variant]);
  const mixed = `rgb(${avg.map((v, i) => Math.round(v * 0.85 + own[i] * 0.15)).join(',')})`;
  const rng = mulberry32(code * 977 + variant * 131 + 17);

  ctx.fillStyle = mixed;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Grano fino para romper el color plano de cada tesela.
  for (let i = 0; i < 100; i++) {
    ctx.fillStyle = rng() > 0.5 ? shade(mixed, 0.03) : shade(mixed, -0.04);
    ctx.fillRect(rng() * SIZE, rng() * SIZE, 1 + rng() * 2, 1);
  }

  if (code === SURFACE.SAND || code === SURFACE.DUNE) {
    ctx.strokeStyle = 'rgba(120,86,42,0.12)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const yy = 4 + i * 9 + rng() * 4;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(20, yy - 5, 44, yy + 6, SIZE, yy - 2);
      ctx.stroke();
    }
  } else if (code === SURFACE.ROCK || code === SURFACE.WALL || code === SURFACE.RAVINE) {
    ctx.strokeStyle = 'rgba(30,26,22,0.16)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const sx = rng() * SIZE;
      const sy = rng() * SIZE;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + rng() * 22 - 11, sy + rng() * 12 - 6);
      ctx.lineTo(sx + rng() * 30 - 15, sy + rng() * 18 - 9);
      ctx.stroke();
    }
  } else if (code === SURFACE.DIRT) {
    // Rodadas de tierra a lo largo de la tesela.
    ctx.strokeStyle = 'rgba(60,38,24,0.15)';
    ctx.lineWidth = 3;
    for (const off of [18, 46]) {
      ctx.beginPath();
      ctx.moveTo(0, off);
      ctx.bezierCurveTo(20, off + 4, 44, off - 4, SIZE, off + 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(40,50,28,0.10)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc(rng() * SIZE, rng() * SIZE, 1 + rng() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Guijarros comunes.
  ctx.fillStyle = 'rgba(255,238,205,0.12)';
  for (let i = 0; i < 8; i++) {
    const x = rng() * SIZE;
    const y = rng() * SIZE;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rng() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recorte por lados: solo los lados que cambian de terreno llevan orla vegetal.
  const img = ctx.getImageData(0, 0, SIZE, SIZE);
  const lo = 8, hi = SIZE - 9;
  const noise = (i: number, k: number) => 2.6 * Math.sin(i * 0.32 + k * 1.7) + 1.8 * Math.sin(i * 0.11 + k) + (rng() - 0.5) * 2.5;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let d = 100;
      if (mask & 1) d = Math.min(d, y - lo + noise(x, 1));
      if (mask & 2) d = Math.min(d, hi - x + noise(y, 2));
      if (mask & 4) d = Math.min(d, hi - y + noise(x, 4));
      if (mask & 8) d = Math.min(d, x - lo + noise(y, 8));
      let alpha = mask === 0 ? 1 : Math.max(0, Math.min(1, (d + 2.5) / 6));
      if (alpha > 0 && alpha < 1) alpha = Math.round(alpha * 4) / 4;
      const i = (y * SIZE + x) * 4;
      img.data[i + 3] = Math.round(alpha * 255);
      if (alpha > 0.05 && alpha < 0.85 && rng() < 0.4) {
        const green = rng() > 0.35;
        img.data[i] = green ? 106 : 120;
        img.data[i + 1] = green ? 118 : 94;
        img.data[i + 2] = green ? 62 : 54;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** 4 variantes × 16 combinaciones de bordes (N=1, E=2, S=4, W=8). */
export type TileSprites = Record<SurfaceCode, HTMLCanvasElement[]>;

export function createTileSprites(): TileSprites {
  const codes: SurfaceCode[] = [
    SURFACE.OFFROAD, SURFACE.DIRT, SURFACE.ROCK, SURFACE.SAND,
    SURFACE.DUNE, SURFACE.RAVINE, SURFACE.WALL, SURFACE.UNMARKED,
  ];
  const out = {} as TileSprites;
  for (const code of codes) {
    const list: HTMLCanvasElement[] = [];
    for (let mask = 0; mask < 16; mask++) {
      for (let v = 0; v < 4; v++) list[mask * 4 + v] = makeTile(code, v, mask);
    }
    out[code] = list;
  }
  return out;
}
