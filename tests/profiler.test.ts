import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Profiler } from "../src/kernel/profiler.js";
import { Framebuffer } from "../src/kernel/framebuffer.js";
import { Palette } from "../src/kernel/palette.js";
import { LuaVM } from "../src/kernel/vm.js";
import { registerHostAPI } from "../src/kernel/host-api.js";
import { AudioEngine } from "../src/kernel/audio.js";
import { InputState } from "../src/kernel/input.js";
import { getBitTarget } from "../src/kernel/bit-targets.js";

/**
 * A minimal mock of InputState that doesn't need a real DOM window.
 */
class MockInput {
  private buttons = [0, 0];
  getButtons() { return this.buttons[0]; }
  isPressed() { return false; }
  justPressed() { return false; }
  justReleased() { return false; }
  endFrame() {}
  clear() { this.buttons[0] = 0; }
  attach() {}
  detach() {}
}

describe("Profiler", () => {
  let profiler: Profiler;

  beforeEach(() => {
    profiler = new Profiler();
  });

  it("starts with empty current stats", () => {
    const cur = profiler.getCurrent();
    expect(cur.pixelWrites).toBe(0);
    expect(cur.vmCalls).toBe(0);
    expect(cur.primitivePixels).toBe(0);
    expect(cur.frameTimeMs).toBe(0);
    expect(cur.activeAudioChannels).toBe(0);
    expect(cur.totalPixels).toBe(16384);
    expect(cur.framebufferCoverage).toBe(0);
  });

  it("beginFrame resets current stats", () => {
    profiler.recordPixelWrite(100);
    profiler.recordVmCall();
    profiler.beginFrame();
    const cur = profiler.getCurrent();
    expect(cur.pixelWrites).toBe(0);
    expect(cur.vmCalls).toBe(0);
  });

  it("recordPixelWrite increments pixelWrites", () => {
    profiler.beginFrame();
    profiler.recordPixelWrite(50);
    profiler.recordPixelWrite(60);
    expect(profiler.getCurrent().pixelWrites).toBe(2);
  });

  it("recordPixelWrite tracks unique coverage", () => {
    profiler.beginFrame();
    // Writing the same pixel twice: pixelWrites counts every call,
    // but primitivePixels only counts unique pixels.
    profiler.recordPixelWrite(50);
    profiler.recordPixelWrite(50);
    profiler.recordPixelWrite(51);
    expect(profiler.getCurrent().pixelWrites).toBe(3);
    expect(profiler.getCurrent().primitivePixels).toBe(2);
  });

  it("recordPixelBatch adds to pixelWrites and primitivePixels", () => {
    profiler.beginFrame();
    profiler.recordPixelBatch(100);
    expect(profiler.getCurrent().pixelWrites).toBe(100);
    expect(profiler.getCurrent().primitivePixels).toBe(100);
  });

  it("recordVmCall increments vmCalls", () => {
    profiler.beginFrame();
    profiler.recordVmCall();
    profiler.recordVmCall();
    profiler.recordVmCall();
    expect(profiler.getCurrent().vmCalls).toBe(3);
  });

  it("setActiveAudioChannels updates the count", () => {
    profiler.beginFrame();
    profiler.setActiveAudioChannels(2);
    expect(profiler.getCurrent().activeAudioChannels).toBe(2);
  });

  it("endFrame records frame time", () => {
    profiler.beginFrame();
    profiler.endFrame();
    // Frame time should be >= 0 (it's very fast in tests).
    expect(profiler.getCurrent().frameTimeMs).toBeGreaterThanOrEqual(0);
  });

  it("getAggregate returns zeros with no history", () => {
    const agg = profiler.getAggregate();
    expect(agg.fps).toBe(0);
    expect(agg.avgFrameTime).toBe(0);
    expect(agg.maxFrameTime).toBe(0);
    expect(agg.avgPixelWrites).toBe(0);
    expect(agg.avgVmCalls).toBe(0);
    expect(agg.frameCount).toBe(0);
  });

  it("getAggregate computes averages over history", () => {
    // Simulate 3 frames.
    for (let i = 0; i < 3; i++) {
      profiler.beginFrame();
      profiler.recordPixelWrite(i);
      profiler.recordVmCall();
      profiler.endFrame();
    }
    const agg = profiler.getAggregate();
    expect(agg.frameCount).toBe(3);
    expect(agg.avgPixelWrites).toBeCloseTo(1, 5); // (0+1+2)/3
    expect(agg.avgVmCalls).toBeCloseTo(1, 5); // 3/3
  });

  it("history is capped at maxHistory frames", () => {
    // The profiler caps history at 120 frames.
    for (let i = 0; i < 130; i++) {
      profiler.beginFrame();
      profiler.endFrame();
    }
    const agg = profiler.getAggregate();
    expect(agg.frameCount).toBe(120);
  });
});

