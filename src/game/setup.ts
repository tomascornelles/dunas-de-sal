import type { TranslationKey } from '../core/i18n';
import { SURFACE, type CarSetup, type SetupKey, type SurfaceCode } from './types';

export const DEFAULT_SETUP: CarSetup = {
  tires: 'mixto',
  pressure: 'media',
  suspension: 'media',
  gearing: 'medio',
  differential: 'central',
  protection: 'estandar',
  range: 'estandar',
};

export interface SetupOption {
  value: string;
  labelKey: TranslationKey;
  detailKey: TranslationKey;
}

export const SETUP_CATEGORIES: readonly {
  key: SetupKey;
  labelKey: TranslationKey;
  options: readonly SetupOption[];
}[] = [
  {
    key: 'tires', labelKey: 'setup.tires',
    options: [
      { value: 'arena', labelKey: 'setup.tires.arena', detailKey: 'setup.tires.arena.d' },
      { value: 'mixto', labelKey: 'setup.tires.mixto', detailKey: 'setup.tires.mixto.d' },
      { value: 'roca', labelKey: 'setup.tires.roca', detailKey: 'setup.tires.roca.d' },
    ],
  },
  {
    key: 'pressure', labelKey: 'setup.pressure',
    options: [
      { value: 'baja', labelKey: 'setup.pressure.baja', detailKey: 'setup.pressure.baja.d' },
      { value: 'media', labelKey: 'setup.pressure.media', detailKey: 'setup.pressure.media.d' },
      { value: 'alta', labelKey: 'setup.pressure.alta', detailKey: 'setup.pressure.alta.d' },
    ],
  },
  {
    key: 'suspension', labelKey: 'setup.suspension',
    options: [
      { value: 'blanda', labelKey: 'setup.suspension.blanda', detailKey: 'setup.suspension.blanda.d' },
      { value: 'media', labelKey: 'setup.suspension.media', detailKey: 'setup.suspension.media.d' },
      { value: 'reforzada', labelKey: 'setup.suspension.reforzada', detailKey: 'setup.suspension.reforzada.d' },
    ],
  },
  {
    key: 'gearing', labelKey: 'setup.gearing',
    options: [
      { value: 'corto', labelKey: 'setup.gearing.corto', detailKey: 'setup.gearing.corto.d' },
      { value: 'medio', labelKey: 'setup.gearing.medio', detailKey: 'setup.gearing.medio.d' },
      { value: 'largo', labelKey: 'setup.gearing.largo', detailKey: 'setup.gearing.largo.d' },
    ],
  },
  {
    key: 'differential', labelKey: 'setup.differential',
    options: [
      { value: 'libre', labelKey: 'setup.differential.libre', detailKey: 'setup.differential.libre.d' },
      { value: 'central', labelKey: 'setup.differential.central', detailKey: 'setup.differential.central.d' },
      { value: 'bloqueado', labelKey: 'setup.differential.bloqueado', detailKey: 'setup.differential.bloqueado.d' },
    ],
  },
  {
    key: 'protection', labelKey: 'setup.protection',
    options: [
      { value: 'ligera', labelKey: 'setup.protection.ligera', detailKey: 'setup.protection.ligera.d' },
      { value: 'estandar', labelKey: 'setup.protection.estandar', detailKey: 'setup.protection.estandar.d' },
      { value: 'reforzada', labelKey: 'setup.protection.reforzada', detailKey: 'setup.protection.reforzada.d' },
    ],
  },
  {
    key: 'range', labelKey: 'setup.range',
    options: [
      { value: 'ligero', labelKey: 'setup.range.ligero', detailKey: 'setup.range.ligero.d' },
      { value: 'estandar', labelKey: 'setup.range.estandar', detailKey: 'setup.range.estandar.d' },
      { value: 'grande', labelKey: 'setup.range.grande', detailKey: 'setup.range.grande.d' },
    ],
  },
];

export interface SetupEffects {
  surfaceGrip: Partial<Record<SurfaceCode, number>>;
  tireGrip: number;
  tireWear: number;
  roughGrip: number;
  stability: number;
  suspensionWear: number;
  accel: number;
  topSpeed: number;
  fuel: number;
  fuelCapacity: number;
  traction: number;
  engineWear: number;
  damageTaken: number;
  turnIn: number;
}

type Modifier = Partial<Omit<SetupEffects, 'fuelCapacity' | 'surfaceGrip'>> & {
  surfaceGrip?: Partial<Record<SurfaceCode, number>>;
};
type RangeModifier = Modifier & { fuelCapacity: number };

const SAND = [SURFACE.SAND, SURFACE.DUNE] as const;
const STONE = [SURFACE.ROCK, SURFACE.RAVINE] as const;
const gripFor = (codes: readonly SurfaceCode[], value: number): Partial<Record<SurfaceCode, number>> =>
  Object.fromEntries(codes.map((c) => [c, value]));

