// IndexedDB mínimo en memoria para probar src/storage.js sin navegador.
class FakeRequest {
  constructor() {
    this.result = undefined;
    this.error = null;
    this.onsuccess = null;
    this.onerror = null;
  }
}

class FakeObjectStore {
  constructor(definition, transaction) {
    this.definition = definition;
    this.data = definition.data;
    this.transaction = transaction;
  }

  keyOf(value) {
    const keyPath = this.definition.options.keyPath;
    const key = Array.isArray(keyPath) ? keyPath.map((field) => value[field]) : value[keyPath];
    return JSON.stringify(key);
  }

  complete(request, result) {
    this.transaction.pending -= 1;
    request.result = result;
    request.onsuccess?.();
    if (this.transaction.pending === 0) this.transaction.oncomplete?.();
  }

  put(value) {
    const request = new FakeRequest();
    this.transaction.pending += 1;
    queueMicrotask(() => {
      this.data.set(this.keyOf(value), structuredClone(value));
      this.complete(request, this.keyOf(value));
    });
    return request;
  }

  get(key) {
    const request = new FakeRequest();
    this.transaction.pending += 1;
    queueMicrotask(() => {
      const stored = this.data.get(JSON.stringify(key));
      this.complete(request, stored ? structuredClone(stored) : undefined);
    });
    return request;
  }

  getAll() {
    const request = new FakeRequest();
    this.transaction.pending += 1;
    queueMicrotask(() => {
      this.complete(request, [...this.data.values()].map((value) => structuredClone(value)));
    });
    return request;
  }

  delete(key) {
    const request = new FakeRequest();
    this.transaction.pending += 1;
    queueMicrotask(() => {
      this.data.delete(JSON.stringify(key));
      this.complete(request, undefined);
    });
    return request;
  }

  clear() {
    const request = new FakeRequest();
    this.transaction.pending += 1;
    queueMicrotask(() => {
      this.data.clear();
      this.complete(request, undefined);
    });
    return request;
  }
}

class FakeTransaction {
  constructor(definitions) {
    this.pending = 0;
    this.oncomplete = null;
    this.onerror = null;
    this.onabort = null;
    this.stores = {};
    for (const [name, definition] of Object.entries(definitions)) {
      this.stores[name] = new FakeObjectStore(definition, this);
    }
  }

  objectStore(name) {
    const store = this.stores[name];
    if (!store) throw new Error(`Store inexistente: ${name}`);
    return store;
  }
}

class FakeDatabase {
  constructor(version, definitions) {
    this.version = version;
    this.definitions = definitions;
    const names = {
      set: new Set(Object.keys(definitions)),
      contains(name) { return this.set.has(name); },
      add(name) { this.set.add(name); },
      [Symbol.iterator]() { return this.set[Symbol.iterator](); },
    };
    this.objectStoreNames = names;
  }

  createObjectStore(name, options) {
    if (!this.definitions[name]) this.definitions[name] = { options, data: new Map() };
    this.objectStoreNames.add(name);
    return new FakeObjectStore(this.definitions[name], { pending: 0 });
  }

  transaction(names, mode) {
    const definitions = {};
    for (const name of Array.isArray(names) ? names : [names]) {
      if (!this.definitions[name]) throw new Error(`Store inexistente: ${name}`);
      definitions[name] = this.definitions[name];
    }
    return new FakeTransaction(definitions);
  }
}

export function installFakeIndexedDB() {
  const definitions = new Map();
  const versions = new Map();

  globalThis.indexedDB = {
    open(name, version = 1) {
      const request = new FakeRequest();
      const stores = definitions.get(name) || {};
      const database = new FakeDatabase(version, stores);
      queueMicrotask(() => {
        const previousVersion = versions.get(name) || 0;
        request.result = database;
        if (version > previousVersion) {
          database.version = version;
          request.onupgradeneeded?.({ target: request });
          versions.set(name, version);
          definitions.set(name, stores);
        }
        request.onsuccess?.({ target: request });
      });
      return request;
    },
    databases() {
      return Promise.all([...versions].map(([name, version]) => ({ name, version })));
    },
  };

  return {
    reset() {
      for (const stores of definitions.values()) {
        for (const definition of Object.values(stores)) definition.data.clear();
      }
    },
  };
}
