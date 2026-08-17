/**
 * BitWeaver Kernel — Adaptive Palette System
 * 
 * Supports multiple palette sizes based on the bit target:
 *   - 16 colors  (4-bit, BIT_12)  — Sweetie-16
 *   - 256 colors (8-bit, BIT_8)   — PICO-8 + NES combo
 *   - 0 colors (direct, BIT_16/32/64) — no palette, full RGB
 * 
 * For indexed modes, the palette provides the color lookup table.
 * For direct modes, passthrough functions are provided.
 */

import { type BitTarget, packRGBA } from "./bit-targets.js";

// ── Palette Presets ────────────────────────────────────────────────

/** Sweetie-16 palette by GrafxKid (used by BIT_12 and as default subset). */
export const SWEETIE_16: readonly number[] = [
  0x1a1c2c, // 0  — near-black
  0x5d275d, // 1  — deep plum
  0xb13e53, // 2  — crimson
  0xef7d57, // 3  — burnt orange
  0xffcd75, // 4  — golden yellow
  0xa7f070, // 5  — lime green
  0x38b764, // 6  — forest green
  0x257179, // 7  — dark teal
  0x29366f, // 8  — deep navy
  0x3b5dc9, // 9  — royal blue
  0x41a6f6, // 10 — sky blue
  0x73eff7, // 11 — cyan
  0xf4f4f4, // 12 — off-white
  0x94b0c2, // 13 — steel gray
  0x566c86, // 14 — slate
  0x333c57, // 15 — charcoal
];

/** PICO-8 palette (used as base for 8-bit target). */
export const PICO_8: readonly number[] = [
  0x000000, // 0  black
  0x1D2B53, // 1  dark-blue
  0x7E2553, // 2  dark-purple
  0x008751, // 3  dark-green
  0xAB5236, // 4  brown
  0x5F574F, // 5  dark-grey
  0xC2C3C7, // 6  light-grey
  0xFFF1E8, // 7  white
  0xFF004D, // 8  red
  0xFFA300, // 9  orange
  0xFFEC27, // 10 yellow
  0x00E436, // 11 green
  0x29ADFF, // 12 blue
  0x83769C, // 13 indigo
  0xFF77A8, // 14 pink
  0xFFCCAA, // 15 peach
];

/**
 * Generate a 256-color palette for 8-bit targets.
 * Combines Sweetie-16, PICO-8, and fills the rest with a color cube.
 */
function generate256Palette(): number[] {
  const pal = new Array(256).fill(0);

  // First 16: Sweetie-16
  for (let i = 0; i < 16; i++) pal[i] = SWEETIE_16[i];
  // Next 16: PICO-8
  for (let i = 0; i < 16; i++) pal[16 + i] = PICO_8[i];
  // Remaining 224: 6-8-5 color cube (R=6, G=8, B=5 levels)
  let idx = 32;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 8; g++) {
      for (let b = 0; b < 5; b++) {
        if (idx >= 256) break;
        const rv = Math.round(r * 255 / 5);
        const gv = Math.round(g * 255 / 7);
        const bv = Math.round(b * 255 / 4);
        pal[idx] = (rv << 16) | (gv << 8) | bv;
        idx++;
      }
    }
  }

  return pal;
}

/** Cached 256-color palette. */
let PALETTE_256: number[] | null = null;

function get256Palette(): number[] {
  if (!PALETTE_256) PALETTE_256 = generate256Palette();
  return PALETTE_256;
}

// ── Palette Class ──────────────────────────────────────────────────

/**
 * Adaptive palette. Size depends on the bit target.
 * For direct-color modes, the palette is a passthrough (no-op).
 */
export class Palette {
  private colors: Uint32Array;
  private target: BitTarget;

  constructor(target: BitTarget, initial?: readonly number[]) {
    this.target = target;

    if (target.paletteSize === 0) {
      // Direct color mode — palette is a no-op
      this.colors = new Uint32Array(0);
      return;
    }

    this.colors = new Uint32Array(target.paletteSize);

    if (initial) {
      for (let i = 0; i < Math.min(initial.length, target.paletteSize); i++) {
        this.colors[i] = initial[i];
      }
    } else {
      this.reset();
    }
  }

  /** Reset to the default palette for this target. */
  reset(): void {
    switch (this.target.paletteSize) {
      case 16:
        for (let i = 0; i < 16; i++) this.colors[i] = SWEETIE_16[i];
        break;
      case 256: {
        const pal256 = get256Palette();
        for (let i = 0; i < 256; i++) this.colors[i] = pal256[i];
        break;
      }
      case 0:
        // Direct mode — nothing to reset
        break;
    }
  }

  /** Get the 0xRRGGBB value at a palette index. */
  get(index: number): number {
    if (this.target.paletteSize === 0) return 0;
    return this.colors[index & (this.target.paletteSize - 1)];
  }

  /** Set a palette index to a 0xRRGGBB value. */
  set(index: number, color: number): void {
    if (this.target.paletteSize === 0) return;
    this.colors[index & (this.target.paletteSize - 1)] = color;
  }

  /** Get the raw Uint32Array for bulk operations / GPU upload. */
  raw(): Uint32Array {
    return this.colors;
  }

  /** Get the number of palette entries. */
  get size(): number {
    return this.target.paletteSize;
  }

  /** Check if this is a direct-color (no-palette) target. */
  get isDirect(): boolean {
    return this.target.paletteSize === 0;
  }

  /**
   * Find the closest palette index for a given RGB color.
   * Only meaningful for indexed modes. Returns 0 for direct modes.
   */
  findClosest(r: number, g: number, b: number): number {
    if (this.target.paletteSize === 0) return 0;

    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < this.colors.length; i++) {
      const c = this.colors[i];
      const dr = r - ((c >> 16) & 0xff);
      const dg = g - ((c >> 8) & 0xff);
      const db = b - (c & 0xff);
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    return bestIdx;
  }

  /**
   * Convert an RGB value to a packed color value appropriate for the target.
   * For indexed modes, returns the closest palette index.
   * For direct-rgb565, returns the RGB565 value.
   * For direct-rgba, returns packed RGBA.
   */
  rgbToTargetColor(r: number, g: number, b: number, a: number = 255): number {
    switch (this.target.colorMode) {
      case "indexed-4bit":
      case "indexed-8bit":
        return this.findClosest(r, g, b);
      case "direct-rgb565": {
        const r5 = (r >> 3) & 0x1f;
        const g6 = (g >> 2) & 0x3f;
        const b5 = (b >> 3) & 0x1f;
        return (r5 << 11) | (g6 << 5) | b5;
      }
      case "direct-rgba":
        return packRGBA(r, g, b, a) >>> 0;
    }
  }

  /** Create a copy of this palette. */
  clone(): Palette {
    const p = new Palette(this.target);
    p.colors.set(this.colors);
    return p;
  }
}
