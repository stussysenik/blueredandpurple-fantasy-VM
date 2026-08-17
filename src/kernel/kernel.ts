/**
 * BitWeaver Kernel — Adaptive Orchestrator
 * 
 * Owns all subsystems and drives the frame loop. Now bit-target-aware:
 *   - Creates framebuffer and palette matching the cartridge's target
   - Adapts rendering to the target's resolution and color mode
 * 
 * The kernel can hot-swap bit targets when loading a different cartridge.
 * Each cartridge carries its own target configuration.
 * 
 * Lifecycle:
 *   1. `new BitWeaverKernel()` — create base subsystems
 *   2. `await kernel.init()` — load Fennel compiler, init audio
 *   3. `kernel.loadCartridge(source)` — compile, create target-adapted subsystems
 *   4. `kernel.start()` — begin execution
 *   5. `kernel.frame()` — call once per animation frame
 *   6. `kernel.render(ctx, w, h)` — blit framebuffer to canvas with CRT effect
 */

import { Framebuffer } from "./framebuffer.js";
import { Palette } from "./palette.js";
import { AudioEngine } from "./audio.js";
import { InputState } from "./input.js";
import { CartridgeRunner, setFennelCompiler } from "./cartridge.js";
import { Profiler } from "./profiler.js";
import { getBitTarget, type BitTarget } from "./bit-targets.js";

/** Options for the kernel constructor. */
export interface KernelOptions {
  enableAudio?: boolean;
  enableInput?: boolean;
  /** Default bit target for cartridges that don't specify one. */
  defaultBitTarget?: number;
}

/**
 * The main kernel. Owns the framebuffer, palette, audio, input, and
 * the currently loaded cartridge. Adapts to each cartridge's bit target.
 */
export class BitWeaverKernel {
  fb: Framebuffer;
  palette: Palette;
  readonly audio: AudioEngine;
  readonly input: InputState;
  readonly profiler: Profiler;

  private cartridge: CartridgeRunner | null = null;
  private initialized = false;
  private options: KernelOptions;
  private currentTarget: BitTarget;

  constructor(options: KernelOptions = {}) {
    this.options = { enableAudio: true, enableInput: true, defaultBitTarget: 12, ...options };
    
    // Initialize with default target; will be reconfigured on cartridge load.
    this.currentTarget = getBitTarget(this.options.defaultBitTarget);
    
    this.fb = new Framebuffer(this.currentTarget);
    this.palette = new Palette(this.currentTarget);
    this.audio = new AudioEngine();
    this.input = new InputState();
    this.profiler = new Profiler();

    // Wire the profiler to track framebuffer writes.
    this.fb.setPixelWriteCallback((index) => this.profiler.recordPixelWrite(index));
    this.fb.setBatchWriteCallback((count) => this.profiler.recordPixelBatch(count));
  }

  /**
   * Initialize the kernel. Loads the Fennel compiler and attaches input.
   */
  async init(fennelCompilerSrc?: string): Promise<void> {
    if (this.initialized) return;

    if (fennelCompilerSrc) {
      setFennelCompiler(fennelCompilerSrc);
    } else {
      try {
        const resp = await fetch("/fennel.lua");
        const src = await resp.text();
        setFennelCompiler(src);
      } catch {
        throw new Error(
          "Failed to load Fennel compiler. Provide fennelCompilerSrc or ensure /fennel.lua is served.",
        );
      }
    }

    if (this.options.enableInput) {
      this.input.attach();
    }

    this.initialized = true;
  }

