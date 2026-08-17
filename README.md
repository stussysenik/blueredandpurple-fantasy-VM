# BitWeaver

A tiny fantasy console for making, sharing, and playing 12-bit cartridges. Fennel → Lua → Fengari. In the browser. With CRT glow.

Inspired by PICO-8, but built for the web — every cartridge is a small Lisp program that runs in a sandboxed VM with a fixed 128×128, 16-color display.

## Features

- **Studio** — Write Fennel cartridges in the editor, run them at 60fps with CRT post-processing
- **Procedural Generator** — Synthesize complete cartridges (plasma, starfield, rogue, automata, chiptune) from seeds
- **AI Generation** — Optional Cerebras-powered cartridge synthesis from natural language prompts
- **PNG Cartridges** — Export and import cartridges as steganographic PNG images
- **Play Links** — Share cartridges via URL hash or dedicated play routes
- **Marketplace** — Browse, buy, and sell finished cartridges via Stripe
- **12-bit Display** — Authentic retro palette with scanline and curvature CRT shader

## Quick Start

```bash
npm install
npm run dev
```

## Build & Deploy

```bash
npm run build   # tsc --noEmit && vite build
npm test        # vitest
```

Deployed on Vercel.

## Cartridge API

The Lua host API mirrors PICO-8's minimalist model:

| Function | Description |
|----------|-------------|
| `cls([c])` | Clear screen to color c (0-15) |
| `pset(x, y, c)` | Set pixel |
| `pget(x, y)` | Get pixel |
| `line(x0, y0, x1, y1, c)` | Draw line |
| `rect(x, y, w, h, c)` | Filled rectangle |
| `rectb(x, y, w, h, c)` | Rectangle border |
| `circ(cx, cy, r, c)` | Filled circle |
| `circb(cx, cy, r, c)` | Circle border |
| `print(text, x, y, c)` | Print text (uppercase bitmap font) |
| `btn([i])` | Button state (bitfield or single) |
| `btnp(i)` | Button just-pressed (edge detect) |
| `sfx(n)` | Play sound effect |
| `music(n)` | Play music pattern |
| `flr(x)` | Floor |
| `rnd([n])` | Random float or int |
| `time()` | Seconds since cart start |
| `color(c)` | Set default draw color |
| `screen_w()` / `screen_h()` | Display dimensions (128) |

Define `_init()`, `_update()`, `_draw()` callbacks to build a cartridge.

## Example Cartridge

```fnl
; @name My World
; @author creator
; @version 1.0.0

(var t 0)

(fn _init []
  (cls 0))

(fn _update []
  (set t (+ t 0.02)))

(fn _draw []
  (cls 0)
  (circ 64 64 (+ 20 (* 10 (math.sin t))) 12)
  (print "HELLO" 50 100 15))
```

## Project Structure

```
api/          serverless: Stripe checkout, Cerebras AI generation
src/
  kernel/     VM, framebuffer, palette, audio, input, cartridge system
  crt/        WebGL CRT post-processing renderer
  ui/         Studio UI, gallery, marketplace, cartridge data
  project/    .bwproj bundle format
tests/        vitest suites
```

## Stack

- **Fennel → Lua → Fengari** — Lisp-to-Lua compiled and run in-browser
- **TypeScript + Vite** — type-safe tooling
- **WebGL** — CRT shader (scanlines, curvature, vignette, chromatic aberration)
- **Stripe** — cartridge licensing & creator pass
- **Cerebras** — optional AI-assisted generation

## License

Private — all rights reserved.
