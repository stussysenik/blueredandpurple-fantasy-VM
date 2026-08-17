import { describe, it, expect } from "vitest";
import { distillPrompt, describeDistillation } from "../src/kernel/prompt-distill.js";

describe("Prompt Distillation", () => {
  it("detects shooter genre from 'shoot' keyword", () => {
    const result = distillPrompt("A space game where you shoot aliens");
    expect(result.genre).toBe("shooter");
  });

  it("detects rogue genre from 'explore' keyword", () => {
    const result = distillPrompt("Explore a dark dungeon and collect treasure");
    expect(result.genre).toBe("rogue");
  });

  it("detects automata from 'grow' keyword", () => {
    const result = distillPrompt("Watch cells grow and evolve on a grid");
    expect(result.genre).toBe("automata");
  });

  it("detects starfield from 'race' keyword", () => {
    const result = distillPrompt("Race through space at lightning speed");
    expect(result.genre).toBe("starfield");
  });

  it("detects plasma from 'relax' keyword", () => {
    const result = distillPrompt("A calm and peaceful color meditation experience");
    expect(result.genre).toBe("plasma");
  });

  it("detects chiptune from 'music' keyword", () => {
    const result = distillPrompt("Make music with a retro synthesizer");
    expect(result.genre).toBe("chiptune");
  });

  it("detects puzzle from 'slide' keyword", () => {
    const result = distillPrompt("Slide tiles to solve the pattern");
    expect(result.genre).toBe("puzzle");
  });

  it("detects difficulty from 'intense' keyword", () => {
    const result = distillPrompt("An intense fast-paced action game");
    expect(result.complexity).toBeGreaterThanOrEqual(7);
  });

  it("detects easy difficulty from 'gentle' keyword", () => {
    const result = distillPrompt("A gentle relaxing exploration game");
    expect(result.complexity).toBeLessThanOrEqual(3);
  });

  it("detects speed from 'frantic' keyword", () => {
    const result = distillPrompt("A frantic racing game with explosions");
    expect(result.speed).toBeGreaterThanOrEqual(2.5);
  });

  it("detects bit target from '64-bit' keyword", () => {
    const result = distillPrompt("A modern 64-bit space shooter");
    expect(result.bitTarget).toBe(64);
  });

  it("detects bit target from '16-bit' keyword", () => {
    const result = distillPrompt("A classic 16-bit platformer adventure");
    expect(result.bitTarget).toBe(16);
  });

  it("detects particle effects from 'explosion' keyword", () => {
    const result = distillPrompt("A shooter with big explosions and sparks");
    expect(result.particleEffects).toBe(true);
  });

  it("does not detect particles when not mentioned", () => {
    const result = distillPrompt("A simple puzzle game");
    expect(result.particleEffects).toBe(false);
  });

  it("generates a title", () => {
    const result = distillPrompt("A fast space shooter");
    expect(result.title.length).toBeGreaterThan(0);
    expect(result.title).toContain(" ");
  });

  it("generates controls hint", () => {
    const result = distillPrompt("Explore a dungeon");
    expect(result.controlsHint).toContain("Arrow");
  });

  it("generates description", () => {
    const result = distillPrompt("A challenging dungeon exploration game");
    expect(result.description).toContain(result.genre);
  });

  it("handles random genre when no keywords match", () => {
    const result = distillPrompt("Something completely abstract and unique");
    // Should still produce valid params
    expect(result.genre).toBeDefined();
    expect(result.bitTarget).toBeDefined();
    expect(result.title.length).toBeGreaterThan(0);
  });
});

describe("Distillation Description", () => {
  it("describes a distilled prompt", () => {
    const params = distillPrompt("A 64-bit intense space shooter");
    const desc = describeDistillation(params);
    expect(desc).toContain("64-bit");
    expect(desc).toContain("shooter");
  });

  it("detects 64-bit from hyphenated token", () => {
    const params = distillPrompt("A 64-bit game");
    expect(params.bitTarget).toBe(64);
  });

  it("includes 'relaxed pace' for low complexity", () => {
    const params = distillPrompt("A gentle ambient experience");
    params.complexity = 2;
    const desc = describeDistillation(params);
    expect(desc).toContain("relaxed pace");
  });

  it("includes 'high intensity' for high complexity", () => {
    const params = distillPrompt("An insane frantic game");
    params.complexity = 9;
    const desc = describeDistillation(params);
    expect(desc).toContain("high intensity");
  });

  it("includes particle mention when enabled", () => {
    const params = distillPrompt("Explosive action game");
    params.particleEffects = true;
    const desc = describeDistillation(params);
    expect(desc).toContain("particle");
  });
});