  /**
   * Load a Fennel cartridge source. Compiles it to Lua, detects the
   * target bit level, reconfigures subsystems, and prepares for execution.
   */
  loadCartridge(source: string): void {
    this.ensureInitialized();

    // Stop and dispose the current cartridge.
    if (this.cartridge) {
      this.cartridge.dispose();
      this.cartridge = null;
    }

    // Peek at the target bit level before full compilation.
    // We parse the source to determine the target.
    const bitTarget = this.detectTarget(source);

    // Reconfigure subsystems if the target changed.
    if (bitTarget.id !== this.currentTarget.id) {
      this.currentTarget = bitTarget;
      this.fb = new Framebuffer(bitTarget);
      this.palette = new Palette(bitTarget);
      this.fb.setPixelWriteCallback((index) => this.profiler.recordPixelWrite(index));
      this.fb.setBatchWriteCallback((count) => this.profiler.recordPixelBatch(count));
    }

    // Clear the framebuffer.
    this.fb.cls(0);

    // Create the cartridge runner with the adaptive subsystems.
    this.cartridge = new CartridgeRunner(
      source,
      this.fb,
      this.palette,
      this.audio,
      this.input,
      this.profiler,
    );
  }

  /**
   * Detect the bit target from cartridge source by scanning for @bit N.
   * Falls back to the default if not found.
   */
  private detectTarget(source: string): BitTarget {
    for (const line of source.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed.startsWith(";") && !trimmed.startsWith("@")) break;
      const match = trimmed.match(/^;?\s*@bit\s+(\d+)$/);
      if (match) {
        const bit = parseInt(match[1], 10);
        return getBitTarget(bit);
      }
    }
    return getBitTarget(this.options.defaultBitTarget);
  }

  /** Start (or restart) the currently loaded cartridge. */
  start(): void {
    this.ensureInitialized();
    if (!this.cartridge) throw new Error("No cartridge loaded");
    this.audio.init();
    this.audio.resume();
    this.cartridge.start();
  }

  /** Stop the currently running cartridge. */
  stop(): void {
    this.cartridge?.stop();
  }

  /** Execute one frame of the cartridge. */
  frame(): void {
    if (!this.cartridge || !this.cartridge.isRunning()) return;
    this.profiler.beginFrame();
    this.cartridge.tick();
    this.input.endFrame();
    this.profiler.endFrame();
  }

  /**
   * Render the framebuffer to a 2D canvas context.
   * Adapts to the current target's resolution and color mode.
   */
  render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const targetW = this.currentTarget.width;
    const targetH = this.currentTarget.height;

    // Convert framebuffer to RGBA
    const rgba = this.fb.toRGBA(this.palette.raw());
    const imageData = new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, targetW, targetH);

    // Draw at native resolution, then scale to output
    const offscreen = new OffscreenCanvas(targetW, targetH);
    const offCtx = offscreen.getContext("2d")!;
    offCtx.putImageData(imageData, 0, 0);

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(offscreen, 0, 0, width, height);
  }

  /** Get the currently loaded cartridge's metadata. */
  getCartridgeMeta() {
    return this.cartridge?.meta ?? null;
  }

  /** Get the currently loaded cartridge's target. */
  getTarget(): BitTarget {
    return this.cartridge?.target ?? this.currentTarget;
  }

  /** Check if a cartridge is loaded. */
  hasCartridge(): boolean {
    return this.cartridge !== null;
  }

  /** Check if the cartridge is running. */
  isRunning(): boolean {
    return this.cartridge?.isRunning() ?? false;
  }

  /** Save state to a slot (1-3). */
  saveState(slot: number): void {
    this.cartridge?.saveState(slot);
  }

  /** Load state from a slot (1-3). */
  loadState(slot: number): boolean {
    return this.cartridge?.loadState(slot) ?? false;
  }

  /** Get the current framebuffer dimensions. */
  getScreenSize(): { width: number; height: number } {
    return { width: this.currentTarget.width, height: this.currentTarget.height };
  }

  /** Dispose the kernel and all subsystems. */
  dispose(): void {
    this.cartridge?.dispose();
    this.cartridge = null;
    this.input.detach();
    this.audio.stopMusic();
    this.initialized = false;
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error("Kernel not initialized. Call init() first.");
    }
  }
}
