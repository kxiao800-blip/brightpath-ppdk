import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * T7.1 acceptance at the source level (the real airplane-mode cold start is
 * exercised in the browser pass and in M9 device recordings):
 *  - the manifest is installable (standalone, start_url, 192/512/maskable)
 *  - the service worker precaches the app shell and every gallery picture,
 *    and every precached file actually exists
 *  - /api/* is never cached (the stale-teacher-data regression guard)
 *  - navigations fall back to the cached shell when offline
 *  - first-visit chunks are handed to the worker after activation
 */

const root = process.cwd();
const sw = readFileSync(resolve(root, "public/sw.js"), "utf8");
const manifest = JSON.parse(
  readFileSync(resolve(root, "public/manifest.webmanifest"), "utf8"),
) as {
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
};
const register = readFileSync(
  resolve(root, "src/app/components/ServiceWorkerRegister.tsx"),
  "utf8",
);

describe("PWA manifest (T7.1)", () => {
  it("is installable and offline-startable", () => {
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#2563eb");
  });

  it("ships 192/512 and maskable PNG icons", () => {
    const has = (sizes: string, purpose: string) =>
      manifest.icons.some((icon) => icon.sizes === sizes && icon.purpose === purpose);
    expect(has("192x192", "any")).toBe(true);
    expect(has("512x512", "any")).toBe(true);
    expect(has("512x512", "maskable")).toBe(true);
    for (const icon of manifest.icons) {
      expect(existsSync(resolve(root, "public", icon.src.replace(/^\//, "")))).toBe(true);
    }
  });
});

describe("service worker (T7.1)", () => {
  it("precaches the app shell and every gallery picture", () => {
    const entries = [...sw.matchAll(/^\s*"(\/[^"]*)",\s*$/gm)].map((match) => match[1]);
    expect(entries).toContain("/");
    expect(entries).toContain("/manifest.webmanifest");
    expect(entries.filter((entry) => entry.startsWith("/gallery/")).length).toBeGreaterThanOrEqual(20);
    for (const entry of entries) {
      if (entry === "/") continue;
      expect(existsSync(resolve(root, "public", entry.replace(/^\//, ""))), entry).toBe(true);
    }
  });

  it("never caches API responses", () => {
    expect(sw).toMatch(/url\.pathname\.startsWith\("\/api\/"\)\s*\)\s*return;/);
  });

  it("falls back to the cached shell for offline navigations", () => {
    expect(sw).toMatch(/request\.mode === "navigate"/);
    expect(sw).toMatch(/caches\.match\("\/"\)/);
  });

  it("accepts extra assets to cache for offline courses (T7.5)", () => {
    expect(sw).toContain('data.type !== "CACHE_URLS"');
  });
});

describe("service worker registration", () => {
  it("registers only in production and cleans up in development", () => {
    expect(register).toMatch(/process\.env\.NODE_ENV !== "production"/);
    expect(register).toContain('register("/sw.js")');
    expect(register).toContain("unregister()");
  });

  it("hands first-visit chunks to the worker so cold start works", () => {
    expect(register).toContain('type: "CACHE_URLS"');
    expect(register).toContain('startsWith("/_next/static/")');
  });
});
