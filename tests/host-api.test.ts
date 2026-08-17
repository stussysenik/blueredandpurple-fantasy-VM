import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { LuaVM } from "../src/kernel/vm.js";
import { Framebuffer } from "../src/kernel/framebuffer.js";
import { registerHostAPI } from "../src/kernel/host-api.js";
import { AudioEngine } from "../src/kernel/audio.js";
import { InputState } from "../src/kernel/input.js";

/**
 * A minimal mock of InputState that doesn't need a real DOM window.
 * We override the methods that touch `window`.
 */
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
  let audio: AudioEngine;
  let input: MockInput;

  beforeEach(() => {
    vm = new LuaVM(true);
    fb = new Framebuffer();
    audio = new AudioEngine();
    input = new MockInput();
    registerHostAPI(vm, fb, audio, input as unknown as InputState);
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
    fb.pset(15, 15, 9);
    vm.doString("result = pget(15, 15)");
    expect(vm.getGlobalNumber("result")).toBe(9);
  });

  it("line draws a line via Lua", () => {
    vm.doString("line(10, 10, 20, 10, 3)");
    expect(fb.pget(10, 10)).toBe(3);
    expect(fb.pget(15, 10)).toBe(3);
    expect(fb.pget(20, 10)).toBe(3);
  });

  it("rect draws a filled rectangle via Lua", () => {
    vm.doString("rect(10, 10, 5, 3, 6)");
    expect(fb.pget(12, 11)).toBe(6);
    expect(fb.pget(9, 11)).toBe(0); // outside
  });

  it("rectb draws a rectangle outline via Lua", () => {
    vm.doString("rectb(10, 10, 5, 3, 7)");
    expect(fb.pget(10, 10)).toBe(7); // corner
    expect(fb.pget(12, 11)).toBe(0); // center (not drawn)
  });

  it("circ draws a filled circle via Lua", () => {
    vm.doString("circ(64, 64, 10, 9)");
    expect(fb.pget(64, 64)).toBe(9); // center
  });

  it("circb draws a circle outline via Lua", () => {
    vm.doString("circb(64, 64, 8, 3)");
    expect(fb.pget(64, 64)).toBe(0); // center (not drawn)
    expect(fb.pget(72, 64)).toBe(3); // edge
  });

  it("print draws text via Lua", () => {
    vm.doString('print("A", 10, 10, 4)');
    // The letter 'A' should draw some pixels near (10, 10).
    // We just verify at least one pixel was drawn in the region.
    let drawn = 0;
    for (let y = 10; y < 16; y++) {
      for (let x = 10; x < 14; x++) {
        if (fb.pget(x, y) === 4) drawn++;
      }
    }
    expect(drawn).toBeGreaterThan(0);
  });

  it("flr floors a number via Lua", () => {
    vm.doString("result = flr(3.7)");
    expect(vm.getGlobalNumber("result")).toBe(3);
  });

  it("rnd returns a number in [1, n]", () => {
    vm.doString("r = rnd(10)");
    const r = vm.getGlobalNumber("r");
    expect(r).toBeGreaterThanOrEqual(1);
    expect(r).toBeLessThanOrEqual(10);
  });

  it("screen_w and screen_h return dimensions", () => {
    vm.doString("w = screen_w(); h = screen_h()");
    expect(vm.getGlobalNumber("w")).toBe(128);
    expect(vm.getGlobalNumber("h")).toBe(128);
  });

  it("a full _draw cycle works", () => {
    vm.doString(`
      function _draw()
        cls(0)
        rect(10, 10, 20, 20, 5)
        print("HI", 50, 50, 4)
      end
    `);
    vm.call("_draw");
    // Verify the rect was drawn.
    expect(fb.pget(15, 15)).toBe(5);
  });

  it("Lua can define and call functions that use the API", () => {
    vm.doString(`
      function box(x, y, c)
        rect(x, y, 8, 8, c)
      end
      box(30, 30, 11)
    `);
    expect(fb.pget(34, 34)).toBe(11);
  });
});
