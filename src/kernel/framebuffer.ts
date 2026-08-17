/**
 * BitWeaver Kernel — Framebuffer
 * 
 * A 128×128 indexed-color framebuffer. Each byte is a palette index (0–15).
 * The framebuffer is the single source of truth for what gets drawn to screen.
 * 
 * Drawing primitives are deliberately minimal: pset, line, rect, rectb,
 * circ, circb, spr (sprite), map (tilemap). This mirrors PICO-8's API
 * but with the BitWeaver constraint that everything is deterministic
 * and total (no partial draws, no undefined behavior).
 */

import { SCREEN_W, SCREEN_H } from "./types.js";

/** Total pixel count. */
export const PIXEL_COUNT = SCREEN_W * SCREEN_H;

/**
 * The framebuffer. Flat Uint8Array, row-major, length 128*128 = 16384.
 * Each value is clamped to 0–15 (4-bit palette index).
 */
export class Framebuffer {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
  private onPixelWrite: ((index: number) => void) | null = null;
  private onBatchWrite: ((count: number) => void) | null = null;

  constructor(width = SCREEN_W, height = SCREEN_H) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height);
  }

  /**
   * Set a callback that fires on every successful pixel write.
   * Used by the profiler to track framebuffer bandwidth.
   * Pass null to disable.
   */
  setPixelWriteCallback(cb: ((index: number) => void) | null): void {
    this.onPixelWrite = cb;
  }

  /**
   * Set a callback that fires on bulk pixel writes (cls, etc.).
   * Used by the profiler to track framebuffer bandwidth.
   * Pass null to disable.
   */
  setBatchWriteCallback(cb: ((count: number) => void) | null): void {
    this.onBatchWrite = cb;
  }

  /** Wrap a coordinate — out-of-bounds writes are silently dropped (PICO-8 style). */
  private inBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  /** Plot a single pixel. No-op if out of bounds. */
  pset(x: number, y: number, col: number): void {
    const xi = x | 0;
    const yi = y | 0;
    if (this.inBounds(xi, yi)) {
      this.data[yi * this.width + xi] = col & 0x0f;
      this.onPixelWrite?.(yi * this.width + xi);
    }
  }

  /** Read a pixel. Returns 0 if out of bounds. */
  pget(x: number, y: number): number {
    const xi = x | 0;
    const yi = y | 0;
    if (this.inBounds(xi, yi)) {
      return this.data[yi * this.width + xi];
    }
    return 0;
  }

  /** Clear the entire framebuffer to a single color index. */
  cls(col: number): void {
    this.data.fill(col & 0x0f);
    // cls writes every pixel but bypasses pset, so notify via batch callback.
    this.onBatchWrite?.(this.data.length);
  }

  /**
   * Draw a line using Bresenham's algorithm. Deterministic, no anti-aliasing.
   */
  line(x0: number, y0: number, x1: number, y1: number, col: number): void {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const c = col & 0x0f;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    // Cap iterations to prevent infinite loops on degenerate inputs.
    const maxIter = dx + dy + 2;
    for (let i = 0; i < maxIter; i++) {
      this.pset(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  /** Draw a filled rectangle. */
  rect(x: number, y: number, w: number, h: number, col: number): void {
    const c = col & 0x0f;
    const x0 = x | 0, y0 = y | 0, wi = w | 0, hi = h | 0;
    for (let row = y0; row < y0 + hi; row++) {
      for (let colx = x0; colx < x0 + wi; colx++) {
        this.pset(colx, row, c);
      }
    }
  }

  /** Draw a rectangle outline. */
  rectb(x: number, y: number, w: number, h: number, col: number): void {
    const x0 = x | 0, y0 = y | 0, x1 = x0 + (w | 0) - 1, y1 = y0 + (h | 0) - 1;
    this.line(x0, y0, x1, y0, col);
    this.line(x0, y1, x1, y1, col);
    this.line(x0, y0, x0, y1, col);
    this.line(x1, y0, x1, y1, col);
  }

  /** Draw a filled circle using the midpoint algorithm. */
  circ(cx: number, cy: number, r: number, col: number): void {
    if (r <= 0) { this.pset(cx, cy, col); return; }
    const c = col & 0x0f;
    let x = r | 0, y = 0, err = 1 - x;
    while (x >= y) {
      // Draw horizontal lines between symmetric points to fill the interior.
      this.hline(cx - x, cy + y, cx + x, c);
      this.hline(cx - x, cy - y, cx + x, c);
      this.hline(cx - y, cy + x, cx + x, c);
      this.hline(cx - y, cy - x, cx + x, c);
      y++;
      if (err < 0) { err += 2 * y + 1; }
      else { x--; err += 2 * (y - x) + 1; }
    }
  }

  /** Draw a horizontal line from x1 to x2 at row y (inclusive). */
  private hline(x1: number, y: number, x2: number, col: number): void {
    const yi = y | 0;
    if (yi < 0 || yi >= this.height) return;
    const start = Math.max(0, x1 | 0);
    const end = Math.min(this.width - 1, x2 | 0);
    const count = end - start + 1;
    for (let xi = start; xi <= end; xi++) {
      this.data[yi * this.width + xi] = col;
    }
    if (count > 0) this.onBatchWrite?.(count);
  }

  /** Draw a circle outline. */
  circb(cx: number, cy: number, r: number, col: number): void {
    if (r <= 0) { this.pset(cx, cy, col); return; }
    const c = col & 0x0f;
    let x = r | 0, y = 0, err = 1 - x;
    while (x >= y) {
      this.pset(cx + x, cy + y, c);
      this.pset(cx - x, cy + y, c);
      this.pset(cx + x, cy - y, c);
      this.pset(cx - x, cy - y, c);
      this.pset(cx + y, cy + x, c);
      this.pset(cx - y, cy + x, c);
      this.pset(cx + y, cy - x, c);
      this.pset(cx - y, cy - x, c);
      y++;
      if (err < 0) { err += 2 * y + 1; }
      else { x--; err += 2 * (y - x) + 1; }
    }
  }

  /**
   * Draw a sprite from the sprite sheet. Each sprite is 8×8 pixels.
   * Sprite data is stored as a flat array of palette indices.
   * Index 0 in the sprite data is treated as transparent.
   */
  spr(spriteIndex: number, dx: number, dy: number, spriteData: Uint8Array): void {
    const si = spriteIndex | 0;
    const ox = dx | 0;
    const oy = dy | 0;
    // Each sprite is 8×8 = 64 pixels, stored row-major.
    const offset = si * 64;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const px = spriteData[offset + row * 8 + col];
        if (px !== 0) { // index 0 = transparent
          this.pset(ox + col, oy + row, px);
        }
      }
    }
  }

  /**
   * Draw a string using a built-in 4×6 bitmap font.
   * Each character is 4 wide × 6 tall. Returns the x cursor after drawing.
   */
  print(text: string, x: number, y: number, col: number): number {
    const c = col & 0x0f;
    let cx = x | 0;
    const cy = y | 0;
    for (const ch of text) {
      const glyph = FONT[ch] ?? FONT["?"];
      for (let row = 0; row < 6; row++) {
        for (let colx = 0; colx < 4; colx++) {
          if (glyph[row * 4 + colx]) {
            this.pset(cx + colx, cy + row, c);
          }
        }
      }
      cx += 4;
    }
    return cx;
  }

  /** Create a copy of this framebuffer. */
  clone(): Framebuffer {
    const fb = new Framebuffer(this.width, this.height);
    fb.data.set(this.data);
    return fb;
  }
}

