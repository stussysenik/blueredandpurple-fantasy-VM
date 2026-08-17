/**
 * BitWeaver Kernel — Core Types
 * 
 * The kernel operates on a 128×128 indexed-color framebuffer with a fixed
 * 16-color palette. All state is deterministic and serializable.
 */

/** Screen dimensions — the kernel's fixed resolution. */
export const SCREEN_W = 128;
export const SCREEN_H = 128;

/** Palette size — 16 colors = 4-bit indexed. */
export const PALETTE_SIZE = 16;

/** Maximum sprites in the sprite sheet (256 8×8 sprites). */
export const MAX_SPRITES = 256;

/** Maximum audio channels. */
export const AUDIO_CHANNELS = 4;

/** A single palette entry as 0xRRGGBB. */
export type PaletteColor = number;

/** The framebuffer — a flat Uint8Array of palette indices. */
export type Framebuffer = Uint8Array;

/** Button bitfield — matches PICO-8 layout. */
export const enum Button {
  Left  = 0b00000001,
  Right = 0b00000010,
  Up    = 0b00000100,
  Down  = 0b00001000,
  Z     = 0b00010000, // confirm / action
  X     = 0b00100000, // cancel / secondary
  C     = 0b01000000, // tertiary
  P     = 0b10000000, // pause
}

/** Audio waveform types. */
export const enum Waveform {
  Square = 0,
  Triangle = 1,
  Noise = 2,
  Saw = 3,
}

/** A cartridge header — metadata for the immutable cart. */
export interface CartridgeMeta {
  name: string;
  author: string;
  version: string;
  description: string;
}

/** A complete cartridge — metadata + Fennel source. */
export interface Cartridge {
  meta: CartridgeMeta;
  source: string; // Fennel source code
}

/** Snapshot of full kernel state for save/restore. */
export interface KernelState {
  framebuffer: Uint8Array;
  palette: Uint32Array;
  pc: number; // program counter / frame counter
}
