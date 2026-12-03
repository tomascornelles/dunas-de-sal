import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeIndexedDB } from './helpers/mock-idb.js';

const idb = installFakeIndexedDB();
const storage = await import('../src/storage.js');

beforeEach(() => idb.reset());

test('la base de datos crea todos los stores en la versión 4', async () => {
  await storage.getRecords();
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('dakar-game', 4);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  assert.equal(db.version, 4);
  assert.deepEqual(
    [...db.objectStoreNames].sort(),
    ['assets', 'records', 'runs', 'settings', 'stageStates'],
  );
});

test('saveRun y getActiveRun solo devuelven partidas activas', async () => {
  await storage.saveRun({ id: 'a', status: 'active', stageIndex: 2 });
  await storage.saveRun({ id: 'b', status: 'complete', stageIndex: 5 });
  const active = await storage.getActiveRun();
  assert.equal(active.id, 'a');
});

test('getActiveRun elige la partida activa más reciente', async () => {
  await storage.saveRun({ id: 'old', status: 'active', stageIndex: 0, startedAt: 1000 });
  await storage.saveRun({ id: 'new', status: 'active', stageIndex: 4, startedAt: 2000 });
  assert.equal((await storage.getActiveRun()).id, 'new');
});

test('retireActiveRuns deja inactivas las partidas anteriores', async () => {
  await storage.saveRun({ id: 'old', status: 'active', startedAt: 1000 });
  await storage.retireActiveRuns();
  assert.equal(await storage.getActiveRun(), null);
  await storage.saveRun({ id: 'new', status: 'active', startedAt: 2000 });
  assert.equal((await storage.getActiveRun()).id, 'new');
});

test('stageStates usa clave compuesta runId + stageIndex', async () => {
  await storage.saveStageState({ runId: 'a', stageIndex: 0, fuel: 90 });
  await storage.saveStageState({ runId: 'a', stageIndex: 1, fuel: 70 });
  await storage.saveStageState({ runId: 'b', stageIndex: 0, fuel: 50 });

  assert.equal((await storage.getStageState('a', 0)).fuel, 90);
  assert.equal((await storage.getStageState('a', 1)).fuel, 70);
  assert.equal((await storage.getStageState('b', 0)).fuel, 50);
  assert.equal(await storage.getStageState('a', 2), undefined);
});

test('los récords se guardan y recuperan por ruta y vehículo', async () => {
  await storage.saveRecord({ id: '5-rover', bestTimeMs: 125000, routeLength: 5, vehicleId: 'rover' });
  const record = await storage.getRecord('5-rover');
  assert.equal(record.bestTimeMs, 125000);
  assert.equal((await storage.getRecords()).length, 1);
  assert.equal(await storage.getRecord('1-moto'), undefined);
});

test('settings guarda y lee claves sueltas', async () => {
  await storage.setSetting('pixelScale', 2);
  await storage.setSetting('audioEnabled', false);
  assert.equal((await storage.getSetting('pixelScale')).value, 2);
  assert.equal((await storage.getSetting('audioEnabled')).value, false);
  assert.equal(await storage.getSetting('missing'), undefined);
});

test('assets permite guardar, listar y borrar Blobs por ranura', async () => {
  await storage.saveAsset({ id: 'vehicle-moto', blob: { size: 10 }, name: 'a.png' });
  await storage.saveAsset({ id: 'sound-hit', blob: { size: 20 }, name: 'b.wav' });
  assert.equal((await storage.getAsset('vehicle-moto')).blob.size, 10);
  assert.equal((await storage.getAllAssets()).length, 2);
  await storage.deleteAsset('vehicle-moto');
  assert.equal(await storage.getAsset('vehicle-moto'), undefined);
  assert.equal((await storage.getAllAssets()).length, 1);
});

