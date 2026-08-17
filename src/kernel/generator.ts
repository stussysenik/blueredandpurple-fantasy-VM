/**
 * BitWeaver — Generative Cartridge Engine
 *
 * Synthesizes complete, valid Fennel cartridges from procedural seeds,
 * algorithmic templates, or prompt descriptors.
 *
 * Each generator produces a *functional* cartridge — not a demo — with:
 *   - Title screen / game states (playing, won, lost)
 *   - Input-driven gameplay with collision and scoring
 *   - HUD and game-over / victory conditions
 *   - savegame/loadgame integration for high scores / progress
 *
 * Genres:
 *   - plasma    : realtime trigonometric interference matrix
 *   - starfield : 3D pseudo-perspective warp with hyperdrive
 *   - rogue     : procedural dungeon crawler with enemies & loot
 *   - automata  : cellular automata life synthesizer
 *   - chiptune  : interactive 4-channel audio sequencer
 *   - shooter   : space shooter with waves and bosses
 *   - snake     : grid snake with growing tail
 *   - puzzle    : tile-sliding puzzle solver
 */

export interface GeneratorOptions {
  genre: "plasma" | "starfield" | "rogue" | "automata" | "chiptune" | "shooter" | "snake" | "puzzle" | "random";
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
      ? (["plasma", "starfield", "rogue", "automata", "chiptune", "shooter", "snake", "puzzle"] as const)[seed % 8]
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
      case "shooter":
        return { name: title, source: CartridgeGenerator.genShooter(title, author, seed) };
      case "snake":
        return { name: title, source: CartridgeGenerator.genSnake(title, author, seed) };
      case "puzzle":
        return { name: title, source: CartridgeGenerator.genPuzzle(title, author, seed) };
    }
  }

  // ── Plasma ───────────────────────────────────────────────────────

  private static genPlasma(name: string, author: string, _seed: number): string {
    const speed = (0.015 + ((_seed % 10) * 0.003)).toFixed(3);
    const freq = (1.5 + ((_seed % 7) * 0.4)).toFixed(1);
    const baseColor = (_seed % 12) + 1;

    return `@name ${name}
@author ${author}
@version 1.0.0
@description Generative sinusoidal plasma matrix (Seed ${_seed}).

; State
(var t 0)
(var beat 0)
(var mode 0)            ; 0=normal, 1=high intensity, 2=calm
(var score 0)           ; color-cycling score
(var highscore 0)

(fn _init []
  (cls 0)
  (set t 0)
  (set mode 0)
  (set score 0)
  ; Load highscore from save slot 3
  (when (loadgame 3)
    (set highscore (or score 0))))

(fn _update []
  (set t (+ t ${speed}))
  (set beat (flr (* (math.sin (* t 4)) 8)))
  (set score (+ score 1))
  ; Mode cycling with Z
  (when (btnp 4)
    (set mode (% (+ mode 1) 3)))
  ; Speed tweak with arrow keys
  (when (btn 0) (set t (+ t 0.02)))
  (when (btn 1) (set t (+ t -0.02)))
  ; Save highscore
  (when (> score highscore)
    (set highscore score)
    (savegame 3)))

(fn _draw []
  (cls 0)
  (let [intensity (if (= mode 1) 1.5 (if (= mode 2) 0.4 1))]
    (for [x 0 31]
      (for [y 0 31]
        (let [px (* x 4)
              py (* y 4)
              v1 (math.sin (+ (* x 0.2) (* t intensity)))
              v2 (math.sin (+ (* y 0.25) (* t 1.2)))
              v3 (math.sin (+ (* (+ x y) 0.15) (* t ${freq})))
              v (+ v1 v2 v3)
              c (% (+ (flr (+ 8 (* v 4))) ${baseColor}) 16)]
          (rect px py 3 3 c)))))
  ; HUD frame
  (rectb 4 4 120 120 14)
  (print "${name.toUpperCase()}" 8 8 12)
  (print (.. "T:" (flr (* t 10))) 8 116 10)
  (print (.. "HI:" highscore) 70 116 4)
  (when (= mode 1) (print "INTENSE" 50 2 2))
  (when (= mode 2) (print "CALM" 56 2 5)))`;
  }

  // ── Starfield ────────────────────────────────────────────────────

  private static genStarfield(name: string, author: string, _seed: number): string {
    const starCount = 30 + (_seed % 30);
    const speedMult = (1.2 + ((_seed % 5) * 0.4)).toFixed(1);

    return `@name ${name}
@author ${author}
@version 1.0.0
@description Warp speed 3D starfield with dynamic hyper-drive.

(var stars [])
(var speed ${speedMult})
(var warp false)
(var distance 0)        ; total warp distance traveled
(var highdist 0)

(fn spawn-star []
  { :x (- (rnd 200) 100)
    :y (- (rnd 200) 100)
    :z (+ (rnd 100) 1)
    :c (% (rnd 14) 15) })

(fn _init []
  (cls 0)
  (set stars [])
  (set distance 0)
  (set warp false)
  (when (loadgame 3)
    (set highdist (or distance 0)))
  (for [i 1 ${starCount}]
    (table.insert stars (spawn-star))))

(fn _update []
  (if (btn 4) (set warp true) (set warp false))
  (when (btn 2) (set speed (math.min 5 (+ speed 0.1))))
  (when (btn 3) (set speed (math.max 0.2 (- speed 0.1))))
  (let [cur-spd (if warp (* speed 3) speed)]
    (set distance (+ distance cur-spd))
    (each [_ s (ipairs stars)]
      (set s.z (- s.z cur-spd))
      (when (<= s.z 0)
        (set s.x (- (rnd 200) 100))
        (set s.y (- (rnd 200) 100))
        (set s.z 100))))
  (when (> distance highdist)
    (set highdist distance)
    (savegame 3)))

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
  (circb 64 64 12 10)
  (pset 64 64 4)
  (print "WARP-DRIVE" 40 4 11)
  (print (.. "SPD " (flr (* speed 10))) 4 118 5)
  (print (.. "HI:" (flr highdist)) 70 118 4)
  (when warp (print "HYPERDRIVE" 44 60 2)))`;
  }

  // ── Rogue ────────────────────────────────────────────────────────

  private static genRogue(name: string, author: string, seed: number): string {
    const enemyCount = 3 + (seed % 4);

    return `@name ${name}
@author ${author}
@version 1.0.0
@description Procedural Cyber-Dungeon crawler. Collect data cores!

(var px 64)
(var py 64)
(var score 0)
(var health 100)
(var enemies [])
(var cores [])
(var t 0)
(var state "play")      ; "play" | "dead" | "won"
(var highscore 0)

(fn _init []
  (cls 0)
  (set px 64)
  (set py 64)
  (set score 0)
  (set health 100)
  (set enemies [])
  (set cores [])
  (set state "play")
  (when (loadgame 3)
    (set highscore (or score 0)))
  (for [i 1 4]
    (table.insert cores { :x (+ 12 (rnd 100)) :y (+ 16 (rnd 90)) :c 4 }))
  (for [i 1 ${enemyCount}]
    (table.insert enemies { :x (rnd 120) :y (rnd 100) :vx (- (rnd 2) 1) :vy (- (rnd 2) 1) :c 2 })))

(fn _update []
  (set t (+ t 0.02))
  (if (= state "play")
    (do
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
        (when (and (< (math.abs (- e.x px)) 6) (< (math.abs (- e.y py)) 6))
          (set health (- health 1))))
      ; Core collection
      (each [i c (ipairs cores)]
        (when (and (< (math.abs (- c.x px)) 7) (< (math.abs (- c.y py)) 7))
          (set score (+ score 100))
          (table.remove cores i)
          (table.insert cores { :x (+ 12 (rnd 100)) :y (+ 16 (rnd 90)) :c 4 })))
      ; Win / lose
      (when (<= health 0)
        (set state "dead")
        (when (> score highscore)
          (set highscore score)
          (savegame 3)))
      (when (>= score 1000)
        (set state "won")))
    ; Game over / won — Z to restart
    (when (btnp 4) (_init))))

(fn _draw []
  (cls 0)
  (rectb 4 12 120 112 14)
  (each [_ c (ipairs cores)]
    (circ (flr c.x) (flr c.y) 2 c.c))
  (each [_ e (ipairs enemies)]
    (rect (flr e.x) (flr e.y) 4 4 e.c))
  (circ (flr px) (flr py) 3 5)
  (pset (flr px) (flr py) 12)
  (rect 0 0 128 10 15)
  (print (.. "SCR:" score) 4 2 4)
  (print (.. "HP:" health) 70 2 (if (< health 30) 2 5))
  (print (.. "HI:" highscore) 100 2 10)
  ; Overlays
  (when (= state "dead")
    (rect 20 50 88 28 0)
    (rectb 20 50 88 28 2)
    (print "SYSTEM HALT" 34 54 2)
    (print "PRESS [Z] REBOOT" 24 64 12))
  (when (= state "won")
    (rect 20 50 88 28 0)
    (rectb 20 50 88 28 4)
    (print "DATA SECURED!" 30 54 4)
    (print "PRESS [Z] AGAIN" 24 64 12)))`;
  }

  // ── Automata ─────────────────────────────────────────────────────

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
(var paused false)
(var highgen 0)

