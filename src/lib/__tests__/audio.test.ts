import { describe, expect, it, vi } from 'vitest';
import {
  getAudioContext,
  getSfxVolume,
  play,
  registerMusicDuckHandler,
  setSfxVolume,
  setSoundEnabled,
  unlockAudio,
  type Cue,
} from '../audio';
import { spireMusic, type SpireMusicMood } from '../spireMusic';

const ALL_CUES: Cue[] = [
  'tap',
  'correct',
  'wrong',
  'chime',
  'gem',
  'streak',
  'toggle',
  'whoosh',
  'card_hover',
  'card_pickup',
  'card_cancel',
  'card_draw',
  'card_shuffle',
  'card_lock',
  'card_upgrade',
  'relic_equip',
  'card_purge',
  'boss_enter',
  'victory_fanfare',
  'defeat_sting',
  'plasma_hit',
  'gravity_hit',
  'beam_hit',
  'shield_up',
  'shield_block',
  'power_activate',
  'burn_tick',
  'debuff_cast',
  'enemy_collapse',
  'hull_hit',
  'turn_banner',
];

function createMockAudioEnv() {
  const startSpy = vi.fn();
  const stopSpy = vi.fn();
  const mockParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });

  class MockAudioContext {
    state = 'running';
    currentTime = 1.0;
    sampleRate = 22050;
    destination = {};
    resume = vi.fn();
    createDynamicsCompressor = vi.fn(() => ({
      threshold: mockParam(),
      knee: mockParam(),
      ratio: mockParam(),
      attack: mockParam(),
      release: mockParam(),
      connect: vi.fn(),
    }));
    createGain = vi.fn(() => ({ gain: mockParam(), connect: vi.fn() }));
    createDelay = vi.fn(() => ({ delayTime: mockParam(), connect: vi.fn() }));
    createOscillator = vi.fn(() => ({
      type: 'sine',
      frequency: mockParam(),
      detune: mockParam(),
      connect: vi.fn(),
      start: startSpy,
      stop: stopSpy,
    }));
    createBiquadFilter = vi.fn(() => ({
      type: 'bandpass',
      frequency: mockParam(),
      Q: mockParam(),
      connect: vi.fn(),
    }));
    createBuffer = vi.fn((_channels: number, length: number, sampleRate: number) => ({
      sampleRate,
      getChannelData: () => new Float32Array(length),
    }));
    createBufferSource = vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      start: startSpy,
      stop: stopSpy,
    }));
  }

  return { MockAudioContext, startSpy, stopSpy };
}

describe('Synthesised Web Audio cues & Starspire adaptive soundtrack', () => {
  it('safely no-ops in non-browser SSR environments', () => {
    setSoundEnabled(true);
    for (const cue of ALL_CUES) {
      expect(() => play(cue)).not.toThrow();
    }
    expect(() => {
      spireMusic.setActive(true);
      spireMusic.setMood('combat');
      spireMusic.setActive(false);
    }).not.toThrow();
  });

  it('synthesizes every card-game cue and schedules adaptive Starspire music across all moods', () => {
    vi.useFakeTimers();
    const { MockAudioContext, startSpy, stopSpy } = createMockAudioEnv();
    const duckSpy = vi.fn();
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      AudioContext: MockAudioContext,
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      setInterval: globalThis.setInterval,
      clearInterval: globalThis.clearInterval,
    });
    try {
      setSoundEnabled(true);
      registerMusicDuckHandler(duckSpy);

      for (let i = 0; i < ALL_CUES.length; i++) {
        expect(() => play(ALL_CUES[i], { combo: i % 4 })).not.toThrow();
      }
      expect(startSpy.mock.calls.length).toBeGreaterThanOrEqual(ALL_CUES.length);
      expect(stopSpy.mock.calls.length).toBe(startSpy.mock.calls.length);
      expect(duckSpy).toHaveBeenCalled();

      // Mute gating blocks SFX
      const callsBeforeMute = startSpy.mock.calls.length;
      setSoundEnabled(false);
      play('plasma_hit');
      play('enemy_collapse');
      play('victory_fanfare');
      expect(startSpy.mock.calls.length).toBe(callsBeforeMute);

      // Independent SFX volume clamping & 0% gating
      setSoundEnabled(true);
      setSfxVolume(0);
      expect(getSfxVolume()).toBe(0);
      play('plasma_hit');
      expect(startSpy.mock.calls.length).toBe(callsBeforeMute);
      setSfxVolume(1.5);
      expect(getSfxVolume()).toBe(1);
      setSfxVolume(0.85);
      expect(getSfxVolume()).toBe(0.85);

      // Adaptive soundtrack scheduling across all moods
      unlockAudio();
      const ctx = getAudioContext() as unknown as { currentTime: number };
      const musicSub = vi.fn();
      const unsub = spireMusic.subscribe(musicSub);
      spireMusic.setMusicVolume(0.6);
      expect(spireMusic.getMusicVolume()).toBe(0.6);
      expect(musicSub).toHaveBeenCalled();
      spireMusic.setMusicEnabled(true);
      spireMusic.setActive(true);

      const callsBeforeMusic = startSpy.mock.calls.length;
      const moods: SpireMusicMood[] = ['map', 'combat', 'elite', 'boss', 'reward'];
      for (const mood of moods) {
        spireMusic.setMood(mood);
        expect(spireMusic.getMood()).toBe(mood);
        for (let step = 0; step < 6; step++) {
          ctx.currentTime += 0.25;
          vi.advanceTimersByTime(60);
        }
      }
      expect(startSpy.mock.calls.length - callsBeforeMusic).toBeGreaterThan(25);

      // Setting Music volume to 0% halts scheduling cleanly
      spireMusic.setMusicVolume(0);
      expect(spireMusic.getMusicVolume()).toBe(0);
      const countAtZeroVol = startSpy.mock.calls.length;
      ctx.currentTime += 1.0;
      vi.advanceTimersByTime(250);
      expect(startSpy.mock.calls.length).toBe(countAtZeroVol);

      // Restore volume, then test toggling Starspire music off
      spireMusic.setMusicVolume(0.75);
      spireMusic.setMusicEnabled(false);
      expect(spireMusic.isMusicEnabled()).toBe(false);
      const countAfterStop = startSpy.mock.calls.length;
      ctx.currentTime += 1.0;
      vi.advanceTimersByTime(250);
      expect(startSpy.mock.calls.length).toBe(countAfterStop);

      unsub();
      spireMusic.setMusicEnabled(true);
      spireMusic.setMood('silent');
      spireMusic.setActive(false);
    } finally {
      registerMusicDuckHandler(null);
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
