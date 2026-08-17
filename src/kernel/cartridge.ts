/**
 * BitWeaver Kernel — Cartridge System
 * 
 * A cartridge is the fundamental unit of content. It's a Fennel source
 * file with a metadata header (name, author, version, description).
 * 
 * At load time, the Fennel source is compiled to Lua using the Fennel
 * compiler running inside fengari-web. The resulting Lua is then executed
 * in a fresh, sandboxed VM with the full host API available.
 * 
 * Cartridges are immutable once loaded — they can be forked (creating a
 * new cartridge with modified source) but never mutated in place.
 */

import { lua, lauxlib, lualib, to_luastring, to_jsstring } from "fengari-web";
import { LuaVM } from "./vm.js";
import { registerHostAPI } from "./host-api.js";
import { Framebuffer } from "./framebuffer.js";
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
 * Handles strings (luastrings), numbers, booleans, and nil gracefully.
 */
function readLuaValue(L: unknown, idx: number): string {
  const t = lua.lua_type(L as any, idx);
  if (t === 0) return "nil"; // LUA_TNIL = 0
  if (t === 4) {
    // LUA_TSTRING — it's a Uint8Array (luastring)
    return to_jsstring(lua.lua_tostring(L as any, idx)) ?? "";
  }
  if (t === 3) {
    // LUA_TNUMBER
    return String(lua.lua_tonumber(L as any, idx));
  }
  if (t === 1) {
    // LUA_TBOOLEAN
    return lua.lua_toboolean(L as any, idx) ? "true" : "false";
  }
  // Fallback: try tostring (may return nil for non-stringifiable values)
  const s = lua.lua_tostring(L as any, idx);
  return s ? (to_jsstring(s) ?? `<type ${t}>`) : `<type ${t}>`;
}

/** Parse the metadata header from Fennel source comments. */
export function parseMeta(source: string): CartridgeMeta {
  const meta: CartridgeMeta = {
    name: "untitled",
    author: "anonymous",
    version: "0.1.0",
    description: "",
  };

  // Parse metadata directives at the top of the file.
  // Accepts both "; @key value" (Fennel comment) and "@key value" (bare).
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith(";") && !trimmed.startsWith("@")) break;
    const match = trimmed.match(/^;?\s*@(\w+)\s+(.+)$/);
    if (match) {
      const [, key, value] = match;
      switch (key) {
        case "name": meta.name = value.trim(); break;
        case "author": meta.author = value.trim(); break;
        case "version": meta.version = value.trim(); break;
        case "description": meta.description = value.trim(); break;
      }
    }
  }

  return meta;
}

/**
 * Strip metadata header lines so the Fennel compiler never sees them.
 * Accepts "; @key value" (Fennel comment) and "@key value" (bare).
 * These are consumed by parseMeta() and are not valid Fennel syntax.
 */
function stripMetadata(source: string): string {
  const lines = source.split("\n");
  const kept: string[] = [];
  let headerDone = false;
  for (const line of lines) {
    if (!headerDone) {
      const trimmed = line.trim();
      if (trimmed.startsWith(";@") || trimmed.startsWith("; @") || trimmed.startsWith("@")) {
        continue; // metadata line — skip
      }
      if (trimmed === "" || trimmed.startsWith(";")) {
        // blank or non-metadata comment inside header — skip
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
 * Runs the compiler inside fengari-web.
 */
export function compileFennel(source: string): string {
  if (!FENNEL_COMPILER_SRC) {
    throw new Error("Fennel compiler not initialized. Call setFennelCompiler() first.");
  }

  // Strip metadata header lines (they're not valid Fennel).
  source = stripMetadata(source);

  // Create a dedicated compiler VM (we don't want cartridge code mixing with compiler state).
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);

  // Load the Fennel compiler, capturing its module table.
  const wrapped = "_G.fennel = (function()\n" + FENNEL_COMPILER_SRC + "\nend)()\n";
  let r = lauxlib.luaL_dostring(L, to_luastring(wrapped));
  if (r !== 0) {
    const err = to_jsstring(lua.lua_tostring(L, -1));
    throw new Error(`Fennel compiler failed to load: ${err}`);
  }

  // Set the source as a global and compile it.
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
    // Read the error from the stack.
    const errMsg = readLuaValue(L, -1);
    throw new Error(`Fennel compile error: ${errMsg}`);
  }

  // Check for compilation error.
  lua.lua_getglobal(L, to_luastring("_COMPILE_ERROR"));
  if (lua.lua_type(L, -1) !== 0) {
    const errMsg = readLuaValue(L, -1);
    lua.lua_pop(L, 1);
    throw new Error(`Fennel compile error: ${errMsg}`);
  }
  lua.lua_pop(L, 1);

  // Get the compiled Lua.
  lua.lua_getglobal(L, to_luastring("_COMPILED_LUA"));
  if (lua.lua_type(L, -1) === 0) {
    lua.lua_pop(L, 1);
    throw new Error("Fennel compilation produced no output");
  }
  let compiled = readLuaValue(L, -1);
  lua.lua_pop(L, 1);

  // Fennel emits `local function` for top-level fns — these are invisible
  // to the VM's global lookup. Promote the three lifecycle callbacks to
  // globals so CartridgeRunner can call them.
  compiled = compiled.replace(/^local function _init\b/m, "function _init");
  compiled = compiled.replace(/^local function _update\b/m, "function _update");
  compiled = compiled.replace(/^local function _draw\b/m, "function _draw");

  return compiled;
}

/**
 * A loaded and running cartridge. Owns its own Lua VM with the host API
 * registered. The cartridge's Lua code runs in _draw() and _update()
 * callbacks that the kernel calls each frame.
 */
export class CartridgeRunner {
  readonly meta: CartridgeMeta;
  private vm: LuaVM;
  private fb: Framebuffer;
  private hasUpdate: boolean;
  private hasDraw: boolean;
  private running = false;
  private frameCount = 0;
  private startTime = 0;

  constructor(
    source: string,
    fb: Framebuffer,
    audio: AudioEngine,
    input: InputState,
    profiler?: Profiler,
  ) {
    this.fb = fb;
    this.meta = parseMeta(source);

    // Compile Fennel → Lua.
    const luaSource = compileFennel(source);

    // Create the VM and register host API.
    this.vm = new LuaVM(true);
    registerHostAPI(this.vm, this.fb, audio, input, profiler);

    // Execute the compiled Lua to define the cartridge's functions.
    this.vm.doString(luaSource);

    // Expose the cartridge name as a global for save/load keying.
    this.vm.setGlobalString("_cartridgeName", this.meta.name);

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

  /** Execute one frame: _update() then _update(). */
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

  /**
   * Trigger the cartridge's savegame host function.
   * Slot is an integer 1-3.
   */
  saveState(slot: number): void {
    if (this.vm.hasFunction("savegame")) {
      this.vm.call("savegame", slot);
    }
  }

  /**
   * Trigger the cartridge's loadgame host function.
   * Returns true if a save was found and loaded.
   */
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
