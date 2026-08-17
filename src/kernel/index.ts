/**
 * BitWeaver Kernel — Main Entry Point
 * 
 * The kernel orchestrates all subsystems:
 *   - Framebuffer (128×128 indexed color)
 *   - Palette (Sweetie-16)
 *   - Lua VM (fengari-web)
 *   - Host API (drawing, input, audio)
 *   - Audio Engine (4-channel chip synth)
 *   - Input State (keyboard)
 *   - Cartridge System (Fennel → Lua → execution)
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
export { Palette, SWEETIE_16 } from "./palette.js";
export { LuaVM, LuaError } from "./vm.js";
export { registerHostAPI } from "./host-api.js";
export { AudioEngine } from "./audio.js";
export { InputState } from "./input.js";
export { CartridgeRunner, compileFennel, parseMeta, setFennelCompiler } from "./cartridge.js";
export { Profiler } from "./profiler.js";
export type { FrameStats, AggregateStats } from "./profiler.js";
export { SCREEN_W, SCREEN_H, PALETTE_SIZE, AUDIO_CHANNELS, MAX_SPRITES } from "./types.js";
export { Button, Waveform } from "./types.js";
export type { CartridgeMeta, Cartridge, KernelState } from "./types.js";
