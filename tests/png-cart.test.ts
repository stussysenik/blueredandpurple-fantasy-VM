import { describe, it, expect } from "vitest";
import { CartridgePNG } from "../src/kernel/png-cart.js";

describe("CartridgePNG Steganography", () => {
  it("encodes and decodes cartridge data without corruption", () => {
    // Create a mock 160x205 RGBA buffer
    const cardW = 160;
    const cardH = 205;
    const pixels = new Uint8ClampedArray(cardW * cardH * 4);
    pixels.fill(255);

    const testPayload = "BW12:cyber-game:author99:(fn _draw [] (cls 0))";
    (CartridgePNG as any).embedData(pixels, testPayload);

    const extracted = (CartridgePNG as any).extractData(pixels);
    expect(extracted).toBe(testPayload);

    const parsed = CartridgePNG.extractFromImageData({
      data: pixels,
      width: cardW,
      height: cardH,
      colorSpace: "srgb",
    } as ImageData);

    expect(parsed).not.toBeNull();
    expect(parsed?.name).toBe("cyber-game");
    expect(parsed?.author).toBe("author99");
    expect(parsed?.source).toBe("(fn _draw [] (cls 0))");
  });
});
