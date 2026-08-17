/**
 * BitWeaver Kernel — Cartridge System
 * 
 * A cartridge is the fundamental unit of content. It's a Fennel source
 * file with a metadata header (name, author, version, description,
 * bit target, genre, license).
 * 
 * At load time, the Fennel source is compiled to Lua using the Fennel
 * compiler running inside fengari-web. The resulting Lua is then executed
 * in a fresh, sandboxed VM with the full host API available — adapted
 * to the cartridge's declared bit target.
 * 
 * Cartridges are immutable once loaded. They declare their bit target
 * via @bit N in metadata, which determines resolution, color depth,
 * and available host API functions.
 */

import { lua, lauxlib, lualib, to_luastring, to_jsstring } from "fengari-web";
import { LuaVM } from "./vm.js";
import { registerHostAPI } from "./host-api.js";
import { Framebuffer } from "./framebuffer.js";
import { Palette } from "./palette.js";
import { getBitTarget, type BitTarget } from "./bit-targets.js";
import { AudioEngine } from "./audio.js";
import { InputState } from "./input.js";
import type { Profiler } from "./profiler.js";
import type { CartridgeMeta } from "./types.js";

/** The Fennel compiler source, embedded at build time. */
let FENNEL_COMPILER_SRC: string | null = null;

/** Set the Fennel compiler source (called once at init). */
export function setFennelCompiler(src: string): void {
  FENNEL_COMPILER_SRC = src;
}

/**
 * Read a value from the Lua stack at the given index and convert it to a JS string.
 */
function readLuaValue(L: unknown, idx: number): string {
  const t = lua.lua_type(L as any, idx);
  if (t === 0) return "nil";
  if (t === 4) return to_jsstring(lua.lua_tostring(L as any, idx)) ?? "";
  if (t === 3) return String(lua.lua_tonumber(L as any, idx));
  if (t === 1) return lua.lua_toboolean(L as any, idx) ? "true" : "false";
  const s = lua.lua_tostring(L as any, idx);
  return s ? (to_jsstring(s) ?? `<type ${t}>`) : `<type ${t}>`;
}

/** Parse the metadata header from Fennel/Lua source comments. */
export function parseMeta(source: string): CartridgeMeta {
  const meta: CartridgeMeta = {
    name: "untitled",
    author: "anonymous",
    version: "0.1.0",
    description: "",
    bitTarget: 12,
    genre: "misc",
    license: "all-rights-reserved",
  };

  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    // Accept Fennel (;), Lua (--), or bare (@) comment prefixes
    if (!trimmed.startsWith(";") && !trimmed.startsWith("--") && !trimmed.startsWith("@")) break;
    // Normalize: strip leading comment prefix to get @key value
    const normalized = trimmed.replace(/^;+\s*/, "").replace(/^--\s*/, "").replace(/^@/, "@");
    const match = normalized.match(/^@(\w+)\s+(.+)$/);
    if (match) {
      const [, key, value] = match;
      switch (key) {
        case "name": meta.name = value.trim(); break;
        case "author": meta.author = value.trim(); break;
        case "version": meta.version = value.trim(); break;
        case "description": meta.description = value.trim(); break;
        case "bit":
        case "bitTarget": {
          const bit = parseInt(value.trim(), 10);
          if ([8, 12, 16, 32, 64].includes(bit)) {
            meta.bitTarget = bit;
          }
          break;
        }
        case "genre": meta.genre = value.trim(); break;
        case "license": meta.license = value.trim(); break;
        case "lang": meta.language = value.trim() as any; break;
        case "controls": meta.controls = value.trim(); break;
      }
    }
  }

  return meta;
}

/**
 * Detect whether source code is raw Lua (not Fennel).
 * Raw Lua uses `function foo()` or `local function foo()` syntax,
 * while Fennel uses `(fn foo [])` or `(local fn foo [])` syntax.
 * Also checks for explicit `@lang lua` metadata.
 */
