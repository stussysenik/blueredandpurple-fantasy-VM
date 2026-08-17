/**
 * BitWeaver Kernel — Sophisticated Cartridge Builder
 * 
 * Builds cartridges with full metadata, assets, and configuration.
 * Supports multi-file code, embedded sprites, sound data, and
 * bit-target-specific features.
 * 
 * Usage:
 *   const cart = new CartridgeBuilder()
 *     .name("Space Shooter")
 *     .author("DevName")
 *     .target(64)
 *     .genre("shmup")
 *     .description("A 64-bit space shooter with shaders")
 *     .code(mainCode)
 *     .spriteSheet(spriteData, 16) // 16x16 sprites
 *     .soundEffects(sfxData)
 *     .musicTracks(musicData)
 *     .config({ lives: 3, difficulty: "normal" })
 *     .build();
 * 
 * The builder produces a Fennel source string that embeds all assets
 * and configuration. The cartridge can then be loaded by the kernel
 * or exported as a PNG cartridge.
 */

import { BIT_TARGETS, getBitTarget, type BitTarget } from "./bit-targets.js";
import type { CartridgeMeta } from "./types.js";

/** Sprite sheet data — flat array of palette indices or RGBA values. */
export interface SpriteSheet {
  /** Flat pixel data for all sprites concatenated. */
  data: Uint8Array | Uint32Array;
  /** Size of each sprite in pixels (width = height). */
  spriteSize: number;
  /** Number of sprites in the sheet. */
  count: number;
}

/** Sound effect definition. */
export interface SoundEffect {
  /** Waveform type (0-5). */
  waveform: number;
  /** Frequency in Hz. */
  frequency: number;
  /** Duration in seconds. */
  duration: number;
  /** Volume 0-255. */
  volume: number;
}

/** Music track definition. */
export interface MusicTrack {
  /** Sequence of note indices. */
  notes: number[];
  /** Tempo in BPM. */
  tempo: number;
}

/** Cartridge configuration key-value pairs. */
export interface CartridgeConfig {
  [key: string]: number | string | boolean;
}

/**
 * Fluent builder for creating sophisticated cartridges.
 * Collects all metadata, code, assets, and configuration,
 * then produces a complete Fennel source string.
 */
export class CartridgeBuilder {
  private meta: Partial<CartridgeMeta> = {
    name: "untitled",
    author: "anonymous",
    version: "0.1.0",
    description: "",
    bitTarget: 12,
    genre: "misc",
    license: "all-rights-reserved",
  };
  private codeParts: string[] = [];
  private _spriteSheet: SpriteSheet | null = null;
  private _soundEffects: SoundEffect[] = [];
  private _musicTracks: MusicTrack[] = [];
  private _config: CartridgeConfig = {};
  private initCode: string = "";
  private helpers: Map<string, string> = new Map();

  // ── Metadata ───────────────────────────────────────────────────

  name(n: string): this { this.meta.name = n; return this; }
  author(a: string): this { this.meta.author = a; return this; }
  version(v: string): this { this.meta.version = v; return this; }
  description(d: string): this { this.meta.description = d; return this; }
  license(l: string): this { this.meta.license = l; return this; }
  genre(g: string): this { this.meta.genre = g; return this; }

  /**
   * Set the bit target. Determines resolution, color depth, and API surface.
   */
  target(bit: number): this {
    if (!BIT_TARGETS[bit]) {
      throw new Error(`Unknown bit target: ${bit}. Available: ${Object.keys(BIT_TARGETS).join(", ")}`);
    }
    this.meta.bitTarget = bit;
    return this;
  }

  // ── Code ───────────────────────────────────────────────────────

  /**
   * Set the main game code. This is the Fennel source that defines
   * _init(), _update(), _draw() and any helper functions.
   */
  code(fennelSource: string): this {
    this.codeParts.push(fennelSource);
    return this;
  }

  /**
   * Append additional code (for multi-file cartridges).
   */
  appendCode(fennelSource: string): this {
    this.codeParts.push(fennelSource);
    return this;
  }

  /**
   * Set the _init() function body. Convenience method for simple cartridges.
   */
  init(body: string): this {
    this.initCode = body;
    return this;
  }

  /**
   * Add a helper function that will be available to the game code.
   */
  helper(name: string, fennelFn: string): this {
    this.helpers.set(name, fennelFn);
    return this;
  }

  // ── Assets ─────────────────────────────────────────────────────

