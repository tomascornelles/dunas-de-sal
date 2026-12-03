import { stageSeed, mulberry32 } from './rng.js';

export const RIVALS = [
  { id: 'arenero', name: 'Arenero', skill: 92 },
  { id: 'viento-sur', name: 'Viento Sur', skill: 87 },
  { id: 'k-rahal', name: 'K. Rahal', skill: 84 },
  { id: 'duna-roja', name: 'Duna Roja', skill: 79 },
  { id: 'm-ocampo', name: 'M. Ocampo', skill: 75 },
  { id: 'sal-polvo', name: 'Sal y Polvo', skill: 71 },
  { id: 'tormenta', name: 'Tormenta', skill: 67 },
  { id: 'r-vidal', name: 'R. Vidal', skill: 63 },
  { id: 'copiloto', name: 'El Copiloto', skill: 59 },
];

export function stageTimes(seedBase, stageIndex) {
  const rnd = mulberry32(stageSeed(seedBase, stageIndex));
  // Etapas de ~1 min: el mejor rival ronda los 4:36 en el rally, cerca del
  // tiempo del jugador, para que haya que defender el puesto.
  const base = 48 + stageIndex * 3;
  return RIVALS.map((rival) => {
    const factor = 1 + ((95 - rival.skill) / 100) * 0.32;
    const jitter = 0.94 + rnd() * 0.12;
    return {
      id: rival.id,
      name: rival.name,
      timeMs: Math.round(base * factor * jitter * 1000),
      isPlayer: false,
    };
  }).sort((a, b) => a.timeMs - b.timeMs);
}
