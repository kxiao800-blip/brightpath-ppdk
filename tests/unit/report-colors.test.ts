import { describe, expect, it } from "vitest";
import {
  ACTIVITY_INACTIVE_DAYS,
  attentionLevel,
  daysSince,
} from "@/lib/services/reports";

/**
 * T8.2 colour thresholds: exactly one implementation decides green/yellow/red.
 * Boundaries are pinned here so a UI tweak can never silently change them.
 */

describe("attentionLevel", () => {
  it("is neutral when nothing is assigned, even after a long silence", () => {
    expect(
      attentionLevel({ assignedCount: 0, progressPercent: 0, daysInactive: 90 }),
    ).toBe("none");
  });

  it("is green at exactly 80%", () => {
    expect(
      attentionLevel({ assignedCount: 5, progressPercent: 80, daysInactive: 0 }),
    ).toBe("green");
  });

  it("is green above 80%", () => {
    expect(
      attentionLevel({ assignedCount: 3, progressPercent: 100, daysInactive: 2 }),
    ).toBe("green");
  });

  it("is yellow between 60% and 79%", () => {
    for (const percent of [60, 66, 79]) {
      expect(
        attentionLevel({ assignedCount: 5, progressPercent: percent, daysInactive: 1 }),
      ).toBe("yellow");
    }
  });

  it("is red below 60%", () => {
    expect(
      attentionLevel({ assignedCount: 5, progressPercent: 59, daysInactive: 0 }),
    ).toBe("red");
  });

  it("is red at exactly 14 quiet days even when completion is high", () => {
    expect(
      attentionLevel({
        assignedCount: 5,
        progressPercent: 100,
        daysInactive: ACTIVITY_INACTIVE_DAYS,
      }),
    ).toBe("red");
  });

  it("is red when the child has never opened the app", () => {
    expect(
      attentionLevel({ assignedCount: 2, progressPercent: 0, daysInactive: null }),
    ).toBe("red");
  });
});

describe("daysSince", () => {
  it("returns null for a missing timestamp", () => {
    expect(daysSince(null)).toBeNull();
  });

  it("counts whole days", () => {
    const now = Date.parse("2026-10-22T12:00:00.000Z");
    expect(daysSince("2026-10-20T12:00:00.000Z", now)).toBe(2);
    expect(daysSince("2026-10-22T11:00:00.000Z", now)).toBe(0);
  });

  it("never returns a negative count for clock skew", () => {
    const now = Date.parse("2026-10-22T12:00:00.000Z");
    expect(daysSince("2026-10-23T12:00:00.000Z", now)).toBe(0);
  });
});
