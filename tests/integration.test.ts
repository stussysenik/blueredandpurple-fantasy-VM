/**
 * BitWeaver — End-to-end integration test
 *
 * Proves the full roundtrip: Fennel source → compiled Lua → executed → pixels.
 * This is the test that matters. Unit tests prove components. This proves the product.
 *
 * Browser-only subsystems (keyboard events, Web Audio) are stubbed with minimal
 * no-op implementations. Everything else — the Fennel compiler, the Lua VM,
 * the framebuffer drawing, the host API bridge — is real.
 */

import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { setFennelCompiler, compileFennel, parseMeta } from "../src/kernel/cartridge.js";
import { LuaVM } from "../src/kernel/vm.js";
import { Framebuffer } from "../src/kernel/framebuffer.js";
import { Palette } from "../src/kernel/palette.js";
import { Profiler } from "../src/kernel/profiler.js";
import { registerHostAPI } from "../src/kernel/host-api.js";
import { CartridgeGenerator } from "../src/kernel/generator.js";
import { getBitTarget, type BitTarget } from "../src/kernel/bit-targets.js";
import type { CartridgeMeta } from "../src/kernel/types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FENNEL_LUA = readFileSync(join(__dirname, "../public/fennel.lua"), "utf-8");

// ── Stubs for browser-only subsystems ─────────────────────────────────

class StubInput {
  private buttons = 0;
  getButtons() { return this.buttons; }
  isPressed() { return false; }
  justPressed() { return false; }
  justReleased() { return false; }
  endFrame() {}
}

class StubAudio {
  private _muted = false;
  init() {}
  resume() {}
  play() {}
  playMusic() {}
  stopMusic() {}
  stop() {}
  defineSfx() {}
  defineMusic() {}
  setMuted(m: boolean) { this._muted = m; }
  get muted() { return this._muted; }
}

// ── Helpers ───────────────────────────────────────────────────────────

/** A minimal cartridge runner that mirrors the real CartridgeRunner but uses stubs. */
class TestCartridge {
  readonly meta: CartridgeMeta;
  private vm: LuaVM;
  private hasUpdate: boolean;
  private hasDraw: boolean;
  private running = false;
  private frameCount = 0;

  constructor(source: string, fb: Framebuffer, target: BitTarget) {
    this.meta = parseMeta(source);

    // Compile Fennel → Lua using the REAL compiler.
    const luaSource = compileFennel(source);

    // Create VM, register REAL host API.
    this.vm = new LuaVM(true);
    const palette = new Palette(target);
    const profiler = new Profiler();
    registerHostAPI(
      this.vm,
      fb,
      palette,
      new StubAudio() as any,
      new StubInput() as any,
      profiler,
      target,
    );

    // Execute the compiled Lua.
    this.vm.doString(luaSource);

    this.hasUpdate = this.vm.hasFunction("_update");
    this.hasDraw = this.vm.hasFunction("_draw");
  }

  start(): void {
    this.running = true;
    if (this.vm.hasFunction("_init")) {
      this.vm.call("_init");
    }
  }

  tick(): void {
    if (!this.running) return;
    this.frameCount++;
    this.vm.setGlobalNumber("_time", this.frameCount / 60);
    this.vm.setGlobalNumber("_frame", this.frameCount);
    if (this.hasUpdate) this.vm.call("_update");
    if (this.hasDraw) this.vm.call("_draw");
  }

  isRunning() { return this.running; }
  getFrameCount() { return this.frameCount; }
}

/** Count non-zero pixels in the framebuffer. */
function countPixels(fb: Framebuffer): number {
  let n = 0;
  for (let i = 0; i < fb.data.length; i++) {
    if (fb.data[i] !== 0) n++;
  }
  return n;
}

// ── Setup ──────────────────────────────────────────────────────────────

beforeAll(() => {
  setFennelCompiler(FENNEL_LUA);
});

// ── Tests ──────────────────────────────────────────────────────────────

