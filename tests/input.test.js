import test from 'node:test';
import assert from 'node:assert/strict';

const listeners = {};
function fakeButton(action) {
  return {
    dataset: { action },
    handlers: {},
    addEventListener(type, handler) { this.handlers[type] = handler; },
    setPointerCapture() {},
  };
}

const buttons = ['throttle', 'brake', 'left', 'right'].map(fakeButton);
globalThis.window = {
  addEventListener(type, handler) {
    (listeners[type] ||= []).push(handler);
  },
};
globalThis.document = { querySelectorAll: () => buttons };

const { createInput } = await import('../src/input.js');

function emit(type, event) {
  for (const handler of listeners[type] || []) handler(event);
}

const keyEvent = (code) => ({ code, preventDefault() {} });
const pointerEvent = () => ({ pointerId: 1, preventDefault() {} });

test('teclas de movimiento se mapean a acciones', () => {
  const input = createInput();
  for (const code of ['ArrowUp', 'KeyW']) {
    emit('keydown', keyEvent(code));
    assert.equal(input.isDown('throttle'), true);
    emit('keyup', keyEvent(code));
    assert.equal(input.isDown('throttle'), false);
  }
  emit('keydown', keyEvent('ArrowDown'));
  assert.equal(input.isDown('brake'), true);
  emit('keydown', keyEvent('KeyA'));
  assert.equal(input.isDown('left'), true);
  emit('keydown', keyEvent('KeyD'));
  assert.equal(input.isDown('right'), true);
});

test('teclas no mapeadas no afectan al estado', () => {
  const input = createInput();
  emit('keydown', keyEvent('KeyP'));
  assert.equal(input.isDown('throttle'), false);
  assert.equal(input.isDown('brake'), false);
});

test('los botones táctiles responden a pointerdown/pointerup', () => {
  const input = createInput();
  const throttle = buttons.find((button) => button.dataset.action === 'throttle');
  throttle.handlers.pointerdown(pointerEvent());
  assert.equal(input.isDown('throttle'), true);
  throttle.handlers.pointerup(pointerEvent());
  assert.equal(input.isDown('throttle'), false);
});

test('perder el foco limpia todas las acciones', () => {
  const input = createInput();
  emit('keydown', keyEvent('ArrowUp'));
  emit('keydown', keyEvent('ArrowLeft'));
  emit('blur', {});
  assert.equal(input.isDown('throttle'), false);
  assert.equal(input.isDown('left'), false);
  input.clear();
  assert.equal(input.isDown('right'), false);
});
