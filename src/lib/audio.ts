/**
 * Synthesised UI & Starspire digital card-game audio with the Web Audio API — zero audio files.
 * iOS Safari only lets audio start inside a user gesture, so `installAudioUnlock` listens for the
 * first pointerdown/touchstart/keydown, resumes the context and notifies any subscribed music engine.
 */
export type Cue =
  | 'tap'
  | 'correct'
  | 'wrong'
  | 'chime'
  | 'gem'
  | 'streak'
  | 'toggle'
  | 'whoosh'
  | 'card_hover'
  | 'card_pickup'
  | 'card_cancel'
  | 'card_draw'
  | 'card_shuffle'
  | 'card_lock'
  | 'card_upgrade'
  | 'relic_equip'
  | 'card_purge'
  | 'boss_enter'
  | 'victory_fanfare'
  | 'defeat_sting'
  | 'plasma_hit'
  | 'gravity_hit'
  | 'beam_hit'
  | 'shield_up'
  | 'shield_block'
  | 'power_activate'
  | 'burn_tick'
  | 'debuff_cast'
  | 'enemy_collapse'
  | 'hull_hit'
  | 'turn_banner';

export interface PlayOptions {
  /** Direct pitch multiplier (default 1). */
  pitch?: number;
  /** 0-indexed combo step for ascending musical pitch escalation (Balatro / Spire feel). */
  combo?: number;
  /** Relative gain multiplier (default 1). */
  gain?: number;
}

type AudioStateListener = () => void;
type DuckHandler = (depth: number, holdSec: number) => void;

export const SFX_VOLUME_KEY = 'addysky.sfx.volume.v1';
const DEFAULT_SFX_VOLUME = 0.85;
const MAX_SFX_BUS_GAIN = 0.4;

function loadStoredVolume(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage?.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    const n = Number(raw);
    if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
  } catch {
    // ignore storage errors
  }
  return fallback;
}

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let masterOut: AudioNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = true;
let sfxVolume = loadStoredVolume(SFX_VOLUME_KEY, DEFAULT_SFX_VOLUME);
let unlocked = false;
let lastHoverAt = 0;

const stateListeners = new Set<AudioStateListener>();
let duckHandler: DuckHandler | null = null;

function notifyStateListeners(): void {
  for (const fn of stateListeners) {
    try {
      fn();
    } catch {
      // keep audio engine resilient
    }
  }
}

export function subscribeAudioState(fn: AudioStateListener): () => void {
  stateListeners.add(fn);
  return () => {
    stateListeners.delete(fn);
  };
}

export function registerMusicDuckHandler(fn: DuckHandler | null): void {
  duckHandler = fn;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function getSfxVolume(): number {
  return sfxVolume;
}

export function setSfxVolume(v: number): void {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : DEFAULT_SFX_VOLUME));
  sfxVolume = clamped;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.setItem(SFX_VOLUME_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }
  if (ctx && sfxBus) {
    sfxBus.gain.setTargetAtTime?.(Math.max(0.0001, MAX_SFX_BUS_GAIN * clamped), ctx.currentTime, 0.03);
    sfxBus.gain.value = Math.max(0.0001, MAX_SFX_BUS_GAIN * clamped);
  }
  notifyStateListeners();
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();

    // Soft master limiter/compressor prevents clipping during intense multi-hit combos + music
    let outputNode: AudioNode = ctx.destination;
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);
      comp.connect(ctx.destination);
      outputNode = comp;
    }
    masterOut = outputNode;

    sfxBus = ctx.createGain();
    sfxBus.gain.value = Math.max(0.0001, MAX_SFX_BUS_GAIN * sfxVolume);
    sfxBus.connect(outputNode);
  }
  return ctx;
}

export function getMasterOutput(): AudioNode | null {
  getAudioContext();
  return masterOut;
}

function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.6);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuf = buf;
  return buf;
}

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function unlockAudio(): void {
  const c = getAudioContext();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  if (!unlocked) {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
    unlocked = true;
    notifyStateListeners();
  }
}

