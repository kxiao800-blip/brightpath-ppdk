import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearDeviceToken,
  getOrCreateDeviceToken,
} from "../../src/lib/offline/device-token";

/**
 * T3.1 acceptance (unit level, real browser flows are verified later in the
 * M3 browser integration pass):
 *  - token survives repeated calls (reopen)
 *  - token restored from IndexedDB after localStorage is cleared
 *  - token restored from localStorage after IndexedDB is cleared
 *  - clearDeviceToken wipes both copies
 */

const KEY = "brightpath.device_token";

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
}

const memoryStorage = new MemoryStorage();

// device-token.ts reads window.localStorage and global indexedDB (fake).
(globalThis as Record<string, unknown>).window = { localStorage: memoryStorage };

function lsToken(): string | null {
  return memoryStorage.getItem(KEY);
}

async function idbToken(): Promise<string | null> {
  return new Promise((resolve) => {
    const request = indexedDB.open("brightpath", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
    };
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("meta", "readonly");
        const get = tx.objectStore("meta").get("deviceToken");
        get.onsuccess = () => resolve((get.result as string | undefined) ?? null);
        get.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    };
    request.onerror = () => resolve(null);
  });
}

/** Simulate user clearing site data at the IDB level. */
async function clearIdbStore(): Promise<void> {
  await new Promise<void>((resolve) => {
    const request = indexedDB.open("brightpath", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
    };
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("meta", "readwrite");
        tx.objectStore("meta").clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    };
    request.onerror = () => resolve();
  });
}

beforeEach(async () => {
  memoryStorage.clear();
  await clearIdbStore();
});

afterEach(async () => {
  await clearDeviceToken();
});

describe("device token dual write (T3.1)", () => {
  it("creates one token and stores it in both localStorage and IndexedDB", async () => {
    const token = await getOrCreateDeviceToken();
    expect(token).toMatch(/^[0-9a-f-]{36}$/);
    expect(lsToken()).toBe(token);
    expect(await idbToken()).toBe(token);
  });

  it("returns the same token on subsequent calls (reopen / refresh)", async () => {
    const first = await getOrCreateDeviceToken();
    const second = await getOrCreateDeviceToken();
    expect(second).toBe(first);
  });

  it("restores the token from IndexedDB after localStorage is cleared", async () => {
    const original = await getOrCreateDeviceToken();
    memoryStorage.clear(); // user cleared localStorage
    expect(lsToken()).toBeNull();

    const restored = await getOrCreateDeviceToken();
    expect(restored).toBe(original);
    expect(lsToken()).toBe(original); // self-healed back into localStorage
  });

  it("restores the token from localStorage after IndexedDB is cleared", async () => {
    const original = await getOrCreateDeviceToken();
    await clearIdbStore(); // user cleared IDB
    expect(await idbToken()).toBeNull();

    const restored = await getOrCreateDeviceToken();
    expect(restored).toBe(original);
    expect(await idbToken()).toBe(original); // self-healed back into IDB
  });

  it("clearDeviceToken wipes both copies so the next call mints a new token", async () => {
    const original = await getOrCreateDeviceToken();
    await clearDeviceToken();
    expect(lsToken()).toBeNull();
    expect(await idbToken()).toBeNull();

    const next = await getOrCreateDeviceToken();
    expect(next).not.toBe(original);
  });
});
