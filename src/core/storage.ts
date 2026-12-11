import type { Locale } from './i18n';
import type { CarSetup, PartKey } from '../game/types';
import { DEFAULT_SETUP, normalizeSetup } from '../game/setup';
import { DEFAULT_CAR_ID, isCarModelId } from '../game/cars';
import { normalizeSpec, type CarSpec } from '../game/carSpec';
import { normalizeDifficulty, normalizeStageCount, type Difficulty, type RallyResult, type StageCount } from '../game/rally';

/** Coche creado por el jugador: se añade a la lista y puede seleccionarse. */
export interface CreatedCar {
  id: string;
  spec: CarSpec;
  image: string;
}

export interface SavedRun {
  seed: number;
  stageNumber: number;
  money: number;
  parts: Record<PartKey, number>;
  fuel: number;
  setup: CarSetup;
  carSprite: string | null;
  carModel: string;
  carSpec: CarSpec | null;
  /** Etapas del rally (0 = sin fin), dificultad y resultados ya disputados. */
  stageCount: StageCount;
  difficulty: Difficulty;
  results: RallyResult[];
}

export interface SaveData {
  version: 2;
  locale: Locale;
  muted: boolean;
  run: SavedRun | null;
  carSprite: string | null;
  carModel: string;
  carSpec: CarSpec | null;
  createdCars: CreatedCar[];
  invertRotation: boolean;
  /** Multiplicador de la sensibilidad del volante (0,5–1,5; 1 = normal). */
  steerSensitivity: number;
}

export interface Stats {
  stagesCompleted: number;
  totalDistance: number;
  bestTime: number | null;
  totalEarned: number;
  totalSpent: number;
  runs: number;
}

const SAVE_KEY = 'mydakar.save.v2';
const STATS_KEY = 'mydakar.stats.v1';

const defaultStats: Stats = {
  stagesCompleted: 0,
  totalDistance: 0,
  bestTime: null,
  totalEarned: 0,
  totalSpent: 0,
  runs: 0,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Acepta partidas de la versión 1 y las migra con el setup por defecto. */
export function loadSave(): SaveData | null {
  const fresh = safeParse<SaveData>(localStorage.getItem(SAVE_KEY));
  if (fresh && fresh.version === 2) {
    const created = Array.isArray(fresh.createdCars)
      ? fresh.createdCars
        .filter((c) => c && typeof c.id === 'string' && typeof c.image === 'string')
        .map((c) => ({ ...c, spec: normalizeSpec(c.spec) }))
      : [];
    fresh.createdCars = created;
    const validId = (id: unknown): boolean =>
      isCarModelId(id) || (typeof id === 'string' && created.some((c) => c.id === id));
    fresh.carSprite = fresh.carSprite ?? null;
    fresh.carModel = validId(fresh.carModel) ? fresh.carModel : DEFAULT_CAR_ID;
    fresh.carSpec = fresh.carSpec ? normalizeSpec(fresh.carSpec) : null;
    fresh.invertRotation = !!fresh.invertRotation;
    const sensitivity = Number(fresh.steerSensitivity);
    fresh.steerSensitivity = Number.isFinite(sensitivity) ? clamp(sensitivity, 0.5, 1.5) : 1;
    if (fresh.run) {
      fresh.run.setup = normalizeSetup(fresh.run.setup);
      fresh.run.carSprite = fresh.run.carSprite ?? null;
      fresh.run.carModel = validId(fresh.run.carModel) ? fresh.run.carModel : fresh.carModel;
      fresh.run.carSpec = fresh.run.carSpec ? normalizeSpec(fresh.run.carSpec) : null;
      fresh.run.stageCount = normalizeStageCount(fresh.run.stageCount);
      fresh.run.difficulty = normalizeDifficulty(fresh.run.difficulty);
      fresh.run.results = Array.isArray(fresh.run.results)
        ? fresh.run.results.filter((r) => r && Number.isFinite(r.player) && Array.isArray(r.rivals))
          .map((r) => ({ player: r.player, rivals: r.rivals.map((time) => Number(time) || 0) }))
        : [];
    }
    return fresh;
  }
  const old = safeParse<{ locale?: Locale; muted?: boolean; run?: Record<string, unknown> }>(localStorage.getItem('mydakar.save.v1'));
  if (!old) return null;
  const run = old.run as (Omit<SavedRun, 'setup' | 'carSprite'> & Partial<SavedRun>) | undefined;
  return {
    version: 2,
    locale: old.locale === 'en' ? 'en' : 'es',
    muted: !!old.muted,
    carSprite: null,
    carModel: DEFAULT_CAR_ID,
    carSpec: null,
    createdCars: [],
    invertRotation: false,
    steerSensitivity: 1,
    run: run
      ? { ...run, setup: DEFAULT_SETUP, carSprite: null, carModel: DEFAULT_CAR_ID, carSpec: null, stageCount: 0, difficulty: 'normal', results: [] }
      : null,
  };
}

export function saveSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    /* almacenamiento no disponible: seguimos sin guardar */
  }
}

export function loadStats(): Stats {
  const data = safeParse<Stats>(localStorage.getItem(STATS_KEY));
  if (!data || typeof data.stagesCompleted !== 'number') return { ...defaultStats };
  return { ...defaultStats, ...data };
}

export function saveStats(stats: Stats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    /* ignorar */
  }
}
