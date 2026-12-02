import { carIdFromName } from './config.js';

const SHEETS = {
  terrain: './assets/sprites/terrain.png',
  objects: './assets/sprites/objects.png',
  ui: './assets/sprites/ui.png',
  props: './assets/sprites/props.png',
  villages: './assets/sprites/villages.png',
  largeObstacles: './assets/sprites/large-obstacles.png',
};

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
    img.onerror = () => reject(new Error('Imagen de coche no válida'));
    img.src = url;
  });
}

export async function loadAssets() {
  const entries = await Promise.all(
    Object.entries(SHEETS).map(async ([name, src]) => [name, await loadImage(src)]),
  );
  return Object.fromEntries(entries);
}

export async function loadFolderCars() {
  const response = await fetch('./assets/vehicles/manifest.json');
  const manifest = response.ok ? await response.json() : [];
  const cars = manifest.map((item) => ({
    id: carIdFromName(item.name),
    name: item.name,
    file: item.file,
    folder: true,
  }));
  const images = {};
  await Promise.all(cars.map(async (car) => {
    images[car.id] = await loadImage(`./assets/vehicles/${car.file}`);
  }));
  return { cars, images };
}

export async function loadCarImages(records) {
  const cars = {};
  for (const record of records) {
    if (!record.id.startsWith('car-')) continue;
    try {
      cars[record.id.slice(4)] = await imageFromBlob(record.blob);
    } catch (error) {
      console.error(`No se pudo cargar ${record.id}`, error);
    }
  }
  return cars;
}
