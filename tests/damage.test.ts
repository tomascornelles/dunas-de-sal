import { describe, expect, it } from 'vitest';
import {
  applyCollision, applyPropHit, applyWear, canStart, checkBreakdown,
  MIN_CONDITION, minimumRepairCost, refuelCost, repairCost,
} from '../src/game/systems/damage';
import { SURFACE, type CarState } from '../src/game/types';
import { createCar, stepCar } from '../src/game/physics/car';
import { generateStage } from '../src/game/stage/generator';

function car(): CarState {
  return createCar({ x: 100, y: 100, angle: 0 }, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
}

describe('daño y economía del taller', () => {
  it('los costes son proporcionales a lo que falta', () => {
    expect(repairCost('engine', 50, 100)).toBe(900);
    expect(refuelCost(80, 100)).toBe(140);
    expect(repairCost('engine', 100, 100)).toBe(0);
  });

  it('pisar objetos del decorado daña levemente ruedas y suspensión', () => {
    const c = car();
    applyPropHit(c);
    expect(c.parts.wheels).toBeCloseTo(99.3);
    expect(c.parts.suspension).toBeCloseTo(99.5);
    expect(c.parts.engine).toBe(100);
    expect(c.shake).toBeGreaterThan(0);
  });

  it('canStart exige el mínimo en todas las piezas y el combustible', () => {
    const state = { parts: { engine: 15, wheels: 15, suspension: 15, tank: 15 }, fuel: 15 };
    expect(canStart(state)).toBe(true);
    expect(canStart({ ...state, fuel: MIN_CONDITION - 1 })).toBe(false);
    expect(canStart({ ...state, parts: { ...state.parts, wheels: 0 } })).toBe(false);
    expect(minimumRepairCost(state)).toBe(0);
  });

  it('el desgaste reduce piezas y combustible', () => {
    const c = car();
    applyWear(c, SURFACE.DUNE, 10, 1, 0.7);
    expect(c.parts.engine).toBeLessThan(100);
    expect(c.fuel).toBeLessThan(100);
  });

  it('un golpe daña suspension y ruedas', () => {
    const c = car();
    applyCollision(c, 0.8);
    expect(c.parts.suspension).toBeLessThan(100);
    expect(c.parts.wheels).toBeLessThan(100);
    expect(c.shake).toBeGreaterThan(0);
  });

  it('detecta avería por combustible y por piezas', () => {
    const c = car();
    expect(checkBreakdown(c)).toBeNull();
    c.fuel = 0;
    expect(checkBreakdown(c)).toBe('fuel');
    c.fuel = 50;
    c.parts.engine = 0;
    expect(checkBreakdown(c)).toBe('broken');
  });
});

describe('física del coche', () => {
  it('acelera y consume combustible', () => {
    const stage = generateStage(0x55aa55aa, 1);
    const c = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
    for (let i = 0; i < 120; i++) stepCar(c, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
    expect(c.speed).toBeGreaterThan(0);
    expect(c.fuel).toBeLessThan(100);
    expect(c.distance).toBeGreaterThan(0);
  });

  it('frena hasta parar', () => {
    const stage = generateStage(0x55aa55aa, 1);
    const c = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
    for (let i = 0; i < 120; i++) stepCar(c, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
    for (let i = 0; i < 180 && c.speed > 4; i++) stepCar(c, stage, { steer: 0, gas: 0, brake: 1 }, 1 / 60);
    expect(c.speed).toBeLessThan(10);
  });

  it('puede dar marcha atrás y volver hacia delante con el acelerador', () => {
    const grid = 360;
    const stage = {
      seed: 1, stageNumber: 1, nameIndex: 0,
      tiles: new Uint8Array(grid * grid).fill(SURFACE.DIRT),
      heights: new Float32Array(grid * grid),
      grid, tileSize: 64,
      path: [{ x: 1000, y: 1000 }, { x: 3000, y: 1000 }],
      pathLength: 2000, checkpoints: [], obstacles: [],
      start: { x: 2000, y: 1000, angle: 0 }, parTime: 10, worldSize: grid * 64,
    } as Parameters<typeof stepCar>[1];
    const c = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
    for (let i = 0; i < 90; i++) stepCar(c, stage, { steer: 0, gas: 0, brake: 1 }, 1 / 60);
    const reverseSpeed = c.vx * Math.cos(c.angle) + c.vy * Math.sin(c.angle);
    expect(reverseSpeed).toBeLessThan(-20);
    expect(Math.hypot(c.vx, c.vy)).toBe(c.speed);
    for (let i = 0; i < 150; i++) stepCar(c, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
    const forwardSpeed = c.vx * Math.cos(c.angle) + c.vy * Math.sin(c.angle);
    expect(forwardSpeed).toBeGreaterThan(20);
  });

  it('frena con fuerza al acelerar yendo marcha atrás', () => {
    const grid = 360;
    const stage = {
      seed: 1, stageNumber: 1, nameIndex: 0,
      tiles: new Uint8Array(grid * grid).fill(SURFACE.DIRT),
      heights: new Float32Array(grid * grid),
      grid, tileSize: 64,
      path: [{ x: 1000, y: 1000 }, { x: 3000, y: 1000 }],
      pathLength: 2000, checkpoints: [], obstacles: [],
      start: { x: 2000, y: 1000, angle: 0 }, parTime: 10, worldSize: grid * 64,
    } as Parameters<typeof stepCar>[1];
    const c = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
    for (let i = 0; i < 90; i++) stepCar(c, stage, { steer: 0, gas: 0, brake: 1 }, 1 / 60);
    const before = c.vx * Math.cos(c.angle) + c.vy * Math.sin(c.angle);
    for (let i = 0; i < 30; i++) stepCar(c, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
    const after = c.vx * Math.cos(c.angle) + c.vy * Math.sin(c.angle);
    expect(after - before).toBeGreaterThan(20);
  });

  it('gira con autoridad suficiente a velocidad alta', () => {
    const stage = generateStage(0x1234abcd, 1);
    const c = createCar(stage.start, { engine: 100, wheels: 100, suspension: 100, tank: 100 }, 100);
    for (let i = 0; i < 180; i++) stepCar(c, stage, { steer: 0, gas: 1, brake: 0 }, 1 / 60);
    const before = c.angle;
    for (let i = 0; i < 60; i++) stepCar(c, stage, { steer: 1, gas: 1, brake: 0 }, 1 / 60);
    expect(Math.abs(c.angle - before)).toBeGreaterThan(0.35);
  });
});
