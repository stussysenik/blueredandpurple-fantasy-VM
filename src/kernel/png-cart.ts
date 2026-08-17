/**
 * BitWeaver — PNG Cartridge Steganography & Card Exporter
 * 
 * Allows saving and loading cartridges as standalone, collectible PNG cards
 * (similar to PICO-8 cartridges). The raw Fennel source is steganographically
 * encoded directly into the pixel data (using the least significant bits),
 * and can be read back from any saved PNG file.
 */

import { SCREEN_W, SCREEN_H } from "./types.js";
import { SWEETIE_16 } from "./palette.js";
import { rgb565ToRGBA } from "./bit-targets.js";
import type { BitTarget } from "./bit-targets.js";

const HEADER_MAGIC = "BWVM"; // BitWeaver Virtual Machine Magic signature

export class CartridgePNG {
  /**
   * Generates a canvas containing the retro cartridge artwork with the source
   * code embedded into the image's pixel channels.
   */
  static exportCard(
    framebuffer: Uint8Array | Uint16Array | Uint32Array,
    name: string,
    author: string,
    source: string,
    target?: BitTarget,
  ): HTMLCanvasElement {
    const cardW = 160;
    const cardH = 205;
    const canvas = document.createElement("canvas");
    canvas.width = cardW;
    canvas.height = cardH;
    const ctx = canvas.getContext("2d")!;

    // 1. Draw Cartridge Bezel (Dark metallic slate with bezel borders)
    ctx.fillStyle = "#161622";
    ctx.fillRect(0, 0, cardW, cardH);

    // Bezel border
    ctx.strokeStyle = "#38b764";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, cardW - 8, cardH - 8);

    // Inner cartridge grip grooves
    ctx.fillStyle = "#0c0c14";
    ctx.fillRect(16, 12, cardW - 32, 6);
    ctx.fillRect(16, 22, cardW - 32, 4);

    // 2. Draw Screen Thumbnail (native resolution, scaled to 128x128)
    const thumbX = 16;
    const thumbY = 36;
    const thumbSize = 128;
    const imgData = ctx.createImageData(thumbSize, thumbSize);
    const fbW = target?.width ?? SCREEN_W;
    const fbH = target?.height ?? SCREEN_H;
    
    for (let y = 0; y < thumbSize; y++) {
      for (let x = 0; x < thumbSize; x++) {
        // Map thumbnail pixel to framebuffer pixel
        const fbX = Math.floor(x * fbW / thumbSize);
        const fbY = Math.floor(y * fbH / thumbSize);
        const fbIdx = fbY * fbW + fbX;
        
        let r = 0, g = 0, b = 0;
        
        if (framebuffer instanceof Uint8Array) {
          // Indexed color — use Sweetie-16 palette
          const palIdx = framebuffer[fbIdx] & 0x0f;
          const color = SWEETIE_16[palIdx];
          r = (color >> 16) & 0xff;
          g = (color >> 8) & 0xff;
          b = color & 0xff;
        } else if (framebuffer instanceof Uint16Array) {
          // RGB565 direct color
          const color = rgb565ToRGBA(framebuffer[fbIdx]);
          r = color & 0xff;
          g = (color >> 8) & 0xff;
          b = (color >> 16) & 0xff;
        } else if (framebuffer instanceof Uint32Array) {
          // RGBA direct color
          const color = framebuffer[fbIdx];
          r = color & 0xff;
          g = (color >> 8) & 0xff;
          b = (color >> 16) & 0xff;
        }
        
        const offset = (y * thumbSize + x) * 4;
        imgData.data[offset] = r;
        imgData.data[offset + 1] = g;
        imgData.data[offset + 2] = b;
        imgData.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(imgData, thumbX, thumbY);

    // Thumbnail frame
    ctx.strokeStyle = "#2a2a3a";
    ctx.lineWidth = 1;
    ctx.strokeRect(thumbX - 1, thumbY - 1, thumbSize + 2, thumbSize + 2);

    // 3. Draw Label & Typography
    ctx.fillStyle = "#ffcd75";
    ctx.font = "bold 9px monospace";
    ctx.fillText(name.toUpperCase().slice(0, 18), 16, 178);

    ctx.fillStyle = "#94b0c2";
    ctx.font = "8px monospace";
    ctx.fillText(`BY ${author.toUpperCase().slice(0, 16)}`, 16, 190);

    ctx.fillStyle = "#a7f070";
    ctx.font = "7px monospace";
    ctx.fillText(target ? `BITWEAVER-${target.id}` : "BITWEAVER-VM", 92, 198);

    // 4. Steganographically embed the source into the canvas pixels
    const fullImg = ctx.getImageData(0, 0, cardW, cardH);
    CartridgePNG.embedData(fullImg.data, `${HEADER_MAGIC}:${name}:${author}:${source}`);
    ctx.putImageData(fullImg, 0, 0);

    return canvas;
  }

  /**
   * Decodes a cartridge source string from an Image or ImageData.
   */
  static extractFromImageData(imgData: ImageData): { name: string; author: string; source: string } | null {
    const raw = CartridgePNG.extractData(imgData.data);
    if (!raw || !raw.startsWith(HEADER_MAGIC + ":")) {
      return null;
    }
    const parts = raw.split(":");
    if (parts.length < 4) return null;
    const name = parts[1];
    const author = parts[2];
    const source = parts.slice(3).join(":");
    return { name, author, source };
  }

  private static embedData(pixels: Uint8ClampedArray, payload: string): void {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(payload);
    const len = bytes.length;

    // Header: 4 bytes length
    const lenBytes = [
      (len >> 24) & 0xff,
      (len >> 16) & 0xff,
      (len >> 8) & 0xff,
      len & 0xff,
    ];

    const allBytes = new Uint8Array(4 + len);
    allBytes.set(lenBytes, 0);
    allBytes.set(bytes, 4);

    let bitIdx = 0;
    const totalBits = allBytes.length * 8;

    for (let i = 0; i < pixels.length && bitIdx < totalBits; i++) {
      if (i % 4 === 3) continue; // skip alpha

      const bytePos = Math.floor(bitIdx / 8);
      const bitPos = 7 - (bitIdx % 8);
      const bit = (allBytes[bytePos] >> bitPos) & 1;

      pixels[i] = (pixels[i] & 0xfe) | bit;
      bitIdx++;
    }
  }

  private static extractData(pixels: Uint8ClampedArray): string | null {
    let pixelIdx = 0;
    let bitIdx = 0;
    let len = 0;

    // Read 32 bits (4 bytes length)
    for (; pixelIdx < pixels.length && bitIdx < 32; pixelIdx++) {
      if (pixelIdx % 4 === 3) continue;
      const bit = pixels[pixelIdx] & 1;
      len = (len << 1) | bit;
      bitIdx++;
    }

    if (len <= 0 || len > 200000) return null;

    const dataBytes = new Uint8Array(len);
    let bytePos = 0;
    let currentByte = 0;
    let currentBits = 0;

    for (; pixelIdx < pixels.length && bytePos < len; pixelIdx++) {
      if (pixelIdx % 4 === 3) continue;

      const bit = pixels[pixelIdx] & 1;
      currentByte = (currentByte << 1) | bit;
      currentBits++;

      if (currentBits === 8) {
        dataBytes[bytePos] = currentByte;
        bytePos++;
        currentByte = 0;
        currentBits = 0;
      }
    }

    const decoder = new TextDecoder();
    return decoder.decode(dataBytes);
  }
}
