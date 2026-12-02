import test from 'node:test';
import assert from 'node:assert/strict';
import { RIVALS, stageTimes } from '../src/rivals.js';

test('hay 9 rivales con identificadores únicos', () => {
  assert.equal(RIVALS.length, 9);
  assert.equal(new Set(RIVALS.map((rival) => rival.id)).size, 9);
  assert.ok(RIVALS.every((rival) => rival.name && typeof rival.skill === 'number'));
});

test('los tiempos son deterministas y están ordenados', () => {
  const a = stageTimes(12345, 0);
  const b = stageTimes(12345, 0);
  assert.deepEqual(a, b);
  for (let i = 1; i < a.length; i += 1) {
    assert.ok(a[i - 1].timeMs <= a[i].timeMs);
  }
});

test('etapas posteriores son más lentas', () => {
  const sum = (times) => times.reduce((total, row) => total + row.timeMs, 0);
  assert.ok(sum(stageTimes(12345, 1)) > sum(stageTimes(12345, 0)));
  assert.ok(sum(stageTimes(12345, 4)) > sum(stageTimes(12345, 2)));
});

test('los tiempos están apretados alrededor del tiempo de etapa', () => {
  const times = stageTimes(12345, 0);
  for (const row of times) {
    assert.ok(row.timeMs > 50000 && row.timeMs < 85000, `${row.name}: ${row.timeMs}`);
  }
  assert.ok(times[times.length - 1].timeMs - times[0].timeMs < 20000);
});
