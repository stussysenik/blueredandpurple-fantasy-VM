/**
 * BitWeaver Kernel — Input State
 * 
 * Tracks the current state of the keyboard (and optionally gamepad) and
 * exposes it to Lua via btn()/btnp(). Supports up to 2 players.
 * 
 * The input state is double-buffered: we track "current" and "previous"
 * frame states so that btnp() can do edge detection (pressed-this-frame).
 */

import { Button } from "./types.js";

/** Number of players we track input for. */
const MAX_PLAYERS = 2;

/** Key mappings for player 0 and player 1. */
const KEY_MAP: Record<string, number> = {
  // Player 0: arrow keys + ZX
  "ArrowLeft": Button.Left,
  "ArrowRight": Button.Right,
  "ArrowUp": Button.Up,
  "ArrowDown": Button.Down,
  "z": Button.Z,
  "Z": Button.Z,
  "x": Button.X,
  "X": Button.X,
  "c": Button.C,
  "C": Button.C,
  "p": Button.P,
  "P": Button.P,
  // Player 1: WASD + tab/shift (secondary)
  "a": Button.Left,
  "d": Button.Right,
  "w": Button.Up,
  "s": Button.Down,
};

/**
 * Input state manager. Attaches to window keyboard events and maintains
 * a per-player button bitfield.
 */
export class InputState {
  private current: Uint8Array;
  private previous: Uint8Array;
  private attached = false;
  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;

  constructor() {
    this.current = new Uint8Array(MAX_PLAYERS);
    this.previous = new Uint8Array(MAX_PLAYERS);
    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
  }

  /** Attach keyboard listeners to the window. */
  attach(): void {
    if (this.attached) return;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.attached = true;
  }

  /** Detach keyboard listeners. */
  detach(): void {
    if (!this.attached) return;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.attached = false;
  }

  /**
   * Call this at the end of each frame to snapshot the current state
   * into "previous" for next-frame edge detection.
   */
  endFrame(): void {
    this.previous.set(this.current);
  }

  /** Get the full button bitfield for a player. */
  getButtons(player: number): number {
    return this.current[player] ?? 0;
  }

  /** Is a specific button currently held? */
  isPressed(player: number, button: number): boolean {
    return (this.current[player] & (1 << button)) !== 0;
  }

  /** Was a button just pressed this frame (rising edge)? */
  justPressed(player: number, button: number): boolean {
    const mask = 1 << button;
    const cur = this.current[player] ?? 0;
    const prev = this.previous[player] ?? 0;
    return (cur & mask) !== 0 && (prev & mask) === 0;
  }

  /** Was a button just released this frame (falling edge)? */
  justReleased(player: number, button: number): boolean {
    const mask = 1 << button;
    const cur = this.current[player] ?? 0;
    const prev = this.previous[player] ?? 0;
    return (cur & mask) === 0 && (prev & mask) !== 0;
  }

  /** Clear all input (e.g., when switching cartridges). */
  clear(): void {
    this.current.fill(0);
    this.previous.fill(0);
  }

  // ── Event Handlers ──────────────────────────────────────────────

  private handleKeyDown(e: KeyboardEvent): void {
    const button = KEY_MAP[e.key];
    if (button === undefined) return;
    e.preventDefault();
    // Player 0 for now; could be extended.
    this.current[0] |= button;
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const button = KEY_MAP[e.key];
    if (button === undefined) return;
    e.preventDefault();
    this.current[0] &= ~button;
  }
}
