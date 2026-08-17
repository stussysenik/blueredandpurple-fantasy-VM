/**
 * BitWeaver Kernel — Lua VM Wrapper
 * 
 * Thin TypeScript wrapper around fengari-web (pure-JS Lua 5.3 interpreter).
 * Provides a clean API for:
 *   - Creating a sandboxed Lua state
 *   - Registering host functions (the kernel API surface)
 *   - Executing Lua source with error handling
 *   - Reading/writing values across the TS↔Lua boundary
 * 
 * Host functions receive the Lua state and return a number (the count of
 * values pushed onto the stack as results). This matches fengari's
 * lua_CFunction signature.
 */

import {
  lua,
  lauxlib,
  lualib,
  to_luastring,
  to_jsstring,
} from "fengari-web";

/** Opaque handle to a Lua state. */
type LuaState = unknown;

/**
 * fengari-web's published types omit many C-API functions that exist at runtime
 * (lua_gettop, lua_absindex, lua_createtable, lua_rawseti, lua_settable, etc.).
 * This alias lets us call them without repeating `as any` everywhere.
 */
const luaApi = lua as any;

/** A host function callable from Lua. Returns number of return values. */
export type HostFunction = (L: LuaState) => number;

/**
 * Globals that belong to the kernel or Lua standard libraries — not cartridge state.
 * These are excluded from serialization so save/load only captures user game data.
 */
const HOST_GLOBALS = new Set([
  // Lua standard libs
  "string", "table", "math", "io", "os", "debug", "coroutine",
  "package", "utf8", "bit",
  // Host API functions
  "cls", "pset", "pget", "line", "rect", "rectb", "circ", "circb",
  "print", "color", "btn", "btnp", "sfx", "music",
  "screen_w", "screen_h", "flr", "rnd", "time", "stat",
  "savegame", "loadgame",
  // Lua builtins
  "type", "pairs", "ipairs", "tostring", "tonumber",
  "error", "pcall", "xpcall", "select", "unpack", "require",
  "setmetatable", "getmetatable", "rawget", "rawset", "rawequal",
  "collectgarbage", "_G", "_VERSION", "assert",
]);

/** Error thrown when Lua code fails to compile or run. */
export class LuaError extends Error {
  constructor(
    message: string,
    public readonly phase: "compile" | "runtime",
  ) {
    super(message);
    this.name = "LuaError";
  }
}

/**
 * The Lua VM. Each instance owns one Lua state with its own globals,
 * stack, and registered host functions. States are fully isolated.
 */
export class LuaVM {
  private L: LuaState;
  private disposed = false;

  constructor(sandboxed = true) {
    this.L = lauxlib.luaL_newstate();
    if (!this.L) throw new LuaError("failed to create Lua state", "compile");

    // Open standard libraries (math, string, table, utf8, etc.).
    lualib.luaL_openlibs(this.L as any);

    if (sandboxed) {
      this.removeDangerous();
    }
  }

  /**
   * Remove functions that allow Lua to escape the sandbox
   * (file I/O, process execution, dynamic module loading).
   * We keep: math, string, table, utf8, basic.
   */
  private removeDangerous(): void {
    const dangerous = [
      "dofile", "loadfile", "collectgarbage",
    ];
    for (const name of dangerous) {
      lua.lua_pushnil(this.L as any);
      lua.lua_setglobal(this.L as any, to_luastring(name));
    }

    // Remove the `os` and `io` and `package` libraries entirely.
    for (const lib of ["os", "io", "package", "debug"]) {
      lua.lua_pushnil(this.L as any);
      lua.lua_setglobal(this.L as any, to_luastring(lib));
    }
  }

  /**
   * Register a host function as a global Lua function.
   * @param name  The Lua-side name (e.g. "pset")
   * @param fn    The TypeScript implementation
   */
  register(name: string, fn: HostFunction): void {
    this.checkAlive();
    lua.lua_pushcfunction(this.L as any, fn);
    lua.lua_setglobal(this.L as any, to_luastring(name));
  }

  /**
   * Set a global variable to a number value.
   */
  setGlobalNumber(name: string, value: number): void {
    this.checkAlive();
    lua.lua_pushnumber(this.L as any, value);
    lua.lua_setglobal(this.L as any, to_luastring(name));
  }

