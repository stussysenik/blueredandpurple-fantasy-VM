/**
 * BitWeaver Kernel — Audio Engine
 * 
 * 4-channel chip synth. Each channel can play a note with a waveform,
 * volume, and frequency. The audio is generated on-demand via the Web Audio
 * API. Sound effects are simple frequency envelopes; music is a pattern
 * of notes played sequentially.
 * 
 * The engine is designed to be deterministic: given the same sequence of
 * play() calls, the same audio is produced. This matters for cartridges
 * that sync visuals to audio.
 */

import { AUDIO_CHANNELS, Waveform } from "./types.js";

/** A single sound effect definition. */
export interface SfxData {
  notes: number[];      // frequencies in Hz
  durations: number[];  // duration of each note in seconds
  waveform: Waveform;
  volume: number;       // 0.0 – 1.0
}

/** A music pattern: array of note indices into a shared note table. */
export interface MusicData {
  pattern: number[];    // indices into notes
  tempo: number;        // BPM
  waveform: Waveform;
}

/**
 * The audio engine. Wraps an AudioContext and manages 4 voices.
 * Must be created after a user gesture (browser autoplay policy).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voices: (OscillatorNode | null)[] = new Array(AUDIO_CHANNELS).fill(null);
  private sfxTable: Map<number, SfxData> = new Map();
  private musicTable: Map<number, MusicData> = new Map();
  private musicTimer: number | null = null;
  private _muted = false;

  /** Initialize the AudioContext. Call this on first user interaction. */
  init(): void {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.3;
    this.masterGain.connect(this.ctx.destination);
  }

  /** Resume the audio context (needed after browser suspend). */
  resume(): void {
    this.ctx?.resume();
  }

  /** Register a sound effect. */
  defineSfx(id: number, data: SfxData): void {
    this.sfxTable.set(id, data);
  }

  /** Register a music pattern. */
  defineMusic(id: number, data: MusicData): void {
    this.musicTable.set(id, data);
  }

  /** Play a sound effect on the given channel. */
  play(sfxId: number, channel: number): void {
    if (!this.ctx || this._muted) return;
    const sfx = this.sfxTable.get(sfxId);
    if (!sfx) return;
    this.playEnvelope(channel, sfx);
  }

  /** Start playing a music pattern (loops). */
  playMusic(musicId: number): void {
    if (!this.ctx || this._muted) return;
    const music = this.musicTable.get(musicId);
    if (!music) return;
    this.stopMusic();

    let step = 0;
    const intervalMs = (60 / music.tempo) * 1000;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this._muted) return;
      const noteIdx = music.pattern[step % music.pattern.length];
      if (noteIdx > 0) {
        // Play the note on channel 0.
        this.playNote(0, NOTE_FREQS[noteIdx] ?? 440, 0.15, music.waveform);
      }
      step++;
    }, intervalMs);
  }

  /** Stop the currently playing music. */
  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  /** Stop all sound on a channel. */
  stop(channel: number): void {
    const v = this.voices[channel];
    if (v) {
      try { v.stop(); } catch { /* already stopped */ }
      this.voices[channel] = null;
    }
  }

  /** Mute/unmute all audio. */
  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : 0.3;
    }
  }

  get muted(): boolean {
    return this._muted;
  }

  // ── Internal ────────────────────────────────────────────────────

  private playEnvelope(channel: number, sfx: SfxData): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Stop any existing sound on this channel.
    this.stop(channel);

    // Create a gain node for the envelope.
    const gainNode = ctx.createGain();
    gainNode.connect(this.masterGain);

    const osc = ctx.createOscillator();
    osc.type = waveformToType(sfx.waveform);
    osc.connect(gainNode);
    this.voices[channel] = osc;

    // Schedule frequency changes for each note.
    let t = now;
    for (let i = 0; i < sfx.notes.length; i++) {
      const freq = sfx.notes[i];
      const dur = sfx.durations[i] ?? 0.1;
      osc.frequency.setValueAtTime(freq, t);
      gainNode.gain.setValueAtTime(sfx.volume * 0.3, t);
      gainNode.gain.exponentialRampToValueAtTime(0.001, t + dur);
      t += dur;
    }

    osc.start(now);
    osc.stop(t);
    osc.onended = () => {
      gainNode.disconnect();
      if (this.voices[channel] === osc) this.voices[channel] = null;
    };
  }

  private playNote(channel: number, freq: number, duration: number, wave: Waveform): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.stop(channel);

    const gainNode = ctx.createGain();
    gainNode.connect(this.masterGain);

    const osc = ctx.createOscillator();
    osc.type = waveformToType(wave);
    osc.frequency.value = freq;
    osc.connect(gainNode);
    this.voices[channel] = osc;

    gainNode.gain.setValueAtTime(0.25, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.start(now);
    osc.stop(now + duration);
    osc.onended = () => {
      gainNode.disconnect();
      if (this.voices[channel] === osc) this.voices[channel] = null;
    };
  }
}

/** Convert our Waveform enum to OscillatorNode type string. */
function waveformToType(w: Waveform): OscillatorType {
  switch (w) {
    case Waveform.Square: return "square";
    case Waveform.Triangle: return "triangle";
    case Waveform.Saw: return "sawtooth";
    case Waveform.Noise: return "square"; // noise approximated
  }
}

/**
 * Note frequency table (equal temperament, A4 = 440Hz).
 * Index 0 = silence. Indices 1–64 cover C2–C7.
 */
const NOTE_FREQS: number[] = [0];
(function buildNoteTable() {
  for (let i = -21; i < 43; i++) {
    NOTE_FREQS.push(440 * Math.pow(2, i / 12));
  }
})();