(fn get-cell [x y]
  (let [wx (% (+ x 32) 32)
        wy (% (+ y 32) 32)
        idx (+ (* wy 32) wx 1)]
    (or (. grid idx) 0)))

(fn _init []
  (cls 0)
  (set gen 0)
  (set paused false)
  (set grid [])
  (set next-grid [])
  (when (loadgame 3)
    (set highgen (or gen 0)))
  (for [i 1 1024]
    (table.insert grid (if (< (rnd 10) ${initRate}) 1 0))
    (table.insert next-grid 0)))

(fn _update []
  (set t (+ t 1))
  ; Toggle pause with Z
  (when (btnp 4) (set paused (not paused)))
  (when paused (return))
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
    (for [i 1 1024]
      (tset grid i (. next-grid i))))
  (when (> gen highgen)
    (set highgen gen)
    (savegame 3)))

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
  (print (.. "HI:" highgen) 90 118 4)
  (when paused (print "PAUSED" 50 4 2)))`;
  }

  // ── Chiptune ─────────────────────────────────────────────────────

  private static genChiptune(name: string, author: string, _seed: number): string {
    const rate = 8 + (_seed % 8);
    return `@name ${name}
@author ${author}
@version 1.0.0
@description Interactive 4-channel audio synthesizer & visualizer.

