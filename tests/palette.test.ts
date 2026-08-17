import { describe, it, expect } from "vitest";
import { Palette, SWEETIE_16 } from "../src/kernel/palette.js";
import { PALETTE_SIZE } from "../src/kernel/types.js";

describe("Palette", () => {
  it("initializes with Sweetie-16 defaults", () => {
    const pal = new Palette();
    for (let i = 0; i < PALETTE_SIZE; i++) {
      expect(pal.get(i)).toBe(SWEETIE_16[i]);
    }
  });

  it("get clamps index to 4 bits", () => {
    const pal = new Palette();
    expect(pal.get(16)).toBe(pal.get(0));
    expect(pal.get(255)).toBe(pal.get(15));
  });

  it("set and get a color", () => {
    const pal = new Palette();
    pal.set(3, 0xff00ff);
    expect(pal.get(3)).toBe(0xff00ff);
  });

  it("reset restores defaults", () => {
    const pal = new Palette();
    pal.set(0, 0x123456);
    pal.reset();
    expect(pal.get(0)).toBe(SWEETIE_16[0]);
  });

  it("clone creates an independent copy", () => {
    const pal = new Palette();
    pal.set(5, 0xabcdef);
    const copy = pal.clone();
    copy.set(5, 0x123456);
    expect(pal.get(5)).toBe(0xabcdef);
    expect(copy.get(5)).toBe(0x123456);
  });

  it("raw returns the underlying Uint32Array", () => {
    const pal = new Palette();
    const raw = pal.raw();
    expect(raw).toBeInstanceOf(Uint32Array);
    expect(raw.length).toBe(PALETTE_SIZE);
  });
});
