import { validatePerimeterProject } from "../core/perimeter-project";
import type { PerimeterProject } from "../core/perimeter-project";

export interface ProjectStorage {
  list(): Promise<unknown[]>;
  put(project: PerimeterProject): Promise<void>;
  delete(id: string): Promise<void>;
}
export function createPerimeterProjectRepository(storage: ProjectStorage) {
  return {
    async list() {
      return (await storage.list()).map(validatePerimeterProject).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async save(project: PerimeterProject) {
      await storage.put(validatePerimeterProject(project));
    },
    async delete(id: string) {
      if (typeof id !== "string" || !id.trim()) throw new Error("ID деталі обов’язковий");
      await storage.delete(id);
    }
  };
}
const STORE = "projects";
export function createIndexedDbPerimeterProjectRepository(factory = globalThis.indexedDB, name = "bend-cut-perimeter-projects") {
  if (!factory) throw new Error("IndexedDB недоступна");
  let opening: Promise<IDBDatabase> | undefined;
  function open(): Promise<IDBDatabase> {
    return opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error("Не вдалося відкрити сховище деталей"));
      request.onblocked = () => reject(new Error("Сховище заблоковано іншою вкладкою"));
    }).catch(error => { opening = undefined; throw error; });
  }
  async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error ?? new Error("Транзакцію скасовано"));
      tx.onerror = () => reject(tx.error ?? request.error ?? new Error("Помилка IndexedDB"));
    });
  }
  return createPerimeterProjectRepository({
    list: () => run("readonly", store => store.getAll()),
    async put(project) { await run("readwrite", store => store.put(project)); },
    async delete(id) { await run("readwrite", store => store.delete(id)); }
  });
}
