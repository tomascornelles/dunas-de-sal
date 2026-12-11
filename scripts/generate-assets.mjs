import { mkdirSync, writeFileSync } from 'node:fs';
import { createBuffer, writePNG } from './png.mjs';

const OUT = 'public/assets';
mkdirSync(`${OUT}/tiles`, { recursive: true });
mkdirSync(`${OUT}/props`, { recursive: true });
mkdirSync(`${OUT}/cars`, { recursive: true });

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SURFACES = {
  offroad: ['#b59262', '#bd9a6b', '#a9885c', '#c5a374', '#b08a5e', '#c09c6e', '#ad8a60', '#c7a578'],
  dirt: ['#855534', '#915d39', '#7a4e30', '#9b653e', '#805035', '#8d5b38', '#764b2e', '#a06a42'],
  rock: ['#7c7972', '#89867d', '#706d67', '#939086', '#807d76', '#8c8980', '#76736c', '#96938a'],
  sand: ['#d9b87c', '#e2c48b', '#cfab70', '#e8cb96', '#dcbc82', '#e5c690', '#d3b077', '#eacb93'],
  dune: ['#e3c489', '#ecd09b', '#d8b87e', '#f0d7a6', '#e6c88f', '#eed19e', '#dfc189', '#efd6a2'],
  ravine: ['#725d4c', '#7e6753', '#685446', '#8a7159', '#776050', '#836953', '#6d5848', '#8d745c'],
  wall: ['#49443e', '#555048', '#403b36', '#5d574e', '#4f4a43', '#57524a', '#453f39', '#5b564e'],
  unmarked: ['#c0a173', '#c9ab7e', '#b89769', '#d1b488', '#bd9e70', '#c8a97c', '#b59366', '#d3b78c'],
};

const CAR_FILES = ['audi-quattro.png', 'peugeot-205.png', 'pajero-evo.png', 'navara.png', 'touareg.png'];

const TW = 80, TH = 80;

function ellipse(buf, cx, cy, rx, ry, r, g, b, a) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) buf.blend(x, y, r, g, b, a);
    }
  }
}

function lineTo(buf, x0, y0, x1, y1, r, g, b, w = 1, a = 1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    for (let k = 0; k < w; k++) buf.blend(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + k, r, g, b, a);
  }
}

function poly(buf, points, r, g, b) {
  const minY = Math.min(...points.map((p) => p[1]));
  const maxY = Math.max(...points.map((p) => p[1]));
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) {
        xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
    }
    xs.sort((a, b2) => a - b2);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) buf.set(x, y, r, g, b);
    }
  }
}

