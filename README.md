# BitWeaver

> A tiny fantasy console for making, sharing, and playing 12-bit cartridges.
> **Fennel → Lua → Fengari. In the browser. With CRT glow.**

![BitWeaver](https://img.shields.io/badge/128×128-16%20colors-7c3aed?style=flat-square) ![Fennel](https://img.shields.io/badge/Fennel→Lua-fengari-16a34a?style=flat-square) ![CRT](https://img.shields.io/badge/CRT-shader-f59e0b?style=flat-square)

**BitWeaver** is a fantasy console inspired by PICO-8, built entirely for the web. Every cartridge is a small **Fennel** (Lisp) program that compiles to Lua and runs in a sandboxed VM with a fixed **128×128, 16-color** display. Write code, hit run, and watch it glow on a virtual CRT.

**[Live Demo](https://bitweaver.app)** · **[Try the Studio](https://bitweaver.app#studio)** · **[Browse the Library](https://bitweaver.app#market)**

---

## The Idea

Most game engines give you everything. BitWeaver gives you almost nothing — and that's the point.

A **deliberately small** machine forces you to be creative. 128×128 pixels. 16 colors. 6 buttons. A handful of drawing functions. Within those constraints, you build worlds.

The twist? **Every cartridge is code you can read and understand.** No black boxes, no compiled binaries. A complete game fits in a screenful of Lisp. You can hold the whole thing in your head.

BitWeaver is built for:
- **Beginners** who want to make their first game without drowning in tooling
- **Experienced developers** who enjoy creative constraints
- **Educators** teaching programming through game-making
- **Anyone** who misses the era when you could understand an entire game

---

## Features

### 🎮 Studio — Write, Run, Play
A built-in Fennel editor with syntax highlighting, one-click run, and live reload. Write cartridges in Lisp, compile to Lua on the fly, and watch them run at 60fps with CRT post-processing.

### ✨ Procedural Generator
Synthesize complete, playable cartridges from seeds. Choose a genre — **plasma**, **starfield**, **rogue**, **automata**, **chiptune** — and the generator builds a unique cartridge you can immediately play and edit.

### 🤖 AI Generation (Optional)
Powered by Cerebras. Describe the game in plain language — *"a quiet fishing game where the lake remembers what you caught"* — and get a playable first draft you can refine by hand.

### 🖼️ PNG Cartridges
Export and import cartridges as **steganographic PNG images**. The game lives inside the pixels. Share them anywhere — they're just images.

### 🔗 Play Links
Share cartridges via URL hash or dedicated play routes. No install, no account — just click and play.

### 🏪 Marketplace
Browse, buy, and sell finished cartridges via **Stripe**. Creator passes and commercial licensing built in.

### 📺 Authentic 12-bit Display
A fixed 16-color palette with a full **CRT shader** — scanlines, curvature, vignette, and chromatic aberration. It looks like it should.

---

## Quick Start

```bash
# Clone the repo
git clone https://github.com/stussysenik/blueredandpurple-fantasy-VM.git
cd blueredandpurple-fantasy-VM

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open `http://localhost:5173` and start making.

### Build & Test

```bash
npm run build   # tsc --noEmit && vite build
npm test        # vitest
npm run preview # preview the production build
```

---

## How It Works

```
┌─────────────┐     ┌──────────┐     ┌─────────┐     ┌──────────┐
│  Fennel src  │ ──► │  Lua AST │ ──► │ Fengari │ ──► │ Framebuffer│
│  (Lisp)      │     │  (compile)│     │  (VM)   │     │  128×128   │
└─────────────┘     └──────────┘     └─────────┘     └─────┬────┘
                                                            │
                                                            ▼
                                                     ┌──────────┐
                                                     │ CRT Shader│
                                                     │ (WebGL)   │
                                                     └──────────┘
```

1. **Write** Fennel code in the Studio editor
2. **Compile** Fennel → Lua in the browser (Fennel compiler loaded at runtime)
3. **Execute** Lua in Fengari (pure-JS Lua 5.3 interpreter)
4. **Draw** to a 128×128 indexed-color framebuffer via host API calls
5. **Render** through a WebGL CRT shader to the screen

---

## Cartridge API

The Lua host API mirrors PICO-8's minimalist model. Define `_init()`, `_update()`, `_draw()` callbacks to build a cartridge.

### Drawing

| Function | Description |
|----------|-------------|
| `cls([c])` | Clear screen to color c (0–15) |
| `pset(x, y, c)` | Set pixel at (x, y) to color c |
| `pget(x, y)` | Get pixel color at (x, y) |
| `line(x0, y0, x1, y1, c)` | Draw a line |
| `rect(x, y, w, h, c)` | Filled rectangle |
| `rectb(x, y, w, h, c)` | Rectangle border |
| `circ(cx, cy, r, c)` | Filled circle |
| `circb(cx, cy, r, c)` | Circle border |
| `print(text, x, y, c)` | Print text (uppercase bitmap font) |
| `color(c)` | Set default draw color |

### Input

| Function | Description |
|----------|-------------|
| `btn([i])` | Button state — bitfield or single button |
| `btnp(i)` | Button just-pressed (edge detection) |

### Audio

| Function | Description |
|----------|-------------|
| `sfx(n)` | Play sound effect n |
| `music(n)` | Play music pattern n |

### Utility

| Function | Description |
|----------|-------------|
| `flr(x)` | Floor |
| `rnd([n])` | Random float (no arg) or int 1–n |
| `time()` | Seconds since cartridge started |
| `screen_w()` / `screen_h()` | Display dimensions (always 128) |
| `stat(n)` | Read system stats |

---

## Example Cartridge

```fennel
; @name Pulse World
; @author creator
; @version 1.0.0

(var t 0)

(fn _init []
  (cls 0))

(fn _update []
  (set t (+ t 0.02)))

(fn _draw []
  (cls 0)
  (var r (+ 20 (* 10 (math.sin t))))
  (circ 64 64 r 12)
  (circb 64 64 (+ r 5) 15)
  (print "HELLO" 50 100 15))
```

---

## Project Structure

```
api/                  serverless functions
  create-checkout-session.ts   Stripe checkout for creator passes
  generate.ts                  Cerebras AI cartridge generation

src/
  kernel/            The fantasy console core
    kernel.ts        Orchestrator — owns subsystems, drives frame loop
    vm.ts            Lua VM wrapper (fengari-web)
    cartridge.ts     Fennel compilation, cartridge lifecycle
    framebuffer.ts   128×128 indexed-color pixel buffer
    palette.ts       16-color palette management
    audio.ts         Web Audio API sound engine
    input.ts         Keyboard input state tracking
    profiler.ts      FPS, frame time, pixel coverage telemetry
    host-api.ts      Lua host function implementations
    types.ts         Shared constants and types

  crt/               WebGL CRT post-processing renderer
    crt.ts           Scanlines, curvature, vignette, chromatic aberration

  ui/                User interface
    main.ts          App entry point, tab routing
    studio.ts        Code editor, run/stop/share controls
    gallery.ts       Cartridge browser and library
    marketplace.ts   Cartridge storefront
    cartridges.ts    Built-in example cartridges
    styles.css       All UI styling

  project/           .bwproj bundle format
    bundle.ts        Save/load project archives

tests/               vitest test suites
```

---

## Stack

| Layer | Technology |
|-------|-----------|
| **Language** | Fennel → Lua (compiled in-browser) |
| **Runtime** | Fengari (pure-JS Lua 5.3 interpreter) |
| **Graphics** | WebGL CRT shader + 2D canvas framebuffer |
| **Audio** | Web Audio API |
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

*BitWeaver — tiny worlds, made tangible.*
