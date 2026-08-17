/**
 * BitWeaver Kernel — Adaptive Framebuffer
 * 
 * A framebuffer that adapts to the bit target's color mode:
 *   - indexed-4bit / indexed-8bit → Uint8Array of palette indices
 *   - direct-rgb565               → Uint16Array of packed RGB565
 *   - direct-rgba                 → Uint32Array of packed RGBA
 * 
 * Drawing primitives are the same regardless of color mode. The framebuffer
 * handles the conversion internally. For indexed modes, colors are palette
 * indices. For direct modes, colors are packed RGBA values.
 * 
 * The framebuffer also supports:
 *   - Alpha blending (for direct-rgba targets)
 *   - Sprite rotation/scaling (for 32/64-bit targets)
 *   - Triangle primitives (for 32/64-bit targets)
 */

import { type BitTarget, framebufferSize, packRGBA, rgb565ToRGBA } from "./bit-targets.js";

/** Total pixel count for a given target. */
export function pixelCount(target: BitTarget): number {
  return target.width * target.height;
}

/**
 * The adaptive framebuffer. Stores pixel data in the format appropriate
 * for the target's color mode.
 */
export class Framebuffer {
  readonly target: BitTarget;
  readonly width: number;
  readonly height: number;

  // One of these is active depending on color mode:
  private indexed: Uint8Array | null = null;    // for indexed-4bit, indexed-8bit
  private direct16: Uint16Array | null = null;   // for direct-rgb565
  private direct32: Uint32Array | null = null;   // for direct-rgba

  private onPixelWrite: ((index: number) => void) | null = null;
  private onBatchWrite: ((count: number) => void) | null = null;

  constructor(target: BitTarget) {
    this.target = target;
    this.width = target.width;
    this.height = target.height;

    const size = framebufferSize(target);
    switch (target.colorMode) {
      case "indexed-4bit":
      case "indexed-8bit":
        this.indexed = new Uint8Array(size);
        break;
      case "direct-rgb565":
        this.direct16 = new Uint16Array(size / 2);
        break;
      case "direct-rgba":
        this.direct32 = new Uint32Array(size / 4);
        break;
    }
  }

  // ── Callbacks ──────────────────────────────────────────────────

  setPixelWriteCallback(cb: ((index: number) => void) | null): void {
    this.onPixelWrite = cb;
  }

  setBatchWriteCallback(cb: ((count: number) => void) | null): void {
    this.onBatchWrite = cb;
  }

  // ── Raw Data Access ────────────────────────────────────────────

  /** Get the raw underlying data array (type depends on color mode). */
  get data(): Uint8Array | Uint16Array | Uint32Array {
    if (this.indexed) return this.indexed;
    if (this.direct16) return this.direct16;
    if (this.direct32) return this.direct32;
    throw new Error("Framebuffer has no data buffer");
  }

  /** Get the indexed data (only valid for indexed color modes). */
  get indexedData(): Uint8Array {
    if (!this.indexed) throw new Error("Framebuffer is not in indexed mode");
    return this.indexed;
  }

  /** Get the direct32 data (only valid for direct-rgba mode). */
  get directData(): Uint32Array {
    if (!this.direct32) throw new Error("Framebuffer is not in direct-rgba mode");
    return this.direct32;
  }

  // ── Bounds Checking ────────────────────────────────────────────

  private inBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  // ── Pixel Operations ───────────────────────────────────────────

  /**
   * Set a pixel. For indexed modes, `col` is a palette index.
   * For direct modes, `col` is a packed RGBA value.
   */
  pset(x: number, y: number, col: number): void {
    const xi = x | 0;
    const yi = y | 0;
    if (!this.inBounds(xi, yi)) return;

    const idx = yi * this.width + xi;

    if (this.indexed) {
      const maxIdx = this.target.paletteSize - 1;
      this.indexed[idx] = col & maxIdx;
    } else if (this.direct16) {
      this.direct16[idx] = col & 0xffff;
    } else if (this.direct32) {
      // Alpha blending for direct-rgba mode
      if (this.target.supportsAlpha) {
        const srcA = (col >> 24) & 0xff;
        if (srcA === 0) return; // fully transparent, skip
        if (srcA < 255) {
          // Blend with existing pixel
          const dst = this.direct32[idx];
          const dstA = (dst >> 24) & 0xff;
          const invSrcA = 255 - srcA;
          const outA = srcA + (dstA * invSrcA >> 8);
          if (outA === 0) return;
          const srcR = col & 0xff;
          const srcG = (col >> 8) & 0xff;
          const srcB = (col >> 16) & 0xff;
          const dstR = dst & 0xff;
          const dstG = (dst >> 8) & 0xff;
          const dstB = (dst >> 16) & 0xff;
          const r = (srcR * srcA + dstR * invSrcA) >> 8;
          const g = (srcG * srcA + dstG * invSrcA) >> 8;
          const b = (srcB * srcA + dstB * invSrcA) >> 8;
          this.direct32[idx] = packRGBA(r, g, b, outA);
          this.onPixelWrite?.(idx);
          return;
        }
      }
      this.direct32[idx] = col >>> 0;
    }

    this.onPixelWrite?.(idx);
  }

