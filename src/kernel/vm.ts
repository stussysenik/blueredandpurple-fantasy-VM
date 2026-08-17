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

/** A host function callable from Lua. Returns number of return values. */
export type HostFunction = (L: LuaState) => number;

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
      const msg = to_jsstring(lua.lua_tostring(this.L as any, -1));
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
    const val = to_jsstring(lua.lua_tostring(this.L as any, -1));
    lua.lua_settop(this.L as any, -2);
    return val ?? "";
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