  /**
   * Set the sprite sheet. Sprites are stored as a flat array of
   * palette indices (for indexed targets) or packed RGBA (for direct).
   */
  spriteSheet(data: Uint8Array | Uint32Array, spriteSize: number): this {
    const count = Math.floor(data.length / (spriteSize * spriteSize));
    this._spriteSheet = { data, spriteSize, count };
    return this;
  }

  /**
   * Set the sprite palette (maps sprite indices to display colors).
   */
  // No spritePalette setter — reserved for future use

  /**
   * Add a sound effect.
   */
  soundEffect(sfx: SoundEffect): this {
    this._soundEffects.push(sfx);
    return this;
  }

  /**
   * Set all sound effects at once.
   */
  soundEffects(sfxs: SoundEffect[]): this {
    this._soundEffects = sfxs;
    return this;
  }

  /**
   * Add a music track.
   */
  musicTrack(track: MusicTrack): this {
    this._musicTracks.push(track);
    return this;
  }

  /**
   * Set all music tracks at once.
   */
  musicTracks(tracks: MusicTrack[]): this {
    this._musicTracks = tracks;
    return this;
  }

  // ── Configuration ──────────────────────────────────────────────

  /**
   * Set configuration values that will be available to the game
   * via a global `config` table.
   */
  config(cfg: CartridgeConfig): this {
    this._config = { ...this._config, ...cfg };
    return this;
  }

  /**
   * Set a single config value.
   */
  configValue(key: string, value: number | string | boolean): this {
    this._config[key] = value;
    return this;
  }

  // ── Build ──────────────────────────────────────────────────────

  /**
   * Build the cartridge. Produces a complete Fennel source string
   * with metadata header, embedded assets, configuration, and code.
   * 
   * @returns An object with the Fennel source and parsed metadata.
   */
  build(): { source: string; meta: CartridgeMeta; target: BitTarget } {
    const meta: CartridgeMeta = {
      name: this.meta.name ?? "untitled",
      author: this.meta.author ?? "anonymous",
      version: this.meta.version ?? "0.1.0",
      description: this.meta.description ?? "",
      bitTarget: this.meta.bitTarget ?? 12,
      genre: this.meta.genre ?? "misc",
      license: this.meta.license ?? "all-rights-reserved",
    };

    const target = getBitTarget(meta.bitTarget);
    const lines: string[] = [];

    // Metadata header
    lines.push(`; @name ${meta.name}`);
    lines.push(`; @author ${meta.author}`);
    lines.push(`; @version ${meta.version}`);
    lines.push(`; @bit ${meta.bitTarget}`);
    lines.push(`; @genre ${meta.genre}`);
    lines.push(`; @license ${meta.license}`);
    if (meta.description) {
      lines.push(`; @description ${meta.description}`);
    }
    lines.push("");

    // Target info comment
    lines.push(`; BitWeaver ${target.label} target`);
    lines.push(`; Resolution: ${target.width}×${target.height}`);
    lines.push(`; Color: ${target.bitsPerPixel}bpp ${target.paletteSize > 0 ? `(${target.paletteSize} colors)` : "(direct color)"}`);
    lines.push(`; Audio: ${target.audioChannels} channels`);
    lines.push("");

    // Embedded configuration table
    if (Object.keys(this._config).length > 0) {
      lines.push("; -- Configuration --");
      lines.push("(local config {");
      for (const [key, value] of Object.entries(this._config)) {
        const formatted = typeof value === "string" ? `"${value}"` : String(value);
        lines.push(`  :${key} ${formatted}`);
      }
      lines.push("})");
      lines.push("");
    }

    // Embedded sprite sheet data (as a Lua-compatible comment for reference)
    if (this._spriteSheet) {
      lines.push("; -- Sprite Sheet --");
      lines.push(`; ${this._spriteSheet.count} sprites, ${this._spriteSheet.spriteSize}×${this._spriteSheet.spriteSize}px`);
      // For 64-bit targets, embed sprite data as a base64 string
      if (target.id >= 64 && this._spriteSheet.data instanceof Uint8Array) {
        const b64 = this.bytesToBase64(this._spriteSheet.data);
        lines.push(`(local _spriteData "${b64}")`);
      }
      lines.push("");
    }

    // Embedded sound effects
    if (this._soundEffects.length > 0) {
      lines.push("; -- Sound Effects --");
      lines.push(`(local _sfxCount ${this._soundEffects.length})`);
      lines.push("");
    }

    // Helper functions
    if (this.helpers.size > 0) {
      lines.push("; -- Helpers --");
      for (const [name, fn] of this.helpers) {
        lines.push(`(fn ${name} ${fn})`);
      }
      lines.push("");
    }

    // Init code
    if (this.initCode) {
      lines.push("; -- Init --");
      lines.push(`(fn _init []`);
      lines.push(`  ${this.initCode}`);
      lines.push(`)`);
      lines.push("");
    }

    // Main code parts
    if (this.codeParts.length > 0) {
      lines.push("; -- Game Code --");
      for (const part of this.codeParts) {
        lines.push(part);
        lines.push("");
      }
    }

    // Ensure at least a minimal _draw exists
    const fullSource = lines.join("\n");
    if (!fullSource.includes("_draw")) {
      lines.push("; -- Default Draw --");
      lines.push("(fn _draw []");
      lines.push('  (print "HELLO" 50 60 12))');
    }

    return {
      source: lines.join("\n"),
      meta,
      target,
    };
  }

