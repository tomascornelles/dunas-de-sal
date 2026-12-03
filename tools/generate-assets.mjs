// Genera todos los PNG del juego sin dependencias externas.
// Uso: npm run assets
import zlib from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE } from '../src/palette.js';
import {
  CHAR_TO_COLOR, TERRAIN, TERRAIN_ORDER, OBJECTS, OBJECT_ORDER,
  UI_ICONS, UI_ORDER, APP_ICON_RECTS,
  PROPS, PROP_ORDER, VILLAGE_RECTS, VILLAGE_ORDER, ROAD_TILES,
  LARGE_OBSTACLE_RECTS, LARGE_OBSTACLE_ORDER,
} from './pixels.js';
import {
  PROP_CELL_W, PROP_CELL_H, PROP_COLS, ROAD_TILE_BASE,
  VILLAGE_CELL, LARGE_OBSTACLE_CELL, UI_CELL, UI_COLS,
} from '../src/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPRITES = path.join(ROOT, 'assets', 'sprites');
const ICONS = path.join(ROOT, 'assets', 'icons');

const RGBA = Object.fromEntries(
  Object.entries(PALETTE).map(([name, hex]) => {
    const value = Number.parseInt(hex.slice(1), 16);
    return [name, [(value >> 16) & 255, (value >> 8) & 255, value & 255, 255]];
  }),
);

const canvas = (w, h) => Buffer.alloc(w * h * 4);

function colorFor(char) {
  const name = CHAR_TO_COLOR[char];
  if (!name) throw new Error(`Color desconocido '${char}'`);
  return RGBA[name];
}

function putPixel(buf, w, h, x, y, color) {
  if (x < 0 || x >= w || y < 0 || y >= h || color[3] === 0) return;
  const i = (y * w + x) * 4;
  buf[i] = color[0];
  buf[i + 1] = color[1];
  buf[i + 2] = color[2];
  buf[i + 3] = color[3];
}

function fillRect(buf, w, h, x, y, rw, rh, color) {
  for (let dy = y; dy < y + rh; dy += 1) {
    for (let dx = x; dx < x + rw; dx += 1) putPixel(buf, w, h, dx, dy, color);
  }
}

function drawGrid(buf, w, h, rows, ox, oy, label) {
  if (rows.length !== 16 || rows.some((row) => row.length !== 16)) {
    throw new Error(`Matriz invalida en ${label}: esperado 16x16`);
  }
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const name = CHAR_TO_COLOR[char];
      if (name === undefined) throw new Error(`Caracter desconocido '${char}' en ${label}`);
      if (name) putPixel(buf, w, h, ox + x, oy + y, RGBA[name]);
    });
  });
}

function blit(dst, dw, src, sw, sh, ox, oy) {
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const si = (y * sw + x) * 4;
      if (src[si + 3] === 0) continue;
      const di = ((oy + y) * dw + ox + x) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = src[si + 3];
    }
  }
}

function scaleNearest(src, sw, sh, dw, dh) {
  const out = canvas(dw, dh);
  for (let y = 0; y < dh; y += 1) {
    for (let x = 0; x < dw; x += 1) {
      const sx = Math.floor((x + 0.5) * sw / dw);
      const sy = Math.floor((y + 0.5) * sh / dh);
      const si = (sy * sw + sx) * 4;
      const di = (y * dw + x) * 4;
      out[di] = src[si];
      out[di + 1] = src[si + 1];
      out[di + 2] = src[si + 2];
      out[di + 3] = src[si + 3];
    }
  }
  return out;
}