export function installAudioUnlock(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => {
    unlockAudio();
    if (unlocked) {
      window.removeEventListener('pointerdown', handler, true);
      window.removeEventListener('touchstart', handler, true);
      window.removeEventListener('keydown', handler, true);
    }
  };
  window.addEventListener('pointerdown', handler, true);
  window.addEventListener('touchstart', handler, { capture: true, passive: true });
  window.addEventListener('keydown', handler, true);
  return () => {
    window.removeEventListener('pointerdown', handler, true);
    window.removeEventListener('touchstart', handler, true);
    window.removeEventListener('keydown', handler, true);
  };
}

export function setSoundEnabled(v: boolean): void {
  if (enabled === v) return;
  enabled = v;
  notifyStateListeners();
}

function tone(
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; glideTo?: number; attack?: number; pitch?: number; gainScale?: number } = {},
): void {
  const c = ctx!;
  const osc = c.createOscillator();
  const g = c.createGain();
  const p = opts.pitch ?? 1;
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(20, freq * p), start);
  if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.glideTo * p), start + dur);
  const peak = Math.max(0.0002, (opts.gain ?? 0.5) * (opts.gainScale ?? 1));
  const attack = Math.min(opts.attack ?? 0.012, dur * 0.5);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(sfxBus!);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noiseBurst(
  start: number,
  dur: number,
  opts: {
    filter?: BiquadFilterType;
    freq?: number;
    freqEnd?: number;
    q?: number;
    gain?: number;
    attack?: number;
    gainScale?: number;
  } = {},
): void {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const filter = c.createBiquadFilter();
  filter.type = opts.filter ?? 'bandpass';
  const f0 = Math.max(40, opts.freq ?? 1200);
  filter.frequency.setValueAtTime(f0, start);
  if (opts.freqEnd) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), start + dur);
  }
  filter.Q.setValueAtTime(opts.q ?? 1.4, start);

  const g = c.createGain();
  const peak = Math.max(0.0002, (opts.gain ?? 0.25) * (opts.gainScale ?? 1));
  const attack = Math.min(opts.attack ?? 0.008, dur * 0.45);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  src.connect(filter);
  filter.connect(g);
  g.connect(sfxBus!);
  src.start(start);
  src.stop(start + dur + 0.04);
}

function shimmer(freq: number, start: number, dur: number, gain: number, pitch = 1, gainScale = 1): void {
  tone(freq, start, dur, { type: 'sine', gain, pitch, gainScale });
  tone(freq * 2.005, start, dur * 0.7, { type: 'sine', gain: gain * 0.25, pitch, gainScale });
  tone(freq * 3.01, start, dur * 0.4, { type: 'triangle', gain: gain * 0.08, pitch, gainScale });
}

function jitter(amount = 0.025): number {
  return 1 + (Math.random() * 2 - 1) * amount;
}

