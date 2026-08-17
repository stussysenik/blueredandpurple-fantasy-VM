import { describe, it, expect } from "vitest";
import { Framebuffer } from "../src/kernel/framebuffer.js";
import { getBitTarget } from "../src/kernel/bit-targets.js";

const target = getBitTarget(12);

describe("Framebuffer", () => {
  it("creates a zero-initialized buffer of correct size", () => {
    const fb = new Framebuffer(target);
    expect(fb.data.length).toBe(target.width * target.height);
    expect(fb.data.every((v) => v === 0)).toBe(true);
  });

  it("pset writes and pget reads a pixel", () => {
    const fb = new Framebuffer(target);
    fb.pset(10, 20, 5);
    expect(fb.pget(10, 20)).toBe(5);
  });

  it("pset clamps color to 4 bits", () => {
    const fb = new Framebuffer(target);
    fb.pset(0, 0, 255);
    expect(fb.pget(0, 0)).toBe(15); // clamped to palette size
  });

  it("pset ignores out-of-bounds writes", () => {
    const fb = new Framebuffer(target);
    fb.pset(-1, 0, 5);
    fb.pset(0, -1, 5);
    fb.pset(target.width, 0, 5);
    fb.pset(0, target.height, 5);
    expect(fb.data.every((v) => v === 0)).toBe(true);
  });

  it("pget returns 0 for out-of-bounds reads", () => {
    const fb = new Framebuffer(target);
    expect(fb.pget(-1, 0)).toBe(0);
    expect(fb.pget(999, 999)).toBe(0);
  });

  it("cls fills the entire buffer", () => {
    const fb = new Framebuffer(target);
    fb.pset(5, 5, 3);
    fb.cls(7);
    expect(fb.data.every((v) => v === 7)).toBe(true);
  });

  it("line draws a horizontal line", () => {
    const fb = new Framebuffer(target);
    fb.line(10, 10, 20, 10, 3);
    for (let x = 10; x <= 20; x++) {
      expect(fb.pget(x, 10)).toBe(3);
    }
  });

  it("rect draws a filled rectangle", () => {
    const fb = new Framebuffer(target);
    fb.rect(10, 10, 5, 5, 4);
    for (let y = 10; y < 15; y++) {
      for (let x = 10; x < 15; x++) {
        expect(fb.pget(x, y)).toBe(4);
      }
    }
  });

  it("circ draws a circle outline", () => {
    const fb = new Framebuffer(target);
    fb.circb(64, 64, 10, 5);
    // Check that some pixels on the circle are set
    expect(fb.pget(64, 54)).toBe(5); // top
    expect(fb.pget(64, 74)).toBe(5); // bottom
  });

  it("clone creates an independent copy", () => {
    const fb = new Framebuffer(target);
    fb.pset(5, 5, 3);
    const copy = fb.clone();
    copy.pset(5, 5, 9);
    expect(fb.pget(5, 5)).toBe(3);
    expect(copy.pget(5, 5)).toBe(9);
  });

  it("toRGBA converts indexed data to RGBA", () => {
    const fb = new Framebuffer(target);
    fb.pset(0, 0, 12);
    const pal = new Uint32Array(16);
    pal[12] = 0xff0000; // red
    const rgba = fb.toRGBA(pal);
    expect(rgba[0]).toBe(255); // R
    expect(rgba[1]).toBe(0);   // G
    expect(rgba[2]).toBe(0);   // B
    expect(rgba[3]).toBe(255); // A
  });

  it("different bit targets have different framebuffer sizes", () => {
    const fb8 = new Framebuffer(getBitTarget(8));
    const fb12 = new Framebuffer(getBitTarget(12));
    const fb32 = new Framebuffer(getBitTarget(32));
    const fb64 = new Framebuffer(getBitTarget(64));

    expect(fb8.width).toBe(256);
    expect(fb8.height).toBe(240);
    expect(fb12.width).toBe(128);
    expect(fb12.height).toBe(128);
    expect(fb32.width).toBe(640);
    expect(fb32.height).toBe(480);
    expect(fb64.width).toBe(1280);
    expect(fb64.height).toBe(720);
  });

  it("64-bit target supports triangle primitives", () => {
    const fb = new Framebuffer(getBitTarget(64));
    expect(fb.target.supportsTriangles).toBe(true);
    fb.tri(10, 10, 50, 10, 30, 50, 0xff0000ff);
    // Some pixels in the triangle should be set
    expect(fb.pget(30, 30)).not.toBe(0);
  });

  it("12-bit target falls back to outline for triangles", () => {
    const fb = new Framebuffer(getBitTarget(12));
    expect(fb.target.supportsTriangles).toBe(false);
    fb.tri(10, 10, 50, 10, 30, 50, 3);
    // Should have drawn outline (3 lines)
    expect(fb.pget(10, 10)).toBe(3);
  });
});