export function detectLanguage(source: string): "fennel" | "lua" {
  // Check explicit metadata first (accept ; or -- prefixes)
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith(";") && !trimmed.startsWith("--") && !trimmed.startsWith("@")) break;
    // Normalize comment prefix
    const normalized = trimmed.replace(/^;+\s*/, "").replace(/^--\s*/, "");
    if (/^@lang\s+lua/i.test(normalized)) return "lua";
    if (/^@lang\s+fennel/i.test(normalized)) return "fennel";
  }

  // Heuristic: Fennel uses Lisp-style parentheses for function definitions
  // Raw Lua uses `function` or `local function` keywords
  const hasFennelFn = /^\s*\(\s*(local\s+)?fn\s+/m.test(source);
  const hasLuaFn = /^\s*(local\s+)?function\s+\w/m.test(source);
  const hasFennelLet = /^\s*\(\s*let\s*\[/m.test(source);
  const hasFennelVar = /^\s*\(\s*var\s+/m.test(source);

  if (hasFennelFn || hasFennelLet || hasFennelVar) return "fennel";
  if (hasLuaFn && !hasFennelFn) return "lua";

  // Default to Fennel for backward compatibility
  return "fennel";
}

/**
 * Strip metadata header lines so the Fennel compiler never sees them.
 * Handles both Fennel (; prefix) and Lua (-- prefix) comment styles.
 */
function stripMetadata(source: string): string {
  const lines = source.split("\n");
  const kept: string[] = [];
  let headerDone = false;
  for (const line of lines) {
    if (!headerDone) {
      const trimmed = line.trim();
      if (trimmed.startsWith(";@") || trimmed.startsWith("; @") || trimmed.startsWith("@")) {
        continue;
      }
      if (trimmed.startsWith("--@") || trimmed.startsWith("-- @")) {
        continue;
      }
      if (trimmed === "" || trimmed.startsWith(";") || trimmed.startsWith("--")) {
        continue;
      }
      headerDone = true;
    }
    kept.push(line);
  }
  return kept.join("\n");
}

/**
 * Compile Fennel source to Lua using the embedded Fennel compiler.
 */
export function compileFennel(source: string): string {
  if (!FENNEL_COMPILER_SRC) {
    throw new Error("Fennel compiler not initialized. Call setFennelCompiler() first.");
  }

  source = stripMetadata(source);

  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);

  const wrapped = "_G.fennel = (function()\n" + FENNEL_COMPILER_SRC + "\nend)()\n";
  let r = lauxlib.luaL_dostring(L, to_luastring(wrapped));
  if (r !== 0) {
    const err = to_jsstring(lua.lua_tostring(L, -1));
    throw new Error(`Fennel compiler failed to load: ${err}`);
  }

  lua.lua_pushstring(L, to_luastring(source));
  lua.lua_setglobal(L, to_luastring("_FENNEL_SOURCE"));

  const compileScript = `
local fennel = _G.fennel
local ok, result = pcall(fennel.compileString, _FENNEL_SOURCE)
if not ok then
  _G._COMPILE_ERROR = tostring(result)
  _G._COMPILED_LUA = nil
else
  _G._COMPILED_LUA = result
  _G._COMPILE_ERROR = nil
end
`;
  r = lauxlib.luaL_dostring(L, to_luastring(compileScript));
  if (r !== 0) {
    const errMsg = readLuaValue(L, -1);
    throw new Error(`Fennel compile error: ${errMsg}`);
  }

  lua.lua_getglobal(L, to_luastring("_COMPILE_ERROR"));
  if (lua.lua_type(L, -1) !== 0) {
    const errMsg = readLuaValue(L, -1);
    lua.lua_pop(L, 1);
    throw new Error(`Fennel compile error: ${errMsg}`);
  }
  lua.lua_pop(L, 1);

  lua.lua_getglobal(L, to_luastring("_COMPILED_LUA"));
  if (lua.lua_type(L, -1) === 0) {
    lua.lua_pop(L, 1);
    throw new Error("Fennel compilation produced no output");
  }
  let compiled = readLuaValue(L, -1);
  lua.lua_pop(L, 1);

  // Promote lifecycle callbacks to globals
  compiled = compiled.replace(/^local function _init\b/m, "function _init");
  compiled = compiled.replace(/^local function _update\b/m, "function _update");
  compiled = compiled.replace(/^local function _draw\b/m, "function _draw");

  return compiled;
}

/**
 * A loaded and running cartridge. Owns its own Lua VM with the host API
 * registered — adapted to the cartridge's bit target.
 */
export class CartridgeRunner {
  readonly meta: CartridgeMeta;
  readonly target: BitTarget;
  private vm: LuaVM;
  private fb: Framebuffer;
  private palette: Palette;
  private hasUpdate: boolean;
  private hasDraw: boolean;
  private running = false;
  private frameCount = 0;
  private startTime = 0;

  constructor(
    source: string,
    fb: Framebuffer,
    palette: Palette,
    audio: AudioEngine,
    input: InputState,
    profiler?: Profiler,
  ) {
    this.fb = fb;
    this.palette = palette;
    this.meta = parseMeta(source);
    this.target = getBitTarget(this.meta.bitTarget);

    // Detect source language: Fennel or raw Lua
    const lang = detectLanguage(source);
    let luaSource: string;

    if (lang === "lua") {
      // Raw Lua: strip metadata comments, use as-is
      luaSource = stripMetadata(source);
    } else {
      // Fennel: compile to Lua
      luaSource = compileFennel(source);
    }

    // Create the VM and register host API (adapted to target).
    this.vm = new LuaVM(true);
    registerHostAPI(this.vm, this.fb, this.palette, audio, input, profiler, this.target);

    // Execute the compiled Lua to define the cartridge's functions.
    this.vm.doString(luaSource);

    // Expose cartridge metadata as globals.
    this.vm.setGlobalString("_cartridgeName", this.meta.name);
    this.vm.setGlobalNumber("_bitTarget", this.target.id);

    // Check which callbacks the cartridge defines.
    this.hasUpdate = this.vm.hasFunction("_update");
    this.hasDraw = this.vm.hasFunction("_draw");
  }

  /** Start the cartridge. Calls _init() if it exists. */
  start(): void {
    this.running = true;
    this.startTime = performance.now();
    if (this.vm.hasFunction("_init")) {
      this.vm.call("_init");
    }
  }

  /** Stop the cartridge. */
  stop(): void {
    this.running = false;
  }

  /** Execute one frame: _update() then _draw(). */
  tick(): void {
    if (!this.running) return;

    this.frameCount++;
    this.vm.setGlobalNumber("_time", (performance.now() - this.startTime) / 1000);
    this.vm.setGlobalNumber("_frame", this.frameCount);

    if (this.hasUpdate) {
      this.vm.call("_update");
    }
    if (this.hasDraw) {
      this.vm.call("_draw");
    }
  }

  /** Get the current frame number. */
  getFrameCount(): number {
    return this.frameCount;
  }

  /** Check if the cartridge is running. */
  isRunning(): boolean {
    return this.running;
  }

  /** Trigger the cartridge's savegame host function. */
  saveState(slot: number): void {
    if (this.vm.hasFunction("savegame")) {
      this.vm.call("savegame", slot);
    }
  }

  /** Trigger the cartridge's loadgame host function. */
  loadState(slot: number): boolean {
    if (this.vm.hasFunction("loadgame")) {
      return this.vm.call("loadgame", slot) === 1;
    }
    return false;
  }

  /** Dispose the cartridge's VM. */
  dispose(): void {
    this.stop();
    this.vm.dispose();
    this.running = false;
  }
}