export function play(cue: Cue, opts: PlayOptions = {}): void {
  if (!enabled || sfxVolume <= 0) return;
  const c = getAudioContext();
  if (!c || !sfxBus) return;
  if (c.state === 'suspended') void c.resume();

  // Softly throttle rapid hover brushes so sweeping a hand sounds like a silky card riffle
  if (cue === 'card_hover') {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastHoverAt < 48) return;
    lastHoverAt = now;
  }

  const comboSteps = opts.combo ? Math.max(0, Math.min(8, opts.combo)) : 0;
  const comboPitch = comboSteps > 0 ? Math.pow(2, comboSteps / 12) : 1;
  const pitch = (opts.pitch ?? 1) * comboPitch;
  const gainScale = opts.gain ?? 1;
  const t = c.currentTime + 0.008;

  switch (cue) {
    case 'tap':
      tone(880, t, 0.06, { type: 'triangle', gain: 0.18, pitch, gainScale });
      break;
    case 'toggle':
      tone(660, t, 0.07, { type: 'sine', gain: 0.25, pitch, gainScale });
      tone(990, t + 0.05, 0.08, { type: 'sine', gain: 0.2, pitch, gainScale });
      break;
    case 'correct':
      shimmer(659.25, t, 0.25, 0.4, pitch, gainScale);
      shimmer(987.77, t + 0.09, 0.4, 0.38, pitch, gainScale);
      break;
    case 'wrong':
      tone(220, t, 0.28, { type: 'triangle', gain: 0.32, glideTo: 165, pitch, gainScale });
      tone(233, t, 0.22, { type: 'sine', gain: 0.18, glideTo: 175, pitch, gainScale });
      break;
    case 'chime': {
      duckHandler?.(0.55, 1.1);
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((f, i) => shimmer(f, t + i * 0.085, 0.7, 0.3, pitch, gainScale));
      shimmer(2093, t + notes.length * 0.085 + 0.05, 1.2, 0.18, pitch, gainScale);
      break;
    }
    case 'gem':
      shimmer(1318.5, t, 0.18, 0.26, pitch * jitter(0.015), gainScale);
      shimmer(1975.5, t + 0.06, 0.28, 0.2, pitch * jitter(0.015), gainScale);
      break;
    case 'streak':
      tone(392, t, 0.18, { type: 'triangle', gain: 0.3, glideTo: 784, pitch, gainScale });
      shimmer(1174.66, t + 0.16, 0.5, 0.3, pitch, gainScale);
      break;
    case 'whoosh':
      tone(280, t, 0.22, { type: 'sine', gain: 0.12, glideTo: 980, pitch: pitch * jitter(0.03), gainScale });
      noiseBurst(t, 0.14, { filter: 'bandpass', freq: 1100, freqEnd: 2600, q: 1.5, gain: 0.12, attack: 0.015, gainScale });
      break;

    /* ---------- Tactile Digital Card Game Foley ---------- */
    case 'card_hover': {
      const p = pitch * jitter(0.03);
      noiseBurst(t, 0.042, { filter: 'highpass', freq: 3400, freqEnd: 5200, q: 0.8, gain: 0.075, attack: 0.004, gainScale });
      tone(980, t, 0.035, { type: 'sine', gain: 0.045, glideTo: 1240, pitch: p, attack: 0.004, gainScale });
      break;
    }
    case 'card_pickup': {
      const p = pitch * jitter(0.025);
      noiseBurst(t, 0.06, { filter: 'bandpass', freq: 2400, freqEnd: 4200, q: 1.1, gain: 0.14, attack: 0.003, gainScale });
      tone(520, t, 0.065, { type: 'triangle', gain: 0.13, glideTo: 860, pitch: p, attack: 0.004, gainScale });
      break;
    }
    case 'card_cancel':
      noiseBurst(t, 0.065, { filter: 'bandpass', freq: 2200, freqEnd: 950, q: 1.1, gain: 0.11, attack: 0.004, gainScale });
      tone(460, t, 0.08, { type: 'sine', gain: 0.11, glideTo: 290, pitch, attack: 0.004, gainScale });
      break;
    case 'card_draw': {
      const p = pitch * jitter(0.03);
      noiseBurst(t, 0.075, { filter: 'highpass', freq: 2600, freqEnd: 5000, q: 0.9, gain: 0.14, attack: 0.004, gainScale });
      tone(680, t + 0.008, 0.055, { type: 'sine', gain: 0.085, glideTo: 1060, pitch: p, attack: 0.005, gainScale });
      break;
    }
    case 'card_shuffle': {
      // Crisp 5-flick deck riffle cascade
      for (let i = 0; i < 5; i++) {
        const dt = i * 0.042;
        const stepPitch = pitch * Math.pow(2, i / 24) * jitter(0.02);
        noiseBurst(t + dt, 0.048, {
          filter: 'bandpass',
          freq: 2200 + i * 280,
          freqEnd: 4200,
          q: 1.2,
          gain: 0.11,
          attack: 0.003,
          gainScale,
        });
        tone(560, t + dt, 0.04, { type: 'triangle', gain: 0.06, glideTo: 820, pitch: stepPitch, attack: 0.003, gainScale });
      }
      break;
    }
    case 'card_lock':
      tone(1180, t, 0.05, { type: 'sine', gain: 0.11, glideTo: 1620, pitch, attack: 0.004, gainScale });
      tone(1760, t + 0.02, 0.06, { type: 'triangle', gain: 0.065, pitch, attack: 0.004, gainScale });
      break;
    case 'card_upgrade':
      // Observatory forge chime — crystalline anvil strike + ascending triad
      duckHandler?.(0.65, 0.8);
      noiseBurst(t, 0.06, { filter: 'highpass', freq: 3800, q: 2.0, gain: 0.16, attack: 0.002, gainScale });
      shimmer(587.33, t, 0.32, 0.24, pitch, gainScale); // D5
      shimmer(880, t + 0.07, 0.38, 0.24, pitch, gainScale); // A5
      shimmer(1174.66, t + 0.15, 0.56, 0.28, pitch, gainScale); // D6
      break;
    case 'relic_equip':
      duckHandler?.(0.65, 0.85);
      shimmer(523.25, t, 0.36, 0.22, pitch, gainScale);
      shimmer(659.25, t + 0.06, 0.38, 0.22, pitch, gainScale);
      shimmer(987.77, t + 0.13, 0.45, 0.22, pitch, gainScale);
      shimmer(1567.98, t + 0.21, 0.65, 0.2, pitch, gainScale);
      break;
    case 'card_purge':
      tone(340, t, 0.32, { type: 'sine', gain: 0.22, glideTo: 72, pitch, attack: 0.01, gainScale });
      noiseBurst(t, 0.28, { filter: 'bandpass', freq: 1600, freqEnd: 240, q: 2.4, gain: 0.2, attack: 0.01, gainScale });
      break;
    case 'boss_enter':
      duckHandler?.(0.45, 1.0);
      tone(110, t, 0.65, { type: 'sawtooth', gain: 0.18, glideTo: 82.41, pitch, attack: 0.04, gainScale });
      tone(73.42, t, 0.78, { type: 'sine', gain: 0.38, glideTo: 55, pitch, attack: 0.03, gainScale });
      tone(220, t + 0.08, 0.52, { type: 'triangle', gain: 0.15, glideTo: 207.65, pitch, attack: 0.04, gainScale });
      noiseBurst(t, 0.45, { filter: 'lowpass', freq: 720, freqEnd: 160, q: 1.2, gain: 0.22, attack: 0.04, gainScale });
      break;
    case 'victory_fanfare': {
      duckHandler?.(0.35, 1.8);
      const fanfare = [
        { f: 440, d: 0 }, // A4
        { f: 587.33, d: 0.1 }, // D5
        { f: 659.25, d: 0.2 }, // E5
        { f: 880, d: 0.32 }, // A5
        { f: 1174.66, d: 0.46 }, // D6
      ];
      for (const n of fanfare) {
        shimmer(n.f, t + n.d, 0.72, 0.24, pitch, gainScale);
      }
      tone(293.66, t + 0.32, 0.95, { type: 'triangle', gain: 0.18, pitch, gainScale });
      break;
    }
    case 'defeat_sting':
      duckHandler?.(0.35, 1.5);
      tone(293.66, t, 0.45, { type: 'triangle', gain: 0.24, glideTo: 277.18, pitch, gainScale });
      tone(220, t + 0.18, 0.58, { type: 'sine', gain: 0.24, glideTo: 196, pitch, gainScale });
      tone(146.83, t + 0.36, 0.85, { type: 'sine', gain: 0.28, glideTo: 110, pitch, gainScale });
      break;

    /* ---------- Starspire Cosmic Combat Impacts ---------- */
    case 'plasma_hit': {
      const p = pitch * jitter(0.03);
      tone(490, t, 0.15, { type: 'sawtooth', gain: 0.19, glideTo: 96, pitch: p, attack: 0.004, gainScale });
      tone(225, t, 0.19, { type: 'triangle', gain: 0.29, glideTo: 66, pitch: p, attack: 0.005, gainScale });
      noiseBurst(t, 0.11, { filter: 'bandpass', freq: 1850, freqEnd: 520, q: 1.3, gain: 0.26, attack: 0.003, gainScale });
      break;
    }
    case 'gravity_hit': {
      const p = pitch * jitter(0.025);
      tone(185, t, 0.28, { type: 'sine', gain: 0.42, glideTo: 48, pitch: p, attack: 0.007, gainScale });
      tone(277, t + 0.015, 0.22, { type: 'triangle', gain: 0.17, glideTo: 112, pitch: p, attack: 0.007, gainScale });
      noiseBurst(t, 0.14, { filter: 'lowpass', freq: 620, freqEnd: 180, q: 1.6, gain: 0.22, attack: 0.005, gainScale });
      break;
    }
    case 'beam_hit': {
      const p = pitch * jitter(0.025);
      tone(1320, t, 0.16, { type: 'triangle', gain: 0.18, glideTo: 340, pitch: p, attack: 0.004, gainScale });
      tone(880, t + 0.018, 0.14, { type: 'sine', gain: 0.17, glideTo: 290, pitch: p, attack: 0.004, gainScale });
      noiseBurst(t, 0.085, { filter: 'highpass', freq: 2600, freqEnd: 1100, q: 1.2, gain: 0.16, attack: 0.003, gainScale });
      break;
    }
    case 'shield_up':
      shimmer(523.25, t, 0.28, 0.21, pitch, gainScale);
      shimmer(783.99, t + 0.055, 0.32, 0.18, pitch, gainScale);
      noiseBurst(t, 0.18, { filter: 'bandpass', freq: 900, freqEnd: 2400, q: 2.0, gain: 0.11, attack: 0.02, gainScale });
      break;
    case 'shield_block':
      tone(1046.5, t, 0.18, { type: 'triangle', gain: 0.23, glideTo: 988, pitch, attack: 0.004, gainScale });
      tone(1568, t, 0.22, { type: 'sine', gain: 0.17, glideTo: 1480, pitch, attack: 0.004, gainScale });
      tone(2240, t, 0.12, { type: 'sine', gain: 0.1, pitch, attack: 0.003, gainScale });
      noiseBurst(t, 0.075, { filter: 'highpass', freq: 3200, q: 1.5, gain: 0.21, attack: 0.003, gainScale });
      break;
    case 'power_activate':
      duckHandler?.(0.7, 0.65);
      shimmer(392, t, 0.42, 0.22, pitch, gainScale);
      shimmer(587.33, t + 0.07, 0.44, 0.21, pitch, gainScale);
      shimmer(783.99, t + 0.14, 0.52, 0.21, pitch, gainScale);
      noiseBurst(t, 0.26, { filter: 'bandpass', freq: 650, freqEnd: 2800, q: 1.6, gain: 0.13, attack: 0.03, gainScale });
      break;
    case 'burn_tick':
      noiseBurst(t, 0.08, { filter: 'bandpass', freq: 2900, freqEnd: 1600, q: 2.6, gain: 0.2, attack: 0.004, gainScale });
      noiseBurst(t + 0.055, 0.095, { filter: 'bandpass', freq: 2200, freqEnd: 950, q: 2.2, gain: 0.18, attack: 0.005, gainScale });
      tone(290, t, 0.12, { type: 'triangle', gain: 0.15, glideTo: 140, pitch, attack: 0.005, gainScale });
      break;
    case 'debuff_cast':
      tone(520, t, 0.2, { type: 'sine', gain: 0.19, glideTo: 240, pitch, attack: 0.01, gainScale });
      tone(380, t + 0.04, 0.18, { type: 'triangle', gain: 0.13, glideTo: 195, pitch, attack: 0.01, gainScale });
      break;
    case 'enemy_collapse':
      duckHandler?.(0.55, 0.7);
      tone(160, t, 0.42, { type: 'sine', gain: 0.42, glideTo: 36, pitch, attack: 0.006, gainScale });
      noiseBurst(t, 0.3, { filter: 'lowpass', freq: 1400, freqEnd: 180, q: 1.1, gain: 0.32, attack: 0.005, gainScale });
      shimmer(659.25, t + 0.08, 0.36, 0.17, pitch, gainScale);
      shimmer(987.77, t + 0.16, 0.46, 0.15, pitch, gainScale);
      break;
    case 'hull_hit':
      tone(145, t, 0.26, { type: 'sawtooth', gain: 0.24, glideTo: 44, pitch, attack: 0.005, gainScale });
      tone(110, t, 0.3, { type: 'sine', gain: 0.36, glideTo: 38, pitch, attack: 0.005, gainScale });
      noiseBurst(t, 0.17, { filter: 'lowpass', freq: 720, freqEnd: 160, q: 1.2, gain: 0.32, attack: 0.004, gainScale });
      break;
    case 'turn_banner':
      tone(440, t, 0.16, { type: 'sine', gain: 0.13, pitch, attack: 0.01, gainScale });
      shimmer(659.25, t + 0.075, 0.26, 0.15, pitch, gainScale);
      break;
  }
}

export function haptic(ms = 40): void {
  if (typeof navigator !== 'undefined') navigator.vibrate?.(ms);
}
