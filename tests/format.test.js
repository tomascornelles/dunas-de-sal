import test from 'node:test';
import assert from 'node:assert/strict';
import { formatTime } from '../src/format.js';

test('formatTime formatea segundos y minutos', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(9), '00:09');
  assert.equal(formatTime(59), '00:59');
  assert.equal(formatTime(60), '01:00');
  assert.equal(formatTime(125), '02:05');
  assert.equal(formatTime(3661), '61:01');
});

test('formatTime recorta negativos a cero', () => {
  assert.equal(formatTime(-5), '00:00');
});
