/**
 * Synthesised UI & Starspire combat audio with the Web Audio API — zero audio files.
 * iOS Safari only lets audio start inside a user gesture, so `installAudioUnlock` listens for the
 * first pointerdown/touchstart, resumes the context and plays a silent buffer.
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
  | 'card_draw'
  | 'card_lock'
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

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = true;
let unlocked = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  return ctx;
}

function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.5);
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
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  if (!unlocked) {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
    unlocked = true;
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
  enabled = v;
}

function tone(
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; glideTo?: number; attack?: number } = {},
): void {
  const c = ctx!;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(20, freq), start);
  if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.glideTo), start + dur);
  const peak = opts.gain ?? 0.5;
  const attack = Math.min(opts.attack ?? 0.012, dur * 0.5);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(master!);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noiseBurst(
  start: number,
  dur: number,
  opts: { filter?: BiquadFilterType; freq?: number; freqEnd?: number; q?: number; gain?: number; attack?: number } = {},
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
  const peak = opts.gain ?? 0.25;
  const attack = Math.min(opts.attack ?? 0.008, dur * 0.45);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  src.connect(filter);
  filter.connect(g);
  g.connect(master!);
  src.start(start);
  src.stop(start + dur + 0.04);
}

function shimmer(freq: number, start: number, dur: number, gain: number): void {
  tone(freq, start, dur, { type: 'sine', gain });
  tone(freq * 2.005, start, dur * 0.7, { type: 'sine', gain: gain * 0.25 });
  tone(freq * 3.01, start, dur * 0.4, { type: 'triangle', gain: gain * 0.08 });
}

export function play(cue: Cue): void {
  if (!enabled) return;
  const c = getCtx();
  if (!c || !master) return;
  if (c.state === 'suspended') void c.resume();
  const t = c.currentTime + 0.01;
  switch (cue) {
    case 'tap':
      tone(880, t, 0.06, { type: 'triangle', gain: 0.18 });
      break;
    case 'toggle':
      tone(660, t, 0.07, { type: 'sine', gain: 0.25 });
      tone(990, t + 0.05, 0.08, { type: 'sine', gain: 0.2 });
      break;
    case 'correct':
      shimmer(659.25, t, 0.25, 0.4); // E5
      shimmer(987.77, t + 0.09, 0.4, 0.38); // B5
      break;
    case 'wrong':
      tone(220, t, 0.28, { type: 'triangle', gain: 0.32, glideTo: 165 });
      tone(233, t, 0.22, { type: 'sine', gain: 0.18, glideTo: 175 });
      break;
    case 'chime': {
      // ascending pentatonic arpeggio — the celebration
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((f, i) => shimmer(f, t + i * 0.085, 0.7, 0.3));
      shimmer(2093, t + notes.length * 0.085 + 0.05, 1.2, 0.18);
      break;
    }
    case 'gem':
      shimmer(1318.5, t, 0.18, 0.28);
      shimmer(1975.5, t + 0.06, 0.3, 0.22);
      break;
    case 'streak':
      tone(392, t, 0.18, { type: 'triangle', gain: 0.3, glideTo: 784 });
      shimmer(1174.66, t + 0.16, 0.5, 0.3);
      break;
    case 'whoosh':
      tone(300, t, 0.35, { type: 'sine', gain: 0.15, glideTo: 1200 });
      break;

    /* ---------- Starspire Cosmic Combat Cues ---------- */
    case 'card_draw':
      noiseBurst(t, 0.085, { filter: 'highpass', freq: 2400, freqEnd: 4600, q: 0.9, gain: 0.13, attack: 0.006 });
      tone(740, t + 0.01, 0.055, { type: 'sine', gain: 0.08, glideTo: 1080, attack: 0.006 });
      break;
    case 'card_lock':
      tone(1180, t, 0.055, { type: 'sine', gain: 0.11, glideTo: 1620, attack: 0.005 });
      tone(1760, t + 0.025, 0.06, { type: 'triangle', gain: 0.07, attack: 0.005 });
      break;
    case 'plasma_hit':
      tone(480, t, 0.16, { type: 'sawtooth', gain: 0.22, glideTo: 95, attack: 0.005 });
      tone(220, t, 0.19, { type: 'triangle', gain: 0.3, glideTo: 68, attack: 0.006 });
      noiseBurst(t, 0.12, { filter: 'bandpass', freq: 1800, freqEnd: 520, q: 1.3, gain: 0.28, attack: 0.004 });
      break;
    case 'gravity_hit':
      tone(185, t, 0.28, { type: 'sine', gain: 0.44, glideTo: 48, attack: 0.008 });
      tone(277, t + 0.015, 0.22, { type: 'triangle', gain: 0.18, glideTo: 112, attack: 0.008 });
      noiseBurst(t, 0.14, { filter: 'lowpass', freq: 620, freqEnd: 180, q: 1.6, gain: 0.24, attack: 0.006 });
      break;
    case 'beam_hit':
      tone(1320, t, 0.17, { type: 'triangle', gain: 0.2, glideTo: 340, attack: 0.004 });
      tone(880, t + 0.02, 0.14, { type: 'sine', gain: 0.18, glideTo: 290, attack: 0.005 });
      noiseBurst(t, 0.09, { filter: 'highpass', freq: 2600, freqEnd: 1100, q: 1.2, gain: 0.18, attack: 0.004 });
      break;
    case 'shield_up':
      shimmer(523.25, t, 0.28, 0.22); // C5
      shimmer(783.99, t + 0.055, 0.32, 0.18); // G5
      noiseBurst(t, 0.18, { filter: 'bandpass', freq: 900, freqEnd: 2400, q: 2.0, gain: 0.11, attack: 0.02 });
      break;
    case 'shield_block':
      // Crisp crystalline deflect clang
      tone(1046.5, t, 0.18, { type: 'triangle', gain: 0.24, glideTo: 988, attack: 0.004 });
      tone(1568, t, 0.22, { type: 'sine', gain: 0.18, glideTo: 1480, attack: 0.004 });
      tone(2240, t, 0.12, { type: 'sine', gain: 0.11, attack: 0.003 });
      noiseBurst(t, 0.075, { filter: 'highpass', freq: 3200, q: 1.5, gain: 0.22, attack: 0.003 });
      break;
    case 'power_activate':
      shimmer(392, t, 0.42, 0.24); // G4
      shimmer(587.33, t + 0.07, 0.44, 0.22); // D5
      shimmer(783.99, t + 0.14, 0.52, 0.22); // G5
      noiseBurst(t, 0.26, { filter: 'bandpass', freq: 650, freqEnd: 2800, q: 1.6, gain: 0.14, attack: 0.03 });
      break;
    case 'burn_tick':
      noiseBurst(t, 0.08, { filter: 'bandpass', freq: 2900, freqEnd: 1600, q: 2.6, gain: 0.22, attack: 0.004 });
      noiseBurst(t + 0.055, 0.095, { filter: 'bandpass', freq: 2200, freqEnd: 950, q: 2.2, gain: 0.19, attack: 0.005 });
      tone(290, t, 0.12, { type: 'triangle', gain: 0.16, glideTo: 140, attack: 0.005 });
      break;
    case 'debuff_cast':
      tone(520, t, 0.2, { type: 'sine', gain: 0.2, glideTo: 240, attack: 0.01 });
      tone(380, t + 0.04, 0.18, { type: 'triangle', gain: 0.14, glideTo: 195, attack: 0.01 });
      break;
    case 'enemy_collapse':
      tone(160, t, 0.42, { type: 'sine', gain: 0.44, glideTo: 36, attack: 0.006 });
      noiseBurst(t, 0.3, { filter: 'lowpass', freq: 1400, freqEnd: 180, q: 1.1, gain: 0.34, attack: 0.005 });
      shimmer(659.25, t + 0.08, 0.36, 0.18);
      shimmer(987.77, t + 0.16, 0.46, 0.16);
      break;
    case 'hull_hit':
      tone(145, t, 0.26, { type: 'sawtooth', gain: 0.26, glideTo: 44, attack: 0.005 });
      tone(110, t, 0.3, { type: 'sine', gain: 0.38, glideTo: 38, attack: 0.005 });
      noiseBurst(t, 0.17, { filter: 'lowpass', freq: 720, freqEnd: 160, q: 1.2, gain: 0.34, attack: 0.004 });
      break;
    case 'turn_banner':
      tone(440, t, 0.16, { type: 'sine', gain: 0.14, attack: 0.01 });
      shimmer(659.25, t + 0.075, 0.26, 0.16);
      break;
  }
}

export function haptic(ms = 40): void {
  if (typeof navigator !== 'undefined') navigator.vibrate?.(ms);
}
