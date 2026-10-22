/**
 * Device token: client identity credential for the student PWA (PRD F1).
 *
 * The token is generated once per browser profile with crypto.randomUUID()
 * and stored in BOTH localStorage (fast, may be wiped) and IndexedDB
 * (survives some cleanup flows). Either copy can restore the other:
 *  - refresh/reopen -> token survives (T3.1 acceptance)
 *  - localStorage cleared -> restored from IndexedDB (T3.1 acceptance)
 *  - IndexedDB unavailable (private mode etc.) -> localStorage still works
 *
 * Server only ever sees the token during session resolution; the database
 * persists only its SHA-256 hash. clearDeviceToken() wipes both copies and
 * is called when a binding is detected as unbound (PRD §8 rebind guard).
 */

const LOCAL_STORAGE_KEY = "brightpath.device_token";
const DB_NAME = "brightpath";
const DB_VERSION = 1;
const META_STORE = "meta";
const META_KEY = "deviceToken";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

function readLocalStorage(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(LOCAL_STORAGE_KEY);
  } catch {
    return null; // storage disabled (private mode)
  }
}

function writeLocalStorage(token: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, token);
  } catch {
    // Storage unavailable: IndexedDB copy is the fallback.
  }
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (!isBrowser()) {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetToken(): Promise<string | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(META_STORE, "readonly");
      const request = tx.objectStore(META_STORE).get(META_KEY);
      request.onsuccess = () => resolve((request.result as string | undefined) ?? null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSetToken(token: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(META_STORE, "readwrite");
      tx.objectStore(META_STORE).put(token, META_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbClearToken(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(META_STORE, "readwrite");
      tx.objectStore(META_STORE).delete(META_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Returns the stable device token, creating it on first use and re-writing
 * whichever copy is missing (self-healing dual write).
 */
export async function getOrCreateDeviceToken(): Promise<string | null> {
  if (!isBrowser()) return null;

  const fromLs = readLocalStorage();
  if (fromLs) {
    if (!(await idbGetToken())) {
      await idbSetToken(fromLs);
    }
    return fromLs;
  }

  const fromIdb = await idbGetToken();
  if (fromIdb) {
    writeLocalStorage(fromIdb);
    return fromIdb;
  }

  const token = crypto.randomUUID();
  writeLocalStorage(token);
  await idbSetToken(token);
  return token;
}

/** Clears both copies (used when the binding is gone; PRD §8 rebind guard). */
export async function clearDeviceToken(): Promise<void> {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // ignore
  }
  await idbClearToken();
}
