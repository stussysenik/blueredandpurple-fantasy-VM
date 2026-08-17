/**
 * BitWeaver Kernel — Orchestrator
 * 
 * Owns all subsystems and drives the frame loop. This is the top-level
 * object that the web UI (or any other host) interacts with.
 * 
 * Lifecycle:
 *   1. `new BitWeaverKernel()` — create subsystems
 *   2. `await kernel.init()` — load Fennel compiler, init audio
 *   3. `kernel.loadCartridge(source)` — compile & load a Fennel cartridge
 *   4. `kernel.start()` — begin execution
 *   5. `kernel.frame()` — call once per animation frame
 *   6. `kernel.render(ctx)` — blit framebuffer to a canvas with CRT effect
 */

import { Framebuffer } from "./framebuffer.js";
import { Palette } from "./palette.js";
import { AudioEngine } from "./audio.js";
import { InputState } from "./input.js";
import { CartridgeRunner, setFennelCompiler } from "./cartridge.js";
import { Profiler } from "./profiler.js";
import { SCREEN_W, SCREEN_H } from "./types.js";

/** Options for the kernel constructor. */
export interface KernelOptions {
  /** Whether to enable audio (requires user gesture to start). */
  enableAudio?: boolean;
  /** Whether to attach keyboard input listeners. */
  enableInput?: boolean;
}

/**
 * The main kernel. Owns the framebuffer, palette, audio, input, and
 * the currently loaded cartridge.
 */
export class BitWeaverKernel {
  readonly fb: Framebuffer;
  readonly palette: Palette;
  readonly audio: AudioEngine;
  readonly input: InputState;
  readonly profiler: Profiler;

  private cartridge: CartridgeRunner | null = null;
  private initialized = false;
  private options: KernelOptions;

  constructor(options: KernelOptions = {}) {
    this.options = { enableAudio: true, enableInput: true, ...options };
    this.fb = new Framebuffer(SCREEN_W, SCREEN_H);
    this.palette = new Palette();
    this.audio = new AudioEngine();
    this.input = new InputState();
    this.profiler = new Profiler();

    // Wire the profiler to track framebuffer writes.
    this.fb.setPixelWriteCallback((index) => this.profiler.recordPixelWrite(index));
    this.fb.setBatchWriteCallback((count) => this.profiler.recordPixelBatch(count));
  }

  /**
   * Initialize the kernel. Loads the Fennel compiler and attaches input.
   * Must be called before loadCartridge().
   */
  async init(fennelCompilerSrc?: string): Promise<void> {
    if (this.initialized) return;

    // Load the Fennel compiler. If not provided, fetch it.
    if (fennelCompilerSrc) {
      setFennelCompiler(fennelCompilerSrc);
    } else {
      // Default: fetch from /fennel.lua (served by Vite).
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
   * Load a Fennel cartridge source. Compiles it to Lua and prepares
   * it for execution. Stops any currently running cartridge.
   */
  loadCartridge(source: string): void {
    this.ensureInitialized();

    // Stop and dispose the current cartridge.
    if (this.cartridge) {
      this.cartridge.dispose();
      this.cartridge = null;
    }

    // Clear the framebuffer.
    this.fb.cls(0);

    // Create the cartridge runner.
    this.cartridge = new CartridgeRunner(
      source,
      this.fb,
      this.audio,
      this.input,
      this.profiler,
    );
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

  /**
   * Execute one frame of the cartridge. Call this from your
   * requestAnimationFrame loop.
   */
  frame(): void {
    if (!this.cartridge || !this.cartridge.isRunning()) return;
    this.profiler.beginFrame();
    this.cartridge.tick();
    this.input.endFrame();
    this.profiler.endFrame();
  }

  /**
   * Render the framebuffer to a 2D canvas context, applying the
   * palette lookup. The CRT post-processing is applied separately
   * by the CRT renderer if desired.
   * 
   * @param ctx    The 2D context to render to
   * @param width  Output width in pixels
   * @param height Output height in pixels
   */
  render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const imageData = ctx.createImageData(SCREEN_W, SCREEN_H);
    const pixels = imageData.data;
    const fb = this.fb.data;
    const pal = this.palette.raw();

    for (let i = 0; i < fb.length; i++) {
      const color = pal[fb[i]];
      const offset = i * 4;
      pixels[offset] = (color >> 16) & 0xff;     // R
      pixels[offset + 1] = (color >> 8) & 0xff;  // G
      pixels[offset + 2] = color & 0xff;         // B
      pixels[offset + 3] = 255;                  // A
    }

    // Draw at native resolution, then let CSS/canvas scaling handle the rest.
    const offscreen = new OffscreenCanvas(SCREEN_W, SCREEN_H);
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

  /** Check if a cartridge is loaded. */
  hasCartridge(): boolean {
    return this.cartridge !== null;
  }

  /** Check if the cartridge is running. */
  isRunning(): boolean {
    return this.cartridge?.isRunning() ?? false;
  }

  /**
   * Save the current cartridge's state to a slot (1-3).
   * Delegates to the cartridge's savegame host function.
   */
  saveState(slot: number): void {
    this.cartridge?.saveState(slot);
  }

  /**
   * Load the current cartridge's state from a slot (1-3).
   * Returns true if a save was found and loaded.
   */
  loadState(slot: number): boolean {
    return this.cartridge?.loadState(slot) ?? false;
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