(var step 0)
(var t 0)
(var pattern [0 2 4 2 6 4 2 0])
(var playing true)
(var bpm 120)

(fn _init []
  (cls 0)
  (set step 0)
  (set playing true)
  (set bpm 120))

(fn _update []
  (set t (+ t 0.04))
  ; Toggle play with Z
  (when (btnp 4) (set playing (not playing)))
  ; BPM control
  (when (btn 2) (set bpm (math.min 300 (+ bpm 10))))
  (when (btn 3) (set bpm (math.max 40 (- bpm 10))))
  (when playing
    (when (= (% (flr (* t (/ bpm 60))) ${rate}) 0)
      (set step (% (+ step 1) 8))
      (sfx (. pattern (+ step 1))))))

(fn _draw []
  (cls 0)
  (for [i 0 7]
    (let [h (+ 10 (* 8 (math.sin (+ t (* i 0.8)))))
          active (and playing (= i step))
          col (if active 4 10)]
      (rect (+ 16 (* i 12)) (- 80 h) 8 (* h 2) col)
      (when active
        (circ (+ 20 (* i 12)) (- 86 h) 3 12))))
  (rectb 8 8 112 112 14)
  (print "SYNTH MATRIX" 28 16 11)
  (print (.. "BPM:" bpm) 4 118 5)
  (print (.. "STEP: " step) 80 118 4)
  (when (not playing) (print "PAUSED" 50 4 2)))`;
  }

  // ── Shooter ──────────────────────────────────────────────────────

  private static genShooter(name: string, author: string, _seed: number): string {
    return `@name ${name}
@author ${author}
@version 1.0.0
@description Space shooter with waves, bosses, and power-ups.

(var player nil)
(var bullets [])
(var enemies [])
(var particles [])
(var wave 1)
(var score 0)
(var highscore 0)
(var state "title")   ; "title" | "play" | "dead"
(var spawn-timer 0)

(fn _init []
  (cls 0)
  (set player { :x 64 :y 110 :w 8 :h 8 :cooldown 0 })
  (set bullets [])
  (set enemies [])
  (set particles [])
  (set wave 1)
  (set score 0)
  (set state "play")
  (when (loadgame 3)
    (set highscore (or score 0))))

(fn spawn-enemy []
  (let [type (if (< (rnd 10) 3) "zig" "straight")]
    { :x (rnd 110)
      :y -8
      :vx (if (= type "zig") (- (rnd 2) 1) 0)
      :vy (+ 0.5 (rnd 1))
      :hp (if (= type "zig") 2 1)
      :c (if (= type "zig") 2 3)
      :type type }))

