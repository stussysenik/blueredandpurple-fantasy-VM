/**
 * BitWeaver Kernel — Bit Targets
 * 
 * Defines the different "bit" targets a cartridge can require. Each target
 * represents a different class of fantasy console with its own resolution,
 * color depth, memory budget, and capability set.
 * 
 * The "bit" naming follows console marketing tradition — it's about the
 * era and feel, not a literal bit count. What matters is the spec:
 *   - 8-bit  → NES-like:      256×240,  256 colors,   4 audio ch
 *   - 16-bit → SNES-like:     320×240,  65536 colors,  6 audio ch
 *   - 32-bit → PlayStation-like: 640×480, 16.7M+alpha, 8 audio ch
 *   - 64-bit → HD premium:    1280×720, 16.7M+alpha+shaders, 16 audio ch
 * 
 * The original 12-bit target (128×128, 16 colors) is preserved as BIT_12
 * for backward compatibility.
 */

/** Color mode determines how framebuffer data is interpreted. */
export type ColorMode = "indexed-4bit" | "indexed-8bit" | "direct-rgb565" | "direct-rgba";

/** A complete specification for a bit target. */
export interface BitTarget {
  /** Display name (e.g. "64-bit"). */
  readonly label: string;
  /** Era identifier used in cartridge metadata (@bit 64). */
  readonly id: number;
  /** Screen width in pixels. */
  readonly width: number;
  /** Screen height in pixels. */
  readonly height: number;
  /** Color mode for the framebuffer. */
  readonly colorMode: ColorMode;
  /** Bits of color information per pixel. */
  readonly bitsPerPixel: number;
  /** Number of palette entries (0 for direct-color modes). */
  readonly paletteSize: number;
  /** Audio channels available. */
  readonly audioChannels: number;
  /** Memory budget in bytes for cartridge assets. */
  readonly memoryBudget: number;
  /** Maximum sprite size in pixels (width or height). */
  readonly maxSpriteSize: number;
  /** Maximum number of sprites. */
  readonly maxSprites: number;
  /** Whether alpha blending is supported. */
  readonly supportsAlpha: boolean;
  /** Whether sprite rotation/scaling is supported. */
  readonly supportsRotation: boolean;
  /** Whether custom shaders are supported. */
  readonly supportsShaders: boolean;
  /** Whether triangle/3D primitives are supported. */
  readonly supportsTriangles: boolean;
  /** Whether save data is available. */
  readonly supportsSave: boolean;
}

/**
 * The registry of all supported bit targets.
 * Cartridges declare their target via @bit N in metadata.
 */
