const DB_NAME = 'dakar-game';
const DB_VERSION = 4;
let dbPromise;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('runs')) db.createObjectStore('runs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('stageStates')) db.createObjectStore('stageStates', { keyPath: ['runId', 'stageIndex'] });
      if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
      if (db.objectStoreNames.contains('vehicles')) db.deleteObjectStore('vehicles');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function transaction(storeName, mode, operation) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

const put = (store, value) => transaction(store, 'readwrite', (objectStore) => objectStore.put(value));
const get = (store, key) => transaction(store, 'readonly', (objectStore) => objectStore.get(key));
const getAll = (store) => transaction(store, 'readonly', (objectStore) => objectStore.getAll());

export const saveRun = (run) => put('runs', run);
export const saveStageState = (state) => put('stageStates', state);
export const getStageState = (runId, stageIndex) => get('stageStates', [runId, stageIndex]);

export async function getActiveRun() {
  const runs = await getAll('runs');
  const active = runs.filter((run) => run.status === 'active');
  if (!active.length) return null;
  return active.reduce((latest, run) => (
    (run.startedAt ?? 0) >= (latest.startedAt ?? 0) ? run : latest
  ));
}

export async function retireActiveRuns() {
  const runs = await getAll('runs');
  for (const run of runs) {
    if (run.status === 'active') await put('runs', { ...run, status: 'abandoned' });
  }
}

export const saveRecord = (record) => put('records', record);
export const getRecord = (id) => get('records', id);
export const getRecords = () => getAll('records');

export const setSetting = (key, value) => put('settings', { key, value });
export const getSetting = (key) => get('settings', key);

export const saveAsset = (record) => put('assets', record);
export const getAsset = (id) => get('assets', id);
export const getAllAssets = () => getAll('assets');
export const deleteAsset = (id) => transaction('assets', 'readwrite', (objectStore) => objectStore.delete(id));

