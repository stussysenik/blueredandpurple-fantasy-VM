import { describe, it, expect } from "vitest";
import { Framebuffer } from "../src/kernel/framebuffer.js";
import { SCREEN_W, SCREEN_H } from "../src/kernel/types.js";

describe("Framebuffer", () => {
  it("creates a zero-initialized buffer of correct size", () => {
    const fb = new Framebuffer();
    expect(fb.data.length).toBe(SCREEN_W * SCREEN_H);
    expect(fb.data.every((v) => v === 0)).toBe(true);
  });

  it("pset writes and pget reads a pixel", () => {
    const fb = new Framebuffer();
    fb.pset(10, 20, 5);
    expect(fb.pget(10, 20)).toBe(5);
  });

  it("pset clamps color to 4 bits", () => {
    const fb = new Framebuffer();
    fb.pset(0, 0, 255);
    expect(fb.pget(0, 0)).toBe(15); // 255 & 0x0f
  });

  it("pset ignores out-of-bounds writes", () => {
    const fb = new Framebuffer();
    fb.pset(-1, 0, 5);
    fb.pset(0, -1, 5);
    fb.pset(SCREEN_W, 0, 5);
    fb.pset(0, SCREEN_H, 5);
    expect(fb.data.every((v) => v === 0)).toBe(true);
  });

  it("pget returns 0 for out-of-bounds reads", () => {
    const fb = new Framebuffer();
    expect(fb.pget(-1, 0)).toBe(0);
    expect(fb.pget(999, 999)).toBe(0);
  });

  it("cls fills the entire buffer", () => {
    const fb = new Framebuffer();
    fb.pset(5, 5, 3);
    fb.cls(7);
    expect(fb.data.every((v) => v === 7)).toBe(true);
  });

  it("line draws a horizontal line", () => {
    const fb = new Framebuffer();
    fb.line(10, 10, 20, 10, 3);
    for (let x = 10; x <= 20; x++) {
      expect(fb.pget(x, 10)).toBe(3);
    }
    // Pixels above and below should be untouched.
    expect(fb.pget(15, 9)).toBe(0);
    expect(fb.pget(15, 11)).toBe(0);
  });

  it("line draws a vertical line", () => {
    const fb = new Framebuffer();
    fb.line(10, 10, 10, 20, 4);
    for (let y = 10; y <= 20; y++) {
      expect(fb.pget(10, y)).toBe(4);
    }
  });

  it("rect draws a filled rectangle", () => {
    const fb = new Framebuffer();
    fb.rect(10, 10, 5, 3, 6);
    for (let y = 10; y < 13; y++) {
      for (let x = 10; x < 15; x++) {
        expect(fb.pget(x, y)).toBe(6);
      }
    }
    // Outside the rect.
    expect(fb.pget(9, 10)).toBe(0);
    expect(fb.pget(15, 10)).toBe(0);
  });

  it("rectb draws only the border", () => {
    const fb = new Framebuffer();
    fb.rectb(10, 10, 5, 3, 7);
    // Corners should be drawn.
    expect(fb.pget(10, 10)).toBe(7);
    expect(fb.pget(14, 10)).toBe(7);
    expect(fb.pget(10, 12)).toBe(7);
    expect(fb.pget(14, 12)).toBe(7);
    // Center should NOT be drawn.
    expect(fb.pget(12, 11)).toBe(0);
  });

  it("circ draws a circle of given radius", () => {
    const fb = new Framebuffer();
    fb.circ(64, 64, 10, 9);
    // Center should be filled.
    expect(fb.pget(64, 64)).toBe(9);
    // A point at radius distance should be set.
    expect(fb.pget(74, 64)).toBe(9);
    // Far outside should be empty.
    expect(fb.pget(64, 64)).toBe(9);
  });

  it("circb draws only the circle outline", () => {
    const fb = new Framebuffer();
    fb.circb(64, 64, 8, 3);
    // Center should NOT be drawn (it's an outline).
    expect(fb.pget(64, 64)).toBe(0);
    // A point on the circle should be drawn.
    expect(fb.pget(72, 64)).toBe(3);
  });

  it("spr draws sprite data with transparency", () => {
    const fb = new Framebuffer();
    // Create an 8×8 sprite: all color 5 except index 0 (transparent).
    const sprite = new Uint8Array(64);
    for (let i = 0; i < 64; i++) sprite[i] = 5;
    sprite[0] = 0; // transparent
    fb.spr(0, 10, 10, sprite);
    expect(fb.pget(11, 10)).toBe(5); // non-transparent pixel
    expect(fb.pget(10, 10)).toBe(0); // transparent pixel (index 0)
  });

  it("clone creates an independent copy", () => {
    const fb = new Framebuffer();
    fb.pset(5, 5, 3);
    const copy = fb.clone();
    copy.pset(5, 5, 7);
    expect(fb.pget(5, 5)).toBe(3);
    expect(copy.pget(5, 5)).toBe(7);
  });
});
