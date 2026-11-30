import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const listeners = {};
globalThis.window = {
  addEventListener(type, handler) {
    (listeners[type] ||= []).push(handler);
  },
};

const buttons = ['left', 'right', 'brake'].map((action) => ({
  dataset: { action },
  handlers: {},
  addEventListener(type, handler) { this.handlers[type] = handler; },
  setPointerCapture() {},
}));
globalThis.document = { querySelectorAll: () => buttons };

const { createInput } = await import('../src/input.js');
const input = createInput({});
beforeEach(() => input.clear());

function emit(type, event) {
  for (const handler of listeners[type] || []) handler(event);
}

const keyEvent = (code) => ({ code, preventDefault() {} });
const pointer = (button, type) => button.handlers[type]({ pointerId: 1, preventDefault() {} });
const buttonFor = (action) => buttons.find((button) => button.dataset.action === action);

test('la aceleración es automática', () => {
  assert.equal(input.isDown('throttle'), true);
});

test('el teclado controla giro y freno', () => {
  emit('keydown', keyEvent('ArrowLeft'));
  assert.ok(input.axis('steer') < 0);
  emit('keyup', keyEvent('ArrowLeft'));

  emit('keydown', keyEvent('ArrowRight'));
  assert.ok(input.axis('steer') > 0);
  emit('keyup', keyEvent('ArrowRight'));

  emit('keydown', keyEvent('ArrowDown'));
  assert.equal(input.isDown('brake'), true);
  emit('keyup', keyEvent('ArrowDown'));
  assert.equal(input.isDown('brake'), false);
});

test('botones táctiles: izquierda gira a la izquierda, derecha a la derecha', () => {
  pointer(buttonFor('left'), 'pointerdown');
  assert.ok(input.axis('steer') < 0);
  pointer(buttonFor('left'), 'pointerup');
  assert.equal(input.axis('steer'), 0);

  pointer(buttonFor('right'), 'pointerdown');
  assert.ok(input.axis('steer') > 0);
  pointer(buttonFor('right'), 'pointerup');
});

test('el botón central frena', () => {
  pointer(buttonFor('brake'), 'pointerdown');
  assert.equal(input.isDown('brake'), true);
  pointer(buttonFor('brake'), 'pointerup');
  assert.equal(input.isDown('brake'), false);
});

test('la inversión se aplica al teclado pero no a los botones', () => {
  assert.equal(input.isInverted(), false);
  input.setInverted(true);
  emit('keydown', keyEvent('ArrowRight'));
  assert.ok(input.axis('steer') < 0);
  emit('keyup', keyEvent('ArrowRight'));

  pointer(buttonFor('right'), 'pointerdown');
  assert.ok(input.axis('steer') > 0);
  pointer(buttonFor('right'), 'pointerup');
  input.setInverted(false);
});

test('perder el foco limpia teclado y botones', () => {
  emit('keydown', keyEvent('ArrowRight'));
  pointer(buttonFor('left'), 'pointerdown');
  emit('blur', {});
  assert.equal(input.axis('steer'), 0);
  assert.equal(input.isDown('brake'), false);
});
