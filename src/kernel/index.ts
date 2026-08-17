/**
 * BitWeaver Kernel — Main Entry Point
 * 
 * The adaptive multi-bit kernel orchestrates all subsystems:
 *   - Framebuffer (adaptive resolution and color depth)
 *   - Palette (adaptive: 16/256/direct color)
 *   - Lua VM (fengari-web)
 *   - Host API (adaptive to bit target)
 *   - Audio Engine (adaptive channels)
 *   - Input State (keyboard)
 *   - Cartridge System (Fennel → Lua → execution)
 *   - Cartridge Builder (sophisticated multi-asset cartridges)
 * 
 * Usage:
 *   const kernel = new BitWeaverKernel();
 *   await kernel.init();
 *   kernel.loadCartridge(fennelSource);
 *   kernel.start();
 *   // Call kernel.frame() in your animation loop.
 */

export { BitWeaverKernel } from "./kernel.js";
export { Framebuffer } from "./framebuffer.js";
export { Palette } from "./palette.js";
export { LuaVM, LuaError } from "./vm.js";
export { registerHostAPI } from "./host-api.js";
export { AudioEngine } from "./audio.js";
export { InputState } from "./input.js";
export { CartridgeRunner, compileFennel, parseMeta, setFennelCompiler, detectLanguage } from "./cartridge.js";
export { distillPrompt, describeDistillation } from "./prompt-distill.js";
export type { DistilledParams } from "./prompt-distill.js";
export { Profiler } from "./profiler.js";
export { CartridgeBuilder, quickCartridge, fromTemplate } from "./cartridge-builder.js";
export type { FrameStats, AggregateStats } from "./profiler.js";
export type { SpriteSheet, SoundEffect, MusicTrack, CartridgeConfig } from "./cartridge-builder.js";

// Bit targets
export {
  BIT_TARGETS,
  DEFAULT_BIT_TARGET,
  getBitTarget,
  listBitTargets,
  framebufferSize,
  packRGBA,
  unpackRGBA,
  rgbToRgb565,
  rgb565ToRGBA,
} from "./bit-targets.js";
export type { BitTarget, ColorMode } from "./bit-targets.js";

// Constants (backward compatible — default BIT_12 values)
export { SCREEN_W, SCREEN_H, PALETTE_SIZE, AUDIO_CHANNELS, MAX_SPRITES } from "./types.js";
export { Button, Waveform } from "./types.js";
export type { CartridgeMeta, Cartridge, KernelState } from "./types.js";