function makeTile(name, variant, mask = 0) {
  const buf = createBuffer(TW, TH);
  const rng = rngFrom(name.length * 7919 + variant * 104729 + 13);
  const parse = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const all = SURFACES[name].map(parse);
  const avg = [0, 1, 2].map((i) => Math.round(all.reduce((s, c) => s + c[i], 0) / all.length));
  // Las variantes se acercan al color medio para que las losas no destaquen en cuadrícula.
  const rgb = [0, 1, 2].map((i) => Math.round(all[variant][i] * 0.15 + avg[i] * 0.85));
  const shade = (amount) => rgb.map((c) => Math.max(0, Math.min(255, Math.round(c * amount))));

  // Grano de la tesela: variación suave y discreta.
  for (let y = 0; y < TH; y++) {
    for (let x = 0; x < TW; x++) {
      const light = 1 + (rng() - 0.5) * 0.035;
      buf.set(x, y, ...shade(light));
    }
  }

  const dark = (x, y) => buf.blend(x, y, 35, 26, 18, 0.18);
  const light = (x, y) => buf.blend(x, y, 255, 238, 205, 0.14);

  if (name === 'sand' || name === 'dune') {
    const count = name === 'dune' ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const yy = 3 + i * 8 + rng() * 4;
      const amp = name === 'dune' ? 3.2 : 2.1;
      for (let x = 0; x < TW; x++) {
        const py = Math.round(yy + Math.sin(x / 18 + i * 1.7) * amp);
        dark(x, py);
        light(x, py - 2);
      }
    }
    for (let i = 0; i < 50; i++) (rng() > 0.5 ? light : dark)(rng() * TW, rng() * TH);
  } else if (name === 'rock' || name === 'ravine' || name === 'wall') {
    for (let i = 0; i < 5; i++) {
      const x0 = rng() * TW, y0 = rng() * TH;
      const len = 16 + rng() * 34;
      lineTo(buf, x0, y0, x0 + len, y0 + len * 0.24, 35, 26, 18, 1, 0.22);
      lineTo(buf, x0, y0 - 1, x0 + len, y0 + len * 0.24 - 1, 255, 238, 205, 1, 0.1);
    }
    for (let i = 0; i < 4; i++) {
      let x = 8 + rng() * 48, y = 8 + rng() * 48;
      for (let j = 0; j < 4; j++) {
        const nx = x + (rng() - 0.5) * 22, ny = y + (rng() - 0.5) * 16;
        lineTo(buf, x, y, nx, ny, 35, 26, 18, 1, 0.16);
        x = nx; y = ny;
      }
    }
  } else if (name === 'dirt') {
    // Dos rodadas longitudinales que se pierden entre variantes.
    for (const off of [17, 45]) {
      for (let x = 0; x < TW; x++) {
        const y = Math.round(off + Math.sin(x / 13) * 2 + (rng() - 0.5));
        dark(x, y); dark(x, y + 1);
        light(x, y - 2);
      }
    }
  } else {
    // Desierto y sin pista: grietas y matorral seco escaso.
    for (let i = 0; i < 3; i++) {
      let x = 6 + rng() * 50, y = 6 + rng() * 50;
      for (let j = 0; j < 4; j++) {
        const nx = x + (rng() - 0.5) * 22, ny = y + (rng() - 0.5) * 14;
        lineTo(buf, x, y, nx, ny, 92, 66, 40, 1, 0.15);
        x = nx; y = ny;
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = rng() * TW, y = rng() * TH;
      lineTo(buf, x, y, x + (rng() - 0.5) * 6, y - 2 - rng() * 4, 112, 96, 58, 1, 0.2);
    }
  }

  // Guijarros comunes.
  for (let i = 0; i < 10; i++) {
    const x = rng() * TW, y = rng() * TH;
    const r = 0.6 + rng() * 1.2;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        (rng() > 0.45 ? light : dark)(x + dx, y + dy);
      }
    }
  }

  // Recorte por lados: bit 1=N, 2=E, 4=S, 8=W. Los lados sin bit quedan opacos
  // hasta el borde, así dos piezas del mismo terreno encajan sin costura.
  const lo = 8, hi = TW - 9;
  const edgeNoise = (i, k) => 2.6 * Math.sin(i * 0.32 + k * 1.7) + 1.8 * Math.sin(i * 0.11 + k) + (rng() - 0.5) * 2.5;
  for (let y = 0; y < TH; y++) {
    for (let x = 0; x < TW; x++) {
      let d = 100;
      if (mask & 1) d = Math.min(d, y - lo + edgeNoise(x, 1));
      if (mask & 2) d = Math.min(d, hi - x + edgeNoise(y, 2));
      if (mask & 4) d = Math.min(d, hi - y + edgeNoise(x, 4));
      if (mask & 8) d = Math.min(d, x - lo + edgeNoise(y, 8));
      let alpha = mask === 0 ? 1 : Math.max(0, Math.min(1, (d + 2.5) / 6));
      if (alpha > 0 && alpha < 1) alpha = Math.round(alpha * 4) / 4;
      const [r, g, b] = buf.get(x, y);
      if (alpha > 0.05 && alpha < 0.85 && rng() < 0.4) {
        const green = rng() > 0.35;
        buf.set(x, y, green ? 106 : 120, green ? 118 : 94, green ? 62 : 54, Math.round(alpha * 255));
      } else {
        buf.set(x, y, r, g, b, Math.round(alpha * 255));
      }
    }
  }

  return buf;
}

const PROP_KINDS = ['boulder', 'rock', 'shrub', 'tuft', 'acacia', 'house', 'camel', 'person', 'post', 'flag'];
const PW = 64, PH = 64, C = 32;

