# blueredandpurple-fantasy-VM

A fantasy console whose cartridges declare a bit depth and the machine reconfigures around them.

**Reviewed 2026-11-27** · 2026-08-17 → 2026-08-18 · 13 commits

- **What it is** — Fennel-to-Lua web console with five bit targets, a studio, a marketplace, and CRT post-processing
- **Focus** — Choosing a constraint era — 8 through 64 bit — before writing a game
- **Learning outcome** — Write once against `cls`, `pset`, and `print`, then target 256×240 through 1280×720 with different palettes and voice counts
- **Innovation** — A single `@bit N` metadata tag makes the kernel swap framebuffer, palette, audio voices, and host API per cartridge
- **Build** — 1 day, 13 commits

## Screenshots / evidence

No captured visual surface — no browser capture was taken; the console is documented in text

## Run

```bash
npm install
npm run dev
npm run build   # tsc --noEmit && vite build
npm test        # vitest (134 tests)
```

## Details

- Fennel compiles to Lua at runtime; raw Lua cartridges skip the compiler
- Plain-language prompts are distilled by pattern matching, with no NLP dependency, fast enough on every keystroke
- Cartridges export as steganographic PNGs; Stripe handles the marketplace
