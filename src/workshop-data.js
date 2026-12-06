import { RIVALS, stageTimes } from './rivals.js';

export function buildStandings(run, playerTimeMs = run.totalTimeMs) {
  return [
    ...RIVALS.map((rival) => ({
      name: rival.name,
      timeMs: run.rivalTotals[rival.id] ?? 0,
      isPlayer: false,
    })),
    { name: 'TÚ', timeMs: playerTimeMs, isPlayer: true },
  ].sort((a, b) => a.timeMs - b.timeMs);
}

// Reconstruye las tablas del taller desde datos ya guardados: los tiempos de
// rivales son deterministas según la semilla de la etapa y el tiempo total del
// jugador ya incluye el premio de la etapa terminada. Así se puede reabrir el
// taller tras una recarga sin volver a repartir premios.
export function buildWorkshopResults(run, stageIndex, elapsed) {
  const rivalsStage = stageTimes(run.stageSeeds[stageIndex], stageIndex);
  const stageResults = [
    ...rivalsStage,
    { name: 'TÚ', timeMs: Math.round(elapsed * 1000), isPlayer: true },
  ].sort((a, b) => a.timeMs - b.timeMs);
  return { stageResults, standings: buildStandings(run, run.totalTimeMs) };
}

export function shouldRestoreWorkshop(run, saved) {
  return Boolean(run?.pendingWorkshop && saved);
}
