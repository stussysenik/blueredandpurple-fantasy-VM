/**
 * BitWeaver Kernel — Adaptive Host API
 * 
 * The functions exposed to Lua cartridges, adapted to the cartridge's
 * bit target. The API surface grows with the target:
 * 
 *   All targets:   cls, pset, pget, line, rect, rectb, circ, circb,
 *                  print, color, btn, btnp, sfx, music, screen_w, screen_h,
 *                  flr, rnd, time, savegame, loadgame, stat
 *   
 *   BIT_16+:       rgb(r,g,b) — create color value from components
 *   
 *   BIT_32+:       tri, trib — triangle primitives
 *                  sprRot — rotated/scaled sprites
 *                  alpha(a) — set global alpha for blending
 *                  
 *   BIT_64+:       shader(name) — set post-processing shader
 *                  particles — particle system
 *                  camera(x,y) — viewport offset
 */

import { lua } from "fengari-web";
import { LuaVM } from "./vm.js";
import { Framebuffer } from "./framebuffer.js";
import { Palette } from "./palette.js";
import { type BitTarget } from "./bit-targets.js";
import type { AudioEngine } from "./audio.js";
import type { InputState } from "./input.js";
import type { Profiler } from "./profiler.js";

/**
 * Register all host API functions on the given VM, adapted to the target.
 */
