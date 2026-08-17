import { describe, expect, it } from "vitest";
import { createProject, parseProject, serializeProject } from "../src/project/project.js";

describe("BitWeaver project bundle", () => {
  it("round-trips a portable project", () => {
    const project = createProject(
      "@name pond\n@version 1.0.0\n\n(fn _draw [] (cls 0))",
      { name: "pond", author: "maker", version: "1.0.0", description: "A quiet place" },
      "plasma",
    );

    const parsed = parseProject(serializeProject(project));

    expect(parsed.format).toBe("bitweaver-project");
    expect(parsed.title).toBe("pond");
    expect(parsed.cartridge.source).toContain("_draw");
    expect(parsed.settings.crt).toBe(true);
  });

  it("rejects unrelated JSON", () => {
    expect(() => parseProject(JSON.stringify({ hello: "world" }))).toThrow(/valid BitWeaver project/);
  });
});

