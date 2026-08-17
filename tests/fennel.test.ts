import { describe, it, expect, beforeAll } from "vitest";
import { setFennelCompiler, compileFennel, parseMeta, detectLanguage } from "../src/kernel/cartridge.js";

// Load the Fennel compiler from the system install for testing.
import { readFileSync } from "fs";

let FENNEL_SRC: string;

beforeAll(() => {
  // Try to find the Fennel compiler.
  const candidates = [
    "/opt/homebrew/share/lua/5.5/fennel.lua",
    "/opt/homebrew/share/lua/5.4/fennel.lua",
    "/opt/homebrew/share/lua/5.1/fennel.lua",
    "/usr/local/share/lua/5.4/fennel.lua",
  ];
  for (const path of candidates) {
    try {
      FENNEL_SRC = readFileSync(path, "utf8");
      break;
    } catch { /* try next */ }
  }
  if (!FENNEL_SRC!) {
    throw new Error("Fennel compiler not found for tests");
  }
  setFennelCompiler(FENNEL_SRC);
});

describe("Fennel Compilation", () => {
  it("compiles a simple Fennel expression to Lua", () => {
    const lua = compileFennel('(print "hello")');
    expect(lua).toContain("print");
    expect(lua).toContain("hello");
  });

  it("compiles Fennel arithmetic", () => {
    const lua = compileFennel("(+ 1 2 3)");
    expect(lua).toContain("1 + 2 + 3");
  });

  it("compiles Fennel let bindings", () => {
    const lua = compileFennel("(let [x 10] (print x))");
    expect(lua).toContain("x");
    expect(lua).toContain("10");
  });

  it("compiles Fennel functions", () => {
    const lua = compileFennel("(fn add [a b] (+ a b))");
    expect(lua).toContain("function");
  });

  it("compiles Fennel if expressions", () => {
    const lua = compileFennel('(if true (print "yes") (print "no"))');
    expect(lua).toContain("if");
  });

  it("throws on invalid Fennel syntax", () => {
    expect(() => compileFennel("(((")).toThrow();
  });

  it("compiles the phosphor-decay cartridge without error", () => {
    const src = `; @name test
; @author test
; @version 0.1.0
; @description test

(fn _draw []
  (cls 0)
  (print "TEST" 50 60 4))`;
    const lua = compileFennel(src);
    expect(lua).toContain("function");
  });
});

describe("Metadata Parsing", () => {
  it("parses metadata from Fennel comments", () => {
    const src = `@name my-cart
@author alice
@version 1.2.3
@description A test cart

(print "hi")`;
    const meta = parseMeta(src);
    expect(meta.name).toBe("my-cart");
    expect(meta.author).toBe("alice");
    expect(meta.version).toBe("1.2.3");
    expect(meta.description).toBe("A test cart");
  });

  it("returns defaults for missing metadata", () => {
    const src = '(print "no metadata")';
    const meta = parseMeta(src);
    expect(meta.name).toBe("untitled");
    expect(meta.author).toBe("anonymous");
  });

  it("stops parsing at first non-comment line", () => {
    const src = `@name first
(print "code")
@name second`;
    const meta = parseMeta(src);
    expect(meta.name).toBe("first");
  });
});

describe("Language Detection", () => {
  it("detects Fennel by fn syntax", () => {
    const src = `(fn _init []
  (cls 0))`;
    expect(detectLanguage(src)).toBe("fennel");
  });

  it("detects Fennel by let binding", () => {
    const src = `(var x 10)
(let [a 5]
  (print a))`;
    expect(detectLanguage(src)).toBe("fennel");
  });

  it("detects raw Lua by function keyword", () => {
    const src = `function _init()
  cls(0)
end`;
    expect(detectLanguage(src)).toBe("lua");
  });

  it("detects raw Lua by local function", () => {
    const src = `local function _draw()
  pset(10, 10, 4)
end`;
    expect(detectLanguage(src)).toBe("lua");
  });

  it("respects explicit @lang lua metadata", () => {
    const src = `-- @lang lua
function _init()
  cls(0)
end`;
    expect(detectLanguage(src)).toBe("lua");
  });

  it("respects explicit @lang fennel metadata", () => {
    const src = `-- @lang fennel
(fn _init []
  (cls 0))`;
    expect(detectLanguage(src)).toBe("fennel");
  });

  it("detects Lua from the neon-rush cartridge pattern", () => {
    const src = `-- @lang lua
-- @name neon-rush
local t = 0
local state = "title"

function _init()
  cls(0)
end`;
    expect(detectLanguage(src)).toBe("lua");
  });

  it("defaults to Fennel for empty code", () => {
    expect(detectLanguage("")).toBe("fennel");
  });

  it("parses @lang and @controls metadata", () => {
    const src = `-- @lang lua
-- @name test
-- @controls Arrows + Z
function _init() end`;
    const meta = parseMeta(src);
    expect(meta.language).toBe("lua");
    expect(meta.controls).toBe("Arrows + Z");
  });
});
