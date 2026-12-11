import { mulberry32, randRange } from '../core/rng';

/** 0 significa «sin fin»: el rally no tiene última etapa. */
export type StageCount = 0 | 1 | 5 | 10 | 20;
export const STAGE_COUNTS: readonly StageCount[] = [1, 5, 10, 20, 0];

export function normalizeStageCount(value: unknown): StageCount {
  return STAGE_COUNTS.includes(value as StageCount) ? value as StageCount : 0;
}

export interface Rival {
  name: string;
  /** Factor sobre el tiempo par: menor es más rápido. */
  pace: number;
}

/** 19 pilotos con estilo Dakar, ordenados de más rápido a más lento. */
export const RIVALS: readonly Rival[] = [
  { name: 'S. Al-Fahim', pace: 1.05 },
  { name: 'M. Duarte', pace: 1.09 },
  { name: 'I. Kowalski', pace: 1.13 },
  { name: 'A. Sánchez', pace: 1.17 },
  { name: 'T. M’Baye', pace: 1.21 },
  { name: 'R. Vásquez', pace: 1.25 },
  { name: 'L. Moreau', pace: 1.29 },
  { name: 'K. Nakamura', pace: 1.33 },
  { name: 'D. Ferreira', pace: 1.37 },
  { name: 'P. Okafor', pace: 1.41 },
  { name: 'J. Andersson', pace: 1.45 },
  { name: 'C. Bentaleb', pace: 1.49 },
  { name: 'F. Rossi', pace: 1.53 },
  { name: 'H. Bergström', pace: 1.57 },
  { name: 'Y. Tanaka', pace: 1.61 },
  { name: 'E. Novák', pace: 1.65 },
  { name: 'O. Rahmani', pace: 1.69 },
  { name: 'V. Costa', pace: 1.73 },
  { name: 'B. Oyelaran', pace: 1.77 },
];

/** Tiempos de los rivales en una etapa, derivados de su semilla y del tiempo par. */
export function rivalStageTimes(stageSeed: number, parTime: number): number[] {
  const rng = mulberry32((stageSeed ^ 0x5bf03635) >>> 0);
  return RIVALS.map((rival) => Math.round(parTime * rival.pace * randRange(rng, 0.97, 1.03) * 10) / 10);
}

/** Resultado de una etapa ya disputada: tiempo del jugador y tiempos de los 19 rivales. */
export interface RallyResult {
  player: number;
  rivals: number[];
}

export interface StandingRow {
  name: string;
  player: boolean;
  total: number;
  last: number | null;
  gap: number;
  position: number;
}

/** Clasificación acumulada. El nombre del jugador se traduce en la interfaz. */
export function standings(results: readonly RallyResult[]): StandingRow[] {
  const lastIndex = results.length - 1;
  const rows: StandingRow[] = RIVALS.map((rival, i) => ({
    name: rival.name,
    player: false,
    total: results.reduce((sum, r) => sum + (r.rivals[i] ?? 0), 0),
    last: lastIndex >= 0 ? results[lastIndex].rivals[i] ?? null : null,
    gap: 0,
    position: 0,
  }));
  rows.push({
    name: 'YOU',
    player: true,
    total: results.reduce((sum, r) => sum + r.player, 0),
    last: lastIndex >= 0 ? results[lastIndex].player : null,
    gap: 0,
    position: 0,
  });
  rows.sort((a, b) => a.total - b.total);
  const leader = rows[0]?.total ?? 0;
  rows.forEach((row, i) => {
    row.position = i + 1;
    row.gap = row.total - leader;
  });
  return rows;
}
