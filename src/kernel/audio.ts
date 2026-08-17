/**
 * BitWeaver Kernel — Adaptive Audio Engine
 * 
 * Multi-channel chip synth that adapts to the bit target:
 *   BIT_8/12:  4 channels — square, triangle, saw, noise
 *   BIT_16:    6 channels — adds sine, envelope control
 *   BIT_32:    8 channels — adds PCM sample playback
 *   BIT_64:   16 channels — full mixer with reverb, filtering, compression
 * 
 * The audio is generated on-demand via the Web Audio API.
 */

import { type BitTarget } from "./bit-targets.js";

/** A single sound effect definition. */
export interface SfxData {
  notes: number[];
  durations: number[];
  waveform: number;
  volume: number;
  /** For BIT_16+: attack/decay envelope (ms). */
  attack?: number;
  decay?: number;
  /** For BIT_32+: PCM sample data (Float32Array, 44.1kHz). */
  pcmData?: Float32Array;
}

/** A music pattern. */
export interface MusicData {
  pattern: number[];
  tempo: number;
  waveform: number;
}

/**
 * The adaptive audio engine. Channel count and feature set scale
 * with the bit target.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voices: (OscillatorNode | AudioBufferSourceNode | null)[] = [];
  private channelCount = 4;
  private sfxTable: Map<number, SfxData> = new Map();
  private musicTable: Map<number, MusicData> = new Map();
  private musicTimer: number | null = null;
  private _muted = false;
  private reverbNode: ConvolverNode | null = null;
  private filterNode: BiquadFilterNode | null = null;

  /** Initialize the AudioContext. */
  init(): void {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.3;
    this.masterGain.connect(this.ctx.destination);
  }

  /**
   * Configure the engine for a specific bit target.
   * Expands channels and enables features.
   */
  configureForTarget(target: BitTarget): void {
    this.channelCount = target.audioChannels;
    this.voices = new Array(this.channelCount).fill(null);

    if (!this.ctx || !this.masterGain) return;

    // BIT_64: add reverb and filtering
    if (target.id >= 64) {
      if (!this.reverbNode) {
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this.createReverbImpulse(1.5, 2.0);
        const reverbGain = this.ctx.createGain();
        reverbGain.gain.value = 0.3;
        this.reverbNode.connect(reverbGain);
        reverbGain.connect(this.ctx.destination);
      }
      if (!this.filterNode) {
        this.filterNode = this.ctx.createBiquadFilter();
        this.filterNode.type = "lowpass";
        this.filterNode.frequency.value = 20000;
      }
    }
  }

  /** Create a simple reverb impulse response. */
  private createReverbImpulse(duration: number, decay: number): AudioBuffer {
    if (!this.ctx) throw new Error("No audio context");
    const rate = this.ctx.sampleRate;
    const length = rate * duration;
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  resume(): void { this.ctx?.resume(); }

  defineSfx(id: number, data: SfxData): void { this.sfxTable.set(id, data); }
  defineMusic(id: number, data: MusicData): void { this.musicTable.set(id, data); }

  /** Play a sound effect. */
  play(sfxId: number, channel: number): void {
    if (!this.ctx || this._muted) return;
    const sfx = this.sfxTable.get(sfxId);
    if (!sfx) return;
    const ch = Math.min(channel, this.channelCount - 1);
    this.playEnvelope(ch, sfx);
  }

  /** Start playing a music pattern. */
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
        this.playNote(0, NOTE_FREQS[noteIdx] ?? 440, 0.15, music.waveform);
      }
      step++;
    }, intervalMs);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  stop(channel: number): void {
    const v = this.voices[channel];
    if (v) {
      try { v.stop(); } catch { /* already stopped */ }
      this.voices[channel] = null;
    }
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : 0.3;
    }
  }

  get muted(): boolean { return this._muted; }
  get channels(): number { return this.channelCount; }

  // ── Internal ────────────────────────────────────────────────────

  private playEnvelope(channel: number, sfx: SfxData): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.stop(channel);

    const gainNode = ctx.createGain();
    gainNode.connect(this.masterGain);

    // Route through reverb on 64-bit targets
    if (this.reverbNode) {
      gainNode.connect(this.reverbNode);
    }

    if (sfx.pcmData) {
      // PCM sample playback (BIT_32+)
      const source = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, sfx.pcmData.length, ctx.sampleRate);
      buffer.getChannelData(0).set(sfx.pcmData);
      source.buffer = buffer;
      source.connect(gainNode);
      this.voices[channel] = source;
      source.start(now);
      source.onended = () => {
        gainNode.disconnect();
        if (this.voices[channel] === source) this.voices[channel] = null;
      };
      return;
    }

    const osc = ctx.createOscillator();
    osc.type = waveformToType(sfx.waveform);
    osc.connect(gainNode);
    this.voices[channel] = osc;

    const attack = sfx.attack ? sfx.attack / 1000 : 0.005;

    let t = now;
    for (let i = 0; i < sfx.notes.length; i++) {
      const freq = sfx.notes[i];
      const dur = sfx.durations[i] ?? 0.1;
      osc.frequency.setValueAtTime(freq, t);
      gainNode.gain.setValueAtTime(0, t);
      gainNode.gain.linearRampToValueAtTime(sfx.volume * 0.3, t + attack);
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

  private playNote(channel: number, freq: number, duration: number, wave: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.stop(channel);

    const gainNode = ctx.createGain();
    gainNode.connect(this.masterGain);

    if (this.reverbNode) {
      gainNode.connect(this.reverbNode);
    }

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

function waveformToType(w: number): OscillatorType {
  switch (w) {
    case 0: return "square";
    case 1: return "triangle";
    case 2: return "sawtooth";
    case 3: return "sawtooth";
    case 4: return "sine";
    default: return "square";
  }
}

/** Note frequency table. Index 0 = silence, 1–64 = C2–C7. */
const NOTE_FREQS: number[] = [0];
(function buildNoteTable() {
  for (let i = -21; i < 43; i++) {
    NOTE_FREQS.push(440 * Math.pow(2, i / 12));
  }
})();
