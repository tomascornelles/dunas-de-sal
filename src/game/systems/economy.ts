import { INITIAL_MONEY } from '../constants';
import type { StageResult } from '../types';

export function stagePrize(result: StageResult, parTime: number): number {
  const base = 1500;
  const checkpoints = 160 * result.checkpoints;
  const timeBonus = Math.max(0, Math.min(1, (parTime - result.time) / parTime)) * 900;
  return Math.round((base + checkpoints + timeBonus) / 10) * 10;
}

export function initialMoney(): number {
  return INITIAL_MONEY;
}
