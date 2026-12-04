import test from 'node:test';
import assert from 'node:assert/strict';
import { RIVALS, stageTimes } from '../src/rivals.js';

test('hay 9 rivales con identificadores únicos', () => {
  assert.equal(RIVALS.length, 9);
  assert.equal(new Set(RIVALS.map((rival) => rival.id)).size, 9);
  assert.ok(RIVALS.every((rival) => rival.name && typeof rival.skill === 'number'));
});

test('los nombres son inicial y apellido y los identificadores no cambian', () => {
  assert.deepEqual(RIVALS.map((rival) => rival.name), [
    'J. García', 'A. Smith', 'K. Haddad', 'M. Rodríguez', 'H. Hassan',
    'D. Brown', 'R. Wilson', 'L. López', 'C. Taylor',
  ]);
  assert.deepEqual(RIVALS.map((rival) => rival.id), [
    'arenero', 'viento-sur', 'k-rahal', 'duna-roja', 'm-ocampo',
    'sal-polvo', 'tormenta', 'r-vidal', 'copiloto',
  ]);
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
    assert.ok(row.timeMs > 40000 && row.timeMs < 75000, `${row.name}: ${row.timeMs}`);
  }
  assert.ok(times[times.length - 1].timeMs - times[0].timeMs < 20000);
});

test('el rally de rivales compite con una carrera de ~4:45', () => {
  const totals = RIVALS.map(() => 0);
  for (let stage = 0; stage < 5; stage += 1) {
    stageTimes(12345, stage).forEach((row, i) => { totals[i] += row.timeMs; });
  }
  totals.sort((a, b) => a - b);
  assert.ok(totals[0] > 250000 && totals[0] < 290000, `rival más rápido: ${totals[0]}`);
  assert.ok(totals[totals.length - 1] > 290000 && totals[totals.length - 1] < 330000,
    `rival más lento: ${totals[totals.length - 1]}`);
});