const TIRES: Record<CarSetup['tires'], Modifier> = {
  arena: { tireGrip: 1.02, tireWear: 1.15, surfaceGrip: { ...gripFor(SAND, 1.28), ...gripFor(STONE, 0.86) } },
  mixto: {},
  roca: { tireGrip: 0.98, tireWear: 0.82, surfaceGrip: { ...gripFor(STONE, 1.26), ...gripFor(SAND, 0.86) } },
};

const PRESSURE: Record<CarSetup['pressure'], Modifier> = {
  baja: { tireWear: 1.28, topSpeed: 0.96, fuel: 1.06, surfaceGrip: { ...gripFor(SAND, 1.16), ...gripFor(STONE, 0.94) } },
  media: {},
  alta: { tireWear: 0.78, topSpeed: 1.05, fuel: 0.94, surfaceGrip: { ...gripFor(SAND, 0.87), ...gripFor(STONE, 1.12) } },
};

const SUSPENSION: Record<CarSetup['suspension'], Modifier> = {
  blanda: { roughGrip: 1.22, stability: 0.9, suspensionWear: 0.9, surfaceGrip: gripFor([SURFACE.DUNE], 1.08) },
  media: {},
  reforzada: { roughGrip: 0.92, stability: 1.18, suspensionWear: 0.72, surfaceGrip: gripFor(STONE, 1.08) },
};

const GEARING: Record<CarSetup['gearing'], Modifier> = {
  corto: { accel: 1.2, topSpeed: 0.88, fuel: 1.12 },
  medio: {},
  largo: { accel: 0.84, topSpeed: 1.16, fuel: 0.9 },
};

const DIFFERENTIAL: Record<CarSetup['differential'], Modifier> = {
  libre: { traction: 0.85, turnIn: 1.16, tireWear: 0.9 },
  central: {},
  bloqueado: { traction: 1.22, turnIn: 0.82, tireWear: 1.22 },
};

const PROTECTION: Record<CarSetup['protection'], Modifier> = {
  ligera: { accel: 1.08, fuel: 0.95, damageTaken: 1.35, engineWear: 1.3 },
  estandar: {},
  reforzada: { accel: 0.9, fuel: 1.08, damageTaken: 0.6, engineWear: 0.68 },
};

const RANGE: Record<CarSetup['range'], RangeModifier> = {
  ligero: { fuelCapacity: 85, accel: 1.06, fuel: 0.94 },
  estandar: { fuelCapacity: 100 },
  grande: { fuelCapacity: 135, accel: 0.92, fuel: 1.05, topSpeed: 0.98 },
};

const NUMERIC_KEYS = [
  'tireGrip', 'tireWear', 'roughGrip', 'stability', 'suspensionWear',
  'accel', 'topSpeed', 'fuel', 'traction', 'engineWear', 'damageTaken', 'turnIn',
] as const satisfies readonly (keyof Modifier)[];

export function setupEffects(setup: CarSetup): SetupEffects {
  const out: SetupEffects = {
    surfaceGrip: {},
    tireGrip: 1, tireWear: 1, roughGrip: 1, stability: 1, suspensionWear: 1,
    accel: 1, topSpeed: 1, fuel: 1, fuelCapacity: RANGE[setup.range].fuelCapacity,
    traction: 1, engineWear: 1, damageTaken: 1, turnIn: 1,
  };
  const mods: Modifier[] = [
    TIRES[setup.tires], PRESSURE[setup.pressure], SUSPENSION[setup.suspension],
    GEARING[setup.gearing], DIFFERENTIAL[setup.differential],
    PROTECTION[setup.protection], RANGE[setup.range],
  ];
  for (const m of mods) {
    if (m.surfaceGrip) {
      for (const [code, value] of Object.entries(m.surfaceGrip)) {
        const key = Number(code) as SurfaceCode;
        out.surfaceGrip[key] = (out.surfaceGrip[key] ?? 1) * value;
      }
    }
    for (const key of NUMERIC_KEYS) {
      const value = m[key];
      if (value !== undefined) out[key] *= value;
    }
  }
  return out;
}

export function normalizeSetup(raw: unknown): CarSetup {
  const s = (raw ?? {}) as Partial<CarSetup>;
  return {
    tires: s.tires && s.tires in TIRES ? s.tires : DEFAULT_SETUP.tires,
    pressure: s.pressure && s.pressure in PRESSURE ? s.pressure : DEFAULT_SETUP.pressure,
    suspension: s.suspension && s.suspension in SUSPENSION ? s.suspension : DEFAULT_SETUP.suspension,
    gearing: s.gearing && s.gearing in GEARING ? s.gearing : DEFAULT_SETUP.gearing,
    differential: s.differential && s.differential in DIFFERENTIAL ? s.differential : DEFAULT_SETUP.differential,
    protection: s.protection && s.protection in PROTECTION ? s.protection : DEFAULT_SETUP.protection,
    range: s.range && s.range in RANGE ? s.range : DEFAULT_SETUP.range,
  };
}