export const BIT_TARGETS: Record<number, BitTarget> = {
  // 8-bit target — NES era
  8: {
    label: "8-bit",
    id: 8,
    width: 256,
    height: 240,
    colorMode: "indexed-8bit",
    bitsPerPixel: 8,
    paletteSize: 256,
    audioChannels: 4,
    memoryBudget: 1024 * 1024,       // 1 MB
    maxSpriteSize: 16,
    maxSprites: 512,
    supportsAlpha: false,
    supportsRotation: false,
    supportsShaders: false,
    supportsTriangles: false,
    supportsSave: true,
  },

  // 12-bit target — the original (backward compatible)
  12: {
    label: "12-bit",
    id: 12,
    width: 128,
    height: 128,
    colorMode: "indexed-4bit",
    bitsPerPixel: 4,
    paletteSize: 16,
    audioChannels: 4,
    memoryBudget: 256 * 1024,        // 256 KB
    maxSpriteSize: 8,
    maxSprites: 256,
    supportsAlpha: false,
    supportsRotation: false,
    supportsShaders: false,
    supportsTriangles: false,
    supportsSave: true,
  },

  // 16-bit target — SNES era
  16: {
    label: "16-bit",
    id: 16,
    width: 320,
    height: 240,
    colorMode: "direct-rgb565",
    bitsPerPixel: 16,
    paletteSize: 0,                  // direct color, no palette limit
    audioChannels: 6,
    memoryBudget: 4 * 1024 * 1024,   // 4 MB
    maxSpriteSize: 64,
    maxSprites: 1024,
    supportsAlpha: false,
    supportsRotation: false,
    supportsShaders: false,
    supportsTriangles: false,
    supportsSave: true,
  },

  // 32-bit target — PlayStation era
  32: {
    label: "32-bit",
    id: 32,
    width: 640,
    height: 480,
    colorMode: "direct-rgba",
    bitsPerPixel: 32,
    paletteSize: 0,
    audioChannels: 8,
    memoryBudget: 16 * 1024 * 1024,  // 16 MB
    maxSpriteSize: 256,
    maxSprites: 4096,
    supportsAlpha: true,
    supportsRotation: true,
    supportsShaders: false,
    supportsTriangles: true,
    supportsSave: true,
  },

  // 64-bit target — HD premium
  64: {
    label: "64-bit",
    id: 64,
    width: 1280,
    height: 720,
    colorMode: "direct-rgba",
    bitsPerPixel: 32,
    paletteSize: 0,
    audioChannels: 16,
    memoryBudget: 64 * 1024 * 1024,  // 64 MB
    maxSpriteSize: 1024,
    maxSprites: 16384,
    supportsAlpha: true,
    supportsRotation: true,
    supportsShaders: true,
    supportsTriangles: true,
    supportsSave: true,
  },
};

/** Default bit target for cartridges that don't specify one. */
export const DEFAULT_BIT_TARGET = 12;

/** Get a bit target by ID, falling back to the default. */
export function getBitTarget(id: number | undefined): BitTarget {
  if (id === undefined) return BIT_TARGETS[DEFAULT_BIT_TARGET];
  return BIT_TARGETS[id] ?? BIT_TARGETS[DEFAULT_BIT_TARGET];
}

/** Get all available bit targets as an array. */
export function listBitTargets(): BitTarget[] {
  return Object.values(BIT_TARGETS).sort((a, b) => a.id - b.id);
}

/** Total framebuffer size in bytes for a given target. */
export function framebufferSize(target: BitTarget): number {
  switch (target.colorMode) {
    case "indexed-4bit":
    case "indexed-8bit":
      return target.width * target.height; // 1 byte per pixel
    case "direct-rgb565":
      return target.width * target.height * 2; // 2 bytes per pixel
    case "direct-rgba":
      return target.width * target.height * 4; // 4 bytes per pixel
  }
}

/**
 * Pack separate R, G, B, A values into a single 32-bit integer
 * for direct-color framebuffer modes.
 */
export function packRGBA(r: number, g: number, b: number, a: number = 255): number {
  return ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
}

/**
 * Unpack a 32-bit RGBA value into separate components.
 */
export function unpackRGBA(packed: number): { r: number; g: number; b: number; a: number } {
  return {
    r: packed & 0xff,
    g: (packed >> 8) & 0xff,
    b: (packed >> 16) & 0xff,
    a: (packed >> 24) & 0xff,
  };
}

/**
 * Convert an RGB888 value to RGB565 for 16-bit targets.
 * Returns a 16-bit integer.
 */
export function rgbToRgb565(r: number, g: number, b: number): number {
  const r5 = (r >> 3) & 0x1f;
  const g6 = (g >> 2) & 0x3f;
  const b5 = (b >> 3) & 0x1f;
  return (r5 << 11) | (g6 << 5) | b5;
}

/**
 * Convert an RGB565 value back to RGBA8888.
 */
export function rgb565ToRGBA(rgb565: number): number {
  const r5 = (rgb565 >> 11) & 0x1f;
  const g6 = (rgb565 >> 5) & 0x3f;
  const b5 = rgb565 & 0x1f;
  const r = (r5 << 3) | (r5 >> 2);
  const g = (g6 << 2) | (g6 >> 4);
  const b = (b5 << 3) | (b5 >> 2);
  return packRGBA(r, g, b, 255);
}
