import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { LuaVM } from "../src/kernel/vm.js";
import { Framebuffer } from "../src/kernel/framebuffer.js";
import { Palette } from "../src/kernel/palette.js";
import { registerHostAPI } from "../src/kernel/host-api.js";
import { AudioEngine } from "../src/kernel/audio.js";
import { InputState } from "../src/kernel/input.js";
import { getBitTarget } from "../src/kernel/bit-targets.js";

class MockInput {
  private buttons = [0, 0];
  private prev = [0, 0];
  getButtons() { return this.buttons[0]; }
  isPressed(_p: number, _b: number) { return false; }
  justPressed(_p: number, _b: number) { return false; }
  justReleased(_p: number, _b: number) { return false; }
  endFrame() { this.prev[0] = this.buttons[0]; }
  clear() { this.buttons[0] = 0; this.prev[0] = 0; }
  attach() {}
  detach() {}
}

describe("Host API Integration", () => {
  let vm: LuaVM;
  let fb: Framebuffer;
  let palette: Palette;
  let audio: AudioEngine;
  let input: MockInput;
  const target = getBitTarget(12);

  beforeEach(() => {
    vm = new LuaVM(true);
    fb = new Framebuffer(target);
    palette = new Palette(target);
    audio = new AudioEngine();
    input = new MockInput();
    registerHostAPI(vm, fb, palette, audio, input as unknown as InputState, undefined, target);
  });

  afterEach(() => {
    vm.dispose();
  });

  it("cls clears the framebuffer via Lua", () => {
    fb.pset(5, 5, 3);
    vm.doString("cls(7)");
    expect(fb.data.every((v) => v === 7)).toBe(true);
  });

  it("pset draws a pixel via Lua", () => {
    vm.doString("pset(10, 20, 5)");
    expect(fb.pget(10, 20)).toBe(5);
  });

  it("pget reads a pixel via Lua", () => {
    fb.pset(10, 20, 8);
    vm.doString("x = pget(10, 20)");
    expect(vm.getGlobalNumber("x")).toBe(8);
  });

  it("line draws a line via Lua", () => {
    vm.doString("line(10, 10, 20, 10, 3)");
    for (let x = 10; x <= 20; x++) {
      expect(fb.pget(x, 10)).toBe(3);
    }
  });

  it("rect draws a rectangle via Lua", () => {
    vm.doString("rect(10, 10, 5, 5, 4)");
    expect(fb.pget(12, 12)).toBe(4);
  });

  it("circ draws a circle via Lua", () => {
    vm.doString("circ(64, 64, 10, 6)");
    // Center should be filled
    expect(fb.pget(64, 64)).toBe(6);
  });

  it("print draws text via Lua", () => {
    vm.doString('print("HI", 10, 10, 15)');
    // Check that some pixels were drawn (text is uppercase bitmap)
    let drawn = false;
    for (let y = 10; y < 16; y++) {
      for (let x = 10; x < 18; x++) {
        if (fb.pget(x, y) === 15) drawn = true;
      }
    }
    expect(drawn).toBe(true);
  });

  it("screen_w returns target width", () => {
    vm.doString("w = screen_w()");
    expect(vm.getGlobalNumber("w")).toBe(128);
  });

  it("screen_h returns target height", () => {
    vm.doString("h = screen_h()");
    expect(vm.getGlobalNumber("h")).toBe(128);
  });

  it("bit returns the current target bit level", () => {
    vm.doString("b = bit()");
    expect(vm.getGlobalNumber("b")).toBe(12);
  });

  it("rgb function is available on 16-bit targets", () => {
    const target16 = getBitTarget(16);
    const vm16 = new LuaVM(true);
    const fb16 = new Framebuffer(target16);
    const pal16 = new Palette(target16);
    registerHostAPI(vm16, fb16, pal16, audio, input as unknown as InputState, undefined, target16);
    vm16.doString("c = rgb(255, 128, 0)");
    const color = vm16.getGlobalNumber("c");
    // Should be an RGB565 value
    expect(color).toBeGreaterThan(0);
    vm16.dispose();
  });

  it("tri function is available on 32-bit targets", () => {
    const target32 = getBitTarget(32);
    const vm32 = new LuaVM(true);
    const fb32 = new Framebuffer(target32);
    const pal32 = new Palette(target32);
    registerHostAPI(vm32, fb32, pal32, audio, input as unknown as InputState, undefined, target32);
    vm32.doString("tri(10, 10, 50, 10, 30, 50, 255)");
    // Should have drawn triangle pixels
    expect(fb32.pget(30, 30)).not.toBe(0);
    vm32.dispose();
  });
});
