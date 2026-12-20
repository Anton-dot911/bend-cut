import {
  validateProcessProfile,
  type SheetMetalProcessProfile
} from "../core/process-profile";

const DATABASE_NAME = "bend-cut";
const DATABASE_VERSION = 1;
const STORE_NAME = "process-profiles";

export interface ProcessProfileRepository {
  list(): Promise<SheetMetalProcessProfile[]>;
  get(id: string): Promise<SheetMetalProcessProfile | undefined>;
  save(profile: SheetMetalProcessProfile): Promise<void>;
  saveMany(profiles: SheetMetalProcessProfile[]): Promise<void>;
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
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed"));
  });
}

function openDatabase(factory: IDBFactory, databaseName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(databaseName, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Bend-Cut database"));
    request.onblocked = () => reject(new Error("Bend-Cut database upgrade is blocked by another open tab"));
  });
}

/**
 * Creates a local IndexedDB repository. Records are stored on this browser/device;
 * this is not cloud synchronization or a backup service.
 */
export function createIndexedDbProcessProfileRepository(options?: {
  factory?: IDBFactory;
  databaseName?: string;
}): ProcessProfileRepository {
  const factory = options?.factory ?? globalThis.indexedDB;
  const databaseName = options?.databaseName ?? DATABASE_NAME;
  if (!factory) throw new Error("IndexedDB is not available in this environment");

  let databasePromise: Promise<IDBDatabase> | undefined;
  const database = () => databasePromise ??= openDatabase(factory, databaseName);

  return {
    async list() {
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readonly");
      const done = transactionDone(tx);
      const records = await requestResult(tx.objectStore(STORE_NAME).getAll()) as SheetMetalProcessProfile[];
      await done;
      return records.sort((a, b) => a.name.localeCompare(b.name));
    },

    async get(id) {
      if (!id.trim()) throw new Error("Profile id is required");
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readonly");
      const done = transactionDone(tx);
      const record = await requestResult(tx.objectStore(STORE_NAME).get(id)) as SheetMetalProcessProfile | undefined;
      await done;
      return record;
    },

    async save(profile) {
      const validation = validateProcessProfile(profile);
      if (!validation.valid) {
        throw new Error(`Cannot save invalid process profile: ${validation.errors.join("; ")}`);
      }
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(tx);
      tx.objectStore(STORE_NAME).put(structuredClone(profile));
      await done;
    },

    async saveMany(profiles) {
      const ids = new Set<string>();
      for (const profile of profiles) {
        const validation = validateProcessProfile(profile);
        if (!validation.valid) throw new Error(`Cannot import invalid process profile: ${validation.errors.join("; ")}`);
        if (ids.has(profile.id)) throw new Error(`Duplicate profile id "${profile.id}" in import batch`);
        ids.add(profile.id);
      }
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(tx);
      const store = tx.objectStore(STORE_NAME);
      for (const profile of profiles) store.add(structuredClone(profile));
      await done;
    },

    async delete(id) {
      if (!id.trim()) throw new Error("Profile id is required");
      const db = await database();
      const tx = db.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(tx);
      tx.objectStore(STORE_NAME).delete(id);
      await done;
    }
  };
}