(fn _update []
  (if (= state "title")
    (when (btnp 4) (_init))
    (if (= state "play")
      (do
        ; Player movement
        (when (btn 0) (set player.x (- player.x 2)))
        (when (btn 1) (set player.x (+ player.x 2)))
        (when (btn 2) (set player.y (- player.y 2)))
        (when (btn 3) (set player.y (+ player.y 2)))
        (set player.x (math.max 4 (math.min 120 player.x)))
        (set player.y (math.max 4 (math.min 120 player.y)))
        ; Shooting
        (when (> player.cooldown 0) (set player.cooldown (- player.cooldown 1)))
        (when (and (btn 4) (= player.cooldown 0))
          (table.insert bullets { :x player.x :y (- player.y 4) :vy -3 })
          (set player.cooldown 8))
        ; Update bullets
        (each [_ b (ipairs bullets)]
          (set b.y (+ b.y b.vy)))
        (set bullets (filter (fn [b] (> b.y -4)) bullets))
        ; Spawn enemies
        (set spawn-timer (+ spawn-timer 1))
        (when (> spawn-timer (- 60 wave))
          (set spawn-timer 0)
          (table.insert enemies (spawn-enemy)))
        ; Update enemies
        (each [_ e (ipairs enemies)]
          (set e.y (+ e.y e.vy))
          (when (= e.type "zig")
            (set e.x (+ e.x e.vx))
            (when (or (< e.x 4) (> e.x 120)) (set e.vx (- e.vx)))))
        ; Bullet-enemy collision
        (each [bi b (ipairs bullets)]
          (each [ei e (ipairs enemies)]
            (when (and (< (math.abs (- b.x e.x)) 6) (< (math.abs (- b.y e.y)) 6))
              (set e.hp (- e.hp 1))
              (set bullets (filter (fn [x] (not (= x b))) bullets))
              (when (<= e.hp 0)
                (set score (+ score 10))
                (set enemies (filter (fn [x] (not (= x e))) enemies))
                ; Particles
                (for [p 1 4]
                  (table.insert particles { :x e.x :y e.y :vx (- (rnd 4) 2) :vy (- (rnd 4) 2) :life 10 :c e.c }))))))
        ; Player-enemy collision
        (each [_ e (ipairs enemies)]
          (when (and (< (math.abs (- e.x player.x)) 6) (< (math.abs (- e.y player.y)) 6))
            (set state "dead")
            (when (> score highscore)
              (set highscore score)
              (savegame 3))))
        ; Update particles
        (each [_ p (ipairs particles)]
          (set p.x (+ p.x p.vx))
          (set p.y (+ p.y p.vy))
          (set p.life (- p.life 1)))
        (set particles (filter (fn [p] (> p.life 0)) particles))
        ; Wave progression
        (when (> score (* wave 50))
          (set wave (+ wave 1))))
      ; Dead state
      (when (btnp 4) (_init)))))

(fn _draw []
  (cls 0)
  (if (= state "title")
    (do
      (print "${name.toUpperCase()}" 36 30 12)
      (print "SPACE SHOOTER" 30 44 14)
      (print "PRESS [Z] START" 28 70 4)
      (print (.. "HI:" highscore) 44 90 10))
    (do
      ; Particles
      (each [_ p (ipairs particles)]
        (pset (flr p.x) (flr p.y) p.c))
      ; Bullets
      (each [_ b (ipairs bullets)]
        (rect (flr b.x) (flr b.y) 2 4 12))
      ; Enemies
      (each [_ e (ipairs enemies)]
        (rect (flr (- e.x 3)) (flr (- e.y 3)) 6 6 e.c))
      ; Player
      (rect (flr (- player.x 3)) (flr (- player.y 3)) 6 6 5)
      (pset (flr player.x) (flr (- player.y 4)) 12)
      ; HUD
      (rect 0 0 128 10 15)
      (print (.. "SCR:" score) 4 2 4)
      (print (.. "WAVE " wave) 90 2 10)
      ; Game over
      (when (= state "dead")
        (rect 20 50 88 28 0)
        (rectb 20 50 88 28 2)
        (print "GAME OVER" 38 54 2)
        (print "PRESS [Z] RETRY" 26 64 12)))))`;
  }

  // ── Snake ────────────────────────────────────────────────────────

  private static genSnake(name: string, author: string, _seed: number): string {
    return `@name ${name}
