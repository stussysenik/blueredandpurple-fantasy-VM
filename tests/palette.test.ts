import { describe, it, expect } from "vitest";
import { Palette, SWEETIE_16 } from "../src/kernel/palette.js";
import { getBitTarget } from "../src/kernel/bit-targets.js";

const target = getBitTarget(12);

describe("Palette", () => {
  it("initializes with Sweetie-16 defaults", () => {
    const pal = new Palette(target);
    for (let i = 0; i < 16; i++) {
      expect(pal.get(i)).toBe(SWEETIE_16[i]);
    }
  });

  it("get clamps index to valid range", () => {
    const pal = new Palette(target);
    expect(pal.get(16)).toBe(pal.get(0));
    expect(pal.get(255)).toBe(pal.get(15));
  });

  it("set and get a color", () => {
    const pal = new Palette(target);
    pal.set(3, 0xff00ff);
    expect(pal.get(3)).toBe(0xff00ff);
  });

  it("reset restores defaults", () => {
    const pal = new Palette(target);
    pal.set(0, 0x123456);
    pal.reset();
    expect(pal.get(0)).toBe(SWEETIE_16[0]);
  });

  it("clone creates an independent copy", () => {
    const pal = new Palette(target);
    pal.set(5, 0xabcdef);
    const copy = pal.clone();
    copy.set(5, 0x123456);
    expect(pal.get(5)).toBe(0xabcdef);
    expect(copy.get(5)).toBe(0x123456);
  });

  it("raw returns the underlying Uint32Array", () => {
    const pal = new Palette(target);
    const raw = pal.raw();
    expect(raw).toBeInstanceOf(Uint32Array);
    expect(raw.length).toBe(16);
  });

  it("8-bit target has 256 palette entries", () => {
    const pal8 = new Palette(getBitTarget(8));
    expect(pal8.size).toBe(256);
  });

  it("64-bit target is direct color (no palette)", () => {
    const pal64 = new Palette(getBitTarget(64));
    expect(pal64.isDirect).toBe(true);
    expect(pal64.size).toBe(0);
  });

  it("rgbToTargetColor returns palette index for indexed targets", () => {
    const pal = new Palette(target);
    const idx = pal.rgbToTargetColor(0xff, 0x00, 0x00);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(16);
  });

  it("rgbToTargetColor returns packed RGBA for 64-bit target", () => {
    const pal64 = new Palette(getBitTarget(64));
    const color = pal64.rgbToTargetColor(255, 128, 64, 255);
    // Should be a packed RGBA value
    expect(color).toBeGreaterThan(0);
    // Extract alpha from highest byte
    expect((color >> 24) & 0xff).toBe(255);
  });
});