describe("Framebuffer profiler callbacks", () => {
  const target = getBitTarget(12);

  it("fires setPixelWriteCallback on pset", () => {
    const fb = new Framebuffer(target);
    const written: number[] = [];
    fb.setPixelWriteCallback((idx) => written.push(idx));

    fb.pset(5, 10, 3);
    expect(written.length).toBe(1);
    expect(written[0]).toBe(10 * 128 + 5); // row-major index
  });

  it("does not fire callback for out-of-bounds pset", () => {
    const fb = new Framebuffer(target);
    const written: number[] = [];
    fb.setPixelWriteCallback((idx) => written.push(idx));

    fb.pset(-1, 0, 3);
    fb.pset(0, 999, 3);
    expect(written.length).toBe(0);
  });

  it("fires setBatchWriteCallback on cls", () => {
    const fb = new Framebuffer(target);
    const batches: number[] = [];
    fb.setBatchWriteCallback((count) => batches.push(count));

    fb.cls(5);
    expect(batches.length).toBe(1);
    expect(batches[0]).toBe(128 * 128); // all pixels
  });

  it("fires batch callback from hline (via circ)", () => {
    const fb = new Framebuffer(target);
    let totalBatch = 0;
    fb.setBatchWriteCallback((count) => { totalBatch += count; });

    // circ uses hline internally which fires batch callbacks.
    fb.circ(64, 64, 10, 5);
    expect(totalBatch).toBeGreaterThan(0);
  });

  it("disables callbacks when set to null", () => {
    const fb = new Framebuffer(target);
    const written: number[] = [];
    fb.setPixelWriteCallback((idx) => written.push(idx));
    fb.pset(1, 1, 3);
    expect(written.length).toBe(1);

    fb.setPixelWriteCallback(null);
    fb.pset(2, 2, 3);
    expect(written.length).toBe(1); // no new writes tracked
  });
});

describe("Profiler host API (stat)", () => {
  let vm: LuaVM;
  let fb: Framebuffer;
  let audio: AudioEngine;
  let input: MockInput;
  let profiler: Profiler;

  const target = getBitTarget(12);

  beforeEach(() => {
    vm = new LuaVM(true);
    fb = new Framebuffer(target);
    audio = new AudioEngine();
    input = new MockInput();
    profiler = new Profiler();
    const palette = new Palette(target);
    registerHostAPI(vm, fb, palette, audio, input as unknown as InputState, profiler, target);

    // Wire profiler to framebuffer.
    fb.setPixelWriteCallback((index) => profiler.recordPixelWrite(index));
    fb.setBatchWriteCallback((count) => profiler.recordPixelBatch(count));
  });

  afterEach(() => {
    vm.dispose();
  });

  it("stat(1) returns pixel writes", () => {
    profiler.beginFrame();
    fb.pset(10, 10, 5);
    fb.pset(20, 20, 5);
    vm.doString("result = stat(1)");
    expect(vm.getGlobalNumber("result")).toBe(2);
  });

  it("stat(2) returns VM calls", () => {
    profiler.beginFrame();
    // Calling cls via Lua triggers a VM call.
    vm.doString("cls(3)");
    vm.doString("result = stat(2)");
    // At least 1 VM call (cls), plus the stat call itself.
    expect(vm.getGlobalNumber("result")).toBeGreaterThanOrEqual(1);
  });

  it("stat(3) returns frame time", () => {
    profiler.beginFrame();
    profiler.endFrame();
    vm.doString("result = stat(3)");
    expect(vm.getGlobalNumber("result")).toBeGreaterThanOrEqual(0);
  });

  it("stat(4) returns estimated fps", () => {
    // Run a few frames to populate history.
    for (let i = 0; i < 5; i++) {
      profiler.beginFrame();
      profiler.endFrame();
    }
    vm.doString("result = stat(4)");
    const fps = vm.getGlobalNumber("result");
    expect(fps).toBeGreaterThan(0);
  });

  it("stat(5) returns framebuffer coverage", () => {
    profiler.beginFrame();
    fb.pset(0, 0, 1);
    fb.pset(1, 0, 1);
    profiler.endFrame();
    vm.doString("result = stat(5)");
    const coverage = vm.getGlobalNumber("result");
    expect(coverage).toBeGreaterThan(0);
    expect(coverage).toBeLessThan(1); // 2 pixels out of 16384
  });

  it("stat(99) returns 0 for unknown id", () => {
    vm.doString("result = stat(99)");
    expect(vm.getGlobalNumber("result")).toBe(0);
  });

  it("without profiler, stat is not registered", () => {
    const vm2 = new LuaVM(true);
    const fb2 = new Framebuffer(getBitTarget(12));
    const pal2 = new Palette(getBitTarget(12));
    registerHostAPI(vm2, fb2, pal2, audio, input as unknown as InputState, undefined, getBitTarget(12));
    expect(vm2.hasFunction("stat")).toBe(false);
    vm2.dispose();
  });
});
