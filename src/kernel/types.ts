/**
 * BitWeaver Kernel — Core Types
 * 
 * Types for the adaptive multi-bit kernel. The old fixed constants
 * (SCREEN_W=128, SCREEN_H=128, PALETTE_SIZE=16) are replaced by
 * the BitTarget system. These are kept as defaults for backward compat.
 */

import { type BitTarget, DEFAULT_BIT_TARGET, getBitTarget } from "./bit-targets.js";

/** Default screen dimensions (BIT_12 target). */
export const SCREEN_W = 128;
export const SCREEN_H = 128;

/** Default palette size (BIT_12 target). */
export const PALETTE_SIZE = 16;

/** Maximum sprites in the sprite sheet (256 8×8 sprites, BIT_12). */
export const MAX_SPRITES = 256;

/** Maximum audio channels (BIT_12). */
export const AUDIO_CHANNELS = 4;

/** A single palette entry as 0xRRGGBB. */
export type PaletteColor = number;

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
  Sine = 4,       // 16/32/64-bit
  Sample = 5,     // 32/64-bit: PCM sample playback
}

/** A cartridge header — metadata for the immutable cart. */
export interface CartridgeMeta {
  name: string;
  author: string;
  version: string;
  description: string;
  /** Bit target ID (8, 12, 16, 32, 64). */
  bitTarget?: number;
  /** Game genre tag. */
  genre?: string;
  /** License identifier. */
  license?: string;
  /** Source language: "fennel" (default) or "lua". */
  language?: string;
  /** Short control hint shown to players (e.g. "Arrows + Z"). */
  controls?: string;
}

/** A complete cartridge — metadata + Fennel source. */
export interface Cartridge {
  meta: CartridgeMeta;
  source: string;
}

/** Snapshot of full kernel state for save/restore. */
export interface KernelState {
  framebuffer: Uint8Array;
  palette: Uint32Array;
  pc: number;
}

/**
 * Get the effective bit target for a cartridge.
 * Falls back to BIT_12 if not specified.
 */
export function resolveBitTarget(meta: CartridgeMeta | undefined): BitTarget {
  const id = meta?.bitTarget ?? DEFAULT_BIT_TARGET;
  return getBitTarget(id);
}
