import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { innerWidth: 1920, innerHeight: 1080, addEventListener() {} };

const { resizeViewport, viewport } = await import('../src/viewport.js');

function fakeCanvas() {
  const context = { imageSmoothingEnabled: true };
  return { style: {}, width: 0, height: 0, getContext: () => context, context };
}

test('la resolución interna se calcula según la escala', () => {
  const canvas = fakeCanvas();
  resizeViewport(canvas, 3);
  assert.equal(viewport.width, 640);
  assert.equal(viewport.height, 360);
  assert.equal(canvas.width, 640);
  assert.equal(canvas.height, 360);
  assert.equal(canvas.style.width, '1920px');
  assert.equal(canvas.style.height, '1080px');
  assert.equal(canvas.context.imageSmoothingEnabled, false);
});

test('las escalas 1x y 4x ajustan la resolución y desactivan el suavizado', () => {
  const canvas = fakeCanvas();
  resizeViewport(canvas, 1);
  assert.deepEqual([viewport.width, viewport.height], [1920, 1080]);

  resizeViewport(canvas, 4);
  assert.deepEqual([viewport.width, viewport.height], [480, 270]);
  assert.equal(canvas.context.imageSmoothingEnabled, false);
});

test('ventanas pequeñas nunca dan resolución cero', () => {
  globalThis.window.innerWidth = 10;
  globalThis.window.innerHeight = 10;
  const canvas = fakeCanvas();
  resizeViewport(canvas, 4);
  assert.ok(viewport.width >= 1 && viewport.height >= 1);
});
