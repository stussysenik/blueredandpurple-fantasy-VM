# BitWeaver

A tiny fantasy console for making playful worlds with Fennel, Lua, and a deliberately small set of rules.

128×128 · 16 colors · 12-bit display with CRT post-processing.

## Quick Start

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm test
```

## Stack

- **Fennel → Lua → Fengari** — Lisp syntax compiling to Lua, running in-browser via Fengari
- **Vite + TypeScript** — tooling and UI
- **Stripe** — creator pass licensing
- **Cerebras** — optional AI-assisted cartridge generation

## Project Structure

```
api/        serverless endpoints (Stripe, AI)
src/        UI, VM, and rendering
tests/      vitest suites
docs/       
openspec/   change specs and proposals
```

## License

Private — all rights reserved.
