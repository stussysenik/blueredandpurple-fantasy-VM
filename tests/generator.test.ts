import { describe, it, expect } from "vitest";
import { CartridgeGenerator } from "../src/kernel/generator.js";

describe("CartridgeGenerator", () => {
  it("generates valid plasma cartridge source code", () => {
    const cart = CartridgeGenerator.generate({ genre: "plasma", title: "test-plasma" });
    expect(cart.name).toBe("test-plasma");
    expect(cart.source).toContain("@name test-plasma");
    expect(cart.source).toContain("(fn _draw []");
    expect(cart.source).toContain("(fn _update []");
  });

  it("generates starfield cartridge", () => {
    const cart = CartridgeGenerator.generate({ genre: "starfield" });
    expect(cart.source).toContain("WARP-DRIVE");
    expect(cart.source).toContain("spawn-star");
  });

  it("generates rogue cartridge", () => {
    const cart = CartridgeGenerator.generate({ genre: "rogue" });
    expect(cart.source).toContain("health");
    expect(cart.source).toContain("cores");
  });

  it("generates cellular automata cartridge", () => {
    const cart = CartridgeGenerator.generate({ genre: "automata" });
    expect(cart.source).toContain("CELLULAR LIFE");
    expect(cart.source).toContain("get-cell");
  });

  it("generates chiptune synth cartridge", () => {
    const cart = CartridgeGenerator.generate({ genre: "chiptune" });
    expect(cart.source).toContain("SYNTH MATRIX");
    expect(cart.source).toContain("sfx");
  });
});