function makeProp(kind, variant) {
  const buf = createBuffer(PW, PH);
  const rng = rngFrom(kind.length * 31337 + variant * 7717 + 91);
  ellipse(buf, C + 2, C + 3, kind === 'boulder' ? 22 : 13, kind === 'boulder' ? 17 : 10, 20, 14, 10, 0.35);

  if (kind === 'boulder' || kind === 'rock') {
    const n = kind === 'boulder' ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const size = kind === 'boulder' ? 13 + rng() * 9 : 5 + rng() * 6;
      const cx = C + (rng() - 0.5) * (kind === 'boulder' ? 20 : 34);
      const cy = C + (rng() - 0.5) * (kind === 'boulder' ? 18 : 30);
      const pts = [];
      for (let s = 0; s < 7; s++) {
        const a = (s / 7) * Math.PI * 2;
        const rr = size * (0.75 + rng() * 0.35);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      poly(buf, pts, 78, 74, 66);
      for (const p of pts.slice(0, 3)) lineTo(buf, cx - 2, cy - 2, p[0], p[1], 150, 144, 132, 1, 0.6);
      for (const p of pts.slice(3)) buf.blend(p[0], p[1], 40, 36, 32, 0.5);
    }
  } else if (kind === 'shrub' || kind === 'tuft') {
    const n = kind === 'shrub' ? 14 : 20;
    const col = kind === 'shrub' ? [88, 72, 42] : [150, 132, 74];
    ellipse(buf, C, C, kind === 'shrub' ? 13 : 9, kind === 'shrub' ? 12 : 8, ...col, 0.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.4;
      const len = (kind === 'shrub' ? 14 : 10) + rng() * 10;
      lineTo(buf, C, C, C + Math.cos(a) * len, C + Math.sin(a) * len, ...col, 1, 0.8);
    }
  } else if (kind === 'acacia') {
    // Copa redonda y sombra, vistas desde arriba.
    ellipse(buf, C + 4, C + 5, 20, 17, 48, 44, 30, 0.3);
    ellipse(buf, C, C, 19, 16, 86, 102, 52, 0.95);
    ellipse(buf, C - 3, C - 3, 11, 9, 118, 130, 68, 0.85);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      lineTo(buf, C, C, C + Math.cos(a) * 17, C + Math.sin(a) * 14, 62, 78, 42, 2, 0.55);
    }
  } else if (kind === 'house') {
    poly(buf, [[15, 15], [49, 15], [49, 49], [15, 49]], 194, 156, 106);
    poly(buf, [[18, 18], [46, 18], [46, 46], [18, 46]], 226, 196, 140);
    poly(buf, [[18, 18], [46, 18], [46, 22], [18, 22]], 238, 212, 158);
    poly(buf, [[27, 39], [37, 39], [37, 49], [27, 49]], 74, 52, 36);
    buf.blend(41, 25, 60, 90, 110, 0.9);
    buf.blend(42, 26, 60, 90, 110, 0.9);
  } else if (kind === 'camel') {
    ellipse(buf, C, C, 12, 6, 162, 130, 82, 1);
    ellipse(buf, C - 4, C - 2, 4, 4, 176, 142, 92, 1);
    ellipse(buf, C + 4, C - 2, 4, 4, 176, 142, 92, 1);
    ellipse(buf, C + 12, C, 4, 3, 170, 138, 88, 1);
    for (const lx of [C - 8, C - 3, C + 3, C + 8]) ellipse(buf, lx, C + 6, 1.6, 1.6, 140, 112, 72, 1);
  } else if (kind === 'person') {
    ellipse(buf, C, C + 2, 4, 3, 70, 72, 90, 0.85);
    ellipse(buf, C, C - 2, 3, 3, 224, 188, 152, 1);
    ellipse(buf, C - 4, C + 1, 2, 2, 236, 228, 206, 0.9);
    ellipse(buf, C + 4, C + 1, 2, 2, 236, 228, 206, 0.9);
  } else if (kind === 'post') {
    ellipse(buf, C, C, 5, 5, 84, 62, 40, 1);
    ellipse(buf, C, C, 3, 3, 226, 106, 48, 1);
    ellipse(buf, C - 1, C - 1, 1, 1, 245, 230, 190, 1);
  } else if (kind === 'flag') {
    ellipse(buf, C, C, 6, 5, 60, 48, 36, 0.7);
    ellipse(buf, C, C, 3, 3, 84, 66, 44, 1);
    poly(buf, [[C + 1, C - 2], [C + 15, C + 1], [C + 1, C + 4]], 226, 96, 46);
  }
  return buf;
}

const manifest = {
  tiles: {}, props: {}, cars: CAR_FILES,
  tileSize: [TW, TH], propSize: [PW, PH], carSize: [36, 36],
  view: 'top-down',
};

// Un atlas por terreno: 4 variantes × 16 máscaras en una sola imagen.
// Antes se servían cientos de PNG sueltos y la PWA los precacheaba todos.
const ATLAS_VARIANTS = 4;
const ATLAS_MASKS = 16;
manifest.tileAtlas = [ATLAS_VARIANTS, ATLAS_MASKS];

function blit(dst, src, dx, dy) {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const [r, g, b, a] = src.get(x, y);
      dst.blend(dx + x, dy + y, r, g, b, a / 255);
    }
  }
}

for (const name of Object.keys(SURFACES)) {
  manifest.tiles[name] = ATLAS_VARIANTS * ATLAS_MASKS;
  const atlas = createBuffer(TW * ATLAS_VARIANTS, TH * ATLAS_MASKS);
  for (let mask = 0; mask < ATLAS_MASKS; mask++) {
    for (let v = 0; v < ATLAS_VARIANTS; v++) {
      blit(atlas, makeTile(name, v, mask), v * TW, mask * TH);
    }
  }
  writePNG(`${OUT}/tiles/${name}-atlas.png`, atlas);
}
for (const kind of PROP_KINDS) {
  manifest.props[kind] = 3;
  for (let v = 0; v < 3; v++) writePNG(`${OUT}/props/${kind}-${v}.png`, makeProp(kind, v));
}
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2));

const tileCount = Object.values(manifest.tiles).reduce((a, b) => a + b, 0);
const propCount = Object.values(manifest.props).reduce((a, b) => a + b, 0);
console.log(`Assets: ${tileCount} teselas, ${propCount} decoraciones, ${CAR_FILES.length} coches (vista superior)`);
