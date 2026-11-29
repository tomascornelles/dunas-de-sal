import test from 'node:test';
import assert from 'node:assert/strict';
import { createParticles, updateParticles } from '../src/particles.js';

function withRandom(value, callback) {
  const original = Math.random;
  Math.random = () => value;
  try {
    callback();
  } finally {
    Math.random = original;
  }
}

test('no se emite polvo si el vehículo está parado', () => {
  const particles = createParticles();
  withRandom(0.1, () => {
    updateParticles(particles, { x: 0, y: 0, angle: 0, speed: 0 }, 0.016);
  });
  assert.equal(particles.length, 0);
});

test('al correr se emiten dos puffs por frame', () => {
  const particles = createParticles();
  withRandom(0.5, () => {
    updateParticles(particles, { x: 100, y: 100, angle: 0, speed: 70 }, 0.016);
  });
  assert.equal(particles.length, 2);
  assert.ok(particles.every((p) => p.size >= 2 && p.life > 0));
});

test('fuera de pista se emite más polvo', () => {
  const onRoad = createParticles();
  const offRoad = createParticles();
  const vehicle = { x: 100, y: 100, angle: 0, speed: 40 };
  withRandom(0.8, () => {
    updateParticles(onRoad, vehicle, 0.016, false);
    updateParticles(offRoad, vehicle, 0.016, true);
  });
  assert.equal(onRoad.length, 0);
  assert.equal(offRoad.length, 1);
});

test('las partículas mueren al agotar su vida', () => {
  const particles = createParticles();
  withRandom(0.5, () => {
    updateParticles(particles, { x: 0, y: 0, angle: 0, speed: 70 }, 0.016);
  });
  assert.equal(particles.length, 2);
  updateParticles(particles, { x: 0, y: 0, angle: 0, speed: 0 }, 2);
  assert.equal(particles.length, 0);
});

test('el número de partículas está limitado', () => {
  const particles = createParticles();
  withRandom(0.1, () => {
    for (let i = 0; i < 200; i += 1) {
      updateParticles(particles, { x: 0, y: 0, angle: 0, speed: 90 }, 0);
    }
  });
  assert.equal(particles.length, 140);
});
