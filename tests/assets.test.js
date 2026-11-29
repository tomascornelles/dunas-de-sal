import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAssetSlots } from '../src/config.js';

function fakeCanvas() {
  const calls = [];
  const context = {
    imageSmoothingEnabled: true,
    drawImage(...args) { calls.push(args); },
    clearRect() {},
    fillRect() {},
  };
  return { width: 0, height: 0, calls, getContext: () => context };
}

globalThis.document = { createElement: (tag) => {
  if (tag !== 'canvas') throw new Error(`Tag inesperado: ${tag}`);
  return fakeCanvas();
} };
globalThis.URL = { createObjectURL: () => 'blob:fake' };
globalThis.Image = class {
  constructor() {
    this.onload = null;
    this.onerror = null;
    this.naturalWidth = 16;
    this.naturalHeight = 16;
  }

  set src(value) {
    this._src = value;
    queueMicrotask(() => this.onload?.());
  }
};

const assetsModule = await import('../src/assets.js');
const { loadAssets, applyOverrides, clearImageCache } = assetsModule;

test('loadAssets crea los cuatro atlas con las dimensiones correctas', async () => {
  const assets = await loadAssets([], 6);
  assert.deepEqual(
    [assets.vehicles.width, assets.vehicles.height],
    [128, 288],
  );
  assert.deepEqual([assets.terrain.width, assets.terrain.height], [128, 16]);
  assert.deepEqual([assets.objects.width, assets.objects.height], [128, 64]);
  assert.deepEqual([assets.ui.width, assets.ui.height], [64, 32]);
  assert.deepEqual([assets.props.width, assets.props.height], [96, 48]);
  assert.equal(assets.icon192Url, './assets/icons/icon-192.png');
});

test('applyOverrides dibuja un PNG subido en su celda', async () => {
  const assets = await loadAssets([], 6);
  assets.terrain.calls.length = 0;
  await applyOverrides(assets, [{ id: 'terrain-sandLight', blob: {} }]);
  const draw = assets.terrain.calls.find((args) => args.length === 9);
  assert.ok(draw, 'debe dibujar la imagen personalizada');
  assert.deepEqual(draw.slice(5), [0, 0, 16, 16]);
});

test('applyOverrides expande el atlas para vehículos creados', async () => {
  const slots = buildAssetSlots([{ id: 'custom-x', name: 'Coche X' }]);
  const assets = await loadAssets([], 6);
  await applyOverrides(assets, [{ id: 'vehicle-custom-x', blob: {} }], slots);
  assert.equal(assets.vehicles.height, 336);
  const draw = assets.vehicles.calls.find((args) => args.length === 9 && args[5] === 0 && args[6] === 288);
  assert.ok(draw, 'debe dibujar en la fila 6');
  assert.deepEqual(draw.slice(7), [128, 48]);
});

test('los iconos subidos sustituyen la URL por defecto', async () => {
  const assets = await loadAssets([], 6);
  await applyOverrides(assets, [{ id: 'icon-192', blob: {} }]);
  assert.equal(assets.icon192Url, 'blob:fake');
  assert.equal(assets.icon512Url, './assets/icons/icon-512.png');
});

test('clearImageCache permite volver a aplicar un asset', async () => {
  const assets = await loadAssets([], 6);
  await applyOverrides(assets, [{ id: 'terrain-dune', blob: {} }]);
  clearImageCache('terrain-dune');
  await applyOverrides(assets, [{ id: 'terrain-dune', blob: {} }]);
  assert.ok(assets.terrain.calls.length > 0);
  clearImageCache();
});