// Rota por multiplos de 45 grados con muestreo mas cercano y ajusta al frame.
function rotateFit(src, sw, sh, angleDeg, dw, dh) {
  const size = 48;
  const scratch = canvas(size, size);
  const centerS = (size - 1) / 2;
  const centerSrc = [(sw - 1) / 2, (sh - 1) / 2];
  const radians = -angleDeg * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  for (let dy = 0; dy < size; dy += 1) {
    for (let dx = 0; dx < size; dx += 1) {
      const x = dx - centerS;
      const y = dy - centerS;
      const sx = Math.round(cos * x - sin * y + centerSrc[0]);
      const sy = Math.round(sin * x + cos * y + centerSrc[1]);
      if (sx < 0 || sx >= sw || sy < 0 || sy >= sh) continue;
      const si = (sy * sw + sx) * 4;
      if (src[si + 3] === 0) continue;
      const di = (dy * size + dx) * 4;
      scratch[di] = src[si];
      scratch[di + 1] = src[si + 1];
      scratch[di + 2] = src[si + 2];
      scratch[di + 3] = src[si + 3];
    }
  }

  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (scratch[(y * size + x) * 4 + 3] === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  const out = canvas(dw, dh);
  if (maxX < 0) return out;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const scale = Math.min(1, dw / bw, dh / bh);
  const ow = Math.max(1, Math.round(bw * scale));
  const oh = Math.max(1, Math.round(bh * scale));
  const ox = Math.floor((dw - ow) / 2);
  const oy = Math.floor((dh - oh) / 2);

  for (let y = 0; y < oh; y += 1) {
    for (let x = 0; x < ow; x += 1) {
      const sx = minX + Math.floor((x + 0.5) * bw / ow);
      const sy = minY + Math.floor((y + 0.5) * bh / oh);
      const si = (sy * size + sx) * 4;
      const di = ((oy + y) * dw + ox + x) * 4;
      out[di] = scratch[si];
      out[di + 1] = scratch[si + 1];
      out[di + 2] = scratch[si + 2];
      out[di + 3] = scratch[si + 3];
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([length, name, data, crc]);
}

function encodePNG(w, h, buf) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // profundidad
  ihdr[9] = 6;  // RGBA
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y += 1) {
    buf.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const FORCE = process.argv.includes('--force');
const ONLY = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7) ?? null;

function savePNG(file, w, h, buf) {
  if (ONLY && path.basename(file) !== ONLY) return;
  const data = encodePNG(w, h, buf);
  if (existsSync(file) && !FORCE && !readFileSync(file).equals(data)) {
    console.log(`OMITIDO (modificado a mano): ${path.relative(ROOT, file)}`);
    return;
  }
  writeFileSync(file, data);
  console.log(`${path.relative(ROOT, file)}  ${w}x${h}`);
}

function generateTerrain() {
  const width = (TERRAIN_ORDER.length + ROAD_TILES.length) * 16;
  const buf = canvas(width, 16);
  TERRAIN_ORDER.forEach((id, i) => drawGrid(buf, width, 16, TERRAIN[id], i * 16, 0, `terrain.${id}`));
  ROAD_TILES.forEach((tile, i) => {
    drawGrid(buf, width, 16, tile, (ROAD_TILE_BASE + i) * 16, 0, `road.${i}`);
  });
  savePNG(path.join(SPRITES, 'terrain.png'), width, 16, buf);
}

function generateObjects() {
  const buf = canvas(128, 64);
  OBJECT_ORDER.forEach((id, i) => {
    const cell = canvas(16, 16);
    drawGrid(cell, 16, 16, OBJECTS[id], 0, 0, `objects.${id}`);
    blit(buf, 128, scaleNearest(cell, 16, 16, 32, 32), 32, 32, (i % 4) * 32, Math.floor(i / 4) * 32);
  });
  savePNG(path.join(SPRITES, 'objects.png'), 128, 64, buf);
}

function generateUI() {
  const width = UI_COLS * UI_CELL;
  const height = Math.ceil(UI_ORDER.length / UI_COLS) * UI_CELL;
  const buf = canvas(width, height);
  UI_ORDER.forEach((id, i) => {
    drawGrid(buf, width, height, UI_ICONS[id],
      (i % UI_COLS) * UI_CELL, Math.floor(i / UI_COLS) * UI_CELL, `ui.${id}`);
  });
  savePNG(path.join(SPRITES, 'ui.png'), width, height, buf);
}

function generateProps() {
  const w = PROP_COLS * PROP_CELL_W;
  const h = PROP_CELL_H;
  const buf = canvas(w, h);
  PROP_ORDER.forEach((id, i) => {
    const ox = i * PROP_CELL_W;
    for (const [color, x, y, rw, rh] of PROPS[id]) {
      fillRect(buf, w, h, ox + x, y, rw, rh, colorFor(color));
    }
  });
  savePNG(path.join(SPRITES, 'props.png'), w, h, buf);
}

function generateVillages() {
  const width = VILLAGE_ORDER.length * VILLAGE_CELL;
  const buf = canvas(width, VILLAGE_CELL);
  VILLAGE_RECTS.forEach((rects, index) => {
    for (const [color, x, y, rw, rh] of rects) {
      fillRect(buf, width, VILLAGE_CELL, index * VILLAGE_CELL + x, y, rw, rh, colorFor(color));
    }
  });
  savePNG(path.join(SPRITES, 'villages.png'), width, VILLAGE_CELL, buf);
}

function generateLargeObstacles() {
  const width = LARGE_OBSTACLE_ORDER.length * LARGE_OBSTACLE_CELL;
  const buf = canvas(width, LARGE_OBSTACLE_CELL);
  LARGE_OBSTACLE_RECTS.forEach((rects, index) => {
    for (const [color, x, y, rw, rh] of rects) {
      fillRect(buf, width, LARGE_OBSTACLE_CELL,
        index * LARGE_OBSTACLE_CELL + x, y, rw, rh, colorFor(color));
    }
  });
  savePNG(path.join(SPRITES, 'large-obstacles.png'), width, LARGE_OBSTACLE_CELL, buf);
}

function generateIcons() {
  const buf = canvas(32, 32);
  for (const [color, x, y, w, h] of APP_ICON_RECTS) fillRect(buf, 32, 32, x, y, w, h, colorFor(color));
  savePNG(path.join(ICONS, 'icon-192.png'), 192, 192, scaleNearest(buf, 32, 32, 192, 192));
  savePNG(path.join(ICONS, 'icon-512.png'), 512, 512, scaleNearest(buf, 32, 32, 512, 512));
}

mkdirSync(SPRITES, { recursive: true });
mkdirSync(ICONS, { recursive: true });
generateTerrain();
generateObjects();
generateUI();
generateProps();
generateVillages();
generateLargeObstacles();
generateIcons();
