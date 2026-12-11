export const SURFACE = {
  OFFROAD: 0,
  DIRT: 1,
  ROCK: 2,
  SAND: 3,
  DUNE: 4,
  RAVINE: 5,
  WALL: 6,
  UNMARKED: 7,
} as const;

export type SurfaceCode = (typeof SURFACE)[keyof typeof SURFACE];
export type PartKey = 'engine' | 'wheels' | 'suspension' | 'tank';
export type Parts = Record<PartKey, number>;

export const PART_KEYS: readonly PartKey[] = ['engine', 'wheels', 'suspension', 'tank'];

export interface Vec {
  x: number;
  y: number;
}

export interface Checkpoint extends Vec {
  r: number;
  index: number;
  finish: boolean;
  tx: number;
  ty: number;
}

export interface Obstacle extends Vec {
  r: number;
}

export interface StageData {
  seed: number;
  stageNumber: number;
  nameIndex: number;
  tiles: Uint8Array;
  heights: Float32Array;
  grid: number;
  tileSize: number;
  path: Vec[];
  pathLength: number;
  checkpoints: Checkpoint[];
  obstacles: Obstacle[];
  start: Vec & { angle: number };
  parTime: number;
  worldSize: number;
}

export type TireChoice = 'arena' | 'mixto' | 'roca';
export type PressureChoice = 'baja' | 'media' | 'alta';
export type SuspensionTune = 'blanda' | 'media' | 'reforzada';
export type GearingTune = 'corto' | 'medio' | 'largo';
export type DifferentialTune = 'libre' | 'central' | 'bloqueado';
export type ProtectionTune = 'ligera' | 'estandar' | 'reforzada';
export type RangeTune = 'ligero' | 'estandar' | 'grande';

export interface CarSetup {
  tires: TireChoice;
  pressure: PressureChoice;
  suspension: SuspensionTune;
  gearing: GearingTune;
  differential: DifferentialTune;
  protection: ProtectionTune;
  range: RangeTune;
}

export type SetupKey = keyof CarSetup;

export interface CarState {
  x: number;
  y: number;
  angle: number;
  moveAngle: number;
  speed: number;
  parts: Parts;
  fuel: number;
  distance: number;
  checkpointIndex: number;
  dust: number;
  shake: number;
  lastSurface: SurfaceCode;
  boosting: number;
  collisionCooldown: number;
  propCooldown: number;
  // Dinámica del vehículo
  vx: number;
  vy: number;
  yawRate: number;
  steerAngle: number;
  rpm: number;
  gear: number;
  shiftTimer: number;
  slip: number;
  gLat: number;
  gLong: number;
  temp: number;
  grip: number;
  wheelspin: number;
}

export interface SavedRunBase {
  seed: number;
  stageNumber: number;
  money: number;
  parts: Parts;
  fuel: number;
}

export interface StageResult {
  time: number;
  checkpoints: number;
  totalCheckpoints: number;
  distance: number;
  prize: number;
}

export type GameOverReason = 'fuel' | 'broken' | 'broke';
