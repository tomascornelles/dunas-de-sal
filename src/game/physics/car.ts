import { SURFACE, type CarSetup, type CarState, type StageData } from '../types';
import { DEFAULT_SETUP } from '../setup';
import { BASE_SPEC, type CarSpec } from '../carSpec';
import type { CarMask } from './collision';
import type { InputState } from '../../core/input';
import { stepVehicle, type VehicleStepResult } from './vehicle';

export type { VehicleStepResult } from './vehicle';
export { GEAR_RATIOS, IDLE_RPM, MAX_RPM } from './vehicle';

export function createCar(start: StageData['start'], parts: CarState['parts'], fuel: number): CarState {
  return {
    x: start.x, y: start.y, angle: start.angle, moveAngle: start.angle,
    speed: 0, parts: { ...parts }, fuel, distance: 0, checkpointIndex: 0,
    dust: 0, shake: 0, lastSurface: SURFACE.DIRT, boosting: 0, collisionCooldown: 0, propCooldown: 0,
    vx: 0, vy: 0, yawRate: 0, steerAngle: 0, rpm: 900, gear: 0, shiftTimer: 0,
    slip: 0, gLat: 0, gLong: 0, temp: 55, grip: 1, wheelspin: 0,
  };
}

export function stepCar(
  car: CarState,
  stage: StageData,
  input: InputState,
  dt: number,
  setup: CarSetup = DEFAULT_SETUP,
  spec: CarSpec = BASE_SPEC,
  mask: CarMask | null = null,
): VehicleStepResult {
  return stepVehicle(car, stage, input, dt, setup, spec, mask);
}
