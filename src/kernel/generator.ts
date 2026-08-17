/**
 * BitWeaver — Generative Cartridge Engine
 * 
 * Synthesizes complete, valid Fennel cartridges from procedural seeds,
 * algorithmic templates, or prompt descriptors.
 * 
 * Supports diverse generative genres:
 *   - Cyber Rogue (procedural dungeon, monsters, loot)
 *   - Neon Plasma (realtime trigonometric interference & color cycling)
 *   - Starfield Warp (3D pseudo-perspective particle field with audio pulses)
 *   - Cellular Automata (Conway's Game of Life / generative growth rules)
 *   - Chiptune Matrix (interactive 4-channel audio sequencer & visualizer)
 */

export interface GeneratorOptions {
  genre: "plasma" | "starfield" | "rogue" | "automata" | "chiptune" | "random";
  seed?: number;
  title?: string;
  author?: string;
  paletteTheme?: number;
  complexity?: number;
}

export class CartridgeGenerator {
  /**
   * Generates a complete Fennel cartridge based on provided options.
   */
  static generate(options: Partial<GeneratorOptions> = {}): { name: string; source: string } {
    const seed = options.seed ?? Math.floor(Math.random() * 100000);
    const genre = options.genre === "random" || !options.genre
      ? (["plasma", "starfield", "rogue", "automata", "chiptune"] as const)[seed % 5]
      : options.genre;

    const author = options.author || "ai-weaver";
    const title = options.title || `${genre}-${seed % 1000}`;

    switch (genre) {
      case "plasma":
        return { name: title, source: CartridgeGenerator.genPlasma(title, author, seed) };
      case "starfield":
        return { name: title, source: CartridgeGenerator.genStarfield(title, author, seed) };
      case "rogue":
        return { name: title, source: CartridgeGenerator.genRogue(title, author, seed) };
      case "automata":
        return { name: title, source: CartridgeGenerator.genAutomata(title, author, seed) };
      case "chiptune":
        return { name: title, source: CartridgeGenerator.genChiptune(title, author, seed) };
    }
  }

  private static genPlasma(name: string, author: string, seed: number): string {
    const speed = (0.015 + ((seed % 10) * 0.003)).toFixed(3);
    const freq = (1.5 + ((seed % 7) * 0.4)).toFixed(1);
    const baseColor = (seed % 12) + 1;

    return `@name ${name}
@author ${author}
@version 1.0.0
@description Generative sinusoidal plasma matrix (Seed ${seed}).

(var t 0)
(var beat 0)

(fn _init []
  (cls 0)
  (set t 0))

(fn _update []
  (set t (+ t ${speed}))
  (set beat (flr (* (math.sin (* t 4)) 8)))
  ; Keyboard interaction: Z shifts frequency
  (when (btn 4) (set t (+ t 0.05))))

(fn _draw []
  (cls 0)
  ; Sample a grid of interference nodes
  (for [x 0 31]
    (for [y 0 31]
      (let [px (* x 4)
            py (* y 4)
            v1 (math.sin (+ (* x 0.2) t))
            v2 (math.sin (+ (* y 0.25) (* t 1.2)))
            v3 (math.sin (+ (* (+ x y) 0.15) (* t ${freq})))
            v (+ v1 v2 v3)
            c (% (+ (flr (+ 8 (* v 4))) ${baseColor}) 16)]
        (rect px py 3 3 c))))
  ; Center overlay HUD
  (rectb 4 4 120 120 14)
  (print "${name.toUpperCase()}" 8 8 12)
  (print (.. "T:" (flr (* t 10))) 8 116 10)
  (print "HOLD [Z] FAST" 56 116 4))`;
  }

