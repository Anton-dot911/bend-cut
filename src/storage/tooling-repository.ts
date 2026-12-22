import { validateToolingItem, type ToolingItem } from "../core/tooling-item";

const DATABASE_NAME = "bend-cut-tooling";
const DATABASE_VERSION = 1;
const STORE_NAME = "tooling-items";

export interface ToolingRepository {
  list(kind?: ToolingItem["kind"]): Promise<ToolingItem[]>;
  get(id: string): Promise<ToolingItem | undefined>;
  save(item: ToolingItem): Promise<void>;
  saveMany(items: ToolingItem[]): Promise<void>;
  delete(id: string): Promise<void>;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Tooling transaction aborted"));
    transaction.onerror = () => reject(transaction.error ?? new Error("Tooling transaction failed"));
  });
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open tooling database"));
    request.onblocked = () => reject(new Error("Tooling database upgrade is blocked by another open tab"));
  });
}

/** Separate browser-local catalog; it is not synced and does not affect calculations. */
export function createIndexedDbToolingRepository(options?: {
  factory?: IDBFactory;
}): ToolingRepository {
  const factory = options?.factory ?? globalThis.indexedDB;
  if (!factory) throw new Error("IndexedDB is not available in this environment");
  let databasePromise: Promise<IDBDatabase> | undefined;
  const database = () => databasePromise ??= openDatabase(factory);

  return {
    async list(kind) {
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readonly");
      const done = transactionDone(tx);
      const records = await requestResult(tx.objectStore(STORE_NAME).getAll()) as ToolingItem[];
      await done;
      return records
        .filter(item => !kind || item.kind === kind)
        .sort((a, b) => a.id.localeCompare(b.id));
    },
    async get(id) {
      if (!id.trim()) throw new Error("Tooling identifier is required");
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readonly");
      const done = transactionDone(tx);
      const item = await requestResult(tx.objectStore(STORE_NAME).get(id)) as ToolingItem | undefined;
      await done;
      return item;
    },
    async save(item) {
      const validation = validateToolingItem(item);
      if (!validation.valid) throw new Error(`Cannot save invalid tooling item: ${validation.errors.join("; ")}`);
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(tx);
      tx.objectStore(STORE_NAME).put(structuredClone(item));
      await done;
    },
    async saveMany(items) {
      const ids = new Set<string>();
      for (const item of items) {
        const validation = validateToolingItem(item);
        if (!validation.valid) throw new Error(`Cannot import invalid tooling item: ${validation.errors.join("; ")}`);
        if (ids.has(item.id)) throw new Error(`Duplicate tooling ID "${item.id}" in batch`);
        ids.add(item.id);
      }
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(tx);
      const store = tx.objectStore(STORE_NAME);
      for (const item of items) store.add(structuredClone(item));
      await done;
    },
    async delete(id) {
      if (!id.trim()) throw new Error("Tooling identifier is required");
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(tx);
      tx.objectStore(STORE_NAME).delete(id);
      await done;
    }
  };
}
