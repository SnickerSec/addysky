/**
 * Adaptive procedural cosmic soundtrack built for digital card games (Web Audio API, zero assets).
 * Uses a lookahead audio-clock scheduler with warm detuned pads, stereo cosmic echo,
 * tactile bass/percussion layers, and smooth mood crossfades across Starspire phases.
 */
import {
  getAudioContext,
  getMasterOutput,
  isAudioUnlocked,
  isSoundEnabled,
  registerMusicDuckHandler,
  subscribeAudioState,
} from './audio';

export type SpireMusicMood = 'map' | 'combat' | 'elite' | 'boss' | 'reward' | 'silent';

export const SPIRE_MUSIC_KEY = 'addysky.spire.music.v1';
export const SPIRE_MUSIC_VOLUME_KEY = 'addysky.spire.music.volume.v1';
const DEFAULT_MUSIC_VOLUME = 0.75;

interface MoodConfig {
  bpm: number;
  filterHz: number;
  gain: number;
  chords: number[][]; // 4 bars of MIDI notes
  bassRoots: number[]; // 4 bars of bass MIDI roots
  drums: 'none' | 'light' | 'driving' | 'boss';
  padBrightness: number;
  arpDensity: number; // 0..1
}

const MOODS: Record<Exclude<SpireMusicMood, 'silent'>, MoodConfig> = {
  map: {
    bpm: 76,
    filterHz: 1650,
    gain: 0.17,
    chords: [
      [57, 60, 64, 67, 71], // Am9
      [53, 57, 60, 64, 67], // Fmaj9
      [50, 53, 57, 60, 64], // Dm9
      [52, 55, 59, 62, 67], // Em7
    ],
    bassRoots: [45, 41, 38, 40],
    drums: 'none',
    padBrightness: 0.45,
    arpDensity: 0.45,
  },
  reward: {
    bpm: 84,
    filterHz: 2100,
    gain: 0.16,
    chords: [
      [53, 57, 60, 64, 69], // Fmaj9
      [55, 59, 62, 64, 67], // G6
      [57, 60, 64, 67, 71], // Am9
      [55, 60, 64, 67, 71], // Cmaj7
    ],
    bassRoots: [41, 43, 45, 48],
    drums: 'none',
    padBrightness: 0.55,
    arpDensity: 0.62,
  },
  combat: {
    bpm: 104,
    filterHz: 2500,
    gain: 0.19,
    chords: [
      [50, 53, 57, 60, 64], // Dm9
      [46, 50, 53, 57, 62], // Bbmaj7
      [43, 46, 50, 53, 57], // Gm9
      [45, 50, 52, 55, 60], // A7sus4
    ],
    bassRoots: [38, 34, 43, 45],
    drums: 'light',
    padBrightness: 0.6,
    arpDensity: 0.72,
  },
  elite: {
    bpm: 116,
    filterHz: 3000,
    gain: 0.2,
    chords: [
      [50, 53, 57, 62, 65], // Dm
      [51, 55, 58, 62, 65], // Ebmaj7 (Phrygian tension)
      [48, 51, 55, 58, 63], // Cm7
      [45, 49, 52, 55, 58], // A7b9
    ],
    bassRoots: [38, 39, 36, 33],
    drums: 'driving',
    padBrightness: 0.75,
    arpDensity: 0.85,
  },
  boss: {
    bpm: 126,
    filterHz: 3700,
    gain: 0.22,
    chords: [
      [50, 53, 57, 62, 69], // Dm
      [46, 50, 53, 58, 65], // Bb
      [43, 46, 50, 55, 62], // Gm
      [45, 49, 52, 57, 64], // A
    ],
    bassRoots: [38, 34, 31, 33],
    drums: 'boss',
    padBrightness: 0.9,
    arpDensity: 1.0,
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Deterministic arp step indices across an 8-step bar (even/odd cycle variety)
const ARP_PATTERN_A = [0, 2, 4, 3, 1, 4, 2, 3];
const ARP_PATTERN_B = [1, 3, 4, 2, 4, 3, 2, 0];

class SpireMusicEngine {
  private active = false;
  private mood: SpireMusicMood = 'silent';
  private musicEnabled = true;
  private musicVolume = DEFAULT_MUSIC_VOLUME;
  private running = false;
  private step = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;
  private unsubAudio: (() => void) | null = null;
  private visListenerInstalled = false;
  private listeners = new Set<() => void>();

  // Audio graph nodes (created lazily on the shared AudioContext)
  private graphCtx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private warmFilter: BiquadFilterNode | null = null;
  private echoSend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage?.getItem(SPIRE_MUSIC_KEY);
        if (saved === '0' || saved === 'false') this.musicEnabled = false;
        const rawVol = window.localStorage?.getItem(SPIRE_MUSIC_VOLUME_KEY);
        if (rawVol !== null && rawVol !== undefined) {
          const parsed = Number(rawVol);
          if (Number.isFinite(parsed)) this.musicVolume = Math.max(0, Math.min(1, parsed));
        }
      } catch {
        // ignore storage restrictions
      }
    }
  }

  private notify(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // keep engine resilient
      }
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getMood(): SpireMusicMood {
    return this.mood;
  }

  private effectiveGain(cfg: MoodConfig): number {
    return Math.max(0.0001, cfg.gain * (this.musicVolume / DEFAULT_MUSIC_VOLUME));
  }

  public setMusicEnabled(v: boolean): void {
    this.musicEnabled = v;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.setItem(SPIRE_MUSIC_KEY, v ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
    }
    this.syncPlayback();
    this.notify();
  }

  public setMusicVolume(v: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : DEFAULT_MUSIC_VOLUME));
    this.musicVolume = clamped;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.setItem(SPIRE_MUSIC_VOLUME_KEY, String(clamped));
      } catch {
        // ignore storage restrictions
      }
    }
    if (this.graphCtx && this.musicGain && this.mood !== 'silent' && this.shouldPlay()) {
      this.musicGain.gain.setTargetAtTime(this.effectiveGain(MOODS[this.mood]), this.graphCtx.currentTime, 0.08);
    }
    this.syncPlayback();
    this.notify();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.ensureListeners();
    } else {
      this.stopScheduler(true);
    }
    this.syncPlayback();
  }

  public setMood(nextMood: SpireMusicMood): void {
    const changed = this.mood !== nextMood;
    this.mood = nextMood;
    if (changed && this.graphCtx && this.warmFilter && this.musicGain && nextMood !== 'silent') {
      const cfg = MOODS[nextMood];
      const now = this.graphCtx.currentTime;
      this.warmFilter.frequency.setTargetAtTime(cfg.filterHz, now, 0.35);
      if (this.shouldPlay()) {
        this.musicGain.gain.setTargetAtTime(this.effectiveGain(cfg), now, 0.35);
      }
    }
    this.syncPlayback();
  }

  public duck(depth = 0.5, holdSec = 0.7): void {
    if (!this.graphCtx || !this.duckGain || !this.running) return;
    const now = this.graphCtx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, depth));
    this.duckGain.gain.cancelScheduledValues?.(now);
    this.duckGain.gain.setTargetAtTime(clamped, now, 0.04);
    this.duckGain.gain.setTargetAtTime(1, now + holdSec, 0.25);
  }

  private ensureListeners(): void {
    if (!this.unsubAudio) {
      this.unsubAudio = subscribeAudioState(() => this.syncPlayback());
      registerMusicDuckHandler((depth, holdSec) => this.duck(depth, holdSec));
    }
    if (!this.visListenerInstalled && typeof document !== 'undefined') {
      this.visListenerInstalled = true;
      document.addEventListener('visibilitychange', () => this.syncPlayback());
    }
  }

  private shouldPlay(): boolean {
    if (!this.active || !this.musicEnabled || this.musicVolume <= 0 || this.mood === 'silent') return false;
    if (!isSoundEnabled() || !isAudioUnlocked()) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  private ensureGraph(): AudioContext | null {
    const c = getAudioContext();
    const out = getMasterOutput();
    if (!c || !out) return null;
    if (this.graphCtx === c && this.musicGain && this.warmFilter && this.duckGain) return c;

    this.graphCtx = c;
    this.musicGain = c.createGain();
    this.musicGain.gain.value = 0.0001;

    this.duckGain = c.createGain();
    this.duckGain.gain.value = 1;

    this.warmFilter = c.createBiquadFilter();
    this.warmFilter.type = 'lowpass';
    this.warmFilter.frequency.value = 2200;
    this.warmFilter.Q.value = 0.7;

    this.musicGain.connect(this.duckGain);
    this.duckGain.connect(this.warmFilter);
    this.warmFilter.connect(out);

    // Subtle cosmic delay / echo bus when DelayNode is available
    if (typeof c.createDelay === 'function') {
      const delay = c.createDelay(1.0);
      delay.delayTime.value = 0.36;
      const echoFilter = c.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1350;
      const fb = c.createGain();
      fb.gain.value = 0.3;
      this.echoSend = c.createGain();
      this.echoSend.gain.value = 0.32;

      this.echoSend.connect(delay);
      delay.connect(echoFilter);
      echoFilter.connect(fb);
      fb.connect(delay);
      echoFilter.connect(this.musicGain);
    }

    // Cached short noise buffer for soft brushed drums
    const len = Math.floor(c.sampleRate * 0.25);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    return c;
  }

  private syncPlayback(): void {
    if (this.shouldPlay()) {
      this.startScheduler();
    } else {
      this.stopScheduler(false);
    }
  }

  private startScheduler(): void {
    const c = this.ensureGraph();
    if (!c || !this.musicGain || !this.warmFilter) return;
    if (c.state === 'suspended') void c.resume();
    if (this.mood === 'silent') return;

    const cfg = MOODS[this.mood];
    const now = c.currentTime;
    this.warmFilter.frequency.setTargetAtTime(cfg.filterHz, now, 0.3);
    this.musicGain.gain.setTargetAtTime(this.effectiveGain(cfg), now, 0.45);

    if (this.running) return;
    this.running = true;
    this.nextNoteTime = now + 0.06;
    this.timerId = window.setInterval(() => this.schedulerTick(), 30);
  }

  private stopScheduler(immediate: boolean): void {
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.running = false;
    if (this.graphCtx && this.musicGain) {
      const now = this.graphCtx.currentTime;
      this.musicGain.gain.setTargetAtTime(0.0001, now, immediate ? 0.08 : 0.25);
    }
  }

  private schedulerTick(): void {
    if (!this.running || !this.graphCtx || this.mood === 'silent') return;
    const cfg = MOODS[this.mood];
    const eighthSec = 60 / cfg.bpm / 2;
    const lookahead = 0.14;

    // Guard against huge catch-up bursts after tab throttling
    if (this.nextNoteTime < this.graphCtx.currentTime - 0.5) {
      this.nextNoteTime = this.graphCtx.currentTime + 0.05;
    }

    while (this.nextNoteTime < this.graphCtx.currentTime + lookahead) {
      this.scheduleStep(this.step, this.nextNoteTime, eighthSec, cfg);
      this.nextNoteTime += eighthSec;
      this.step = (this.step + 1) % 64; // 8-bar evolving cycle (two 4-bar halves)
    }
  }

  private scheduleStep(step: number, time: number, eighthSec: number, cfg: MoodConfig): void {
    const c = this.graphCtx!;
    const barInPhrase = Math.floor(step / 8) % 4;
    const stepInBar = step % 8;
    const isSecondHalf = step >= 32;
    const chord = cfg.chords[barInPhrase];
    const root = cfg.bassRoots[barInPhrase];

    // 1. Warm Nebula Pad at start of every bar
    if (stepInBar === 0) {
      const barDur = eighthSec * 8;
      const padNotes = [chord[0], chord[1], chord[2], chord[3] ?? chord[0] + 12];
      padNotes.forEach((midi, idx) => {
        const detune = idx % 2 === 0 ? -4 : 4;
        this.playPadVoice(c, midiToHz(midi), time, barDur * 1.08, 0.11 * cfg.padBrightness, detune);
      });
    }

    // 2. Bass layer
    if (cfg.drums === 'none') {
      if (stepInBar === 0 || stepInBar === 4) {
        this.playBassVoice(c, midiToHz(root), time, eighthSec * 3.6, stepInBar === 0 ? 0.24 : 0.14, 'sine');
      }
    } else {
      // Tactical synth-bass ostinato
      const bassHit =
        cfg.drums === 'boss'
          ? true
          : cfg.drums === 'driving'
            ? stepInBar !== 3 && stepInBar !== 7
            : stepInBar === 0 || stepInBar === 2 || stepInBar === 3 || stepInBar === 5 || stepInBar === 6;
      if (bassHit) {
        const octJump = (stepInBar === 3 || stepInBar === 7) && cfg.drums !== 'light' ? 12 : 0;
        const accent = stepInBar === 0 || stepInBar === 4 ? 0.28 : 0.18;
        this.playBassVoice(c, midiToHz(root + octJump), time, eighthSec * 0.88, accent, 'triangle');
      }
    }

    // 3. Crystalline Starlight Arpeggio / Pluck Melody
    const pattern = isSecondHalf ? ARP_PATTERN_B : ARP_PATTERN_A;
    const shouldArp =
      cfg.arpDensity >= 0.95 ||
      (cfg.arpDensity >= 0.7 && stepInBar !== 4) ||
      (cfg.arpDensity >= 0.55 && (stepInBar === 0 || stepInBar === 2 || stepInBar === 3 || stepInBar === 5 || stepInBar === 7)) ||
      (stepInBar === 0 || stepInBar === 3 || stepInBar === 6);

    if (shouldArp) {
      const chordIdx = pattern[stepInBar] % chord.length;
      const octaveLift = isSecondHalf && (stepInBar === 2 || stepInBar === 6) ? 12 : 0;
      const midi = chord[chordIdx] + 12 + octaveLift;
      const vel = stepInBar === 0 ? 0.17 : 0.11;
      this.playPluckVoice(c, midiToHz(midi), time, eighthSec * 2.2, vel);
    }

    // 4. Soft Tactical Percussion (combat / elite / boss)
    if (cfg.drums !== 'none') {
      const kick =
        cfg.drums === 'boss'
          ? stepInBar === 0 || stepInBar === 3 || stepInBar === 4 || stepInBar === 6
          : cfg.drums === 'driving'
            ? stepInBar === 0 || stepInBar === 3 || stepInBar === 4
            : stepInBar === 0 || stepInBar === 4;
      if (kick) {
        this.playKick(c, time, cfg.drums === 'boss' ? 0.34 : 0.24);
      }
      const hat =
        cfg.drums === 'boss' || cfg.drums === 'driving'
          ? stepInBar % 2 === 1 || stepInBar === 6
          : stepInBar === 2 || stepInBar === 6;
      if (hat) {
        this.playHat(c, time, stepInBar === 2 || stepInBar === 6 ? 0.1 : 0.06);
      }
    }
  }

  private playPadVoice(c: AudioContext, freq: number, time: number, dur: number, gain: number, detuneCents: number): void {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    if (osc.detune) osc.detune.setValueAtTime(detuneCents, time);

    const attack = Math.min(0.65, dur * 0.32);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g);
    g.connect(this.musicGain!);
    if (this.echoSend) g.connect(this.echoSend);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private playBassVoice(c: AudioContext, freq: number, time: number, dur: number, gain: number, type: OscillatorType): void {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g);
    g.connect(this.musicGain!);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private playPluckVoice(c: AudioContext, freq: number, time: number, dur: number, gain: number): void {
    const osc = c.createOscillator();
    const over = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    over.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    over.frequency.setValueAtTime(freq * 2, time);

    const overGain = c.createGain();
    overGain.gain.value = 0.22;

    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g);
    over.connect(overGain);
    overGain.connect(g);
    g.connect(this.musicGain!);
    if (this.echoSend) g.connect(this.echoSend);

    osc.start(time);
    over.start(time);
    osc.stop(time + dur + 0.04);
    over.stop(time + dur + 0.04);
  }

  private playKick(c: AudioContext, time: number, gain: number): void {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    osc.connect(g);
    g.connect(this.musicGain!);
    osc.start(time);
    osc.stop(time + 0.21);
  }

  private playHat(c: AudioContext, time: number, gain: number): void {
    if (!this.noiseBuf) return;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain!);
    src.start(time);
    src.stop(time + 0.06);
  }
}

export const spireMusic = new SpireMusicEngine();