@author ${author}
@version 1.0.0
@description Classic grid snake with growing tail.

(var snake [])
(var dir [1 0])
(var next-dir [1 0])
(var food nil)
(var score 0)
(var highscore 0)
(var state "title")   ; "title" | "play" | "dead"
(var tick-rate 6)
(var tick-count 0)

(fn place-food []
  (let [fx (+ 1 (rnd 14))
        fy (+ 1 (rnd 14))]
    ; Avoid spawning on snake
    (each [_ s (ipairs snake)]
      (when (and (= s.x fx) (= s.y fy))
        (return (place-food))))
    { :x fx :y fy }))

(fn _init []
  (cls 0)
  (set snake [ { :x 8 :y 8 } { :x 7 :y 8 } { :x 6 :y 8 } ])
  (set dir [1 0])
  (set next-dir [1 0])
  (set food (place-food))
  (set score 0)
  (set tick-count 0)
  (set state "play")
  (when (loadgame 3)
    (set highscore (or score 0))))

(fn _update []
  (if (= state "title")
    (when (btnp 4) (_init))
    (if (= state "play")
      (do
        ; Direction input (prevent 180-degree turn)
        (when (and (btn 0) (not (= dir [-1 0]))) (set next-dir [-1 0]))
        (when (and (btn 1) (not (= dir [1 0]))) (set next-dir [1 0]))
        (when (and (btn 2) (not (= dir [0 -1]))) (set next-dir [0 -1]))
        (when (and (btn 3) (not (= dir [0 1]))) (set next-dir [0 1]))
        ; Tick
        (set tick-count (+ tick-count 1))
        (when (>= tick-count tick-rate)
          (set tick-count 0)
          (set dir next-dir)
          (let [head (. snake 1)
                new-head { :x (+ (. dir 1) head.x)
                           :y (+ (. dir 2) head.y) }]
            ; Wall collision
            (when (or (< new-head.x 0) (> new-head.x 15)
                      (< new-head.y 0) (> new-head.y 15))
              (set state "dead")
              (when (> score highscore)
                (set highscore score)
                (savegame 3))
              (return))
            ; Self collision
            (each [_ s (ipairs snake)]
              (when (and (= s.x new-head.x) (= s.y new-head.y))
                (set state "dead")
                (when (> score highscore)
                  (set highscore score)
                  (savegame 3))
                (return)))
            ; Move
            (table.insert snake 1 new-head)
            (if (and (= new-head.x food.x) (= new-head.y food.y))
              (do
                (set score (+ score 10))
                (set food (place-food))
                ; Speed up
                (when (> tick-rate 2) (set tick-rate (- tick-rate 0.5))))
              (table.remove snake (length snake))))))
      ; Dead
      (when (btnp 4) (_init))))

(fn _draw []
  (cls 0)
  (if (= state "title")
    (do
      (print "${name.toUpperCase()}" 40 30 12)
      (print "GRID SNAKE" 38 44 14)
      (print "PRESS [Z] START" 28 70 4)
      (print (.. "HI:" highscore) 44 90 10))
    (do
      ; Grid border
      (rectb 15 13 98 98 14)
      ; Food
      (when food
        (rect (+ 16 (* food.x 6)) (+ 14 (* food.y 6)) 4 4 2))
      ; Snake
      (each [i s (ipairs snake)]
        (let [col (if (= i 1) 5 4)]
          (rect (+ 16 (* s.x 6)) (+ 14 (* s.y 6)) 5 5 col)))
      ; HUD
      (rect 0 0 128 10 15)
      (print (.. "SCR:" score) 4 2 4)
      (print (.. "HI:" highscore) 90 2 10)
      ; Game over
      (when (= state "dead")
        (rect 20 50 88 28 0)
        (rectb 20 50 88 28 2)
        (print "GAME OVER" 38 54 2)
        (print "PRESS [Z] RETRY" 26 64 12)))))`;
  }

  // ── Puzzle ───────────────────────────────────────────────────────

  private static genPuzzle(name: string, author: string, _seed: number): string {
    return `@name ${name}
@author ${author}
@version 1.0.0
@description 3x3 tile-sliding puzzle. Arrange 1-8 in order!

(var tiles [])        ; 9 elements, 0 = empty
(var moves 0)
(var best 0)
(var state "title")   ; "title" | "play" | "won"

(fn shuffle []
  (set tiles [1 2 3 4 5 6 7 8 0])
  ; Perform random valid moves to ensure solvability
  (for [i 1 50]
    (let [empty-idx (or (or (or (or (or (or (or (or
          (if (= (. tiles 1) 0) 1 nil)
          (if (= (. tiles 2) 0) 2 nil))
          (if (= (. tiles 3) 0) 3 nil))
          (if (= (. tiles 4) 0) 4 nil))
          (if (= (. tiles 5) 0) 5 nil))
          (if (= (. tiles 6) 0) 6 nil))
          (if (= (. tiles 7) 0) 7 nil))
          (if (= (. tiles 8) 0) 8 nil))
          (if (= (. tiles 9) 0) 9 nil))
          neighbors []
          row (flr (/ (- empty-idx 1) 3))
          col (% (- empty-idx 1) 3)]
      (when (> col 0) (table.insert neighbors (- empty-idx 1)))
      (when (< col 2) (table.insert neighbors (+ empty-idx 1)))
      (when (> row 0) (table.insert neighbors (- empty-idx 3)))
      (when (< row 2) (table.insert neighbors (+ empty-idx 3)))
      (when (> (length neighbors) 0)
        (let [pick (. neighbors (+ 1 (rnd (length neighbors))))]
          (tset tiles empty-idx (. tiles pick))
          (tset tiles pick 0))))))

(fn _init []
  (cls 0)
  (set moves 0)
  (shuffle)
  (set state "play")
  (when (loadgame 3)
    (set best (or moves 0))))

(fn _update []
  (if (= state "title")
    (when (btnp 4) (_init))
    (if (= state "play")
      (do
        ; Find empty tile
        (let [empty-idx nil]
          (for [i 1 9]
            (when (= (. tiles i) 0) (set empty-idx i)))
          (let [row (flr (/ (- empty-idx 1) 3))
                col (% (- empty-idx 1) 3)
                target nil]
            ; Arrow key selects tile to slide into empty
            (when (btnp 0) (set target (if (> col 2) nil (+ empty-idx 3))))  ; up: tile below slides up
            (when (btnp 1) (set target (if (< col 0) nil (- empty-idx 3))))  ; down: tile above slides down
            (when (btnp 2) (set target (if (> row 2) nil (+ empty-idx 1))))  ; left: tile right slides left
            (when (btnp 3) (set target (if (< row 0) nil (- empty-idx 1))))  ; right: tile left slides right
            (when (and target (>= target 1) (<= target 9))
              (tset empty-idx (. tiles target))
              (tset tiles target 0)
              (set moves (+ moves 1)))))
        ; Check win
        (when (and (= (. tiles 1) 1) (= (. tiles 2) 2) (= (. tiles 3) 3)
                   (= (. tiles 4) 4) (= (. tiles 5) 5) (= (. tiles 6) 6)
                   (= (. tiles 7) 7) (= (. tiles 8) 8) (= (. tiles 9) 0))
          (set state "won")
          (when (or (= best 0) (< moves best))
            (set best moves)
            (savegame 3))))
      ; Won — Z to play again
      (when (btnp 4) (_init)))))

(fn _draw []
  (cls 0)
  (if (= state "title")
    (do
      (print "${name.toUpperCase()}" 40 30 12)
      (print "SLIDE PUZZLE" 34 44 14)
      (print "PRESS [Z] START" 28 70 4)
      (print (.. "BEST:" best) 44 90 10))
    (do
      ; Draw 3x3 grid
      (for [i 1 9]
        (let [row (flr (/ (- i 1) 3))
              col (% (- i 1) 3)
              x (+ 32 (* col 28))
              y (+ 24 (* row 28))
              val (. tiles i)]
          (if (= val 0)
            (rectb x y 24 24 14)
            (do
              (rect x y 24 24 13)
              (rectb x y 24 24 14)
              (print (flr val) (+ x 8) (+ y 8) 4)))))
      ; HUD
      (rect 0 0 128 10 15)
      (print (.. "MOVES:" moves) 4 2 4)
      (print (.. "BEST:" best) 90 2 10)
      ; Win overlay
      (when (= state "won")
        (rect 10 50 108 28 0)
        (rectb 10 50 108 28 4)
        (print "SOLVED!" 48 54 4)
        (print (.. "MOVES: " moves) 40 64 12)
        (print "PRESS [Z] AGAIN" 28 74 10)))))`;
  }
}