  private static genStarfield(name: string, author: string, seed: number): string {
    const starCount = 30 + (seed % 30);
    const speedMult = (1.2 + ((seed % 5) * 0.4)).toFixed(1);

    return `@name ${name}
@author ${author}
@version 1.0.0
@description Warp speed 3D starfield with dynamic hyper-drive.

(var stars [])
(var speed ${speedMult})
(var warp false)

(fn spawn-star []
  { :x (- (rnd 200) 100)
    :y (- (rnd 200) 100)
    :z (+ (rnd 100) 1)
    :c (% (rnd 14) 15) })

(fn _init []
  (cls 0)
  (set stars [])
  (for [i 1 ${starCount}]
    (table.insert stars (spawn-star))))

(fn _update []
  ; Controls: Up/Down modify speed, Z triggers warp hyperdrive
  (if (btn 4)
    (set warp true)
    (set warp false))
  (when (btn 2) (set speed (math.min 5 (+ speed 0.1))))
  (when (btn 3) (set speed (math.max 0.2 (- speed 0.1))))

  (let [cur-spd (if warp (* speed 3) speed)]
    (each [_ s (ipairs stars)]
      (set s.z (- s.z cur-spd))
      (when (<= s.z 0)
        (set s.x (- (rnd 200) 100))
        (set s.y (- (rnd 200) 100))
        (set s.z 100)))))

(fn _draw []
  (cls 0)
  (each [_ s (ipairs stars)]
    (let [k (/ 64 s.z)
          px (flr (+ 64 (* s.x k)))
          py (flr (+ 64 (* s.y k)))]
      (when (and (>= px 0) (< px 128) (>= py 0) (< py 128))
        (let [col (if (> s.z 60) 15 (if (> s.z 25) 13 12))]
          (pset px py col)
          (when warp
            (line px py 64 64 8))))))
  ; Cockpit HUD
  (circb 64 64 12 10)
  (pset 64 64 4)
  (print "WARP-DRIVE" 40 4 11)
  (print (.. "SPD " (flr (* speed 10))) 4 118 5)
  (when warp (print "HYPERDRIVE" 44 60 2)))`;
  }

  private static genRogue(name: string, author: string, seed: number): string {
    const enemyCount = 3 + (seed % 4);

    return `@name ${name}
@author ${author}
@version 1.0.0
@description Procedural Cyber-Dungeon crawler. Collect data cores!

(var px 10)
(var py 10)
(var score 0)
(var health 100)
(var enemies [])
(var cores [])
(var t 0)

(fn _init []
  (cls 0)
  (set px 64)
  (set py 64)
  (set score 0)
  (set health 100)
  (set enemies [])
  (set cores [])
  ; Spawn data cores
  (for [i 1 4]
    (table.insert cores { :x (+ 12 (rnd 100)) :y (+ 16 (rnd 90)) :c 4 }))
  ; Spawn patrol enemies
  (for [i 1 ${enemyCount}]
    (table.insert enemies { :x (rnd 120) :y (rnd 100) :vx (- (rnd 2) 1) :vy (- (rnd 2) 1) :c 2 })))

(fn _update []
  (set t (+ t 0.02))
  (when (> health 0)
    ; Input
    (when (btn 0) (set px (- px 1.2)))
    (when (btn 1) (set px (+ px 1.2)))
    (when (btn 2) (set py (- py 1.2)))
    (when (btn 3) (set py (+ py 1.2)))
    (set px (math.max 6 (math.min 121 px)))
    (set py (math.max 14 (math.min 121 py)))

    ; Move enemies
    (each [_ e (ipairs enemies)]
      (set e.x (+ e.x e.vx))
      (set e.y (+ e.y e.vy))
      (when (or (< e.x 8) (> e.x 120)) (set e.vx (- e.vx)))
      (when (or (< e.y 14) (> e.y 120)) (set e.vy (- e.vy)))
      ; Hit check
      (when (and (< (math.abs (- e.x px)) 6) (< (math.abs (- e.y py)) 6))
        (set health (- health 1))))

    ; Core collection
    (each [i c (ipairs cores)]
      (when (and (< (math.abs (- c.x px)) 7) (< (math.abs (- c.y py)) 7))
        (set score (+ score 100))
        (table.remove cores i)
        (table.insert cores { :x (+ 12 (rnd 100)) :y (+ 16 (rnd 90)) :c 4 })
        (break)))))

(fn _draw []
  (cls 0)
  ; Arena walls
  (rectb 4 12 120 112 14)
  ; Cores
  (each [_ c (ipairs cores)]
    (circ (flr c.x) (flr c.y) 2 c.c))
  ; Enemies
  (each [_ e (ipairs enemies)]
    (rect (flr e.x) (flr e.y) 4 4 e.c))
  ; Player drone
  (circ (flr px) (flr py) 3 5)
  (pset (flr px) (flr py) 12)
  ; HUD
  (rect 0 0 128 10 15)
  (print (.. "SCR:" score) 4 2 4)
  (print (.. "HP:" health) 70 2 (if (< health 30) 2 5))
  (when (<= health 0)
    (rect 20 50 88 28 0)
    (rectb 20 50 88 28 2)
    (print "SYSTEM HALT" 34 54 2)
    (print "PRESS [Z] REBOOT" 24 64 12)
    (when (btn 4) (_init))))`;
  }

