/**
 * BitWeaver Kernel — NLP Prompt Distillation
 *
 * Analyzes plain-language game descriptions and distills them into
 * structured generator parameters. This is the "English → game" bridge.
 *
 * The distiller extracts:
 *   - Genre (from verbs and setting nouns)
 *   - Core mechanic (from action verbs)
 *   - Difficulty curve (from intensity adjectives)
 *   - Visual style (from aesthetic descriptors)
 *   - Bit target (from production-quality hints)
 *
 * No external NLP libraries — pure pattern matching optimized for
 * game-description vocabulary. Fast enough to run synchronously
 * on every keystroke in the Create tab.
 */

import type { GeneratorOptions } from "./generator.js";

/** Distilled prompt → generator parameters. */
export interface DistilledParams {
  genre: NonNullable<GeneratorOptions["genre"]>;
  bitTarget: number;
  complexity: number;       // 1-10
  speed: number;            // multiplier 0.5-3.0
  density: number;          // entity count multiplier 0.5-2.0
  colorVibrancy: number;    // 1-10
  particleEffects: boolean;
  title: string;
  description: string;
  controlsHint: string;
}

// ── Keyword Maps ──────────────────────────────────────────────────

const GENRE_KEYWORDS: Record<string, NonNullable<GeneratorOptions["genre"]>[]> = {
  // Action verbs
  "shoot": ["shooter"], "blast": ["shooter"], "destroy": ["shooter"], "fight": ["shooter"], "battle": ["shooter"],
  "dodge": ["rogue"], "survive": ["rogue"], "escape": ["rogue"], "flee": ["rogue"],
  "race": ["starfield"], "drive": ["starfield"], "fly": ["starfield"], "warp": ["starfield"],
  "speed": ["starfield"], "rush": ["starfield"], "chase": ["starfield"],
  "grow": ["automata"], "evolve": ["automata"], "spread": ["automata"], "bloom": ["automata"],
  "life": ["automata"], "cells": ["automata"], "colony": ["automata"],
  "fish": ["rogue"], "catch": ["rogue"], "collect": ["rogue"], "gather": ["rogue"],
  "explore": ["rogue"], "dungeon": ["rogue"], "cave": ["rogue"], "maze": ["rogue"], "adventure": ["rogue"],
  "music": ["chiptune"], "rhythm": ["chiptune"], "beat": ["chiptune"], "song": ["chiptune"],
  "dance": ["chiptune"], "melody": ["chiptune"], "tune": ["chiptune"],
  "slide": ["puzzle"], "match": ["puzzle"], "solve": ["puzzle"], "arrange": ["puzzle"],
  "stack": ["puzzle"], "sort": ["puzzle"], "connect": ["puzzle"],
  "watch": ["plasma"], "relax": ["plasma"], "meditate": ["plasma"], "zen": ["plasma"],
  "ambient": ["plasma"], "calm": ["plasma"], "peaceful": ["plasma"], "quiet": ["plasma"],
};

const SETTING_KEYWORDS: Record<string, NonNullable<GeneratorOptions["genre"]>[]> = {
  "space": ["shooter"], "alien": ["shooter"], "galaxy": ["shooter"], "star": ["starfield"],
  "cyber": ["starfield"], "neon": ["starfield"], "retro": ["shooter"],
  "dungeon": ["rogue"], "forest": ["rogue"], "cave": ["rogue"], "island": ["rogue"],
  "lake": ["rogue"], "ocean": ["rogue"], "river": ["rogue"], "village": ["rogue"],
  "city": ["starfield"], "highway": ["starfield"], "road": ["starfield"],
  "grid": ["automata"], "colony": ["automata"], "bacteria": ["automata"],
  "wave": ["plasma"], "interference": ["plasma"], "pattern": ["plasma"],
};

const DIFFICULTY_KEYWORDS: Record<string, number> = {
  "easy": 2, "gentle": 2, "relaxing": 2, "casual": 3, "simple": 3,
  "medium": 5, "normal": 5, "moderate": 5,
  "hard": 7, "difficult": 7, "intense": 8, "fast": 8, "frantic": 9,
  "insane": 10, "impossible": 10, "extreme": 9, "blistering": 9,
};

const SPEED_KEYWORDS: Record<string, number> = {
  "slow": 0.5, "relaxing": 0.6, "gentle": 0.7, "calm": 0.5,
  "normal": 1.0, "steady": 1.0,
  "fast": 1.5, "quick": 1.8, "rapid": 2.0, "blazing": 2.5, "frantic": 3.0,
};

