import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, stageSeed } from '../src/rng.js';

test('mulberry32 es determinista y devuelve valores en [0,1)', () => {
  const a = mulberry32(1234);
  const b = mulberry32(1234);
  for (let i = 0; i < 50; i += 1) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
});

test('semillas distintas producen secuencias distintas', () => {
  const a = mulberry32(1);
  const b = mulberry32(2);
  assert.notEqual(a(), b());
});

test('stageSeed deriva una semilla estable por etapa', () => {
  assert.equal(stageSeed(100, 0), 100);
  assert.equal(stageSeed(100, 1), 8019);
  assert.equal(stageSeed(100, 1), stageSeed(100, 1));
  assert.notEqual(stageSeed(100, 1), stageSeed(100, 2));
});
