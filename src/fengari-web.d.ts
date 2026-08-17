/**
 * Type declarations for fengari-web (pure-JS Lua interpreter).
 * fengari-web ships no types, so we declare the subset we use.
 */

declare module "fengari-web" {
  // Opaque Lua state type.
  export type LuaState = unknown;

  // Lua C function signature.
  export type LuaCFunction = (L: LuaState) => number;

  // Lua type constants.
  export const LUA_TNIL: number;
  export const LUA_TBOOLEAN: number;
  export const LUA_TLIGHTUSERDATA: number;
  export const LUA_TNUMBER: number;
  export const LUA_TSTRING: number;
  export const LUA_TTABLE: number;
  export const LUA_TFUNCTION: number;
  export const LUA_TUSERDATA: number;
  export const LUA_TTHREAD: number;

  // Error status codes.
  export const LUA_OK: number;
  export const LUA_ERRRUN: number;
  export const LUA_ERRSYNTAX: number;

  export const lua: {
    LUA_TNIL: number;
    LUA_TBOOLEAN: number;
    LUA_TNUMBER: number;
    LUA_TSTRING: number;
    LUA_TFUNCTION: number;
    LUA_TTABLE: number;

    lua_type: (L: LuaState, idx: number) => number;
    lua_tonumber: (L: LuaState, idx: number) => number;
    lua_tointeger: (L: LuaState, idx: number) => number;
    lua_tostring: (L: LuaState, idx: number) => Uint8Array | null;
    lua_toboolean: (L: LuaState, idx: number) => boolean;
    lua_pushnil: (L: LuaState) => void;
    lua_pushnumber: (L: LuaState, n: number) => void;
    lua_pushinteger: (L: LuaState, n: number) => void;
    lua_pushstring: (L: LuaState, s: Uint8Array) => void;
    lua_pushboolean: (L: LuaState, b: boolean) => void;
    lua_pushcfunction: (L: LuaState, fn: LuaCFunction) => void;
    lua_getglobal: (L: LuaState, name: Uint8Array) => void;
    lua_setglobal: (L: LuaState, name: Uint8Array) => void;
    lua_getfield: (L: LuaState, idx: number, name: Uint8Array) => void;
    lua_settop: (L: LuaState, idx: number) => void;
    lua_next: (L: LuaState, idx: number) => number;
    lua_pcall: (L: LuaState, nargs: number, nresults: number, errfunc: number) => number;
    lua_tojsstring: (L: LuaState, idx: number) => string | null;
    lua_pop: (L: LuaState, n: number) => void;
  };

  export const lauxlib: {
    luaL_newstate: () => LuaState;
    luaL_dostring: (L: LuaState, s: Uint8Array) => number;
    luaL_openlibs: (L: LuaState) => void;
  };

  export const lualib: {
    luaL_openlibs: (L: LuaState) => void;
  };

  /** Convert a JS string to a Lua string (Uint8Array). */
  export function to_luastring(s: string): Uint8Array;

  /** Convert a Lua string (Uint8Array) to a JS string. */
  export function to_jsstring(s: Uint8Array | null): string | null;
}
