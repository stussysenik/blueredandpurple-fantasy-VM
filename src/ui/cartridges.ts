/**
 * BitWeaver — Built-in Example & Showcase Cartridges
 * 
 * Each cartridge is valid Fennel that compiles to Lua and runs on the
 * kernel. They demonstrate the host API: drawing, input, audio, and
 * the frame callback loop (_update / _draw).
 */

import type { CartridgeMeta } from "../kernel/types.js";

export interface ExampleCartridge {
  meta: CartridgeMeta;
  source: string;
}

export const CARTRIDGES: ExampleCartridge[] = [
  // ── 1. Phosphor Decay ──────────────────────────────────────────
  {
    meta: {
      name: "phosphor-decay",
      author: "bitweaver",
      version: "0.1.0",
      description: "Signal interference patterns that decay over time. A study in entropy.",
    },
    source: `@name phosphor-decay
@author bitweaver
@version 0.1.0
@description Signal interference patterns that decay over time.

; State
(var t 0)
(var px 0)
(var py 0)

(fn _init []
  (cls 0)
  (set px 64)
  (set py 64))

(fn _update []
  (set t (+ t 0.016))
  ; Wander the cursor with noise.
  (set px (+ 64 (* 30 (math.sin (* t 0.7)))))
  (set py (+ 64 (* 30 (math.cos (* t 0.9))))))

(fn _draw []
  (cls 0)
  ; Draw decaying interference rings.
  (for [i 1 8]
    (let [r (+ i 2 (math.sin (+ t i)))]
      (circb (flr px) (flr py) (flr r) (% (+ i (flr (* t 2))) 16))))
  ; Bright center pixel.
  (pset (flr px) (flr py) 4)
  ; Title.
  (print "PHOSPHOR" 44 4 12)
  (print "DECAY" 52 12 13))`,
  },

  // ── 2. Cyber Shmup (Arcade Action) ────────────────────────────
  {
    meta: {
      name: "cyber-shmup",
      author: "bitweaver",
      version: "1.0.0",
      description: "Fast retro space arcade shmup with audio sfx and explosions.",
    },
    source: `@name cyber-shmup
@author bitweaver
@version 1.0.0
@description Fast retro space arcade shmup.

(var px 60)
(var py 108)
(var score 0)
(var bullets [])
(var enemies [])
(var stars [])
(var t 0)
(var shoot-cd 0)

(fn spawn-enemy []
  (table.insert enemies {
    :x (+ 8 (rnd 112))
    :y 0
    :vy (+ 0.6 (/ (rnd 10) 10))
    :c 2 }))

(fn _init []
  (cls 0)
  (set px 60)
  (set py 108)
  (set score 0)
  (set bullets [])
  (set enemies [])
  (set stars [])
  (for [i 1 24]
    (table.insert stars { :x (rnd 128) :y (rnd 128) :spd (+ 0.5 (/ (rnd 10) 5)) })))

(fn _update []
  (set t (+ t 0.02))
  (set shoot-cd (math.max 0 (- shoot-cd 1)))
  
  ; Player movement
  (when (btn 0) (set px (math.max 4 (- px 2))))
  (when (btn 1) (set px (math.min 116 (+ px 2))))
  (when (btn 2) (set py (math.max 16 (- py 2))))
  (when (btn 3) (set py (math.min 116 (+ py 2))))

  ; Fire laser
  (when (and (btn 4) (= shoot-cd 0))
    (set shoot-cd 6)
    (sfx 1)
    (table.insert bullets { :x (+ px 4) :y (- py 2) }))

  ; Update stars
  (each [_ s (ipairs stars)]
    (set s.y (+ s.y s.spd))
    (when (> s.y 128) (set s.y 0) (set s.x (rnd 128))))

  ; Spawn enemies
  (when (= (% (flr (* t 60)) 35) 0)
    (spawn-enemy))

  ; Update bullets
  (each [bi b (ipairs bullets)]
    (set b.y (- b.y 4))
    (when (< b.y 0) (table.remove bullets bi)))

  ; Update enemies
  (each [ei e (ipairs enemies)]
    (set e.y (+ e.y e.vy))
    ; Collision with bullets
    (each [bi b (ipairs bullets)]
      (when (and (< (math.abs (- e.x b.x)) 8) (< (math.abs (- e.y b.y)) 8))
        (sfx 2)
        (set score (+ score 50))
        (table.remove enemies ei)
        (table.remove bullets bi)
        (break)))
    (when (> e.y 128) (table.remove enemies ei))))

(fn _draw []
  (cls 0)
  ; Draw starfield
  (each [_ s (ipairs stars)]
    (pset (flr s.x) (flr s.y) 15))
  ; Draw bullets
  (each [_ b (ipairs bullets)]
    (rect (flr b.x) (flr b.y) 2 4 10))
  ; Draw enemies
  (each [_ e (ipairs enemies)]
    (circ (flr e.x) (flr e.y) 3 e.c)
    (pset (flr e.x) (flr e.y) 4))
  ; Draw player ship
  (line px (+ py 6) (+ px 4) py 5)
  (line (+ px 4) py (+ px 8) (+ py 6) 5)
  (line px (+ py 6) (+ px 8) (+ py 6) 12)
  ; HUD
  (rect 0 0 128 10 15)
  (print (.. "SCORE " score) 4 2 4)
  (print "CYBER SHMUP" 70 2 11))`,
  },

  // ── 3. Vector Field ────────────────────────────────────────────
  {
    meta: {
      name: "vector-field",
      author: "bitweaver",
      version: "0.1.0",
      description: "Particles flowing through a curl noise field. Order from chaos.",
    },
    source: `@name vector-field
@author bitweaver
@version 0.1.0
@description Particles flowing through a curl noise field.

; Particle state: 16 particles with x, y positions.
(var particles [])
(var t 0)

(fn _init []
  (cls 0)
  (set particles [])
  (for [i 1 16]
    (table.insert particles {
      :x (flr (rnd 128))
      :y (flr (flr (rnd 128)))
      :c (% i 16)})))

(fn _update []
  (set t (+ t 0.02))
  (each [_ p (ipairs particles)]
    ; Curl-like flow field.
    (let [dx (math.sin (+ (* p.x 0.05) t))
          dy (math.cos (+ (* p.y 0.05) (* t 0.7)))]
      (set p.x (+ p.x dx))
      (set p.y (+ p.y dy)))
    ; Wrap around screen edges.
    (when (< p.x 0) (set p.x 127))
    (when (> p.x 127) (set p.x 0))
    (when (< p.y 0) (set p.y 127))
    (when (> p.y 127) (set p.y 0))))

(fn _draw []
  (cls 0)
  (each [_ p (ipairs particles)]
    (let [px (flr p.x)
          py (flr p.y)]
      (pset px py p.c)
      (line px py (flr (+ px 3)) (flr (+ py 3)) 8)))
  (print "VECTOR" 52 2 12)
  (print "FIELD" 56 10 13))`,
  },

  // ── 4. Profiler & Telemetry Demo ──────────────────────────────
  {
    meta: {
      name: "profiler-demo",
      author: "bitweaver",
      version: "0.1.0",
      description: "Live profiler stats rendered by the cartridge itself via stat().",
    },
    source: `@name profiler-demo
@author bitweaver
@version 0.1.0
@description Live profiler stats rendered via stat().

(var t 0)
(var phase 0)

(fn _init []
  (cls 0)
  (set t 0)
  (set phase 0))

(fn _update []
  (set t (+ t 0.016))
  (set phase (% (flr (* t 2)) 16)))

(fn _draw []
  (cls 0)
  (for [i 1 6]
    (let [size (+ 10 (* i 8))
          x (- 64 (* size 0.5))
          y (- 64 (* size 0.5))
          c (% (+ i phase) 16)]
      (rectb x y size size c)))
  (print "PROFILER" 36 2 12)
  (print "DEMO" 56 10 13)
  (print (.. "FPS:" (flr (stat 4))) 4 110 5)
  (print (.. "MS:" (flr (stat 3))) 4 118 6)
  (print (.. "PIX:" (stat 1)) 68 110 7)
  (print (.. "VM:" (stat 2)) 68 118 8))`,
  },

  // ── 5. Dungeon Roulette ────────────────────────────────────────
  {
    meta: {
      name: "dungeon-roulette",
      author: "bitweaver",
      version: "0.1.0",
      description: "A tiny roguelite room. Dodge the hazards, collect the orb.",
    },
    source: `@name dungeon-roulette
@author bitweaver
@version 0.1.0
@description A tiny roguelite room. Dodge hazards, collect the orb.

(var px 64)
(var py 64)
(var score 0)
(var hazards [])
(var orbs [])
(var t 0)
(var game-over false)

(fn spawn-hazard []
  (table.insert hazards {
    :x (flr (rnd 120))
    :y (flr (rnd 120))
    :vx (- (rnd 2) 1)
    :vy (- (rnd 2) 1)
    :c 2}))

(fn spawn-orb []
  (table.insert orbs {
    :x (+ 10 (flr (rnd 108)))
    :y (+ 10 (flr (rnd 108)))
    :c 4}))

(fn _init []
  (cls 0)
  (set px 64)
  (set py 64)
  (set score 0)
  (set hazards [])
  (set orbs [])
  (set game-over false)
  (for [i 1 5] (spawn-hazard))
  (spawn-orb))

(fn _update []
  (set t (+ t 0.016))
  (when (not game-over)
    (when (btn 0) (set px (- px 1)))
    (when (btn 1) (set px (+ px 1)))
    (when (btn 2) (set py (- py 1)))
    (when (btn 3) (set py (+ py 1)))
    (set px (math.max 2 (math.min 125 px)))
    (set py (math.max 8 (math.min 125 py)))
    (each [_ h (ipairs hazards)]
      (set h.x (+ h.x h.vx))
      (set h.y (+ h.y h.vy))
      (when (or (< h.x 2) (> h.x 125)) (set h.vx (- h.vx)))
      (when (or (< h.y 8) (> h.y 125)) (set h.vy (- h.vy))))
    (each [_ h (ipairs hazards)]
      (when (and (< (math.abs (- h.x px)) 4) (< (math.abs (- h.y py)) 4))
        (set game-over true)))
    (each [i o (ipairs orbs)]
      (when (and (< (math.abs (- o.x px)) 6) (< (math.abs (- o.y py)) 6))
        (set score (+ score 1))
        (table.remove orbs i)
        (spawn-orb)
        (spawn-hazard)
        (break))))))

(fn _draw []
  (cls 0)
  (rectb 1 7 126 120 15)
  (each [_ h (ipairs hazards)]
    (pset (flr h.x) (flr h.y) h.c)
    (pset (+ (flr h.x) 1) (flr h.y) h.c)
    (pset (flr h.x) (+ (flr h.y) 1) h.c)
    (pset (+ (flr h.x) 1) (+ (flr h.y) 1) h.c))
  (each [_ o (ipairs orbs)]
    (circb (flr o.x) (flr o.y) (% (flr (* t 4)) 4) o.c))
  (pset px py 5)
  (pset (- px 1) py 6)
  (pset (+ px 1) py 6)
  (pset px (- py 1) 6)
  (pset px (+ py 1) 6)
  (print (.. "SCORE " score) 4 0 4)
  (when game-over
    (print "GAME OVER" 40 50 2)
    (print "PRESS Z" 44 60 12)
    (when (btn 4) (_init))))`,
  },

  // ── 6. NEScape (8-bit Platformer) ─────────────────────────────
  {
    meta: {
      name: "nescape",
      author: "bitweaver",
      version: "1.0.0",
      description: "NES-style platformer. Run, jump, dodge, reach the flag.",
    },
    source: `@name nescape
@author bitweaver
@version 1.0.0
@description NES-style platformer. Run, jump, dodge, reach the flag.

; ── Config ──
(var TILE 8)
(var GW 80)
(var GH 16)
(var GRAV 0.3)
(var JUMP -4.5)
(var SPD 1.8)
(var FW 4)
(var FH 6)

; ── State ──
(var p nil)
(var score 0)
(var lives 3)
(var cam 0)
(var state "play")
(var t 0)
(var iframes 0)

; ── World: 80x16 tiles ──
; .=empty #=wall ^=spike o=coin E=enemy G=goal
(var LVL "..o....o......o.......#.......o......o..o.......#.....o.....o......o...o..o.....o....o.ooo....o..o.###.o..o.......o......#...........o......o...........o............E..............o..o......#...o.o.o........E.................o.o.......o.....o...........o..........o.....E...........................o......o.....###..............................o..o..................E..............o....................#.........o...........................o.....o..........o.......#...E..........o.................o..............o.o.................#...........o.........o..............................E.............................###..............................................o.o..........................................................E.........o...........................................................o.....................................E................o.........................................................#####.o..o..o....##.......##...G.##########################..######..####....####..####....####..####....####....#")

(fn at [x y]
  (+ (* y GW) x 1))

(fn tile-at [wx wy]
  (let [tx (% wx GW)
        ty (% wy GH)]
    (if (or (< tx 0) (< ty 0) (>= ty GH))
      "#"
    (let [i (at tx ty)]
      (if (or (< i 1) (>= i (string.len LVL)))
        "."
        (string.sub LVL i i))))))

(fn solid? [tx ty]
  (let [c (tile-at tx ty)]
    (or (= c "#") (= c "G"))))

(fn spawn-enemy [wx wy]
  { :x wx :y wy :vx 0.6 :wy wy :c 2 :alive true })

(fn _init []
  (cls 0)
  (set p { :x 2 :y 2 :vx 0 :vy 0 :ground true :face 1 :anim 0 })
  (set score 0)
  (set lives 3)
  (set cam 0)
  (set state "play")
  (set t 0)
  (set iframes 0))

(fn _update []
  (set t (+ t 0.02))
  (if (= state "win")
    (when (btnp 4) (_init))
    (if (= state "dead")
      (when (btnp 4) (_init))
      (do
        ; Movement
        (set p.vx 0)
        (when (btn 0) (set p.vx (- SPD)) (set p.face -1))
        (when (btn 1) (set p.vx SPD) (set p.face 1))
        (when (and (btnp 4) p.ground) (set p.vy JUMP) (set p.ground false))
        (set p.vy (+ p.vy GRAV))
        ; X axis
        (let [nx (+ p.x p.vx)
              head-t (+ (math.floor (/ p.y TILE)) 1)
              tail-t (+ (math.floor (/ (+ p.y FH)) TILE) 1)]
          (when (and (>= p.vx 0)
                     (or (solid? (+ (math.floor (/ (+ nx FW) TILE)) 1) head-t)
                         (solid? (+ (math.floor (/ (+ nx FW) TILE)) 1) tail-t)))
            (set nx (- (* (math.floor (/ (+ nx FW) TILE)) TILE) FW)))
          (when (and (< p.vx 0)
                     (or (solid? (math.floor (/ nx TILE)) head-t)
                         (solid? (math.floor (/ nx TILE)) tail-t)))
            (set nx (* (+ (math.floor (/ nx TILE)) 1) TILE)))
          (set p.x nx))
        ; Y axis
        (set p.ground false)
        (let [ny (+ p.y p.vy)
              l (math.floor (/ p.x TILE))
              r (+ (math.floor (/ (+ p.x FW)) TILE) 1)]
          (when (and (>= p.vy 0)
                     (or (solid? l (+ (math.floor (/ (+ ny FH)) TILE) 1))
                         (solid? r (+ (math.floor (/ (+ ny FH)) TILE) 1))))
            (set ny (- (* (math.floor (/ (+ ny FH)) TILE)) FH))
            (set p.vy 0)
            (set p.ground true))
          (when (and (< p.vy 0)
                     (or (solid? l (+ (math.floor (/ ny TILE)) 1))
                         (solid? r (+ (math.floor (/ ny TILE)) 1))))
            (set ny (* (+ (math.floor (/ ny TILE)) 1) TILE))
            (set p.vy 0))
          (set p.y ny))
        (when p.ground (set p.anim (% (flr (/ (* p.x 0.3) TILE)) 4)))
        ; Camera
        (let [tp (+ p.x 64)]
          (when (> tp (* cam 1)) (set cam (math.min (/ (- (* GW TILE) 128) 1) tp)))
          (set cam (* (flr cam) 1)))
        ; Pit death
        (when (> p.y (* GH TILE))
          (set lives (- lives 1))
          (if (<= lives 0) (set state "dead") (_init)))
        ; Goal
        (when (= (tile-at (math.floor (/ (+ p.x 2) TILE)) (math.floor (/ (+ p.y 3) TILE))) "G")
          (set state "win"))
        (when (> iframes 0) (set iframes (- iframes 1))))))

(fn _draw []
  (cls 0)
  ; Sky
  (rect 0 0 128 128 1)
  (when (= state "win")
    (rect 20 30 88 68 15)
    (rectb 20 30 88 68 4)
    (print "YOU WIN!" 48 40 12)
    (print (.. "SCORE: " score) 40 52 4)
    (print "[Z] AGAIN" 44 60 10))
  (when (= state "dead")
    (rect 20 30 88 68 0)
    (rectb 20 30 88 68 2)
    (print "GAME OVER" 40 40 2)
    (print "[Z] RETRY" 44 56 12))
  (when (= state "play")
    ; Level
    (for [ty 0 (- GH 1)]
      (for [tx 0 (- (/ 128 TILE) 1)]
        (let [wx (+ tx (math.floor cam))
              c (tile-at wx ty)
              px (* (- (* tx TILE) (% (flr (* cam TILE)) 1)) 1)
              py (* ty TILE)]
          (when (and (>= px -8) (< px 128))
            (when (= c "#") (rect px py TILE TILE 14) (rectb px py TILE TILE 15))
            (when (= c "^")
              (line px (+ py TILE) (+ px 4) py 2)
              (line (+ px 4) py (+ px 8) (+ py TILE) 2)
              (line px (+ py TILE) (+ px 8) (+ py TILE) 2))
            (when (= c "o")
              (circ (+ px 4) (+ py 4) (% (flr (+ (* t 3) px)) 2) 4))
            (when (= c "G")
              (line (+ px 4) py (+ px 4) (+ py TILE) 12)
              (rect (+ px 4) (+ py 1) 4 3 4))))))
    ; Player
    (let [px (- (flr p.x) (flr cam))
          py (flr p.y)
          squeeze (= p.anim 2)]
      (if squeeze
        (rect px (- py 1) FW (+ FH 1) 5)
        (rect px py FW FH 5))
      (rect (+ px 1) (+ py 1) 2 2 (if (> iframes (% (flr (* t 6)) 2)) 15 0))
      (when (not (= p.vx 0))
        (let [leg-y (+ py FH)]
          (rect px leg-y 1 1 6)
          (rect (+ px (- FW 1)) leg-y 1 1 6))))
    ; HUD
    (rect 0 0 128 9 15)
    (print (.. "S:" score) 4 2 4)
    (print (.. "L:" lives) 100 2 2)))`,
  },

  // ── 7. Nova Star (16-bit Space Shooter) ────────────────────────
  {
    meta: {
      name: "nova-star",
      author: "bitweaver",
      version: "1.0.0",
      description: "SNES-style space shooter. Blast waves of aliens, grab power-ups, defeat the boss.",
    },
    source: `@name nova-star
@author bitweaver
@version 1.0.0

; ── State ──────────────────────────────────────────────────────
(var t 0) (var state "title")
(var score 0) (var hi 5000)
(var player nil) (var bullets {}) (var enemies {}) (var stars {})
(var particles {}) (var powerups {}) (var boss nil) (var wave 0)
(var shake 0) (var fire-timer 0) (var power-level 1) (var shield 0)

; ── Helpers ─────────────────────────────────────────────────────
(fn clamp (v lo hi) (math.max lo (math.min hi v)))
(fn spawn-explosion (x y c)
  (for [_ 1 12]
    (let [a (* (_G.math.random) 6.28) (s (+ 0.5 (* (_G.math.random) 2))]
      (table.insert particles {:x x :y y :vx (* (math.cos a) s) :vy (* (math.sin a) s) :life 20 :c c}))))

; ── Title Screen ────────────────────────────────────────────────
(fn show-title []
  (color 0) (cls)
  (each [d s ipairs stars]
    (pset (+ 64 (* (math.cos (+ d t 0.01)) 50))
          (+ 64 (* (math.sin (+ d t 0.01)) 40))
          (if (= (% s 3) 0) 15 14)))
  (color 10) (print "NOVA STAR" 38 30 10)
  (color 15) (print "nova star" 38 31 15)
  (color 6) (print "PRESS Z TO START" 28 70 6)
  (color 14) (print (.. "HI: " hi) 44 85 14)
  (when (btn 4) (set state "play") (_init)))

; ── Init ────────────────────────────────────────────────────────
(fn _init []
  (set t 0) (set score 0) (set wave 0) (set shake 0)
  (set power-level 1) (set shield 0) (set boss nil)
  (set player {:x 64 :y 110 :w 8 :h 8 :alive true})
  (set bullets {}) (set enemies {}) (set particles {}) (set powerups {})
  (set stars {})
  (for [_ 1 30] (table.insert stars {(_G.math.random 128) (_G.math.random 128) (% (_G.math.random 3) 1)}))
  (set state "play"))

; ── Enemy Spawning ──────────────────────────────────────────────
(fn spawn-enemy []
  (let [type (% (_G.math.random 3) 1)
        x (+ 10 (_G.math.random 108))]
    (if (= type 1) (table.insert enemies {:x x :y -8 :vx 0 :vy 1 :hp 1 :type 1 :score 100})
      (if (= type 2) (table.insert enemies {:x x :y -8 :vx 1.5 :vy 0.8 :hp 2 :type 2 :score 200 :base-x x :phase 0})
        (table.insert enemies {:x x :y -8 :vx 0 :vy 0.6 :hp 1 :type 3 :score 150 :base-x x :phase 0})))))

(fn spawn-boss []
  (set boss {:x 64 :y -30 :w 24 :h 16 :hp 30 :max-hp 30 :phase 0 :timer 0 :dir 1})
  (set wave 5))

; ── Update ──────────────────────────────────────────────────────
(fn _update []
  (set t (+ t 1))
  (if (= state "title") (show-title) (= state "play")
    (do
      ; Screen shake decay
      (when (> shake 0) (set shake (- shake 1)))
      ; Player movement
      (when (player.alive)
        (when (btn 0) (set player.x (clamp (- player.x 2) 0 120)))
        (when (btn 1) (set player.x (clamp (+ player.x 2) 0 120)))
        (when (btn 2) (set player.y (clamp (- player.y 2) 0 120)))
        (when (btn 3) (set player.y (clamp (+ player.y 2) 0 120)))
        ; Auto-fire
        (set fire-timer (- fire-timer 1))
        (when (and (btn 4) (<= fire-timer 0))
          (set fire-timer (if (> power-level 1) 6 8))
          (table.insert bullets {:x (+ player.x 4) :y player.y :vy -4})
          (when (>= power-level 2)
            (table.insert bullets {:x (+ player.x 1) :y (+ player.y 2) :vy -4 :vx -0.5})
            (table.insert bullets {:x (+ player.x 7) :y (+ player.y 2) :vy -4 :vx 0.5}))
          (when (>= power-level 3)
            (table.insert bullets {:x (+ player.x 4) :y player.y :vy -5 :vx -1})
            (table.insert bullets {:x (+ player.x 4) :y player.y :vy -5 :vx 1}))))
      ; Update bullets
      (each [i b ipairs bullets]
        (set b.x (+ b.x (or b.vx 0)))
        (set b.y (+ b.y b.vy))
        (when (or (< b.y -4) (< b.x -4) (> b.x 132))
          (table.remove bullets i)))
      ; Update enemies
      (each [i e ipairs enemies]
        (if (= e.type 1) (set e.y (+ e.y e.vy))
          (if (= e.type 2) (do (set e.phase (+ e.phase 0.05))
                               (set e.x (+ e.base-x (* (math.cos e.phase) 20)))
                               (set e.y (+ e.y e.vy)))
            (do (set e.phase (+ e.phase 0.03))
                (set e.x (+ e.base-x (* (math.sin e.phase) 25)))
                (set e.y (+ e.y e.vy)))))
        (when (> e.y 132) (table.remove enemies i)))
      ; Update boss
      (when boss
        (set boss.timer (+ boss.timer 1))
        (if (< boss.y 20) (set boss.y (+ boss.y 0.5))
          (do (set boss.x (+ boss.x (* boss.dir 0.8)))
              (when (or (< boss.x 10) (> boss.x 98)) (set boss.dir (* boss.dir -1)))
              ; Boss fires
              (when (= (% boss.timer 30) 0)
                (table.insert enemies {:x (+ boss.x 12) :y (+ boss.y 16) :vx 0 :vy 2 :hp 1 :type 1 :score 50})))))
      ; Update powerups
      (each [i p ipairs powerups]
        (set p.y (+ p.y 0.8))
        (when (> p.y 132) (table.remove powerups i)))
      ; Update particles
      (each [i p ipairs particles]
        (set p.x (+ p.x p.vx)) (set p.y (+ p.y p.vy))
        (set p.life (- p.life 1))
        (when (<= p.life 0) (table.remove particles i)))
      ; Bullet-enemy collision
      (each [bi b ipairs bullets]
        (each [ei e ipairs enemies]
          (when (and (< (math.abs (- b.x e.x)) 6) (< (math.abs (- b.y e.y)) 6))
            (set e.hp (- e.hp 1))
            (table.remove bullets bi)
            (when (<= e.hp 0)
              (set score (+ score e.score))
              (spawn-explosion e.x e.y (if (= e.type 2) 10 14))
              (table.remove enemies ei)
              ; Chance to drop powerup
              (when (= (% (_G.math.random 8) 0))
                (table.insert powerups {:x e.x :y e.y :kind (if (= (_G.math.random 2) 1) "weapon" "shield")}))))))
      ; Bullet-boss collision
      (when boss
        (each [bi b ipairs bullets]
          (when (and (> b.x boss.x) (< b.x (+ boss.x boss.w))
                     (> b.y boss.y) (< b.y (+ boss.y boss.h)))
            (set boss.hp (- boss.hp 1))
            (table.remove bullets bi)
            (spawn-explosion b.x b.y 10)
            (set shake 4)
            (when (<= boss.hp 0)
              (set score (+ score 2000))
              (spawn-explosion (+ boss.x 12) (+ boss.y 8) 10)
              (spawn-explosion (+ boss.x 6) (+ boss.y 4) 14)
              (spawn-explosion (+ boss.x 18) (+ boss.y 12) 10)
              (set boss nil)
              (set state "win")))))
      ; Player-enemy collision
      (when player.alive
        (each [ei e ipairs enemies]
          (when (and (< (math.abs (- player.x e.x)) 6) (< (math.abs (- player.y e.y)) 6))
            (if (> shield 0) (do (set shield 0) (table.remove enemies ei) (spawn-explosion e.x e.y 9))
              (do (set player.alive false) (spawn-explosion player.x player.y 2) (set shake 8))))))
      ; Player-powerup collision
      (each [i p ipairs powerups]
        (when (and (< (math.abs (- player.x p.x)) 8) (< (math.abs (- player.y p.y)) 8))
          (table.remove powerups i)
          (if (= p.kind "weapon") (set power-level (clamp (+ power-level 1) 1 3))
            (set shield 1))
          (spawn-explosion p.x p.y 9)))
      ; Wave progression
      (when (and (= (% t 90) 0) (not boss) (< wave 5))
        (set wave (+ wave 1))
        (when (= wave 5) (spawn-boss)))
      ; Player death -> game over
      (when (and (not player.alive) (= (% t 120) 0))
        (when (> score hi) (set hi score))
        (set state "over")))))

; ── Draw ────────────────────────────────────────────────────────
(fn _draw []
  (cls)
  ; Starfield
  (each [d s ipairs stars]
    (pset (% (+ d (* t 0.3)) 128) (% (+ s (* t (if (= s 0) 0.5 1.2))) 128) (if (= s 0) 14 15)))
  (if (= state "title")
    (do (color 10) (print "NOVA STAR" 38 30 10) (color 15) (print "nova star" 38 31 15)
        (color 6) (print "PRESS Z TO START" 28 70 6) (color 14) (print (.. "HI: " hi) 44 85 14))
    (do
      ; Particles
      (each [_ p ipairs particles)
        (when (> p.life 0) (pset (flr p.x) (flr p.y) p.c)))
      ; Powerups
      (each [_ p ipairs powerups)
        (color (if (= p.kind "weapon") 10 9))
        (circ (flr p.x) (flr p.y) 4))
      ; Enemies
      (each [_ e ipairs enemies)
        (color (if (= e.type 1) 13 (if (= e.type 2) 10 14)))
        (rect (flr (- e.x 3)) (flr (- e.y 3)) 6 6 (if (= e.type 1) 13 (if (= e.type 2) 10 14))))
      ; Boss
      (when boss
        (color 2) (rect (flr boss.x) (flr boss.y) boss.w boss.h 2)
        (color 8) (rect (flr (+ boss.x 4)) (flr (+ boss.y 4)) 4 4 8)
        (color 8) (rect (flr (+ boss.x 16)) (flr (+ boss.y 4)) 4 4 8)
        ; Boss HP bar
        (color 0) (rect 20 4 88 4 0)
        (color 2) (rect 20 4 (* 88 (/ boss.hp boss.max-hp)) 4 2))
      ; Bullets
      (color 15)
      (each [_ b ipairs bullets)
        (pset (flr b.x) (flr b.y) 15) (pset (flr b.x) (flr (+ b.y 1)) 15))
      ; Player
      (when player.alive
        (color 6) (rect (flr player.x) (flr player.y) player.w player.h 6)
        (color 14) (rect (flr (+ player.x 3)) (flr (+ player.y 2)) 2 2 14)
        ; Shield
        (when (> shield 0)
          (color 9) (circb (flr (+ player.x 4)) (flr (+ player.y 4)) 7)))
      ; HUD
      (color 0) (rect 0 0 128 9 15)
      (color 15) (print (.. "SCORE " score) 4 2 15)
      (color 10) (print (.. "W" wave) 110 2 10)
      (when (> shield 0) (color 9) (print "SHIELD" 50 2 9))
      ; Game over / win
      (when (= state "over")
        (color 0) (rect 20 50 88 30 0)
        (color 2) (print "GAME OVER" 40 55 2)
        (color 15) (print "PRESS Z" 44 68 15)
        (when (btn 4) (_init)))
      (when (= state "win")
        (color 0) (rect 20 50 88 30 0)
        (color 10) (print "VICTORY!" 42 55 10)
        (color 14) (print (.. "+2000") 48 68 14)
        (when (btn 4) (_init))))))
`,
  },

  // ── 8. Pixel Dreamer (32-bit PS1-style Adventure) ──────────────
  {
    meta: {
      name: "pixel-dreamer",
      author: "bitweaver",
      version: "1.0.0",
      description: "PS1-style adventure. Explore a village, talk to NPCs, collect items, save at crystals.",
    },
    source: `@name pixel-dreamer
@author bitweaver
@version 1.0.0

; ── State ──────────────────────────────────────────────────────
(var t 0) (var state "title")
(var px 64) (var py 64) (var pdir 0) (var pmove 0) (var pstep 0)
(var area "village") (var inventory {}) (var flags {})
(var day-time 0) (var day-phase "day")
(var message nil) (var msg-timer 0)
(var npcs {}) (var items {}) (var save-crystals {}) (var warp-points {})
(var selected-item 0) (var show-inventory false)
(var quest-stage 0)

; ── Map Data ────────────────────────────────────────────────────
; village layout (8x8 tile grid per area, each tile 16px)
; symbols: .=grass #=tree ~=water H=house F=flower S=save-crystal
(var areas {
  :village {
    :tiles "..#...#..#.H.#...#...#..##...##..S...#......#...#.~~.~~...#.~~.~~..#...#..#...#..#.."
    :npcs {{:x 48 :y 48 :name "Mira" :sprite 12
            :lines {"Hi traveler!" "Find 3 crystals" "to open the cave" "They glow at night"}}
           {:x 96 :y 80 :name "Old Tom" :sprite 13
            :lines {"The cave holds" "a golden relic" "but beware..." "it only appears" "at twilight"}}}
    :warps {{:x 120 :y 64 :to "forest" :tx 16 :ty 64}}}
  :forest {
    :tiles "#.#.#.#.#.....S...#.#.#.#.........#...#~~.~~#.#.....#.#.#.#.....#...#.......#.#.#."
    :npcs {{:x 64 :y 48 :name "Fairy" :sprite 14
            :lines {"I lost my gem" "deep in this wood" "find it for me?"}}}
    :warps {{:x 0 :y 64 :to "village" :tx 112 :ty 64}
            {:x 120 :y 64 :to "cave" :tx 16 :ty 64}}}
  :cave {
    :tiles "##.#.##.#.#.#.#.#.........#...#...#.#.#.#.#.#.#.#.##.#.#.#.#.#...#...#.#.#.#.#.#.#"
    :npcs {}
    :warps {{:x 0 :y 64 :to "forest" :tx 112 :ty 64}}
    :has-relic true}})

; ── Helpers ─────────────────────────────────────────────────────
(fn clamp (v lo hi) (math.max lo (math.min hi v)))
(fn tile-at (x y)
  (let [tx (flr (/ x 16)) (ty (flr (/ y 16)))
        tiles (getget area tiles)
        idx (+ 1 (+ tx (* ty 8)))]
  (if (and (>= tx 0) (< tx 8) (>= ty 0) (< ty 8))
    (sub tiles idx idx) "."))
(fn solid? (c) (or (= c "#") (= c "H")))
(fn can-walk? (x y)
  (not (or (solid? (tile-at x y)) (solid? (tile-at (+ x 6) y))
           (solid? (tile-at x (+ y 6))) (solid? (tile-at (+ x 6) (+ y 6))))))
(fn near? (ax ay bx by dist)
  (and (< (math.abs (- ax bx)) dist) (< (math.abs (- ay by)) dist)))
(fn show-message (text)
  (set message text) (set msg-timer 180))
(fn add-item (name)
  (table.insert inventory name)
  (show-message (.. "Got: " name)))

; ── Title Screen ────────────────────────────────────────────────
(fn show-title []
  (cls) (color 0) (rect 0 0 128 128 0)
  (color 10) (print "PIXEL" 44 30 10)
  (color 14) (print "DREAMER" 40 42 14)
  (color 6) (print "PRESS Z" 48 80 6)
  (color 15) (print "A 32-BIT ADVENTURE" 22 95 15)
  (when (btn 4) (_init)))

; ── Init ────────────────────────────────────────────────────────
(fn _init []
  (set t 0) (set px 64) (set py 64) (set pdir 0) (set pmove 0)
  (set area "village") (set inventory {}) (set flags {})
  (set day-time 0) (set day-phase "day") (set message nil) (set msg-timer 0)
  (set selected-item 0) (set show-inventory false) (set quest-stage 0)
  (set state "play"))

; ── Update ──────────────────────────────────────────────────────
(fn _update []
  (set t (+ t 1))
  (if (= state "title") (show-title)
    (= state "play")
    (do
      ; Day/night cycle (1 game minute = ~600 frames)
      (set day-time (% t 1200))
      (set day-phase (if (< day-time 600) "day" "night"))
      ; Message timer
      (when (> msg-timer 0) (set msg-timer (- msg-timer 1)))
      (when (<= msg-timer 0) (set message nil))
      ; Inventory toggle
      (when (btn 5) (set show-inventory (not show-inventory)))
      (when show-inventory
        (when (btn 2) (set selected-item (clamp (- selected-item 1) 0 (# inventory))))
        (when (btn 3) (set selected-item (clamp (+ selected-item 1) 0 (# inventory))))
        nil)
      ; Movement
      (when (not show-inventory)
        (set pmove 0)
        (when (btn 0) (set px (- px 1)) (set pdir 3) (set pmove 1))
        (when (btn 1) (set px (+ px 1)) (set pdir 1) (set pmove 1))
        (when (btn 2) (set py (- py 1)) (set pdir 0) (set pmove 1))
        (when (btn 3) (set py (+ py 1)) (set pdir 2) (set pmove 1))
        (when (= pmove 1)
          (set pstep (+ pstep 1))
          ; Collision check
          (when (not (can-walk? (+ px (if (= pdir 3) -1 (if (= pdir 1) 1 0)))
                                (+ py (if (= pdir 0) -1 (if (= pdir 2) 1 0)))))
            (set px (if (or (= pdir 3) (= pdir 1)) (- px (if (= pdir 3) -1 1)) px))
            (set py (if (or (= pdir 0) (= pdir 2)) (- py (if (= pdir 0) -1 1)) py)))))
      ; Check warp points
      (each [_ w ipairs (getget area warps)]
        (when (and (< (math.abs (- px w.x)) 12) (< (math.abs (- py w.y)) 12))
          (set area w.to) (set px w.tx) (set py w.ty)
          (show-message (.. "Entered " w.to))))
      ; Pick up items
      (each [i it ipairs items]
        (when (and (= it.area area) (near? px py it.x it.y 12))
          (add-item it.name) (table.remove items i)))
      ; NPC interaction (Z press)
      (when (btn 4)
        (each [_ n ipairs (getget area npcs)]
          (when (near? px py n.x n.y 16)
            (show-message (sub n.lines (+ 1 (% (flr (/ t 600)) (# n.lines)))
                                    (+ 1 (% (flr (/ t 600)) (# n.lines))))))))
      ; Save crystal interaction
      (when (btn 4)
        (let [tile (tile-at px py)]
          (when (= tile "S")
            (show-message "Game Saved!")
            (savegame 1))))
      ; Quest: find relic in cave at night
      (when (and (= area "cave") (= day-phase "night")
                 (not flags.has-relic) (near? px py 64 64 20))
        (do (set flags.has-relic true) (add-item "Golden Relic") (set quest-stage 2))))))

; ── Draw ────────────────────────────────────────────────────────
(fn _draw []
  (cls)
  ; Background based on area/phase
  (color (if (= area "cave") 1
           (if (= area "forest") 5
             (if (= day-phase "day") 5 1))))
  (rect 0 0 128 128 (if (= area "cave") 1
                        (if (= area "forest") 5
                          (if (= day-phase "day") 5 1))))
  ; Draw tiles
  (when (not (= area "title"))
    (let [tiles (getget area tiles)]
      (for [ty 0 7]
        (for [tx 0 7]
          (let [c (sub tiles (+ 1 (+ tx (* ty 8))) (+ 1 (+ tx (* ty 8))))]
            (if (= c ".") (color (if (= day-phase "day") 5 1))
              (if (= c "#") (color 1)
                (if (= c "~") (color 4)
                  (if (= c "H") (color 2)
                    (if (= c "F") (color 14)
                      (if (= c "S") (color 9) nil))))))
            (when (not (= c "."))
              (rect (* tx 16) (* ty 16) 16 16
                    (cond (= c "#") 1 (= c "~") 4 (= c "H") 2 (= c "F") 14 (= c "S") 9
                          true 0))))
            ; Crystal glow at night
            (when (and (= c "S") (= day-phase "night"))
              (color 14) (circ (+ (* tx 16) 8) (+ (* ty 16) 8) (+ 4 (% t 10) 1))))))))
  ; Items on ground
  (each [_ it ipairs items]
    (when (= it.area area)
      (color 14) (circ it.x it.y 3)))
  ; NPCs
  (each [_ n ipairs (getget area npcs)]
    (color 13) (rect (- n.x 4) (- n.y 6) 8 10 13)
    (color 15) (rect (- n.x 2) (- n.y 4) 4 4 15)
    ; Name tag when near
    (when (near? px py n.x n.y 20)
      (color 0) (rect (- n.x 12) (- n.y 16) (# n.name 5) 7 0)
      (color 15) (print n.name (- n.x 10) (- n.y 14) 15)))
  ; Save crystals
  (each [_ sc ipairs save-crystals]
    (when (= sc.area area)
      (color 9) (circ sc.x sc.y 5)))
  ; Player
  (when (not (= state "title"))
    (color 6) (rect (- px 3) (- py 5) 6 8 6)
    (color 15) (rect (- px 1) (- py 3) 2 2 15)
    ; Walk animation legs
    (when (and (= pmove 1) (= (% (flr (/ pstep 8)) 2) 0))
      (color 2) (rect (- px 3) (+ py 3) 2 2 2) (rect (+ px 1) (+ py 3) 2 2 2)))
  ; Message box
  (when message
    (color 0) (rect 4 100 120 24 0)
    (color 15) (rect 4 100 120 24 15)
    (color 15) (print message 8 108 15))
  ; Inventory overlay
  (when show-inventory
    (color 0) (rect 10 10 108 108 0)
    (color 15) (rect 10 10 108 108 15)
    (color 14) (print "INVENTORY" 36 16 14)
    (each [i it ipairs inventory]
      (color (if (= i selected-item) 14 15))
      (print (.. (if (= i selected-item) "> " "- ") it) 20 (+ 30 (* i 10))
             (if (= i selected-item) 14 15)))
    (when (= (# inventory) 0)
      (color 6) (print "empty" 50 50 6)))
  ; HUD
  (when (not show-inventory)
    (color 0) (rect 0 0 128 9 0)
    (color 15) (print area 4 2 15)
    (color (if (= day-phase "day") 14 13))
    (print (if (= day-phase "day") "DAY" "NIGHT") 100 2 (if (= day-phase "day") 14 13)))
  ; Title
  (when (= state "title")
    (show-title)))
`,
  },

  // ── 9. NEON RUSH (64-bit Score-Attack Arcade) ─────────────────
  {
    meta: {
      name: "neon-rush",
      author: "bitweaver",
      version: "1.0.0",
      description: "64-bit score-attack racer. Dodge traffic, grab boost, survive 90 seconds per level. Lua-powered.",
    },
    source: `-- @lang lua
-- @name neon-rush
-- @author bitweaver
-- @version 1.0.0
-- @bit 64
-- @genre racing
-- @description 64-bit score-attack lane racer. Dodge traffic, grab boost, survive!
-- @controls Arrow Keys + Z

-- NEON RUSH — a 64-bit score-attack arcade game
-- Survive 90 seconds per level. Dodge traffic. Grab boost orbs.
-- Each level adds more cars and higher speed.

local t = 0
local state = "title"      -- title | play | level-clear | dead | win
local score = 0
local highscore = 0
local level = 1
local levelTimer = 0
local LEVEL_DURATION = 90   -- seconds per level
local MAX_LEVEL = 5
local speed = 4
local player = { x = 640, y = 600, w = 30, h = 50, targetX = 640 }
local cars = {}
local orbs = {}
local particles = {}
local roadOffset = 0
local combo = 0
local comboTimer = 0
local screenShake = 0
local flashTimer = 0
local nearMissTimer = 0

local ROAD_LEFT = 200
local ROAD_RIGHT = 1080
local LANE_COUNT = 5
local LANE_WIDTH = (ROAD_RIGHT - ROAD_LEFT) / LANE_COUNT

local function laneX(lane)
  return ROAD_LEFT + (lane - 0.5) * LANE_WIDTH
end

local function rnd(n)
  return flr(math.random() * n) + 1
end

local function clamp(v, lo, hi)
  return math.max(lo, math.min(hi, v))
end

local function lerp(a, b, t)
  return a + (b - a) * t
end

local function spawnCar()
  local lane = rnd(LANE_COUNT)
  local carColors = { rgb(220,40,40), rgb(200,200,40), rgb(40,100,220), rgb(180,40,220), rgb(40,200,180) }
  table.insert(cars, {
    x = laneX(lane),
    y = -60,
    lane = lane,
    w = 28, h = 48,
    speed = speed * (0.5 + math.random() * 0.5),
    color = carColors[flr(math.random() * 5) + 1]
  })
end

local function spawnOrb()
  local lane = rnd(LANE_COUNT)
  table.insert(orbs, {
    x = laneX(lane),
    y = -40,
    bobPhase = math.random() * 6.28,
    type = math.random() < 0.2 and "boost" or "coin"
  })
end

local function addParticles(x, y, color, count)
  for i = 1, count do
    local angle = math.random() * 6.28
    local spd = 1 + math.random() * 3
    table.insert(particles, {
      x = x, y = y,
      vx = math.cos(angle) * spd,
      vy = math.sin(angle) * spd,
      life = 20 + math.random() * 20,
      maxLife = 20 + math.random() * 20,
      color = color
    })
  end
end

local function resetGame()
  state = "play"
  score = 0
  level = 1
  levelTimer = 0
  speed = 4
  player.x = 640
  player.targetX = 640
  cars = {}
  orbs = {}
  particles = {}
  combo = 0
  comboTimer = 0
  screenShake = 0
end

local function nextLevel()
  level = level + 1
  levelTimer = 0
  speed = 4 + level * 1.5
  flashTimer = 30
  addParticles(player.x, player.y, rgb(100,255,100), 20)
end

function _init()
  cls(0)
  if loadgame ~= 0 then
    -- Load highscore
  end
  state = "title"
end

function _update()
  t = t + 0.016
  
  if state == "title" then
    roadOffset = (roadOffset + 2) % 40
    if btnp(4) == 1 then
      resetGame()
    end
    return
  end
  
  if state == "win" then
    roadOffset = (roadOffset + 1) % 40
    if btnp(4) == 1 then
      state = "title"
    end
    return
  end
  
  if state == "dead" then
    roadOffset = (roadOffset + 1) % 40
    -- Update particles still
    for i = #particles, 1, -1 do
      local p = particles[i]
      p.x = p.x + p.vx
      p.y = p.y + p.vy
      p.life = p.life - 1
      if p.life <= 0 then table.remove(particles, i) end
    end
    if screenShake > 0 then screenShake = screenShake - 1 end
    if btnp(4) == 1 then
      state = "title"
    end
    return
  end
  
  -- state == "play" or "level-clear"
  levelTimer = levelTimer + 0.016
  roadOffset = (roadOffset + speed * 2) % 40
  
  -- Player input (smooth lane-based movement)
  if btn(0) == 1 then
    local currentLane = clamp(math.floor((player.targetX - ROAD_LEFT) / LANE_WIDTH) + 1, 1, LANE_COUNT)
    if currentLane > 1 then
      player.targetX = laneX(currentLane - 1)
    end
  end
  if btn(1) == 1 then
    local currentLane = clamp(math.floor((player.targetX - ROAD_LEFT) / LANE_WIDTH) + 1, 1, LANE_COUNT)
    if currentLane < LANE_COUNT then
      player.targetX = laneX(currentLane + 1)
    end
  end
  if btn(2) == 1 then
    player.y = math.max(400, player.y - 3)
  end
  if btn(3) == 1 then
    player.y = math.min(660, player.y + 3)
  end
  
  -- Smooth interpolation
  player.x = lerp(player.x, player.targetX, 0.15)
  
  -- Score tick
  score = score + flr(speed * 0.5)
  
  -- Combo decay
  if comboTimer > 0 then
    comboTimer = comboTimer - 1
    if comboTimer <= 0 then combo = 0 end
  end
  
  -- Spawn cars based on level
  local spawnRate = math.max(15, 50 - level * 7)
  if flr(t * 60) % spawnRate == 0 then
    spawnCar()
  end
  
  -- Spawn orbs occasionally
  if flr(t * 60) % 90 == 0 then
    spawnOrb()
  end
  
  -- Update cars
  for i = #cars, 1, -1 do
    local c = cars[i]
    c.y = c.y + (speed - c.speed) * 2
    
    -- Near miss detection
    if c.y > player.y - 80 and c.y < player.y then
      local dx = math.abs(c.x - player.x)
      if dx < 40 and dx > 25 then
        nearMissTimer = 20
        combo = combo + 1
        comboTimer = 60
        score = score + 25 * combo
        addParticles(player.x, player.y - 20, rgb(255,255,100), 3)
      end
    end
    
    -- Collision with player
    if math.abs(c.x - player.x) < (player.w + c.w) * 0.4 and
       math.abs(c.y - player.y) < (player.h + c.h) * 0.4 then
      state = "dead"
      screenShake = 30
      addParticles(player.x, player.y, rgb(255,80,40), 30)
      if score > highscore then
        highscore = score
        savegame(1)
      end
      return
    end
    
    if c.y > 760 then
      table.remove(cars, i)
    end
  end
  
  -- Update orbs
  for i = #orbs, 1, -1 do
    local o = orbs[i]
    o.y = o.y + speed
    o.bobPhase = o.bobPhase + 0.1
    
    -- Collect orb
    if math.abs(o.x - player.x) < 30 and math.abs(o.y - player.y) < 40 then
      if o.type == "boost" then
        addParticles(o.x, o.y, rgb(255,200,50), 15)
        speed = math.min(speed + 2, 15)
        score = score + 200
      else
        addParticles(o.x, o.y, rgb(255,255,100), 8)
        score = score + 50
      end
      table.remove(orbs, i)
    elseif o.y > 740 then
      table.remove(orbs, i)
    end
  end
  
  -- Update particles
  for i = #particles, 1, -1 do
    local p = particles[i]
    p.x = p.x + p.vx
    p.y = p.y + p.vy
    p.life = p.life - 1
    if p.life <= 0 then table.remove(particles, i) end
  end
  
  -- Screen shake decay
  if screenShake > 0 then screenShake = screenShake - 1 end
  if flashTimer > 0 then flashTimer = flashTimer - 1 end
  
  -- Level complete check
  if levelTimer >= LEVEL_DURATION then
    if level >= MAX_LEVEL then
      state = "win"
      if score > highscore then
        highscore = score
        savegame(1)
      end
    else
      nextLevel()
    end
  end
end

function _draw()
  -- Apply screen shake
  local shakeX = 0
  local shakeY = 0
  if screenShake > 0 then
    shakeX = (math.random() - 0.5) * screenShake * 0.8
    shakeY = (math.random() - 0.5) * screenShake * 0.8
  end
  
  cls(rgb(10, 12, 20))
  
  -- Draw road
  local roadColor = rgb(25, 28, 40)
  local lineColor = rgb(60, 65, 90)
  local edgeColor = rgb(255, 60, 80)
  
  -- Road edges glow
  rect(ROAD_LEFT - 8 + shakeX, shakeY, 8, 720, edgeColor)
  rect(ROAD_RIGHT + shakeX, shakeY, 8, 720, edgeColor)
  
  -- Road surface
  rect(ROAD_LEFT + shakeX, shakeY, ROAD_RIGHT - ROAD_LEFT, 720, roadColor)
  
  -- Lane dividers
  for lane = 1, LANE_COUNT - 1 do
    local lx = ROAD_LEFT + lane * LANE_WIDTH
    for dy = -40, 720, 40 do
      local y = ((dy + roadOffset) % 760)
      rect(lx - 2 + shakeX, y + shakeY, 4, 20, lineColor)
    end
  end
  
  -- Grid lines on sides (futuristic feel)
  for y = 0, 720, 20 do
    local yy = ((y + roadOffset * 2) % 740)
    rect(shakeX, yy + shakeY, ROAD_LEFT - 30, 1, rgb(40, 50, 80))
    rect(ROAD_RIGHT + 30 + shakeX, yy + shakeY, 200, 1, rgb(40, 50, 80))
  end
  
  if state == "title" then
    -- Title screen
    local glow = (math.sin(t * 3) + 1) * 0.5
    
    rect(300, 100, 680, 200, rgb(20, 25, 40))
    rectb(300, 100, 680, 200, rgb(255, 60, 100))
    
    print("NEON", 430, 130, rgb(255, 80, 120))
    print("RUSH", 435, 175, rgb(100, 200, 255))
    
    print("SCORE-ATTACK RACER", 390, 230, rgb(180, 180, 200))
    
    print("SURVIVE 90 SECONDS X 5 LEVELS", 360, 290, rgb(150, 160, 180))
    
    -- Pulsing start prompt
    local promptAlpha = 150 + math.floor(glow * 105)
    local promptColor = rgb(promptAlpha, promptAlpha, promptAlpha)
    print("PRESS [Z] TO START", 430, 380, promptColor)
    
    print("CONTROLS:", 470, 450, rgb(200, 200, 200))
    print("LEFT / RIGHT — CHANGE LANE", 400, 480, rgb(160, 170, 190))
    print("UP / DOWN — MOVE BACKWARD / FORWARD", 370, 505, rgb(160, 170, 190))
    
    if highscore > 0 then
      print("HIGHSCORE: " .. highscore, 460, 560, rgb(255, 220, 100))
    end
    
    return
  end
  
  if state == "win" then
    rect(200, 150, 880, 400, rgb(20, 30, 20))
    rectb(200, 150, 880, 400, rgb(100, 255, 100))
    
    print("YOU WIN!", 500, 180, rgb(100, 255, 150))
    print("FINAL SCORE: " .. score, 440, 240, rgb(200, 255, 200))
    print("LEVELS CLEARED: " .. MAX_LEVEL, 430, 280, rgb(180, 200, 220))
    if highscore > 0 then
      print("BEST: " .. highscore, 480, 320, rgb(255, 220, 100))
    end
    print("PRESS [Z] TO CONTINUE", 420, 400, rgb(150, 180, 200))
    return
  end
  
  if state == "dead" then
    -- Still draw the road and cars dimmed
    for _, c in ipairs(cars) do
      local cy = c.y + shakeY
      if cy > -60 and cy < 780 then
        rect(c.x - c.w/2 + shakeX, cy, c.w, c.h, rgb(40, 40, 40))
      end
    end
    
    rect(250, 200, 780, 300, rgb(40, 10, 10))
    rectb(250, 200, 780, 300, rgb(255, 60, 60))
    
    print("CRASHED!", 500, 230, rgb(255, 80, 80))
    print("SCORE: " .. score, 470, 290, rgb(200, 200, 200))
    print("LEVEL: " .. level .. "/" .. MAX_LEVEL, 480, 320, rgb(180, 180, 200))
    if score >= highscore and score > 0 then
      print("NEW HIGHSCORE!", 460, 350, rgb(255, 220, 100))
    end
    print("PRESS [Z] TO CONTINUE", 420, 420, rgb(150, 180, 200))
    return
  end
  
  -- Draw orbs
  for _, o in ipairs(orbs) do
    local bob = math.sin(o.bobPhase) * 4
    local oy = o.y + bob
    if o.type == "boost" then
      -- Boost orb: golden star shape
      local glow = (math.sin(t * 5 + o.bobPhase) + 1) * 0.5
      local r = 12 + glow * 4
      circ(o.x + shakeX, oy + shakeY, r + 4, rgb(255, 150, 50))
      circ(o.x + shakeX, oy + shakeY, r, rgb(255, 220, 80))
      pset(o.x + shakeX, oy + shakeY, rgb(255, 255, 200))
    else
      -- Coin orb: silver circle
      circ(o.x + shakeX, oy + shakeY, 10, rgb(200, 210, 230))
      circb(o.x + shakeX, oy + shakeY, 10, rgb(160, 180, 210))
    end
  end
  
  -- Draw cars
  for _, c in ipairs(cars) do
    local cx = c.x + shakeX
    local cy = c.y + shakeY
    if cy > -60 and cy < 780 then
      -- Car body
      rect(c.x - c.w/2 + shakeX, c.y + shakeY, c.w, c.h, c.color)
      -- Windshield
      rect(c.x - c.w/2 + 4 + shakeX, c.y + c.h - 16 + shakeY, c.w - 8, 12, rgb(30, 35, 50))
      -- Tail lights
      rect(c.x - c.w/2 + 2 + shakeX, c.y + shakeY, 5, 4, rgb(255, 40, 40))
      rect(c.x + c.w/2 - 7 + shakeX, c.y + shakeY, 5, 4, rgb(255, 40, 40))
    end
  end
  
  -- Draw player car
  local px = player.x + shakeX
  local py = player.y + shakeY
  
  -- Shadow
  rect(px - 17, py + 28, 34, 8, rgb(0, 0, 0))
  
  -- Body
  rect(px - 15, py - 25, 30, 50, rgb(60, 220, 180))
  -- Windshield
  rect(px - 11, py + 5, 22, 16, rgb(30, 50, 70))
  -- Engine glow
  local engineGlow = (math.sin(t * 8) + 1) * 0.5
  rect(px - 12, py - 30, 24, 6, rgb(80 + engineGlow * 100, 180 + engineGlow * 50, 255))
  -- Tail lights
  rect(px - 14, py - 27, 4, 3, rgb(255, 200, 50))
  rect(px + 10, py - 27, 4, 3, rgb(255, 200, 50))
  
  -- Particles
  for _, p in ipairs(particles) do
    local alpha = p.life / p.maxLife
    local size = math.max(1, math.floor(alpha * 4))
    circ(p.x + shakeX, p.y + shakeY, size, p.color)
  end
  
  -- Near miss indicator
  if nearMissTimer > 0 then
    nearMissTimer = nearMissTimer - 1
    local scale = 1 + nearMissTimer * 0.05
    local txt = "+" .. (25 * combo)
    print(txt, px + 20, py - 30 - (20 - nearMissTimer), rgb(255, 255, 100))
  end
  
  -- Level clear flash
  if flashTimer > 0 then
    local alpha = math.floor(flashTimer * 4)
    if alpha > 0 then
      rect(0, 0, 1280, 720, rgb(100, 255, 150))
    end
  end
  
  -- HUD
  -- Top bar
  rect(0, 0, 1280, 50, rgb(15, 18, 30))
  
  -- Score
  print("SCORE: " .. score, 30, 15, rgb(255, 255, 255))
  
  -- Level
  print("LEVEL " .. level .. "/" .. MAX_LEVEL, 550, 15, rgb(100, 200, 255))
  
  -- Speed indicator
  local spdColor = rgb(100 + speed * 10, 255 - speed * 10, 100)
  print("SPD: " .. flr(speed * 10), 750, 15, spdColor)
  
  -- Combo
  if combo > 1 then
    print("COMBO x" .. combo, 900, 15, rgb(255, 220, 100))
  end
  
  -- Timer bar
  local timeLeft = math.max(0, LEVEL_DURATION - levelTimer)
  local barWidth = 200
  local barFill = (timeLeft / LEVEL_DURATION) * barWidth
  rect(440, 55, barWidth, 12, rgb(40, 45, 60))
  rect(440, 55, barFill, 12, timeLeft < 10 and rgb(255, 80, 80) or rgb(80, 200, 255))
  print("TIME: " .. flr(timeLeft), 510, 55, rgb(200, 210, 230))
  
  -- Next level indicator
  if timeLeft < 5 and state == "play" then
    local flash = math.sin(t * 8) > 0
    if flash then
      print("NEXT LEVEL SOON!", 440, 75, rgb(255, 255, 100))
    end
  end
  
  -- Highscore
  if highscore > 0 then
    print("HI: " .. highscore, 1100, 15, rgb(255, 200, 80))
  end
end`,
  },
];