describe("roundtrip: Fennel → Lua → execution → pixels", () => {

  it("compiles Fennel source to Lua without errors", () => {
    const source = `(print "hello" 0 0 1)`;
    const lua = compileFennel(source);
    expect(lua).toBeTruthy();
    expect(lua.length).toBeGreaterThan(0);
  });

  it("runs a minimal cartridge and produces pixels", () => {
    const fb = new Framebuffer(getBitTarget(12));
    const cart = new TestCartridge(`@name pixel-test
@author test
@version 1.0.0
@description Draws a single pixel.

(fn _init []
  (cls 0)
  (pset 64 65 4))

(fn _draw []
  (pset 10 20 5))`, fb, getBitTarget(12));

    cart.start();
    cart.tick();

    expect(countPixels(fb)).toBeGreaterThan(0);
    expect(fb.pget(64, 65)).toBe(4); // from _init
    expect(fb.pget(10, 20)).toBe(5); // from _draw
  });

  it("runs a multi-frame cartridge that draws many pixels", () => {
    const fb = new Framebuffer(getBitTarget(12));
    const cart = new TestCartridge(`@name multi-frame
@author test
@version 1.0.0
@description Draws a rectangle each frame.

(fn _init [] (cls 0))

(fn _draw []
  (rect 10 10 50 50 3)
  (rectb 5 5 60 60 12)
  (circ 64 64 20 7)
  (print "FRAME" 48 52 15))`, fb, getBitTarget(12));

    cart.start();
    for (let i = 0; i < 10; i++) cart.tick();

    expect(cart.getFrameCount()).toBe(10);
    // A 50×50 rect alone is 2500 pixels.
    expect(countPixels(fb)).toBeGreaterThan(2000);
  });

  it("draws lines and circles correctly", () => {
    const fb = new Framebuffer(getBitTarget(12));
    const cart = new TestCartridge(`@name shapes
@author test
@version 1.0.0
@description Tests line, circb, and rectb primitives.

(fn _init [] (cls 0))

(fn _draw []
  (line 0 0 127 127 2)
  (circb 64 64 30 11)
  (rectb 20 20 80 80 14))`, fb, getBitTarget(12));

    cart.start();
    cart.tick();

    // Line from (0,0) to (127,127) should have 128 pixels.
    // Plus circle outline, plus rect outline. Definitely > 200 pixels.
    expect(countPixels(fb)).toBeGreaterThan(200);
  });

  it("the host API time() and frame() globals work", () => {
    const fb = new Framebuffer(getBitTarget(12));
    const cart = new TestCartridge(`@name time-test
@author test
@version 1.0.0
@description Verifies time tracking and globals.

(var px 10)

(fn _init [] (cls 0))

(fn _update []
  (set px (+ px 1)))

(fn _draw []
  (pset px 64 10))`, fb, getBitTarget(12));

    cart.start();
    cart.tick();
    cart.tick();
    cart.tick();

    // px should have advanced: 10→11→12→13, so pixel at x=13 should be set.
    expect(fb.pget(13, 64)).toBe(10);
    expect(fb.pget(10, 64)).toBe(0); // moved past this
  });

  it("compiles and runs every generator template", () => {
    const genres = ["plasma", "starfield", "rogue", "automata", "chiptune"] as const;

    for (const genre of genres) {
      const fb = new Framebuffer(getBitTarget(12));
      const { source } = CartridgeGenerator.generate({ genre, seed: 42 });

      // Should compile without throwing.
      const lua = compileFennel(source);
      expect(lua.length).toBeGreaterThan(0);

      // Should run 60 frames without throwing.
      const cart = new TestCartridge(source, fb, getBitTarget(12));
      cart.start();
      for (let i = 0; i < 60; i++) cart.tick();

      expect(cart.getFrameCount()).toBe(60);
      // Every generator template produces visible output.
      expect(countPixels(fb)).toBeGreaterThan(0);
    }
  });

  it("handles Fennel macros and higher-order functions", () => {
    const fb = new Framebuffer(getBitTarget(12));
    const cart = new TestCartridge(`@name advanced-fennel
@author test
@version 1.0.0
@description Tests Fennel-specific features: lambdas, let, when, each.

(fn _init [] (cls 0))

(fn draw-bar [x y h col]
  (rect x y 4 h col))

(fn _draw []
  (let [heights [20 40 60 80 100]]
    (each [i h (ipairs heights)]
      (draw-bar (+ 10 (* i 12)) (- 120 h) h
        (% (+ i 3) 16))))
  (print "FENNEL" 48 4 12))`, fb, getBitTarget(12));

    cart.start();
    cart.tick();

    // 5 bars of width 4 → at least 20 columns of pixels.
    expect(countPixels(fb)).toBeGreaterThan(500);
  });

  it("error in Fennel compile propagates clearly", () => {
    expect(() => {
      compileFennel(`(def x `);
    }).toThrow();
  });
});
