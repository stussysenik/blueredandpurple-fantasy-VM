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
];
