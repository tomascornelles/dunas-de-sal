import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.URL = { createObjectURL: () => 'blob:fake' };
globalThis.Image = class {
  constructor() {
    this.onload = null;
    this.onerror = null;
    this.naturalWidth = 36;
    this.naturalHeight = 36;
  }

  set src(value) {
    this._src = value;
    queueMicrotask(() => this.onload?.());
  }
};

const { loadAssets, loadCarImages, loadFolderCars } = await import('../src/assets.js');

test('loadAssets carga los atlas del juego', async () => {
  const assets = await loadAssets();
  assert.deepEqual(
    Object.keys(assets).sort(),
    ['largeObstacles', 'objects', 'props', 'terrain', 'ui', 'villages'],
  );
  assert.equal(assets.terrain._src, './assets/sprites/terrain.png');
});

test('loadCarImages decodifica solo las imágenes de coches', async () => {
  const cars = await loadCarImages([
    { id: 'car-audi-quattro-s1', blob: {} },
    { id: 'vehicle-rover', blob: {} },
  ]);
  assert.deepEqual(Object.keys(cars), ['audi-quattro-s1']);
  assert.equal(cars['audi-quattro-s1']._src, 'blob:fake');
});

test('loadFolderCars usa el manifiesto y el nombre de archivo sin extensión', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [{ file: 'AUDI Quattro S1.png', name: 'AUDI Quattro S1' }],
  });
  const { cars, images } = await loadFolderCars();
  assert.deepEqual(cars, [{
    id: 'audi-quattro-s1', name: 'AUDI Quattro S1', file: 'AUDI Quattro S1.png', folder: true,
  }]);
  assert.ok(images['audi-quattro-s1']);
  assert.equal(images['audi-quattro-s1']._src, './assets/vehicles/AUDI Quattro S1.png');
});

test('loadCarImages ignora imágenes corruptas', async () => {
  globalThis.Image = class {
    constructor() {
      this.onload = null;
      this.onerror = null;
    }

    set src(value) {
      this._src = value;
      queueMicrotask(() => this.onerror?.());
    }
  };
  const cars = await loadCarImages([{ id: 'car-nissan-navara', blob: {} }]);
  assert.deepEqual(cars, {});
});