/**
 * Minimal 4×6 bitmap font. Each character is 24 bytes (4 wide × 6 tall),
 * 1 = drawn, 0 = blank. Covers A–Z, 0–9, and common punctuation.
 */
const FONT: Record<string, Uint8Array> = {};

// We build the font programmatically from compact string definitions.
const FONT_DEFS: Record<string, string> = {
  A: "01101001111110011001",
  B: "11101001111010011110",
  C: "01101001100010010110",
  D: "11101001100110011110",
  E: "11111000111010001111",
  F: "11111000111010001000",
  G: "01101000101110010110",
  H: "10011001111110011001",
  I: "11100100010001001110",
  J: "00100010001010100100",
  K: "10011010110010101001",
  L: "10001000100010001111",
  M: "10011111100110011001",
  N: "10011101101110011001",
  O: "01101001100110010110",
  P: "11101001111010001000",
  Q: "01101001100110100101",
  R: "11101001111010101001",
  S: "01111000011000011110",
  T: "11100100010001000100",
  U: "10011001100110010110",
  V: "10011001100101000100",
  W: "10011001100111111001",
  X: "10011001011010011001",
  Y: "10011001011001000100",
  Z: "11110001001001001111",
  "0": "01101011110110010110",
  "1": "01001100010001001110",
  "2": "01101001001001001111",
  "3": "11100001011000011110",
  "4": "10011001111100010001",
  "5": "11111000111000011110",
  "6": "01101000111010010110",
  "7": "11110001001001000100",
  "8": "01101001011010010110",
  "9": "01101001011100010110",
  "!": "01000100010000000100",
  "?": "01101001001000000100",
  ".": "00000000000000000100",
  ",": "00000000000001001000",
  ":": "00000100000001000000",
  "-": "00000000111000000000",
  "+": "00000100111001000000",
  "/": "00010001001001001000",
  "(": "00100100010001000010",
  ")": "01000010001000100100",
  " ": "00000000000000000000",
};

// Compile string definitions into Uint8Array glyphs.
for (const [ch, bits] of Object.entries(FONT_DEFS)) {
  const glyph = new Uint8Array(24);
  for (let i = 0; i < 24; i++) {
    glyph[i] = bits[i] === "1" ? 1 : 0;
  }
  FONT[ch] = glyph;
}
