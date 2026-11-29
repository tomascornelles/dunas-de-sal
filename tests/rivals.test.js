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

test('los tiempos están en el rango de una etapa de 2-3 minutos', () => {
  for (const row of stageTimes(12345, 0)) {
    assert.ok(row.timeMs > 110000 && row.timeMs < 210000, `${row.name}: ${row.timeMs}`);
  }
});