  /**
   * Read a pixel. Returns palette index for indexed modes,
   * packed RGBA for direct modes.
   */
  pget(x: number, y: number): number {
    const xi = x | 0;
    const yi = y | 0;
    if (!this.inBounds(xi, yi)) return 0;

    const idx = yi * this.width + xi;
    if (this.indexed) return this.indexed[idx];
    if (this.direct16) return this.direct16[idx];
    if (this.direct32) return this.direct32[idx] >>> 0;
    return 0;
  }

  /**
   * Clear the framebuffer. For indexed modes, `col` is a palette index.
   * For direct modes, `col` is a packed RGBA value.
   */
  cls(col: number): void {
    if (this.indexed) {
      const maxIdx = this.target.paletteSize - 1;
      this.indexed.fill(col & maxIdx);
    } else if (this.direct16) {
      this.direct16.fill(col & 0xffff);
    } else if (this.direct32) {
      this.direct32.fill(col >>> 0);
    }
    this.onBatchWrite?.(this.width * this.height);
  }

  // ── Line Drawing ───────────────────────────────────────────────

  /** Bresenham's line algorithm. */
  line(x0: number, y0: number, x1: number, y1: number, col: number): void {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    const maxIter = dx + dy + 2;
    for (let i = 0; i < maxIter; i++) {
      this.pset(x0, y0, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  // ── Rectangle Drawing ──────────────────────────────────────────

  /** Filled rectangle. */
  rect(x: number, y: number, w: number, h: number, col: number): void {
    const x0 = x | 0, y0 = y | 0, wi = w | 0, hi = h | 0;
    for (let row = y0; row < y0 + hi; row++) {
      for (let colx = x0; colx < x0 + wi; colx++) {
        this.pset(colx, row, col);
      }
    }
  }

  /** Rectangle outline. */
  rectb(x: number, y: number, w: number, h: number, col: number): void {
    const x0 = x | 0, y0 = y | 0, x1 = x0 + (w | 0) - 1, y1 = y0 + (h | 0) - 1;
    this.line(x0, y0, x1, y0, col);
    this.line(x0, y1, x1, y1, col);
    this.line(x0, y0, x0, y1, col);
    this.line(x1, y0, x1, y1, col);
  }

  // ── Circle Drawing ─────────────────────────────────────────────

  /** Filled circle using midpoint algorithm. */
  circ(cx: number, cy: number, r: number, col: number): void {
    if (r <= 0) { this.pset(cx | 0, cy | 0, col); return; }
    let x = r | 0, y = 0, err = 1 - x;
    while (x >= y) {
      this.hline(cx - x, cy + y, cx + x, col);
      this.hline(cx - x, cy - y, cx + x, col);
      this.hline(cx - y, cy + x, cx + x, col);
      this.hline(cx - y, cy - x, cx + x, col);
      y++;
      if (err < 0) { err += 2 * y + 1; }
      else { x--; err += 2 * (y - x) + 1; }
    }
  }

  /** Circle outline. */
  circb(cx: number, cy: number, r: number, col: number): void {
    if (r <= 0) { this.pset(cx | 0, cy | 0, col); return; }
    let x = r | 0, y = 0, err = 1 - x;
    while (x >= y) {
      this.pset(cx + x, cy + y, col);
      this.pset(cx - x, cy + y, col);
      this.pset(cx + x, cy - y, col);
      this.pset(cx - x, cy - y, col);
      this.pset(cx + y, cy + x, col);
      this.pset(cx - y, cy + x, col);
      this.pset(cx + y, cy - x, col);
      this.pset(cx - y, cy - x, col);
      y++;
      if (err < 0) { err += 2 * y + 1; }
      else { x--; err += 2 * (y - x) + 1; }
    }
  }

  /** Horizontal line helper. */
  private hline(x1: number, y: number, x2: number, col: number): void {
    const yi = y | 0;
    if (yi < 0 || yi >= this.height) return;
    const start = Math.max(0, x1 | 0);
    const end = Math.min(this.width - 1, x2 | 0);
    for (let xi = start; xi <= end; xi++) {
      const idx = yi * this.width + xi;
      if (this.indexed) {
        const maxIdx = this.target.paletteSize - 1;
        this.indexed[idx] = col & maxIdx;
      } else if (this.direct16) {
        this.direct16[idx] = col & 0xffff;
      } else if (this.direct32) {
        this.direct32[idx] = col >>> 0;
      }
    }
    const count = end - start + 1;
    if (count > 0) this.onBatchWrite?.(count);
  }

  // ── Triangle Drawing (32/64-bit targets) ───────────────────────

  /**
   * Filled triangle. Only available on 32-bit and 64-bit targets.
   * Falls back to outline on lower targets.
   */
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, col: number): void {
    if (!this.target.supportsTriangles) {
      // Fallback: draw outline
      this.line(x0, y0, x1, y1, col);
      this.line(x1, y1, x2, y2, col);
      this.line(x2, y2, x0, y0, col);
      return;
    }

    // Sort vertices by y-coordinate
    let ax = x0 | 0, ay = y0 | 0;
    let bx = x1 | 0, by = y1 | 0;
    let cx = x2 | 0, cy = y2 | 0;

    if (ay > by) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; }
    if (ay > cy) { [ax, cx] = [cx, ax]; [ay, cy] = [cy, ay]; }
    if (by > cy) { [bx, cx] = [cx, bx]; [by, cy] = [cy, by]; }

    // Scanline fill
    const totalHeight = cy - ay;
    if (totalHeight === 0) return;

    for (let y = ay; y <= cy; y++) {
      const secondHalf = y > by || by === ay;
      const segmentHeight = secondHalf ? cy - by : by - ay;
      if (segmentHeight === 0) continue;

      const alpha = (y - ay) / totalHeight;
      const beta = secondHalf ? (y - by) / segmentHeight : (y - ay) / segmentHeight;

      let xa = ax + (cx - ax) * alpha;
      let xb = secondHalf ? bx + (cx - bx) * beta : ax + (bx - ax) * beta;

      if (xa > xb) [xa, xb] = [xb, xa];

      this.hline(xa | 0, y, xb | 0, col);
    }
  }

  /** Triangle outline. */
  trib(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, col: number): void {
    this.line(x0, y0, x1, y1, col);
    this.line(x1, y1, x2, y2, col);
    this.line(x2, y2, x0, y0, col);
  }

  // ── Sprite Drawing ─────────────────────────────────────────────

  /**
   * Draw a sprite from a sprite sheet. Each sprite is spriteSize×spriteSize pixels.
   * Sprite data is a flat array of palette indices (indexed) or packed RGBA (direct).
   * Index 0 / value 0x00000000 is treated as transparent.
   * 
   * For 32/64-bit targets, supports flipping via negative w/h.
   */
  spr(
    spriteIndex: number,
    dx: number,
    dy: number,
    spriteData: Uint8Array | Uint32Array,
    spriteSize: number = 8,
    flipX: boolean = false,
    flipY: boolean = false,
  ): void {
    const si = spriteIndex | 0;
    const ox = dx | 0;
    const oy = dy | 0;
    const spritesPerRow = Math.max(1, Math.floor(Math.sqrt(spriteData.length / (spriteSize * spriteSize))));
    const row = Math.floor(si / spritesPerRow);
    const col = si % spritesPerRow;
    const offset = (row * spritesPerRow + col) * spriteSize * spriteSize;

    for (let sy = 0; sy < spriteSize; sy++) {
      for (let sx = 0; sx < spriteSize; sx++) {
        const px = flipX ? (spriteSize - 1 - sx) : sx;
        const py = flipY ? (spriteSize - 1 - sy) : sy;
        const actualSrcIdx = offset + py * spriteSize + px;

        let color: number;
        if (this.indexed) {
          color = (spriteData as Uint8Array)[actualSrcIdx];
          if (color === 0) continue; // transparent
        } else {
          color = (spriteData as Uint32Array)[actualSrcIdx];
          if (color === 0) continue; // transparent
        }

        this.pset(ox + sx, oy + sy, color);
      }
    }
  }

  /**
   * Draw a sprite with rotation and scaling (32/64-bit targets only).
   * Falls back to regular sprite drawing on lower targets.
   */
  sprRot(
    spriteIndex: number,
    dx: number,
    dy: number,
    spriteData: Uint8Array | Uint32Array,
    spriteSize: number,
    angle: number,       // radians
    scaleX: number = 1,
    scaleY: number = 1,
  ): void {
    if (!this.target.supportsRotation) {
      this.spr(spriteIndex, dx, dy, spriteData, spriteSize);
      return;
    }

    const si = spriteIndex | 0;
    const spritesPerRow = Math.max(1, Math.floor(Math.sqrt(spriteData.length / (spriteSize * spriteSize))));
    const row = Math.floor(si / spritesPerRow);
    const col = si % spritesPerRow;
    const offset = (row * spritesPerRow + col) * spriteSize * spriteSize;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfSize = (spriteSize * scaleX) / 2;

    // Bounding box for the rotated sprite
    const minX = Math.floor(dx - halfSize);
    const maxX = Math.ceil(dx + halfSize);
    const minY = Math.floor(dy - halfSize);
    const maxY = Math.ceil(dy + halfSize);

    for (let py = minY; py < maxY; py++) {
      for (let px = minX; px < maxX; px++) {
        // Inverse transform: screen → sprite space
        const relX = px - dx;
        const relY = py - dy;
        const srcX = (relX * cos + relY * sin) / scaleX + spriteSize / 2;
        const srcY = (-relX * sin + relY * cos) / scaleY + spriteSize / 2;

        if (srcX < 0 || srcX >= spriteSize || srcY < 0 || srcY >= spriteSize) continue;

        const srcIdx = offset + (srcY | 0) * spriteSize + (srcX | 0);
        let color: number;
        if (this.indexed) {
          color = (spriteData as Uint8Array)[srcIdx];
          if (color === 0) continue;
        } else {
          color = (spriteData as Uint32Array)[srcIdx];
          if (color === 0) continue;
        }

        this.pset(px, py, color);
      }
    }
  }

  // ── Text Rendering ─────────────────────────────────────────────

  /**
   * Draw text using a built-in bitmap font.
   * Each character is 4×6 pixels. Returns the x cursor after drawing.
   */
  print(text: string, x: number, y: number, col: number): number {
    let cx = x | 0;
    const cy = y | 0;
    for (const ch of text) {
      const glyph = FONT[ch] ?? FONT["?"];
      for (let row = 0; row < 6; row++) {
        for (let colx = 0; colx < 4; colx++) {
          if (glyph[row * 4 + colx]) {
            this.pset(cx + colx, cy + row, col);
          }
        }
      }
      cx += 4;
    }
    return cx;
  }

  // ── Conversion for Rendering ───────────────────────────────────

  /**
   * Convert the framebuffer to RGBA pixel data suitable for ImageData.
   * For indexed modes, applies palette lookup.
   * For direct modes, unpacks the stored values.
   * 
   * @param palette  The palette to use for indexed modes (ignored for direct).
   * @returns        A Uint8ClampedArray of RGBA values (width*height*4 bytes).
   */
  toRGBA(palette: Uint32Array): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(this.width * this.height * 4);

    if (this.indexed) {
      for (let i = 0; i < this.indexed.length; i++) {
        const color = palette[this.indexed[i]];
        const offset = i * 4;
        rgba[offset] = (color >> 16) & 0xff;
        rgba[offset + 1] = (color >> 8) & 0xff;
        rgba[offset + 2] = color & 0xff;
        rgba[offset + 3] = 255;
      }
    } else if (this.direct16) {
      for (let i = 0; i < this.direct16.length; i++) {
        const color = rgb565ToRGBA(this.direct16[i]);
        const offset = i * 4;
        rgba[offset] = color & 0xff;
        rgba[offset + 1] = (color >> 8) & 0xff;
        rgba[offset + 2] = (color >> 16) & 0xff;
        rgba[offset + 3] = 255;
      }
    } else if (this.direct32) {
      for (let i = 0; i < this.direct32.length; i++) {
        const color = this.direct32[i];
        const offset = i * 4;
        rgba[offset] = color & 0xff;
        rgba[offset + 1] = (color >> 8) & 0xff;
        rgba[offset + 2] = (color >> 16) & 0xff;
        rgba[offset + 3] = (color >> 24) & 0xff;
      }
    }

    return rgba;
  }

  // ── Clone ──────────────────────────────────────────────────────

  /** Create a copy of this framebuffer. */
  clone(): Framebuffer {
    const fb = new Framebuffer(this.target);
    if (this.indexed && fb.indexed) fb.indexed.set(this.indexed);
    if (this.direct16 && fb.direct16) fb.direct16.set(this.direct16);
    if (this.direct32 && fb.direct32) fb.direct32.set(this.direct32);
    return fb;
  }
}

// ── Bitmap Font ────────────────────────────────────────────────────

const FONT: Record<string, Uint8Array> = {};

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

for (const [ch, bits] of Object.entries(FONT_DEFS)) {
  const glyph = new Uint8Array(24);
  for (let i = 0; i < 24; i++) {
    glyph[i] = bits[i] === "1" ? 1 : 0;
  }
  FONT[ch] = glyph;
}