  private static genAutomata(name: string, author: string, seed: number): string {
    const initRate = 2 + (seed % 3);
    return `@name ${name}
@author ${author}
@version 1.0.0
@description 32x32 Cellular Life Synthesizer on 12-bit hardware.

(var grid [])
(var next-grid [])
(var t 0)
(var gen 0)

(fn get-cell [x y]
  (let [wx (% (+ x 32) 32)
        wy (% (+ y 32) 32)
        idx (+ (* wy 32) wx 1)]
    (or (. grid idx) 0)))

(fn _init []
  (cls 0)
  (set gen 0)
  (set grid [])
  (set next-grid [])
  ; Seed randomized cells
  (for [i 1 1024]
    (table.insert grid (if (< (rnd 10) ${initRate}) 1 0))
    (table.insert next-grid 0)))

(fn _update []
  (set t (+ t 1))
  ; Step simulation every 3 frames
  (when (= (% t 3) 0)
    (set gen (+ gen 1))
    (for [y 0 31]
      (for [x 0 31]
        (let [idx (+ (* y 32) x 1)
              c (get-cell x y)
              neighbors (+ (get-cell (- x 1) (- y 1))
                           (get-cell x (- y 1))
                           (get-cell (+ x 1) (- y 1))
                           (get-cell (- x 1) y)
                           (get-cell (+ x 1) y)
                           (get-cell (- x 1) (+ y 1))
                           (get-cell x (+ y 1))
                           (get-cell (+ x 1) (+ y 1)))]
          (if (and (= c 1) (or (< neighbors 2) (> neighbors 3)))
            (tset next-grid idx 0)
            (if (and (= c 0) (= neighbors 3))
              (tset next-grid idx 1)
              (tset next-grid idx c))))))
    ; Swap grids
    (for [i 1 1024]
      (tset grid i (. next-grid i))))
  ; Manual reseed with Z
  (when (btn 4) (_init)))

(fn _draw []
  (cls 0)
  (for [y 0 31]
    (for [x 0 31]
      (let [idx (+ (* y 32) x 1)
            alive (. grid idx)]
        (when (= alive 1)
          (let [px (* x 4)
                py (* y 4)
                col (% (+ 5 (flr (/ x 8))) 16)]
            (rect px py 3 3 col))))))
  (rectb 0 0 128 128 14)
  (print "CELLULAR LIFE" 4 4 12)
  (print (.. "GEN " gen) 4 118 10)
  (print "[Z] RESEED" 70 118 6))`;
  }

  private static genChiptune(name: string, author: string, seed: number): string {
    const rate = 8 + (seed % 8);
    return `@name ${name}
@author ${author}
@version 1.0.0
@description Interactive 4-channel audio synthesizer & visualizer.

(var step 0)
(var t 0)

(fn _init []
  (cls 0)
  (set step 0))

(fn _update []
  (set t (+ t 0.04))
  ; Trigger rhythmic SFX pulse
  (when (= (% (flr (* t 30)) ${rate}) 0)
    (set step (% (+ step 1) 8))
    (sfx step)))

(fn _draw []
  (cls 0)
  ; Visualizer oscilloscope bars
  (for [i 0 7]
    (let [h (+ 10 (* 8 (math.sin (+ t (* i 0.8)))))
          active (= i step)
          col (if active 4 10)]
      (rect (+ 16 (* i 12)) (- 80 h) 8 (* h 2) col)
      (if active
        (circ (+ 20 (* i 12)) (- 86 h) 3 12)
        (nil))))
  (rectb 8 8 112 112 14)
  (print "SYNTH MATRIX" 28 16 11)
  (print (.. "STEP: " step) 28 104 4)
  (print "AUDIO ACTIVE" 28 112 5))`;
  }
}