  /**
   * Set a global variable to a string value.
   */
  setGlobalString(name: string, value: string): void {
    this.checkAlive();
    lua.lua_pushstring(this.L as any, to_luastring(value));
    lua.lua_setglobal(this.L as any, to_luastring(name));
  }

  /**
   * Execute a Lua source string. Throws LuaError on failure.
   */
  doString(source: string): void {
    this.checkAlive();
    const s = to_luastring(source);
    const result = lauxlib.luaL_dostring(this.L as any, s);
    if (result !== 0) {
      // On error, the error message is on top of the stack.
      const msg = to_jsstring(lua.lua_tostring(this.L as any, -1));
      lua.lua_settop(this.L as any, -2); // pop error message
      const phase = result === 2 ? "compile" : "runtime"; // LUA_ERRSYNTAX=2
      throw new LuaError(msg ?? "unknown Lua error", phase);
    }
  }

  /**
   * Call a global Lua function by name with number arguments.
   * Returns the number result (or 0 if the function returns nothing).
   */
  call(name: string, ...args: number[]): number {
    this.checkAlive();
    lua.lua_getglobal(this.L as any, to_luastring(name));
    if (lua.lua_type(this.L as any, -1) === 0) { // LUA_TNIL = 0
      lua.lua_settop(this.L as any, -2);
      throw new LuaError(`global '${name}' is not a function`, "runtime");
    }
    for (const arg of args) {
      lua.lua_pushnumber(this.L as any, arg);
    }
    const result = lua.lua_pcall(this.L as any, args.length, 1, 0);
    if (result !== 0) {
      const tp = lua.lua_type(this.L as any, -1);
      let msg: string | null = null;
      if (tp === 4) {
        const ptr = lua.lua_tostring(this.L as any, -1);
        if (ptr) msg = to_jsstring(ptr);
      } else if (tp >= 0) {
        const L = this.L as any;
        luaApi.lua_getglobal(L, to_luastring("tostring"));
        luaApi.lua_pushvalue(L, -2);
        luaApi.lua_pcall(L, 1, 1, 0);
        const strPtr = lua.lua_tostring(this.L as any, -1);
        if (strPtr) msg = to_jsstring(strPtr);
        lua.lua_settop(this.L as any, -2);
      }
      lua.lua_settop(this.L as any, -2);
      throw new LuaError(msg ?? `error calling '${name}'`, "runtime");
    }
    const ret = lua.lua_tonumber(this.L as any, -1);
    lua.lua_settop(this.L as any, -2);
    return ret;
  }

  /**
   * Get a global variable as a number. Returns 0 if nil.
   */
  getGlobalNumber(name: string): number {
    this.checkAlive();
    lua.lua_getglobal(this.L as any, to_luastring(name));
    const val = lua.lua_tonumber(this.L as any, -1);
    lua.lua_settop(this.L as any, -2);
    return val;
  }

  /**
   * Get a global variable as a string. Returns "" if nil.
   */
  getGlobalString(name: string): string {
    this.checkAlive();
    lua.lua_getglobal(this.L as any, to_luastring(name));
    const ptr = lua.lua_tostring(this.L as any, -1);
    const val = ptr ? (to_jsstring(ptr) ?? "") : "";
    lua.lua_settop(this.L as any, -2);
    return val;
  }

  /**
   * Check whether a global function exists.
   */
  hasFunction(name: string): boolean {
    this.checkAlive();
    lua.lua_getglobal(this.L as any, to_luastring(name));
    const t = lua.lua_type(this.L as any, -1);
    lua.lua_settop(this.L as any, -2);
    return t === 6; // LUA_TFUNCTION = 6 in fengari
  }

  // ── State Serialization ──────────────────────────────────────────

  /**
   * Serialize all cartridge-owned globals to a JSON string.
   * Skips functions, nil, kernel internals (underscore-prefixed),
   * and host API globals. Tables are serialized recursively up to
   * a depth limit to prevent infinite loops from cyclic references.
   */
  serializeState(): string {
    this.checkAlive();
    const obj: Record<string, unknown> = {};
    const L = this.L;

    luaApi.lua_getglobal(L, to_luastring("_G"));
    const tableIdx = luaApi.lua_gettop(L);

    luaApi.lua_pushnil(L);
    while (luaApi.lua_next(L, tableIdx) !== 0) {
      // key at -2, value at -1
      const key = this.keyToString(L, -2);
      if (key !== undefined && !key.startsWith("_") && !HOST_GLOBALS.has(key)) {
        const val = this.luaToJS(L, -1, 0);
        if (val !== undefined) {
          obj[key] = val;
        }
      }
      luaApi.lua_settop(L, -2); // pop value, keep key for next
    }
    luaApi.lua_settop(L, tableIdx - 1); // pop _G table

    return JSON.stringify(obj);
  }

