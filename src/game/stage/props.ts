import { hash2 } from '../../core/rng';
import { PROP_KINDS, type PropKind } from '../render/assets';
import type { StageData } from '../types';

const PROP_WEIGHTS: Record<'offroad' | 'track' | 'wall', Partial<Record<PropKind, number>>> = {
  offroad: { boulder: 3, rock: 4, shrub: 3, tuft: 3, acacia: 2, house: 0.7, camel: 0.6, person: 0.6, post: 0.8, flag: 0.4 },
  track: { boulder: 1, rock: 4, shrub: 1, tuft: 1, acacia: 0.3, post: 1, flag: 0.5 },
  wall: { boulder: 2, rock: 4 },
};

const PROP_RADIUS: Record<PropKind, number> = {
  tuft: 6, shrub: 9, rock: 12, boulder: 14, acacia: 11,
  house: 16, camel: 12, person: 9, post: 6, flag: 6,
};

function pickProp(roll: number, surface: number): PropKind {
  const group = surface === 0 ? 'offroad' : surface === 6 ? 'wall' : 'track';
  const weights = PROP_WEIGHTS[group];
  const total = Object.values(weights).reduce<number>((a, b) => a + (b ?? 0), 0);
  let r = roll * total;
  for (const kind of PROP_KINDS) {
    r -= weights[kind] ?? 0;
    if (r <= 0) return kind;
  }
  return 'rock';
}

export interface StageProp {
  kind: PropKind;
  variant: number;
  x: number;
  y: number;
  r: number;
}

/** Objeto decorativo de una tesela, determinista y compartido por render y física. */
export function propAt(stage: StageData, tx: number, ty: number): StageProp | null {
  if (tx < 0 || ty < 0 || tx >= stage.grid || ty >= stage.grid) return null;
  const surface = stage.tiles[ty * stage.grid + tx];
  const chance = surface === 0 ? 0.14 : surface === 6 ? 0.06 : 0.02;
  if (hash2(tx + 131, ty - 77, stage.seed ^ 0x51ed) >= chance) return null;
  const kind = pickProp(hash2(tx + 7, ty - 3, stage.seed), surface);
  const variant = Math.floor(hash2(tx - 19, ty + 5, stage.seed) * 3) % 3;
  const jitter = (hash2(tx, ty, stage.seed ^ 0x99) - 0.5) * stage.tileSize * 0.5;
  return {
    kind,
    variant,
    x: (tx + 0.5) * stage.tileSize + jitter,
    y: (ty + 0.5) * stage.tileSize - jitter,
    r: PROP_RADIUS[kind],
  };
}
