/**
 * BitWeaver Kernel — Host API
 * 
 * The functions exposed to Lua cartridges. These are the *only* ways a
 * cartridge can interact with the outside world: drawing pixels, reading
 * input, playing sound, and printing text.
 * 
 * Each function is registered as a global Lua function. The Lua side
 * calls e.g. `pset(10, 20, 3)` and the TypeScript side writes into the
 * framebuffer. This is the PICO-8 model: a tiny, fixed API surface.
 * 
 * Functions that take coordinates use the Lua stack directly (lua_tonumber)
 * and return 0 (no results pushed).
 */

import { lua } from "fengari-web";
import { LuaVM } from "./vm.js";
import { Framebuffer } from "./framebuffer.js";
import type { AudioEngine } from "./audio.js";
import type { InputState } from "./input.js";
import type { Profiler } from "./profiler.js";
import { SCREEN_W, SCREEN_H } from "./types.js";

/**
 * Register all host API functions on the given VM.
 * This is the single entry point for wiring the kernel to Lua.
 *
 * @param profiler  Optional profiler. When provided, each host function
 *                  call is recorded as a VM call (Lua→TS bridge crossing),
 *                  and a `stat()` function is exposed for cartridges to
 *                  read profiler stats.
 */
export function registerHostAPI(
  vm: LuaVM,
  fb: Framebuffer,
  audio: AudioEngine,
  input: InputState,
  profiler?: Profiler,
): void {
  // When a profiler is present, wrap each host function so we count
  // Lua→TS bridge crossings (VM calls).
  const wrap = profiler
    ? (fn: (L: unknown) => number): ((L: unknown) => number) =>
        (L) => {
          profiler.recordVmCall();
          return fn(L);
        }
    : (fn: (L: unknown) => number) => fn;
  // ── Drawing Primitives ──────────────────────────────────────────

  vm.register("cls", wrap((L) => {
    const col = lua.lua_type(L, 1) === 0 ? 0 : lua_tointeger(L, 1);
    fb.cls(col);
    return 0;
  }));

  vm.register("pset", wrap((L) => {
    const x = lua_tointeger(L, 1);
    const y = lua_tointeger(L, 2);
    const col = lua_tointeger(L, 3);
    fb.pset(x, y, col);
    return 0;
  }));

  vm.register("pget", wrap((L) => {
    const x = lua_tointeger(L, 1);
    const y = lua_tointeger(L, 2);
    lua.lua_pushinteger(L, fb.pget(x, y));
    return 1;
  }));

  vm.register("line", wrap((L) => {
    const x0 = lua_tointeger(L, 1);
    const y0 = lua_tointeger(L, 2);
    const x1 = lua_tointeger(L, 3);
    const y1 = lua_tointeger(L, 4);
    const col = lua_tointeger(L, 5);
    fb.line(x0, y0, x1, y1, col);
    return 0;
  }));

  vm.register("rect", wrap((L) => {
    const x = lua_tointeger(L, 1);
    const y = lua_tointeger(L, 2);
    const w = lua_tointeger(L, 3);
    const h = lua_tointeger(L, 4);
    const col = lua_tointeger(L, 5);
    fb.rect(x, y, w, h, col);
    return 0;
  }));

  vm.register("rectb", wrap((L) => {
    const x = lua_tointeger(L, 1);
    const y = lua_tointeger(L, 2);
    const w = lua_tointeger(L, 3);
    const h = lua_tointeger(L, 4);
    const col = lua_tointeger(L, 5);
    fb.rectb(x, y, w, h, col);
    return 0;
  }));

  vm.register("circ", wrap((L) => {
    const cx = lua_tointeger(L, 1);
    const cy = lua_tointeger(L, 2);
    const r = lua_tointeger(L, 3);
    const col = lua_tointeger(L, 4);
    fb.circ(cx, cy, r, col);
    return 0;
  }));

  vm.register("circb", wrap((L) => {
    const cx = lua_tointeger(L, 1);
    const cy = lua_tointeger(L, 2);
    const r = lua_tointeger(L, 3);
    const col = lua_tointeger(L, 4);
    fb.circb(cx, cy, r, col);
    return 0;
  }));

  vm.register("print", wrap((L) => {
    const text = lua.lua_tojsstring(L, 1) ?? "";
    const x = lua_tointeger(L, 2);
    const y = lua_tointeger(L, 3);
    const col = lua_tointeger(L, 4);
    fb.print(text.toUpperCase(), x, y, col);
    return 0;
  }));

  // ── Color / Palette ─────────────────────────────────────────────

  vm.register("color", wrap((L) => {
    // Set the default drawing color (used by cls, line, etc. when no color given).
    const col = lua_tointeger(L, 1);
    vm.setGlobalNumber("_drawcol", col);
    return 0;
  }));

  // ── Input ───────────────────────────────────────────────────────

  vm.register("btn", wrap((L) => {
    // btn(i) → bool: is button i currently held?
    // btn() → int: return player 0's button bitfield.
    if (lua.lua_type(L, 1) === 0) {
      // no args → push the full bitfield
      lua.lua_pushinteger(L, input.getButtons(0));
    } else {
      const i = lua_tointeger(L, 1);
      lua.lua_pushboolean(L, input.isPressed(0, i));
    }
    return 1;
  }));

  vm.register("btnp", wrap((L) => {
    // btnp(i) → bool: was button i just pressed this frame? (edge detect)
    const i = lua_tointeger(L, 1);
    lua.lua_pushboolean(L, input.justPressed(0, i));
    return 1;
  }));

  // ── Audio ───────────────────────────────────────────────────────

  vm.register("sfx", wrap((L) => {
    // sfx(n) — play sound effect n on channel 0.
    const n = lua_tointeger(L, 1);
    audio.play(n, 0);
    return 0;
  }));

  vm.register("music", wrap((L) => {
    // music(n) — start music pattern n.
    const n = lua_tointeger(L, 1);
    audio.playMusic(n);
    return 0;
  }));

  // ── Screen Info ─────────────────────────────────────────────────

  vm.register("screen_w", wrap((L) => {
    lua.lua_pushinteger(L, SCREEN_W);
    return 1;
  }));

  vm.register("screen_h", wrap((L) => {
    lua.lua_pushinteger(L, SCREEN_H);
    return 1;
  }));

  // ── Utility ─────────────────────────────────────────────────────

  vm.register("flr", wrap((L) => {
    const x = lua.lua_tonumber(L, 1);
    lua.lua_pushinteger(L, Math.floor(x));
    return 1;
  }));

  vm.register("rnd", wrap((L) => {
    // rnd() → float [0,1); rnd(n) → int [1,n]
    if (lua.lua_type(L, 1) === 0) {
      lua.lua_pushnumber(L, Math.random());
    } else {
      const n = lua_tointeger(L, 1);
      lua.lua_pushinteger(L, Math.floor(Math.random() * n) + 1);
    }
    return 1;
  }));

  vm.register("time", wrap((L) => {
    // time() → seconds since cart start (set externally).
    const t = vm.getGlobalNumber("_time");
    lua.lua_pushnumber(L, t);
    return 1;
  }));

  // ── Save / Load ─────────────────────────────────────────────────

  vm.register("savegame", wrap((L) => {
    // savegame(slot) — serialize cartridge state to localStorage.
    // slot is an integer 1-3. State is keyed by cartridge name.
    const slot = lua_tointeger(L, 1);
    const cartName = vm.getGlobalString("_cartridgeName") ?? "unknown";
    const key = `bitweaver:save:${cartName}:${slot}`;
    try {
      const data = vm.serializeState();
      localStorage.setItem(key, data);
    } catch {
      // Serialization failure — silently ignore (cartridge continues).
    }
    return 0;
  }));

  vm.register("loadgame", wrap((L) => {
    // loadgame(slot) — restore cartridge state from localStorage.
    // Returns 1 if a save was found and loaded, 0 otherwise.
    const slot = lua_tointeger(L, 1);
    const cartName = vm.getGlobalString("_cartridgeName") ?? "unknown";
    const key = `bitweaver:save:${cartName}:${slot}`;
    try {
      const data = localStorage.getItem(key);
      if (data) {
        vm.deserializeState(data);
        lua.lua_pushinteger(L, 1);
        return 1;
      }
    } catch {
      // Deserialization failure — treat as no save found.
    }
    lua.lua_pushinteger(L, 0);
    return 1;
  }));

  // ── Profiler Stats ──────────────────────────────────────────────
  // Exposes profiler metrics to Lua cartridges so they can display
  // their own performance stats. Only registered when a profiler is present.

  if (profiler) {
    vm.register("stat", wrap((L) => {
      // stat(id) → number
      //  1 = pixel writes this frame
      //  2 = VM calls this frame
      //  3 = frame time (ms)
      //  4 = estimated fps
      //  5 = framebuffer coverage (%)
      const id = lua_tointeger(L, 1);
      const cur = profiler.getCurrent();
      const agg = profiler.getAggregate();
      switch (id) {
        case 1: lua.lua_pushinteger(L, cur.pixelWrites); break;
        case 2: lua.lua_pushinteger(L, cur.vmCalls); break;
        case 3: lua.lua_pushnumber(L, cur.frameTimeMs); break;
        case 4: lua.lua_pushnumber(L, agg.fps); break;
        case 5: lua.lua_pushnumber(L, cur.framebufferCoverage); break;
        default: lua.lua_pushinteger(L, 0); break;
      }
      return 1;
    }));
  }
}

// ── Stack Helpers ────────────────────────────────────────────────────

/** Read an integer from the Lua stack at the given index. */
function lua_tointeger(L: unknown, idx: number): number {
  return lua.lua_tointeger(L as any, idx);
}
