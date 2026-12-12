import { describe, expect, it } from "vitest";
import { ARMHOLE, fullTeeArea, onTee, sleevePoint, torsoPoint } from "../src/lib/teePanels";

describe.each(["front", "back"] as const)("%s tee panel", side => {
  it("shares the same artwork coordinates on both sides of each armhole", () => {
    for (const sign of [-1, 1]) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        expect(sleevePoint(side, sign, 0, t)).toEqual(torsoPoint(side, sign, ARMHOLE + t * (1 - ARMHOLE)));
      }
      const [x, y] = sleevePoint(side, sign, 0.7, 0.5);
      expect(onTee(side, { x, y })).toBe(true);
      expect(onTee(side, { x, y: 600 })).toBe(false);
    }
    expect(onTee(side, { x: 400, y: 10 })).toBe(false);
  });

  it("expands the export to the sleeve tips while preserving existing artwork scale", () => {
    const base = { side, label: side, mockup: "", rect: { x: 296, y: 214, w: 214, h: 275 }, widthCm: 28, heightCm: 36, extraFee: 0 };
    const sheet = fullTeeArea(base);
    expect(sheet.widthCm / sheet.rect.w).toBeCloseTo(base.widthCm / base.rect.w);
    expect(sheet.heightCm / sheet.rect.h).toBeCloseTo(base.heightCm / base.rect.h);
    for (const sign of [-1, 1]) {
      const [x] = sleevePoint(side, sign, 1, 1);
      expect(x).toBeGreaterThanOrEqual(sheet.rect.x);
      expect(x).toBeLessThanOrEqual(sheet.rect.x + sheet.rect.w);
    }
  });
});