const DENSITY_KEYWORDS: Record<string, number> = {
  "empty": 0.3, "sparse": 0.5, "minimal": 0.4,
  "normal": 1.0, "moderate": 1.0,
  "crowded": 1.5, "dense": 1.8, "packed": 2.0, "chaotic": 2.0,
};

const AESTHETIC_KEYWORDS: Record<string, number> = {
  "dark": 2, "moody": 3, "noir": 2,
  "bright": 7, "colorful": 8, "vibrant": 9, "neon": 9,
  "pastel": 6, "soft": 5, "muted": 4,
  "retro": 5, "8-bit": 4, "pixel": 5,
  "glitchy": 7, "psychedelic": 9, "trippy": 8,
};

const BIT_TARGET_KEYWORDS: Record<string, number> = {
  "8-bit": 8, "nes": 8, "retro": 8,
  "16-bit": 16, "snes": 16, "classic": 12,
  "32-bit": 32, "ps1": 32, "playstation": 32,
  "64-bit": 64, "hd": 64, "modern": 64, "premium": 64,
  // Also match without hyphens
  "8bit": 8, "16bit": 16, "32bit": 32, "64bit": 64,
};

// ── Title Generation ──────────────────────────────────────────────

const TITLE_TEMPLATES: Record<string, string[]> = {
  shooter: ["Star Blaster", "Laser Storm", "Void Striker", "Plasma Hunter", "Cyber Assault"],
  rogue: ["Dungeon Drift", "Shadow Quest", "Crystal Hunt", "Mystic Depths", "Lost Realm"],
  starfield: ["Warp Drive", "Hyper Rush", "Star Chaser", "Cosmic Drift", "Neon Velocity"],
  automata: ["Cell Division", "Life Bloom", "Pattern Genesis", "Emergent Growth", "Bio Spark"],
  chiptune: ["Synth Wave", "Beat Matrix", "Pixel Melody", "Rhythm Core", "Tone Grid"],
  snake: ["Grid Serpent", "Pixel Tail", "Slither Core", "Coil Quest", "Link Runner"],
  puzzle: ["Slide Logic", "Tile Mind", "Pattern Match", "Grid Solve", "Block Shift"],
  plasma: ["Wave Form", "Color Meditation", "Light Breathe", "Zen Pattern", "Aura Flow"],
};

/**
 * Distill a plain-language game description into generator parameters.
 */
