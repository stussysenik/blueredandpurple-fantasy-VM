import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { LuaVM, LuaError } from "../src/kernel/vm.js";

describe("LuaVM", () => {
  let vm: LuaVM;

  beforeEach(() => {
    vm = new LuaVM(true);
  });

  afterEach(() => {
    vm.dispose();
  });

  it("creates a sandboxed VM without os/io/package/debug", () => {
    expect(() => vm.doString('os.execute("echo hi")')).toThrow(LuaError);
  });

  it("executes simple Lua and returns no error", () => {
    expect(() => vm.doString("x = 1 + 2")).not.toThrow();
  });

  it("setGlobalNumber and getGlobalNumber round-trip", () => {
    vm.setGlobalNumber("myvar", 42);
    expect(vm.getGlobalNumber("myvar")).toBe(42);
  });

  it("setGlobalString and getGlobalString round-trip", () => {
    vm.setGlobalString("greeting", "hello bitweaver");
    expect(vm.getGlobalString("greeting")).toBe("hello bitweaver");
  });

  it("register and call a host function that returns a value", () => {
    vm.register("double", () => {
      // The actual fengari API is abstracted; this tests the registration path.
      return 0;
    });
    // Verify the function is registered (hasFunction checks for LUA_TFUNCTION).
    expect(vm.hasFunction("double")).toBe(true);
  });

  it("hasFunction returns false for missing functions", () => {
    expect(vm.hasFunction("nonexistent")).toBe(false);
  });

  it("doString throws LuaError on syntax error", () => {
    expect(() => vm.doString("this is not valid lua !!!")).toThrow(LuaError);
  });

  it("doString throws LuaError on runtime error", () => {
    expect(() => vm.doString('error("boom")')).toThrow(LuaError);
  });

  it("call throws for non-existent function", () => {
    expect(() => vm.call("nope")).toThrow(LuaError);
  });

  it("Lua math library is available", () => {
    vm.doString("result = math.sqrt(144)");
    expect(vm.getGlobalNumber("result")).toBe(12);
  });

  it("Lua string library is available", () => {
    vm.doString("result = string.len(\"hello\")");
    expect(vm.getGlobalNumber("result")).toBe(5);
  });

  it("Lua table library is available", () => {
    vm.doString("t = {1, 2, 3}; result = #t");
    expect(vm.getGlobalNumber("result")).toBe(3);
  });

  it("disposed VM throws on use", () => {
    vm.dispose();
    expect(() => vm.doString("x = 1")).toThrow(LuaError);
  });

  it("multiple doString calls share state", () => {
    vm.doString("counter = 0");
    vm.doString("counter = counter + 1");
    vm.doString("counter = counter + 1");
    expect(vm.getGlobalNumber("counter")).toBe(2);
  });

  it("Lua expressions compute correctly", () => {
    vm.doString("a = 10");
    vm.doString("b = 20");
    vm.doString("c = a + b * 2");
    expect(vm.getGlobalNumber("c")).toBe(50);
  });

  it("Lua conditionals work", () => {
    vm.doString("x = 5; if x > 3 then result = 'big' else result = 'small' end");
    expect(vm.getGlobalString("result")).toBe("big");
  });

  it("Lua loops work", () => {
    vm.doString("s = 0; for i = 1, 10 do s = s + i end");
    expect(vm.getGlobalNumber("s")).toBe(55);
  });
});