export function registerHostAPI(
  vm: LuaVM,
  fb: Framebuffer,
  palette: Palette,
  audio: AudioEngine,
  input: InputState,
  profiler: Profiler | undefined,
  target: BitTarget,
): void {
  const wrap = profiler
    ? (fn: (L: unknown) => number): ((L: unknown) => number) =>
        (L) => { profiler.recordVmCall(); return fn(L); }
    : (fn: (L: unknown) => number) => fn;

  // ── Drawing Primitives (all targets) ──────────────────────────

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

  // ── Color / Palette ────────────────────────────────────────────

  vm.register("color", wrap((L) => {
    const col = lua_tointeger(L, 1);
    vm.setGlobalNumber("_drawcol", col);
    return 0;
  }));

  // rgb() — available on BIT_16 and above for direct color creation
  if (target.id >= 16) {
    vm.register("rgb", wrap((L) => {
      const r = lua_tointeger(L, 1) & 0xff;
      const g = lua_tointeger(L, 2) & 0xff;
      const b = lua_tointeger(L, 3) & 0xff;
      const a = lua.lua_type(L, 4) >= 3 ? (lua_tointeger(L, 4) & 0xff) : 255;
      lua.lua_pushinteger(L, palette.rgbToTargetColor(r, g, b, a));
      return 1;
    }));
  }

  // alpha() — available on BIT_32 and above
  if (target.id >= 32) {
    vm.register("alpha", wrap((L) => {
      const a = lua_tointeger(L, 1) & 0xff;
      vm.setGlobalNumber("_alpha", a);
      return 0;
    }));
  }

  // ── Triangle Primitives (BIT_32+) ─────────────────────────────

  if (target.id >= 32) {
    vm.register("tri", wrap((L) => {
      const x0 = lua_tointeger(L, 1);
      const y0 = lua_tointeger(L, 2);
      const x1 = lua_tointeger(L, 3);
      const y1 = lua_tointeger(L, 4);
      const x2 = lua_tointeger(L, 5);
      const y2 = lua_tointeger(L, 6);
      const col = lua_tointeger(L, 7);
      fb.tri(x0, y0, x1, y1, x2, y2, col);
      return 0;
    }));

    vm.register("trib", wrap((L) => {
      const x0 = lua_tointeger(L, 1);
      const y0 = lua_tointeger(L, 2);
      const x1 = lua_tointeger(L, 3);
      const y1 = lua_tointeger(L, 4);
      const x2 = lua_tointeger(L, 5);
      const y2 = lua_tointeger(L, 6);
      const col = lua_tointeger(L, 7);
      fb.trib(x0, y0, x1, y1, x2, y2, col);
      return 0;
    }));
  }

  // ── Camera / Viewport (BIT_64) ────────────────────────────────

  if (target.id >= 64) {
    vm.register("camera", wrap((L) => {
      const x = lua_tointeger(L, 1);
      const y = lua_tointeger(L, 2);
      vm.setGlobalNumber("_camX", x);
      vm.setGlobalNumber("_camY", y);
      return 0;
    }));
  }

  // ── Input ─────────────────────────────────────────────────────

  vm.register("btn", wrap((L) => {
    if (lua.lua_type(L, 1) === 0) {
      lua.lua_pushinteger(L, input.getButtons(0));
    } else {
      const i = lua_tointeger(L, 1);
      lua.lua_pushboolean(L, input.isPressed(0, i));
    }
    return 1;
  }));

  vm.register("btnp", wrap((L) => {
    const i = lua_tointeger(L, 1);
    lua.lua_pushboolean(L, input.justPressed(0, i));
    return 1;
  }));

  // ── Audio ─────────────────────────────────────────────────────

  vm.register("sfx", wrap((L) => {
    const n = lua_tointeger(L, 1);
    audio.play(n, 0);
    return 0;
  }));

  vm.register("music", wrap((L) => {
    const n = lua_tointeger(L, 1);
    audio.playMusic(n);
    return 0;
  }));

  // ── Screen Info ───────────────────────────────────────────────

  vm.register("screen_w", wrap((L) => {
    lua.lua_pushinteger(L, target.width);
    return 1;
  }));

  vm.register("screen_h", wrap((L) => {
    lua.lua_pushinteger(L, target.height);
    return 1;
  }));

  // bit() — return the current target bit level
  vm.register("bit", wrap((L) => {
    lua.lua_pushinteger(L, target.id);
    return 1;
  }));

  // ── Utility ───────────────────────────────────────────────────

  vm.register("flr", wrap((L) => {
    const x = lua.lua_tonumber(L, 1);
    lua.lua_pushinteger(L, Math.floor(x));
    return 1;
  }));

  vm.register("rnd", wrap((L) => {
    if (lua.lua_type(L, 1) === 0) {
      lua.lua_pushnumber(L, Math.random());
    } else {
      const n = lua_tointeger(L, 1);
      lua.lua_pushinteger(L, Math.floor(Math.random() * n) + 1);
    }
    return 1;
  }));

  vm.register("time", wrap((L) => {
    const t = vm.getGlobalNumber("_time");
    lua.lua_pushnumber(L, t);
    return 1;
  }));

  // Additional math utilities for higher targets
  if (target.id >= 16) {
    vm.register("lerp", wrap((L) => {
      const a = lua.lua_tonumber(L, 1);
      const b = lua.lua_tonumber(L, 2);
      const t = lua.lua_tonumber(L, 3);
      lua.lua_pushnumber(L, a + (b - a) * Math.max(0, Math.min(1, t)));
      return 1;
    }));

    vm.register("clamp", wrap((L) => {
      const v = lua.lua_tonumber(L, 1);
      const lo = lua.lua_tonumber(L, 2);
      const hi = lua.lua_tonumber(L, 3);
      lua.lua_pushnumber(L, Math.max(lo, Math.min(hi, v)));
      return 1;
    }));

    vm.register("dist", wrap((L) => {
      const x1 = lua.lua_tonumber(L, 1);
      const y1 = lua.lua_tonumber(L, 2);
      const x2 = lua.lua_tonumber(L, 3);
      const y2 = lua.lua_tonumber(L, 4);
      const dx = x2 - x1;
      const dy = y2 - y1;
      lua.lua_pushnumber(L, Math.sqrt(dx * dx + dy * dy));
      return 1;
    }));

    vm.register("atan2", wrap((L) => {
      const dy = lua.lua_tonumber(L, 1);
      const dx = lua.lua_tonumber(L, 2);
      lua.lua_pushnumber(L, Math.atan2(dy, dx));
      return 1;
    }));
  }

  // ── Save / Load ───────────────────────────────────────────────

  if (target.supportsSave) {
    vm.register("savegame", wrap((L) => {
      const slot = lua_tointeger(L, 1);
      const cartName = vm.getGlobalString("_cartridgeName") ?? "unknown";
      const key = `bitweaver:save:${cartName}:${slot}`;
      try {
        const data = vm.serializeState();
        localStorage.setItem(key, data);
      } catch { /* silently ignore */ }
      return 0;
    }));

    vm.register("loadgame", wrap((L) => {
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
      } catch { /* ignore */ }
      lua.lua_pushinteger(L, 0);
      return 1;
    }));
  }

  // ── Profiler Stats ────────────────────────────────────────────

  if (profiler) {
    vm.register("stat", wrap((L) => {
      const id = lua_tointeger(L, 1);
      const cur = profiler.getCurrent();
      const agg = profiler.getAggregate();
      switch (id) {
        case 1: lua.lua_pushinteger(L, cur.pixelWrites); break;
        case 2: lua.lua_pushinteger(L, cur.vmCalls); break;
        case 3: lua.lua_pushnumber(L, cur.frameTimeMs); break;
        case 4: lua.lua_pushnumber(L, agg.fps); break;
        case 5: lua.lua_pushnumber(L, cur.framebufferCoverage); break;
        // Extended stats for higher targets
        case 6: lua.lua_pushinteger(L, target.id); break;         // bit target
        case 7: lua.lua_pushinteger(L, target.width); break;      // screen width
        case 8: lua.lua_pushinteger(L, target.height); break;     // screen height
        case 9: lua.lua_pushinteger(L, target.memoryBudget); break; // memory budget
        default: lua.lua_pushinteger(L, 0); break;
      }
      return 1;
    }));
  }
}

// ── Stack Helpers ────────────────────────────────────────────────────

function lua_tointeger(L: unknown, idx: number): number {
  return lua.lua_tointeger(L as any, idx);
}
