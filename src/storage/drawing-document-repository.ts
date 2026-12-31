import { getDerivedGeometryStatus, validateDrawingDocument } from "../geometry/document";
import type { DrawingDocument } from "../geometry/document";

const DATABASE_NAME = "bend-cut-drawing-documents";
const DATABASE_VERSION = 1;
const STORE_NAME = "drawing-documents";

export interface DrawingDocumentStorage {
  list(): Promise<unknown[]>;
  get(id: string): Promise<unknown | undefined>;
  put(document: DrawingDocument): Promise<void>;
  delete(id: string): Promise<void>;
}
export interface DrawingDocumentRepository {
  list(): Promise<DrawingDocument[]>;
  get(id: string): Promise<DrawingDocument | undefined>;
  save(document: DrawingDocument): Promise<void>;
  delete(id: string): Promise<void>;
}
const cloneDocument = (document: DrawingDocument): DrawingDocument => structuredClone(document);

function validateStored(value: unknown, context: string): DrawingDocument {
  const document = value as DrawingDocument;
  const status = getDerivedGeometryStatus(document);
  if (status.status === "INVALID") {
    throw new Error(`Stored drawing document ${context} is invalid: ${status.errors.join("; ")}`);
  }
  return document;
}

/** Reads valid and stale records without mutation; rejects invalid source/document data. Writes remain strict. */
export function createDrawingDocumentRepository(storage: DrawingDocumentStorage): DrawingDocumentRepository {
  return {
    async list() {
      const records = await storage.list();
      return records.map((record, index) => validateStored(record, `at index ${index}`))
        .map(cloneDocument).sort((a, b) => a.id.localeCompare(b.id));
    },
    async get(id) {
      if (typeof id !== "string" || !id.trim()) throw new Error("Drawing document ID is required");
      const record = await storage.get(id);
      return record === undefined ? undefined : cloneDocument(validateStored(record, `"${id}"`));
    },
    async save(document) {
      const status = getDerivedGeometryStatus(document);
      if (status.status !== "VALID") {
        throw new Error(`Cannot save drawing document with ${status.status.toLowerCase()} derived geometry: ${status.errors.join("; ")}`);
      }
      await storage.put(cloneDocument(document));
    },
    async delete(id) {
      if (typeof id !== "string" || !id.trim()) throw new Error("Drawing document ID is required");
      await storage.delete(id);
    }
  };
}
function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}
function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Drawing document transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("Drawing document transaction failed"));
  });
}
function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("Could not open drawing document database"));
    request.onblocked = () => reject(new Error("Drawing document database upgrade is blocked by another open tab"));
  });
}

/** Browser-local IndexedDB stores both document schemas in the same stable object store. */
export function createIndexedDbDrawingDocumentRepository(options?: { factory?: IDBFactory; databaseName?: string }): DrawingDocumentRepository {
  const factory = options?.factory ?? globalThis.indexedDB;
  if (!factory) throw new Error("IndexedDB is not available in this environment");
  const name = options?.databaseName ?? DATABASE_NAME;
  let dbPromise: Promise<IDBDatabase> | undefined;
  const db = () => dbPromise ??= openDatabase(factory, name);
  const storage: DrawingDocumentStorage = {
    async list() {
      const tx = (await db()).transaction(STORE_NAME, "readonly"), done = transactionDone(tx);
      const records = await requestResult(tx.objectStore(STORE_NAME).getAll()) as unknown[];
      await done; return records;
    },
    async get(id) {
      const tx = (await db()).transaction(STORE_NAME, "readonly"), done = transactionDone(tx);
      const record = await requestResult(tx.objectStore(STORE_NAME).get(id));
      await done; return record as unknown | undefined;
    },
    async put(document) {
      const tx = (await db()).transaction(STORE_NAME, "readwrite"), done = transactionDone(tx);
      tx.objectStore(STORE_NAME).put(cloneDocument(document)); await done;
    },
    async delete(id) {
      const tx = (await db()).transaction(STORE_NAME, "readwrite"), done = transactionDone(tx);
      tx.objectStore(STORE_NAME).delete(id); await done;
    }
  };
  return createDrawingDocumentRepository(storage);
}
