import { ASSET_SLOTS } from './config.js';

const SHEETS = {
  vehicles: { src: './assets/sprites/vehicles.png', w: 128, h: 288 },
  terrain: { src: './assets/sprites/terrain.png', w: 384, h: 16 },
  objects: { src: './assets/sprites/objects.png', w: 128, h: 64 },
  ui: { src: './assets/sprites/ui.png', w: 64, h: 32 },
  props: { src: './assets/sprites/props.png', w: 64, h: 48 },
};

const base = {};
const imageCache = new Map();
let vehiclesHeight = 288;

function sheetDefinitions() {
  return {
    ...SHEETS,
    vehicles: { ...SHEETS.vehicles, h: vehiclesHeight },
  };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').imageSmoothingEnabled = false;
  return canvas;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

function imageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Imagen no válida'));
    img.src = url;
  });
}

async function cachedImage(record) {
  if (!imageCache.has(record.id)) {
    imageCache.set(record.id, await imageFromBlob(record.blob));
  }
  return imageCache.get(record.id);
}

export function clearImageCache(id) {
  if (id) imageCache.delete(id);
  else imageCache.clear();
}

export async function loadAssets(overrides = [], vehicleCount = 6, slots = ASSET_SLOTS) {
  vehiclesHeight = Math.max(288, vehicleCount * 48);
  for (const [name, definition] of Object.entries(sheetDefinitions())) {
    const img = await loadImage(definition.src);
    const canvas = makeCanvas(definition.w, definition.h);
    canvas.getContext('2d').drawImage(img, 0, 0);
    base[name] = canvas;
  }

  const assets = {};
  for (const [name, definition] of Object.entries(sheetDefinitions())) {
    assets[name] = makeCanvas(definition.w, definition.h);
  }
  await applyOverrides(assets, overrides, slots);
  return assets;
}

export async function applyOverrides(assets, overrides, slots = ASSET_SLOTS) {
  const vehicleRows = overrides
    .map((record) => slots.find((slot) => slot.id === record.id))
    .filter((slot) => slot?.sheet === 'vehicles');
  const requiredHeight = Math.max(288, ...vehicleRows.map((slot) => slot.y + slot.h));
  if (requiredHeight > vehiclesHeight) {
    vehiclesHeight = requiredHeight;
    for (const target of [assets, base]) {
      const previous = target.vehicles;
      const expanded = makeCanvas(128, vehiclesHeight);
      expanded.getContext('2d').drawImage(previous, 0, 0);
      target.vehicles = expanded;
    }
  }

  for (const [name, definition] of Object.entries(sheetDefinitions())) {
    const ctx = assets[name].getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, definition.w, definition.h);
    ctx.drawImage(base[name], 0, 0);
  }

  for (const record of overrides) {
    const slot = slots.find((item) => item.id === record.id);
    if (!slot || !SHEETS[slot.sheet]) continue;
    try {
      const img = await cachedImage(record);
      const ctx = assets[slot.sheet].getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(slot.x, slot.y, slot.w, slot.h);
      ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, slot.x, slot.y, slot.w, slot.h);
    } catch (error) {
      console.error(`No se pudo aplicar ${record.id}`, error);
    }
  }

  const icon192 = overrides.find((record) => record.id === 'icon-192');
  const icon512 = overrides.find((record) => record.id === 'icon-512');
  assets.icon192Url = icon192 ? URL.createObjectURL(icon192.blob) : './assets/icons/icon-192.png';
  assets.icon512Url = icon512 ? URL.createObjectURL(icon512.blob) : './assets/icons/icon-512.png';
}

export function getSlotCanvas(assets, slot) {
  const canvas = makeCanvas(slot.w, slot.h);
  if (!SHEETS[slot.sheet]) return canvas;
  canvas.getContext('2d').drawImage(assets[slot.sheet], slot.x, slot.y, slot.w, slot.h, 0, 0, slot.w, slot.h);
  return canvas;
}
