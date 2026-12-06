import test from 'node:test';
import assert from 'node:assert/strict';
import { stageTimes, RIVALS } from '../src/rivals.js';
import {
  buildWorkshopResults, buildStandings, shouldRestoreWorkshop,
} from '../src/workshop-data.js';

const makeRun = () => ({
  stageSeeds: [111, 222],
  totalTimeMs: 300000,
  rivalTotals: Object.fromEntries(RIVALS.map((rival, i) => [rival.id, 280000 + i * 1000])),
  credits: 50,
  kits: { fuel: 1, repair: 2 },
});

test('buildWorkshopResults reconstruye la etapa con tiempos deterministas y al jugador ordenado', () => {
  const run = makeRun();
  const { stageResults } = buildWorkshopResults(run, 1, 62.5);
  const rivals = stageTimes(run.stageSeeds[1], 1);
  assert.equal(stageResults.length, rivals.length + 1);
  assert.deepEqual(
    stageResults.filter((row) => !row.isPlayer).map((row) => row.timeMs),
    rivals.map((row) => row.timeMs),
  );
  const player = stageResults.find((row) => row.isPlayer);
  assert.equal(player.name, 'TÚ');
  assert.equal(player.timeMs, 62500);
  const times = stageResults.map((row) => row.timeMs);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('buildWorkshopResults usa el tiempo total acumulado para la clasificación general', () => {
  const run = makeRun();
  const { standings } = buildWorkshopResults(run, 1, 10);
  const player = standings.find((row) => row.isPlayer);
  assert.equal(player.timeMs, run.totalTimeMs);
  const times = standings.map((row) => row.timeMs);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('buildStandings respeta un tiempo explícito para la pantalla final', () => {
  const standings = buildStandings(makeRun(), 123456);
  assert.equal(standings.find((row) => row.isPlayer).timeMs, 123456);
});

test('shouldRestoreWorkshop exige flag y estado guardado', () => {
  const run = makeRun();
  assert.equal(shouldRestoreWorkshop({ ...run, pendingWorkshop: true }, { elapsed: 10 }), true);
  assert.equal(shouldRestoreWorkshop({ ...run, pendingWorkshop: true }, null), false);
  assert.equal(shouldRestoreWorkshop(run, { elapsed: 10 }), false);
});