  /**
   * Build and return just the source string (convenience).
   */
  buildSource(): string {
    return this.build().source;
  }

  // ── Utility ────────────────────────────────────────────────────

  private bytesToBase64(bytes: Uint8Array): string {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    // Use btoa if available, otherwise return hex
    if (typeof btoa === "function") {
      return btoa(binary);
    }
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  }
}

// ── Quick Build Functions ──────────────────────────────────────────

/**
 * Create a minimal cartridge with just code and a bit target.
 */
export function quickCartridge(
  name: string,
  code: string,
  bitTarget: number = 12,
): { source: string; meta: CartridgeMeta; target: BitTarget } {
  return new CartridgeBuilder()
    .name(name)
    .target(bitTarget)
    .code(code)
    .build();
}

/**
 * Create a cartridge from a template with the given bit target.
 */
export function fromTemplate(
  template: "empty" | "platformer" | "shmup" | "puzzle" | "topdown",
  bitTarget: number,
  name: string,
): { source: string; meta: CartridgeMeta; target: BitTarget } {
  const builder = new CartridgeBuilder()
    .name(name)
    .target(bitTarget)
    .genre(template);

  const templates: Record<string, string> = {
    empty: `(fn _init []
  ; your init code here
)

(fn _update []
  ; your update code here
)

(fn _draw []
  (cls 0)
  ; your draw code here
)`,

    platformer: `(var player {:x 64 :y 100 :vx 0 :vy 0})
(var gravity 0.3)
(var onGround false)

(fn _init []
  (cls 0)
)

(fn _update []
  ; gravity
  (set player.vy (+ player.vy gravity))
  
  ; input
  (when (btn 0) (set player.vx -2))
  (when (btn 1) (set player.vx 2))
  (when (and (btn 4) onGround)
    (set player.vy -5)
    (set onGround false))
  
  ; move
  (set player.x (+ player.x player.vx))
  (set player.y (+ player.y player.vy))
  
  ; ground collision
  (when (> player.y 120)
    (set player.y 120)
    (set player.vy 0)
    (set onGround true))
  
  ; friction
  (set player.vx (* player.vx 0.8))
)

(fn _draw []
  (cls 0)
  ; ground
  (rect 0 120 128 8 5)
  ; player
  (rect (flr player.x) (flr player.y) 8 8 12)
  ; hud
  (print (.. "X:" (flr player.x)) 2 2 15)
)`,

    shmup: `(var ship {:x 64 :y 110})
(var bullets [])
(var enemies [])
(var frame 0)

(fn _init []
  (cls 0)
  (set bullets [])
  (set enemies [])
  (set frame 0)
)

(fn spawnEnemy []
  (table.insert enemies {
    :x (rnd 120)
    :y -8
    :vy (+ 1 (rnd 3))
  })
)

(fn _update []
  (set frame (+ frame 1))
  
  ; input
  (when (btn 0) (set ship.x (- ship.x 2)))
  (when (btn 1) (set ship.x (+ ship.x 2)))
  (when (btnp 4)
    (table.insert bullets {:x ship.x :y ship.y :vy -4}))
  
  ; spawn enemies
  (when (= (% frame 30) 0) (spawnEnemy))
  
  ; update bullets
  (each [_ b (ipairs bullets)]
    (set b.y (+ b.y b.vy)))
  
  ; update enemies
  (each [_ e (ipairs enemies)]
    (set e.y (+ e.y e.vy))
    (when (> e.y 128) (table.remove enemies _)))
  
  ; clean bullets
  (each [_ b (ipairs bullets)]
    (when (< b.y -8) (table.remove bullets _)))
)

(fn _draw []
  (cls 0))
  ; stars
  (when (= (% frame 4) 0)
    (pset (rnd 128) (rnd 128) 13))
  ; ship
  (rect (flr ship.x) (flr ship.y) 6 8 12)
  ; bullets
  (each [_ b (ipairs bullets)]
    (pset (flr b.x) (flr b.y) 14))
  ; enemies
  (each [_ e (ipairs enemies)]
    (rect (flr e.x) (flr e.y) 6 6 2))
  ; hud
  (print (.. "SCORE:" (# enemies)) 2 2 15)
)`,

    puzzle: `(var grid [])
(var cursor {:x 0 :y 0})
(var selected nil)

(fn _init []
  ; init 4x4 puzzle
  (set grid [])
  (for [i 1 16]
    (table.insert grid (if (< i 16) i 0)))
  (cls 0)
)

(fn _update []
  (when (btnp 0) (set cursor.x (math.max 0 (- cursor.x 1))))
  (when (btnp 1) (set cursor.x (math.min 3 (+ cursor.x 1))))
  (when (btnp 2) (set cursor.y (math.max 0 (- cursor.y 1))))
  (when (btnp 3) (set cursor.y (math.min 3 (+ cursor.y 1))))
  (when (btnp 4)
    (let [idx (+ (* cursor.y 4) cursor.x 1)]
      (if selected
        (let [tmp grid[idx]
              sIdx (+ (* selected.y 4) selected.x 1)]
          (set grid[idx grid[sIdx])
          (set grid[sIdx] tmp)
          (set selected nil))
        (set selected {:x cursor.x :y cursor.y}))))
)

(fn _draw []
  (cls 0))
  (for [y 0 3]
    (for [x 0 3]
      (let [idx (+ (* y 4) x 1)
            val grid[idx]
            px (* x 30 10)
            py (* y 30 10)]
        (rectb px py 28 28 13)
        (when val
          (print (tostring val) (+ px 10) (+ py 10) 15))
        (when (and selected (= selected.x x) (= selected.y y))
          (rectb px py 28 28 2))
        (when (and (= cursor.x x) (= cursor.y y))
          (rectb (- px 1) (- py 1) 30 30 14))))
)`,

    topdown: `(var player {:x 64 :y 64 :dir 0})
(var map [])
(var mapW 16)
(var mapH 16)

(fn _init []
  ; generate simple map
  (set map [])
  (for [y 0 (- mapH 1)]
    (for [x 0 (- mapW 1)]
      (table.insert map (if (or (= x 0) (= y 0) (= x (- mapW 1)) (= y (- mapH 1)) (= (% (+ (* y mapW) x) 7) 0)) 1 0))))
  (cls 0)
)

(fn _update []
  (when (btn 0) (set player.x (- player.x 1.5)))
  (when (btn 1) (set player.x (+ player.x 1.5)))
  (when (btn 2) (set player.y (- player.y 1.5)))
  (when (btn 3) (set player.y (+ player.y 1.5)))
  
  ; collision with walls
  (let [tx (flr (/ player.x 8))
        ty (flr (/ player.y 8))
        idx (+ (* ty mapW) tx)]
    (when (= map[idx] 1)
      (when (btn 0) (set player.x (+ (* tx 8) 8)))
      (when (btn 1) (set player.x (* tx 8)))
      (when (btn 2) (set player.y (+ (* ty 8) 8)))
      (when (btn 3) (set player.y (* ty 8))))))
)

(fn _draw []
  (cls 0))
  ; draw map (camera follows player)
  (var camX (- player.x 64))
  (var camY (- player.y 64))
  (for [y 0 (- mapH 1)]
    (for [x 0 (- mapW 1)]
      (when (= map[(+ (* y mapW) x)] 1)
        (rect (- (* x 8) camX) (- (* y 8) camY) 8 8 5))))
  ; player
  (rect (- (flr player.x) camX 2) (- (flr player.y) camY 2) 5 5 12)
  ; hud
  (print "TOP DOWN" 2 2 15)
)`,
  };

  builder.code(templates[template] ?? templates.empty);
  return builder.build();
}