  /**
   * Restore cartridge globals from a JSON string produced by serializeState().
   * Each key in the object is set as a global Lua variable.
   */
  deserializeState(json: string): void {
    this.checkAlive();
    const obj = JSON.parse(json) as Record<string, unknown>;
    const L = this.L;
    for (const [key, value] of Object.entries(obj)) {
      this.pushJS(L, value);
      luaApi.lua_setglobal(L, to_luastring(key));
    }
  }

  // ── Private helpers ───────────────────────────────────────────────

  /** Convert a Lua stack value at idx to a JS value. Returns undefined for unsupported types. */
  private luaToJS(L: unknown, idx: number, depth: number): unknown {
    if (depth > 8) return undefined;
    switch (luaApi.lua_type(L, idx)) {
      case 0: return undefined; // LUA_TNIL
      case 1: return luaApi.lua_toboolean(L, idx) === 1; // LUA_TBOOLEAN
      case 3: return luaApi.lua_tonumber(L, idx); // LUA_TNUMBER
      case 4: return to_jsstring(luaApi.lua_tostring(L, idx)) ?? ""; // LUA_TSTRING
      case 5: { // LUA_TTABLE
        const absIdx = luaApi.lua_absindex(L, idx);
        const obj: Record<string, unknown> = {};
        let arrayLen = 0;
        let isArray = true;

        luaApi.lua_pushnil(L);
        while (luaApi.lua_next(L, absIdx) !== 0) {
          const key = this.keyToString(L, -2);
          if (key !== undefined) {
            const val = this.luaToJS(L, -1, depth + 1);
            if (val !== undefined) {
              obj[key] = val;
              if (/^\d+$/.test(key) && Number(key) === arrayLen + 1) {
                arrayLen++;
              } else {
                isArray = false;
              }
            }
          }
          luaApi.lua_settop(L, -2); // pop value
        }
        return isArray && arrayLen > 0 ? Object.values(obj) : obj;
      }
      default: return undefined; // functions, userdata, threads
    }
  }

  /** Push a JS value onto the Lua stack. */
  private pushJS(L: unknown, value: unknown): void {
    if (value === null || value === undefined) {
      luaApi.lua_pushnil(L);
    } else if (typeof value === "boolean") {
      luaApi.lua_pushboolean(L, value ? 1 : 0);
    } else if (typeof value === "number") {
      luaApi.lua_pushnumber(L, value);
    } else if (typeof value === "string") {
      luaApi.lua_pushstring(L, to_luastring(value));
    } else if (Array.isArray(value)) {
      luaApi.lua_createtable(L, value.length, 0);
      const tblIdx = luaApi.lua_gettop(L);
      for (let i = 0; i < value.length; i++) {
        this.pushJS(L, value[i]);
        luaApi.lua_rawseti(L, tblIdx, i + 1);
      }
    } else if (typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>);
      luaApi.lua_createtable(L, 0, entries.length);
      const tblIdx = luaApi.lua_gettop(L);
      for (const [k, v] of entries) {
        luaApi.lua_pushstring(L, to_luastring(k));
        this.pushJS(L, v);
        luaApi.lua_settable(L, tblIdx);
      }
    } else {
      luaApi.lua_pushnil(L);
    }
  }

  /** Read a stack key as a string (handles both string and number keys). */
  private keyToString(L: unknown, idx: number): string | undefined {
    const t = luaApi.lua_type(L, idx);
    if (t === 4) return to_jsstring(luaApi.lua_tostring(L, idx)) ?? undefined;
    if (t === 3) return String(luaApi.lua_tonumber(L, idx));
    return undefined;
  }

  /** Close the Lua state and free resources. */
  dispose(): void {
    if (!this.disposed) {
      this.L = null as unknown as LuaState;
      this.disposed = true;
    }
  }

  private checkAlive(): void {
    if (this.disposed) {
      throw new LuaError("VM has been disposed", "runtime");
    }
  }
}
