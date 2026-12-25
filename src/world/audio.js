/**
 * Generative Web Audio API spatial soundscape + tactile SFX.
 * Zero external audio files — purely synthesized harmonic pads, chimes, sonar,
 * chess clacks, boost-ring arpeggios, and victory fanfare.
 */

import { ISLANDS } from "./data";

class Soundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.padGain = null;
    this.oscs = [];
    this.enabled = false;
    this.initialized = false;
    this.currentChord = [220, 277.18, 329.63, 440];
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(this.ctx.destination);

    // Warm lowpass filter for harmonic pad
    this.padFilter = this.ctx.createBiquadFilter();
    this.padFilter.type = "lowpass";
    this.padFilter.frequency.value = 680;
    this.padFilter.Q.value = 1.2;

    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.11;
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.master);

    // 4-voice harmonic sine/triangle drone
    this.oscs = this.currentChord.map((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = freq * 0.5;
      g.gain.value = idx === 0 ? 0.34 : 0.18;
      osc.connect(g);
      g.connect(this.padFilter);
      osc.start();
      return { osc, g };
    });

    this.initialized = true;
  }

  setEnabled(on) {
    if (on && !this.initialized) this.init();
    this.enabled = on;
    if (!this.ctx || !this.master) return;
    if (on && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? 0.65 : 0.0, now, 0.25);
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  setIsland(islandId) {
    const isl = ISLANDS.find((i) => i.id === islandId);
    if (isl?.chord) {
      this.currentChord = isl.chord;
      this.setIslandChord(isl.chord, 0);
    }
  }

  setFlightSpeed(speed) {
    if (!this.initialized || !this.enabled || !this.ctx || !this.padFilter) return;
    const targetFreq = 520 + Math.min(1, speed / 35) * 920;
    this.padFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.25);
  }

  /** Smoothly morph harmonic drone toward the nearest island's chord */
  setIslandChord(chord, speedRatio = 0) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (chord && chord.length >= 4) {
      this.oscs.forEach(({ osc }, idx) => {
        osc.frequency.setTargetAtTime(chord[idx] * 0.5, now, 1.4);
      });
    }
    // Open filter gently when gliding fast
    const targetFreq = 520 + Math.min(1, speedRatio) * 860;
    this.padFilter.frequency.setTargetAtTime(targetFreq, now, 0.3);
  }

  playTone(freq, { duration = 0.28, type = "sine", gain = 0.14, slideTo = null, delay = 0 } = {}) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playStepNote(index) {
    // Pentatonic chime as glider crosses Einstein plaza tiles
    const scale = [329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[Math.abs(index) % scale.length];
    this.playTone(freq, { duration: 0.22, type: "sine", gain: 0.05 });
  }

  playSonar(tier) {
    const map = { cold: 220, warmer: 330, warm: 440, burning: 660 };
    const f = map[tier] || 300;
    this.playTone(f, { duration: 0.45, type: "sine", gain: 0.12, slideTo: f * 1.12 });
  }

  playBoostRing(ringIndex) {
    const base = 392 * Math.pow(1.25, ringIndex);
    this.playTone(base, { duration: 0.35, type: "triangle", gain: 0.14 });
    this.playTone(base * 1.5, { duration: 0.45, type: "sine", gain: 0.12, delay: 0.06 });
    this.playTone(base * 2.0, { duration: 0.6, type: "sine", gain: 0.1, delay: 0.12 });
  }

  playChessClack() {
    this.playTone(170, { duration: 0.07, type: "triangle", gain: 0.22, slideTo: 75 });
    this.playTone(420, { duration: 0.04, type: "sine", gain: 0.09, slideTo: 180 });
  }

  playRelicUnlock() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.playTone(n, { duration: 0.65, type: "sine", gain: 0.13, delay: i * 0.08 });
    });
  }

  playPortalWarp() {
    this.playTone(110, { duration: 1.2, type: "sawtooth", gain: 0.09, slideTo: 440 });
    this.playTone(220, { duration: 1.2, type: "sine", gain: 0.14, slideTo: 880, delay: 0.05 });
    this.playTone(660, { duration: 0.9, type: "triangle", gain: 0.1, delay: 0.25 });
  }

  playExplosion() {
    this.playTone(130, { duration: 0.85, type: "sawtooth", gain: 0.18, slideTo: 28 });
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, { duration: 0.7, type: "triangle", gain: 0.11, delay: 0.08 + i * 0.07 });
    });
  }

  playRealityShift() {
    this.playTone(280, { duration: 0.5, type: "sine", gain: 0.11, slideTo: 560 });
    this.playTone(420, { duration: 0.55, type: "triangle", gain: 0.08, delay: 0.06, slideTo: 210 });
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
    }
    this.initialized = false;
  }
}

export const soundscape = new Soundscape();
