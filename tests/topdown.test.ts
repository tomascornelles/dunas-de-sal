import { describe, expect, it } from 'vitest';
import { VIEW_SCALE, project, spriteRotationForHeading, unproject, worldRotationForHeading } from '../src/game/render/topdown';
import { carScreenRotation, spriteFront } from '../src/game/render/carTopDown';
import { CAR_MODELS, DEFAULT_CAR_ID, isCarModelId } from '../src/game/cars';

const CAM = { x: 100, y: 200 };

function cosineSimilarity(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  return (a.x * b.x + a.y * b.y) / (la * lb);
}

describe('vista superior', () => {
  it('proyecta X e Y directamente, sin isomorphicar ni aplicar altura', () => {
    expect(project(100, 200, CAM, 300, 400)).toEqual({ x: 300, y: 400 });
    expect(project(110, 220, CAM, 300, 400)).toEqual({
      x: 300 + 10 * VIEW_SCALE,
      y: 400 + 20 * VIEW_SCALE,
    });
  });

  it('desproyecta inversiones exactas', () => {
    for (const [x, y] of [[0, 0], [123, 456], [1280, 720]]) {
      const p = unproject(x, y, CAM, 640, 360);
      const back = project(p.x, p.y, CAM, 640, 360);
      expect(back.x).toBeCloseTo(x, 6);
      expect(back.y).toBeCloseTo(y, 6);
    }
  });

  it('el frente del sprite (arriba) apunta al rumbo del coche', () => {
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const front = spriteFront(spriteRotationForHeading(angle));
      expect(cosineSimilarity(front, { x: Math.cos(angle), y: Math.sin(angle) })).toBeGreaterThan(0.999);
    }
  });

  it('el coche no gira en pantalla y el rumbo siempre apunta arriba', () => {
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const total = worldRotationForHeading(angle) + carScreenRotation(angle);
      expect(Math.abs(Math.atan2(Math.sin(total), Math.cos(total)))).toBeLessThan(1e-9);
      const screenHeading = angle + worldRotationForHeading(angle);
      expect(Math.atan2(Math.sin(screenHeading + Math.PI / 2), Math.cos(screenHeading + Math.PI / 2))).toBeCloseTo(0, 6);
    }
  });

  it('rumbo 0 (este) apunta a la derecha y rumbo 90 (sur) hacia abajo', () => {
    expect(spriteFront(spriteRotationForHeading(0)).x).toBeCloseTo(1);
    expect(spriteFront(spriteRotationForHeading(0)).y).toBeCloseTo(0);
    expect(spriteFront(spriteRotationForHeading(Math.PI / 2)).y).toBeCloseTo(1);
  });
});

describe('modelos de coche', () => {
  it('ofrece los cinco sprites vistos desde arriba', () => {
    expect(CAR_MODELS).toHaveLength(5);
    expect(CAR_MODELS.every((m) => m.file.endsWith('.png'))).toBe(true);
    expect(isCarModelId(DEFAULT_CAR_ID)).toBe(true);
    expect(isCarModelId('inexistente')).toBe(false);
  });
});
