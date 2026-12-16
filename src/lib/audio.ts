/**
 * Synthesised UI audio with the Web Audio API — zero audio files.
 * iOS Safari only lets audio start inside a user gesture, so `installAudioUnlock` listens for the
 * first pointerdown/touchstart, resumes the context and plays a silent buffer.
 */
type Cue = 'tap' | 'correct' | 'wrong' | 'chime' | 'gem' | 'streak' | 'toggle' | 'whoosh';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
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
  osc.frequency.setValueAtTime(freq, start);
  if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(opts.glideTo, start + dur);
  const peak = opts.gain ?? 0.5;
  const attack = opts.attack ?? 0.012;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(master!);
  osc.start(start);
  osc.stop(start + dur + 0.05);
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
  }
}

export function haptic(ms = 40): void {
  if (typeof navigator !== 'undefined') navigator.vibrate?.(ms);
}