export function distillPrompt(prompt: string): DistilledParams {
  const lower = prompt.toLowerCase();
  // Split on spaces and punctuation but keep hyphenated words together
  const words = lower.split(/[\s,.;:()]+/).filter((w) => w.length > 1);

  // ── Genre Detection ──────────────────────────────────────────
  const genreScores: Record<string, number> = {};
  for (const word of words) {
    const genreHits = GENRE_KEYWORDS[word];
    if (genreHits) {
      for (const g of genreHits) {
        genreScores[g] = (genreScores[g] || 0) + 2;
      }
    }
    const settingHits = SETTING_KEYWORDS[word];
    if (settingHits) {
      for (const g of settingHits) {
        genreScores[g] = (genreScores[g] || 0) + 1;
      }
    }
  }

  // Pick the highest-scoring genre
  let genre: NonNullable<GeneratorOptions["genre"]> = "random";
  let bestScore = 0;
  for (const [g, score] of Object.entries(genreScores)) {
    if (score > bestScore) {
      bestScore = score;
      genre = g as NonNullable<GeneratorOptions["genre"]>;
    }
  }

  // ── Difficulty ───────────────────────────────────────────────
  let complexity = 5;
  for (const word of words) {
    if (DIFFICULTY_KEYWORDS[word] !== undefined) {
      complexity = DIFFICULTY_KEYWORDS[word];
      break;
    }
  }

  // ── Speed ───────────────────────────────────────────────────
  let speed = 1.0;
  for (const word of words) {
    if (SPEED_KEYWORDS[word] !== undefined) {
      speed = SPEED_KEYWORDS[word];
      break;
    }
  }

  // ── Density ─────────────────────────────────────────────────
  let density = 1.0;
  for (const word of words) {
    if (DENSITY_KEYWORDS[word] !== undefined) {
      density = DENSITY_KEYWORDS[word];
      break;
    }
  }

  // ── Color Vibrancy ──────────────────────────────────────────
  let colorVibrancy = 5;
  for (const word of words) {
    if (AESTHETIC_KEYWORDS[word] !== undefined) {
      colorVibrancy = AESTHETIC_KEYWORDS[word];
      break;
    }
  }

  // ── Bit Target ──────────────────────────────────────────────
  let bitTarget = 12; // default
  // First pass: look for specific N-bit patterns
  for (const word of words) {
    if (/^\d+-?\d*bit$/.test(word)) {
      const numMatch = word.match(/^(\d+)/);
      if (numMatch) {
        const num = parseInt(numMatch[1], 10);
        if (num <= 8) bitTarget = 8;
        else if (num <= 16) bitTarget = 16;
        else if (num <= 32) bitTarget = 32;
        else bitTarget = 64;
        break;
      }
    }
  }
  // Second pass: keyword match only if no N-bit pattern found
  if (bitTarget === 12) {
    for (const word of words) {
      if (BIT_TARGET_KEYWORDS[word] !== undefined && /^bit$/.test(word) === false) {
        // Skip generic matches like "classic" that would keep default
        if (BIT_TARGET_KEYWORDS[word] !== 12) {
          bitTarget = BIT_TARGET_KEYWORDS[word];
          break;
        }
      }
    }
  }
  // If prompt is long and descriptive, suggest higher bit target
  if (prompt.length > 80 && bitTarget === 12) {
    bitTarget = 16;
  }
  if (prompt.length > 150 && bitTarget < 32) {
    bitTarget = 32;
  }

  // ── Particles ───────────────────────────────────────────────
  const particleEffects = words.some((w) =>
    ["explosion", "sparkle", "glow", "particle", "fire", "magic", "dust", "smoke",
     "explosions", "sparkles", "particles", "flame", "flames", "spark"].some(
      (keyword) => w.includes(keyword) || keyword.includes(w)
    )
  );

  // ── Title Generation ────────────────────────────────────────
  const titleBase = pickTitle(genre, lower);
  const title = capitalizeTitle(titleBase);

  // ── Controls Hint ───────────────────────────────────────────
  const controlsHint = getControlsHint(genre);

  // ── Description ─────────────────────────────────────────────
  const description = generateDescription(genre, complexity, speed);

  return {
    genre,
    bitTarget,
    complexity,
    speed,
    density,
    colorVibrancy,
    particleEffects,
    title,
    description,
    controlsHint,
  };
}

/**
 * Generate a human-readable description of what the distilled game will be.
 */
export function describeDistillation(params: DistilledParams): string {
  const parts: string[] = [];

  parts.push(`${params.title}`);
  parts.push(`${params.bitTarget}-bit ${params.genre} game`);
  if (params.complexity <= 3) parts.push("relaxed pace");
  else if (params.complexity >= 8) parts.push("high intensity");
  if (params.speed >= 2.0) parts.push("blazing speed");
  else if (params.speed <= 0.6) parts.push("slow and methodical");
  if (params.particleEffects) parts.push("with particle effects");

  return parts.join(" • ");
}

// ── Helpers ───────────────────────────────────────────────────────

function pickTitle(genre: string, prompt: string): string {
  const templates = TITLE_TEMPLATES[genre] || TITLE_TEMPLATES["plasma"];
  // Use a hash of the prompt to pick a title
  let hash = 0;
  for (let i = 0; i < prompt.length; i++) {
    hash = ((hash << 5) - hash + prompt.charCodeAt(i)) | 0;
  }
  return templates[Math.abs(hash) % templates.length];
}

function capitalizeTitle(title: string): string {
  return title.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function getControlsHint(genre: string): string {
  switch (genre) {
    case "shooter": return "Arrow Keys + Z to shoot";
    case "rogue": return "Arrow Keys to move, Z to interact";
    case "starfield": return "Arrow Keys to navigate";
    case "automata": return "Z to toggle pause, Arrows to scrub";
    case "chiptune": return "Arrow Keys to change tempo, Z to play/pause";
    case "snake": return "Arrow Keys to steer";
    case "puzzle": return "Arrow Keys to slide tiles";
    case "plasma": return "Z to change mode, Arrows to adjust";
    default: return "Arrow Keys + Z";
  }
}

function generateDescription(genre: string, complexity: number, speed: number): string {
  const diffWord = complexity <= 3 ? "gentle" : complexity >= 8 ? "intense" : "moderate";
  const speedWord = speed <= 0.6 ? "relaxed" : speed >= 2.0 ? "frantic" : "steady";
  return `A ${diffWord} ${speedWord} ${genre} experience. Created from a natural language prompt.`;
}
