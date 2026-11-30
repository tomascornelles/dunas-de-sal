import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const listeners = {};
globalThis.window = {
  addEventListener(type, handler) {
    (listeners[type] ||= []).push(handler);
  },
};

const canvas = {
  handlers: {},
  addEventListener(type, handler) { this.handlers[type] = handler; },
  setPointerCapture() {},
};

const { createInput } = await import('../src/input.js');
const input = createInput(canvas);
beforeEach(() => input.clear());

function emit(type, event) {
  for (const handler of listeners[type] || []) handler(event);
}

const keyEvent = (code) => ({ code, preventDefault() {} });
const pointerEvent = (id, x, y) => ({
  pointerId: id, clientX: x, clientY: y, preventDefault() {},
});
const pointer = (type, id, x = 100, y = 100) => canvas.handlers[type](pointerEvent(id, x, y));

test('teclas de movimiento se mapean a acciones', () => {
  for (const code of ['ArrowUp', 'KeyW']) {
    emit('keydown', keyEvent(code));
    assert.equal(input.isDown('throttle'), true);
    emit('keyup', keyEvent(code));
    assert.equal(input.isDown('throttle'), false);
  }
  emit('keydown', keyEvent('ArrowDown'));
  assert.equal(input.isDown('brake'), true);
  emit('keyup', keyEvent('ArrowDown'));
  emit('keydown', keyEvent('KeyA'));
  assert.equal(input.isDown('left'), true);
  emit('keydown', keyEvent('KeyD'));
  assert.equal(input.isDown('right'), true);
  input.clear();
});

test('teclas no mapeadas no afectan al estado', () => {
  emit('keydown', keyEvent('KeyP'));
  assert.equal(input.isDown('throttle'), false);
  assert.equal(input.isDown('brake'), false);
});

test('tocar con un dedo acelera', () => {
  pointer('pointerdown', 1);
  assert.equal(input.isDown('throttle'), true);
  pointer('pointerup', 1);
  assert.equal(input.isDown('throttle'), false);
});

test('el gesto de giro está invertido y es analógico', () => {
  pointer('pointerdown', 2);
  pointer('pointermove', 2, 140, 100);
  assert.equal(input.isDown('right'), true);
  assert.equal(input.isDown('left'), false);
  assert.ok(input.axis('steer') < 0);

  pointer('pointermove', 2, 60, 100);
  assert.equal(input.isDown('left'), true);
  assert.equal(input.isDown('right'), false);
  assert.ok(input.axis('steer') > 0);

  pointer('pointermove', 2, 100, 100);
  assert.equal(input.axis('steer'), 0);
  pointer('pointerup', 2);
});

test('un deslizamiento corto gira poco y uno largo gira más', () => {
  pointer('pointerdown', 7);
  pointer('pointermove', 7, 115, 100);
  const small = Math.abs(input.axis('steer'));
  pointer('pointermove', 7, 10, 100);
  const large = Math.abs(input.axis('steer'));
  assert.ok(small > 0 && small < 0.2);
  assert.ok(large > small * 4);
  pointer('pointerup', 7);
});

test('el eje combina teclado y gesto sin salir de [-1,1]', () => {
  emit('keydown', keyEvent('ArrowRight'));
  assert.equal(input.axis('steer'), 1);
  pointer('pointerdown', 6);
  pointer('pointermove', 6, 170, 100);
  assert.ok(input.axis('steer') <= 1);
  pointer('pointerup', 6);
  emit('keyup', keyEvent('ArrowRight'));
});

test('dos dedos frenan y dejan de acelerar', () => {
  pointer('pointerdown', 3);
  pointer('pointerdown', 4, 120, 120);
  assert.equal(input.isDown('brake'), true);
  assert.equal(input.isDown('throttle'), false);
  assert.equal(input.isDown('right'), false);
  pointer('pointerup', 4);
  assert.equal(input.isDown('brake'), false);
  assert.equal(input.isDown('throttle'), true);
  pointer('pointerup', 3);
});

test('la inversión del giro se puede activar y desactivar', () => {
  assert.equal(input.isInverted(), true);
  pointer('pointerdown', 8);
  pointer('pointermove', 8, 160, 100);
  assert.ok(input.axis('steer') < 0);
  pointer('pointerup', 8);

  input.setInverted(false);
  assert.equal(input.isInverted(), false);
  pointer('pointerdown', 9);
  pointer('pointermove', 9, 160, 100);
  assert.ok(input.axis('steer') > 0);
  pointer('pointerup', 9);
  input.setInverted(true);
});

test('perder el foco limpia teclado y táctil', () => {
  emit('keydown', keyEvent('ArrowUp'));
  pointer('pointerdown', 5);
  pointer('pointermove', 5, 200, 100);
  emit('blur', {});
  assert.equal(input.isDown('throttle'), false);
  assert.equal(input.isDown('right'), false);
});
