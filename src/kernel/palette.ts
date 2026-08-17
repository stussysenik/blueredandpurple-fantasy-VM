/**
 * BitWeaver Kernel — Color Palette
 * 
 * Sweetie-16 palette by GrafxKid. 16 colors, perceptually balanced,
 * designed for pixel art. Each entry is 0xRRGGBB.
 * 
 * Index 0 is always treated as transparent for sprites.
 */

import { PALETTE_SIZE } from "./types.js";

/** The canonical Sweetie-16 palette as 0xRRGGBB values. */
export const SWEETIE_16: readonly number[] = [
  0x1a1c2c, // 0  — near-black (transparent in sprites)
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

/**
 * The palette store. Holds 16 colors as a Uint32Array for fast access.
 * Index 0 is the transparency key for sprite rendering.
 */
export class Palette {
  private colors: Uint32Array;

  constructor(initial?: readonly number[]) {
    this.colors = new Uint32Array(PALETTE_SIZE);
    const src = initial ?? SWEETIE_16;
    for (let i = 0; i < PALETTE_SIZE; i++) {
      this.colors[i] = src[i];
    }
  }

  /** Get the 0xRRGGBB value at a palette index. */
  get(index: number): number {
    return this.colors[index & 0x0f];
  }

  /** Set a palette index to a 0xRRGGBB value. */
  set(index: number, color: number): void {
    this.colors[index & 0x0f] = color;
  }

  /** Get the raw Uint32Array (for bulk operations / GPU upload). */
  raw(): Uint32Array {
    return this.colors;
  }

  /** Reset to the default Sweetie-16 palette. */
  reset(): void {
    for (let i = 0; i < PALETTE_SIZE; i++) {
      this.colors[i] = SWEETIE_16[i];
    }
  }

  /** Create a copy of this palette. */
  clone(): Palette {
    return new Palette(Array.from(this.colors));
  }
}
