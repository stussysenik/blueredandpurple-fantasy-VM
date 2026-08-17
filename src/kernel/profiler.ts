/**
 * BitWeaver Kernel — Profiler & Resource Monitor
 * 
 * Instruments the kernel so you can *see* the computer's resources:
 *   - Pixel writes per frame (framebuffer bandwidth)
 *   - VM calls per frame (Lua→TS bridge overhead)
 *   - Audio channels active (sound hardware utilization)
 *   - Frame time (CPU budget: 16.6ms for 60fps)
 *   - Cartridge memory footprint (source size, compiled Lua size)
 * 
 * This is the "understanding of what a computer is" made tangible.
 * Every pixel write costs cycles. Every VM call crosses a bridge.
 * The profiler makes these costs visible.
 */

/** Per-frame statistics. Reset at the start of each frame. */
export interface FrameStats {
  /** Number of individual pixel writes (pset calls). */
  pixelWrites: number;
  /** Number of host API calls (Lua→TS bridge crossings). */
  vmCalls: number;
  /** Number of pixels drawn by line/rect/circ primitives (estimated). */
  primitivePixels: number;
  /** Frame execution time in milliseconds. */
  frameTimeMs: number;
  /** Number of active audio channels. */
  activeAudioChannels: number;
  /** Total pixels in framebuffer (constant: 16384). */
  totalPixels: number;
  /** Percentage of framebuffer written this frame. */
  framebufferCoverage: number;
}

/** Aggregate statistics across many frames. */
export interface AggregateStats {
  fps: number;
  avgFrameTime: number;
  maxFrameTime: number;
  avgPixelWrites: number;
  avgVmCalls: number;
  frameCount: number;
}

/**
 * The profiler. Tracks per-frame resource usage and computes aggregates.
 * Designed to be readable from Lua so cartridges can display their own stats.
 */
export class Profiler {
  private current: FrameStats;
  private history: FrameStats[] = [];
  private readonly maxHistory = 120; // ~2 seconds at 60fps
  private frameStart = 0;
  private writtenPixels: Uint8Array = new Uint8Array(16384);
  private coverageMark = 0;

  constructor() {
    this.current = this.emptyStats();
  }

  /** Start timing a frame. */
  beginFrame(): void {
    this.frameStart = performance.now();
    this.current = this.emptyStats();
    // Track coverage using a generation counter (no array clear needed).
    this.coverageMark++;
  }

  /** End the frame, record timing, push to history. */
  endFrame(): void {
    this.current.frameTimeMs = performance.now() - this.frameStart;
    this.current.framebufferCoverage = this.computeCoverage();
    this.history.push({ ...this.current });
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }

  /** Record a single pixel write. */
  recordPixelWrite(index: number): void {
    this.current.pixelWrites++;
    // Track unique pixel coverage.
    if (this.writtenPixels[index] !== this.coverageMark) {
      this.writtenPixels[index] = this.coverageMark;
      this.current.primitivePixels++;
    }
  }

  /** Record a batch of pixel writes (for line/rect/circ fills). */
  recordPixelBatch(count: number): void {
    this.current.pixelWrites += count;
    this.current.primitivePixels += count;
  }

  /** Record a VM call (Lua→TS bridge crossing). */
  recordVmCall(): void {
    this.current.vmCalls++;
  }

  /** Update active audio channel count. */
  setActiveAudioChannels(count: number): void {
    this.current.activeAudioChannels = count;
  }

  /** Get the current frame's stats. */
  getCurrent(): FrameStats {
    return this.current;
  }

  /** Get aggregate stats over the history window. */
  getAggregate(): AggregateStats {
    const n = this.history.length;
    if (n === 0) {
      return { fps: 0, avgFrameTime: 0, maxFrameTime: 0, avgPixelWrites: 0, avgVmCalls: 0, frameCount: 0 };
    }
    let totalTime = 0;
    let maxTime = 0;
    let totalPixels = 0;
    let totalVm = 0;
    for (const f of this.history) {
      totalTime += f.frameTimeMs;
      if (f.frameTimeMs > maxTime) maxTime = f.frameTimeMs;
      totalPixels += f.pixelWrites;
      totalVm += f.vmCalls;
    }
    const avgTime = totalTime / n;
    return {
      fps: avgTime > 0 ? 1000 / avgTime : 0,
      avgFrameTime: avgTime,
      maxFrameTime: maxTime,
      avgPixelWrites: totalPixels / n,
      avgVmCalls: totalVm / n,
      frameCount: n,
    };
  }

  // ── Internal ────────────────────────────────────────────────────

  private emptyStats(): FrameStats {
    return {
      pixelWrites: 0,
      vmCalls: 0,
      primitivePixels: 0,
      frameTimeMs: 0,
      activeAudioChannels: 0,
      totalPixels: 16384,
      framebufferCoverage: 0,
    };
  }

  /** Compute what percentage of the framebuffer was written this frame. */
  private computeCoverage(): number {
    // Count unique pixels written (tracked via generation counter).
    // We approximate by using primitivePixels / totalPixels.
    return (this.current.primitivePixels / 16384) * 100;
  }
}
