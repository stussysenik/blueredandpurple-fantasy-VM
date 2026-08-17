# BitWeaver

> A multi-bit fantasy console for making, sharing, and playing cartridges.
> **Fennel → Lua → Fengari. In the browser. With CRT glow.**
> **Supports 8, 12, 16, 32, and 64-bit cartridges.**

![BitWeaver](https://img.shields.io/badge/multi--bit-8%2F12%2F16%2F32%2F64-7c3aed?style=flat-square) ![Fennel](https://img.shields.io/badge/Fennel→Lua-fengari-16a34a?style=flat-square) ![CRT](https://img.shields.io/badge/CRT-shader-f59e0b?style=flat-square)

**BitWeaver** is a fantasy console inspired by PICO-8, built for the web. Cartridges are **Fennel** (Lisp) programs that compile to Lua and run in a sandboxed VM. Five bit targets let you choose your era — from constrained 8-bit retro to premium 64-bit HD.

---

## The Idea

Most game engines give you everything. BitWeaver gives you almost nothing — and that's the point.

**Five machines, one API.** Write once, target any bit level. The same `cls()`, `pset()`, `print()` calls work everywhere — the machine underneath adapts.

---

## Bit Targets

| Target | Resolution | Colors | Audio | API Features |
|--------|-----------|--------|-------|-------------|
| **8-bit** | 256×240 | 256 (indexed) | 4 ch | Classic PICO-8 style |
| **12-bit** | 128×128 | 16 (indexed) | 4 ch | Original BitWeaver |
| **16-bit** | 320×240 | 65,536 (RGB565) | 6 ch | `rgb()`, `lerp()`, `clamp()`, `atan2()` |
| **32-bit** | 640×480 | 16.7M + alpha | 8 ch | + `tri()`, `alpha()`, sprite rotation |
| **64-bit** | 1280×720 | 16.7M + alpha | 16 ch | + `camera()`, shaders, particles, reverb |

### How It Works

Each cartridge declares its target via `@bit N` in metadata:

```fennel
; @name Space Shooter
; @author Developer
; @bit 64
; @genre shmup

(fn _init []
  (cls 0))

(fn _draw []
  ; rgb() available on 16-bit+
  (var starColor (rgb 255 255 200))
  (pset (rnd 1280) (rnd 720) starColor))
```

When loaded, the kernel reconfigures its framebuffer, palette, audio, and host API to match the target. Switch cartridges and the machine transforms.

---

## Features

### 🎮 Studio — Write, Run, Play
Built-in code editor with syntax highlighting, one-click run, and live reload. Write cartridges in **Fennel** (Lisp) or **raw Lua** — the kernel auto-detects the language. Compile to Lua on the fly (or skip compilation entirely for Lua), run at 60fps with CRT post-processing.

### 🎯 Bit Target Selector
Choose your target before writing — or let the cartridge decide. The selector shows resolution, color depth, and available features for each target.

### 🛠️ Cartridge Builder
Programmatic API for building sophisticated multi-asset cartridges:

```typescript
import { CartridgeBuilder, fromTemplate } from "bitweaver";

// Quick build
const cart = new CartridgeBuilder()
  .name("Platformer")
  .target(32)
  .genre("platformer")
  .code(myFennelCode)
  .config({ gravity: 0.5, lives: 3 })
  .build();

// From template
const shmup = fromTemplate("shmup", 64, "Space Warriors");
```

### ✨ Procedural Generator
Synthesize complete, playable cartridges from seeds. Choose a genre — **plasma**, **starfield**, **rogue**, **automata**, **chiptune** — and get a unique cartridge you can immediately play and edit.

### 🧠 NLP Prompt Distillation
Type a plain-language game description — *"a frantic neon racer with explosions"* — and the built-in distiller extracts genre, difficulty, speed, density, bit target, and visual style. No external NLP libraries — pure pattern matching optimized for game vocabulary, fast enough to run on every keystroke.

### 🤖 AI Generation (Optional)
Powered by Cerebras. Describe the game in plain language and get a playable first draft.

### 🖼️ PNG Cartridges
Export and import cartridges as **steganographic PNG images**. The game lives inside the pixels. Works at any bit target.

### 🔗 Play Links & Marketplace
Share cartridges via URL. Browse, buy, and sell via Stripe.

### 📺 Adaptive CRT Shader
A full WebGL CRT post-processing pipeline that adapts to any resolution — scanlines, curvature, vignette, chromatic aberration, phosphor glow.

### 🎬 Boot Sequence
Power-on animation that makes the frontend feel like starting a real game machine — kernel version, subsystem checks, and a blinking cursor.

### 🎮 Controls Overlay
On-screen display showing the current button mapping, with per-cartridge control hints from `@controls` metadata. Toggleable with the Keys button.

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` and start making.

### Build & Test

```bash
npm run build   # tsc --noEmit && vite build
npm test        # vitest (134 tests)
```

---

## Architecture

```
┌─────────────┐     ┌──────────┐     ┌─────────┐     ┌──────────────┐
│  Fennel src  │ ──► │  Lua AST │ ──► │ Fengari │ ──► │ Framebuffer   │
│  (@bit 64)   │     │  (compile)│     │  (VM)   │     │  (1280×720)   │
└─────────────┘     └──────────┘     └─────────┘     └──────┬───────┘
                                                            │
                                                            ▼
                                                     ┌──────────────┐
                                                     │ CRT Shader    │
                                                     │ (WebGL)       │
                                                     └──────────────┘
```

### Dual Language Support

BitWeaver runs both **Fennel** (Lisp → Lua) and **raw Lua** cartridges. The kernel auto-detects the language:

- **@lang lua** metadata tag forces Lua mode
- **@lang fennel** forces Fennel mode
- **Heuristic detection**: `(fn ...)`, `(let [...]`, `(var ...)` → Fennel; `function foo()`, `local function foo()` → Lua

Raw Lua cartridges skip the Fennel compiler entirely — metadata is stripped and the code runs as-is in Fengari. Both language paths share the same host API, framebuffer, palette, and audio subsystems.

```lua
-- @lang lua
-- @name neon-rush
-- @author bitweaver
-- @bit 64
-- @genre racing
-- @controls Arrow Keys + Z

local t = 0
local state = "title"

function _init()
  cls(0)
end
```

### Kernel Adaptation

When a cartridge loads, the kernel:

1. **Parses `@bit N`** from cartridge metadata
2. **Selects the BitTarget** (8, 12, 16, 32, or 64)
3. **Creates a new Framebuffer** matching the target's resolution and color mode
4. **Creates a new Palette** (16 colors, 256 colors, or direct RGB)
5. **Configures the Audio Engine** for the target's channel count
6. **Registers the Host API** with target-appropriate functions

The process is fast enough to hot-swap cartridges without page reload.

### Color Modes

| Mode | Storage | Used By | Palette |
|------|---------|---------|---------|
| `indexed-4bit` | Uint8Array (1B/pixel) | BIT_12 | 16 colors (Sweetie-16) |
| `indexed-8bit` | Uint8Array (1B/pixel) | BIT_8 | 256 colors (color cube) |
| `direct-rgb565` | Uint16Array (2B/pixel) | BIT_16 | None (65,536 colors) |
| `direct-rgba` | Uint32Array (4B/pixel) | BIT_32, BIT_64 | None (16.7M + alpha) |

---

## Cartridge API

### Drawing (All Targets)

| Function | Description |
|----------|-------------|
| `cls([c])` | Clear screen to color c |
| `pset(x, y, c)` | Set pixel |
| `pget(x, y)` | Get pixel |
| `line(x0, y0, x1, y1, c)` | Draw line |
| `rect(x, y, w, h, c)` | Filled rectangle |
| `rectb(x, y, w, h, c)` | Rectangle border |
| `circ(cx, cy, r, c)` | Filled circle |
| `circb(cx, cy, r, c)` | Circle border |
| `print(text, x, y, c)` | Print text (uppercase bitmap font) |
| `color(c)` | Set default draw color |

### 16-bit+ Functions

| Function | Description |
|----------|-------------|
| `rgb(r, g, b, [a])` | Create color from components |
| `lerp(a, b, t)` | Linear interpolation |
| `clamp(v, lo, hi)` | Clamp value |
| `dist(x1, y1, x2, y2)` | Distance between points |
| `atan2(dy, dx)` | Arctangent (angle between points) |

### 32-bit+ Functions

| Function | Description |
|----------|-------------|
| `tri(x0,y0,x1,y1,x2,y2,c)` | Filled triangle |
| `trib(x0,y0,x1,y1,x2,y2,c)` | Triangle outline |
| `alpha(a)` | Set global alpha for blending |

### 64-bit Functions

| Function | Description |
|----------|-------------|
| `camera(x, y)` | Set viewport offset |

### Input, Audio, Utility

| Function | Description |
|----------|-------------|
| `btn([i])` | Button state (bitfield or single) |
| `btnp(i)` | Button just-pressed (edge detect) |
| `sfx(n)` | Play sound effect |
| `music(n)` | Play music pattern |
| `screen_w()` | Display width (target-dependent) |
| `screen_h()` | Display height (target-dependent) |
| `bit()` | Current target bit level |
| `flr(x)` | Floor |
| `rnd([n])` | Random |
| `time()` | Seconds since cart start |
| `savegame(slot)` | Save state (1-3) |
| `loadgame(slot)` | Load state |
| `stat(n)` | Profiler stats |

---

## Example: Raw Lua Cartridge

```lua
-- @lang lua
-- @name neon-rush
-- @author bitweaver
-- @bit 64
-- @genre racing
-- @controls Arrow Keys + Z

local t = 0
local state = "title"
local score = 0
local player = { x = 640, y = 600 }

function _init()
  cls(0)
  state = "title"
end

function _update()
  t = t + 0.016
  if state == "title" and btnp(4) == 1 then
    state = "play"
  end
end

function _draw()
  cls(rgb(10, 12, 20))
  if state == "title" then
    print("NEON RUSH", 480, 300, rgb(255, 80, 120))
    print("PRESS [Z] TO START", 430, 380, rgb(200, 200, 200))
  end
end
```

Raw Lua cartridges use `--` comment prefixes for metadata and run directly in Fengari without Fennel compilation.

## Example: 64-bit Fennel Cartridge

```fennel
; @name Starfield HD
; @author creator
; @bit 64
; @genre demo

(var stars [])
(var t 0)

(fn _init []
  (cls 0)
  (set stars [])
  (for [i 1 200]
    (table.insert stars {
      :x (rnd 1280)
      :y (rnd 720)
      :z (+ 1 (rnd 5))
    })))

(fn _update []
  (set t (+ t 0.016))
  (each [_ s (ipairs stars)]
    (set s.y (+ s.y s.z))
    (when (> s.y 720)
      (set s.y 0)
      (set s.x (rnd 1280)))))

(fn _draw []
  (cls (rgb 5 5 15))
  (each [_ s (ipairs stars)]
    (var brightness (rgb 100 100 100))
    (when (> s.z 3)
      (set brightness (rgb 255 255 200)))
    (when (> s.z 4)
      (set brightness (rgb 200 220 255)))
    (pset (flr s.x) (flr s.y) brightness))
  (print "64-BIT MODE" 10 10 15))
```

---

## Project Structure

```
src/
  kernel/              The adaptive fantasy console core
    bit-targets.ts     Bit target definitions (8/12/16/32/64)
    kernel.ts          Orchestrator — owns subsystems, adapts to target
    vm.ts              Lua VM wrapper (fengari-web)
    cartridge.ts       Fennel compilation, cartridge lifecycle
    cartridge-builder.ts  Sophisticated cartridge builder
    framebuffer.ts     Adaptive framebuffer (indexed + direct color)
    palette.ts         Adaptive palette (16/256/direct color)
    audio.ts           Adaptive audio engine (4-16 channels)
    input.ts           Keyboard input
    host-api.ts        Lua host functions (target-adaptive)
    profiler.ts        FPS, frame time, pixel coverage telemetry
    generator.ts       Procedural cartridge synthesis
    prompt-distill.ts  NLP prompt distillation (English → game parameters)
    png-cart.ts        PNG steganography (multi-bit)
    types.ts           Shared types
    index.ts           Public exports

  crt/                 WebGL CRT post-processing renderer
    renderer.ts        Adaptive CRT shader (any resolution)

  ui/                  User interface
    main.ts            App entry, tab routing, bit target selector
    studio.ts          Code editor, run/stop/share controls
    gallery.ts         Cartridge browser and library
    marketplace.ts     Cartridge storefront
    cartridges.ts      Built-in example cartridges (including Lua)
    styles.css         All UI styling, controls overlay, boot sequence

  project/             .bwproj bundle format
    project.ts         Save/load project archives

tests/                 vitest test suites (134 tests)
```

---

## Stack

| Layer | Technology |
|-------|-----------|
| **Language** | Fennel → Lua (compiled in-browser) |
| **Runtime** | Fengari (pure-JS Lua 5.3 interpreter) |
| **Graphics** | WebGL CRT shader + 2D canvas framebuffer |
| **Audio** | Web Audio API (4-16 channels) |
| **Frontend** | TypeScript + Vite |
| **Payments** | Stripe (serverless checkout) |
| **AI** | Cerebras (optional cartridge generation) |
| **Deploy** | Vercel |

---

## Configuration

Copy `.env.example` to `.env.local` and fill in:

```env
# Stripe (for marketplace / creator passes)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Cerebras (for AI generation — optional)
CEREBRAS_API_KEY=...
```

The app works fully without AI — local templates and the procedural generator run offline.

---

## License

Private — all rights reserved.

---

*BitWeaver — five machines, one API, infinite tiny worlds.*


