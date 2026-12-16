import { describe, expect, it, vi } from 'vitest';
import { play, setSoundEnabled, type Cue } from '../audio';

const ALL_CUES: Cue[] = [
  'tap',
  'correct',
  'wrong',
  'chime',
  'gem',
  'streak',
  'toggle',
  'whoosh',
  'card_draw',
  'card_lock',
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

describe('Synthesised Web Audio cues', () => {
  it('safely no-ops in non-browser SSR environments', () => {
    setSoundEnabled(true);
    for (const cue of ALL_CUES) {
      expect(() => play(cue)).not.toThrow();
    }
  });

  it('synthesizes every UI and Starspire combat cue cleanly through Web Audio', () => {
    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    const mockParam = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    });

    class MockAudioContext {
      state = 'running';
      currentTime = 1.0;
      sampleRate = 22050;
      destination = {};
      resume = vi.fn();
      createGain = vi.fn(() => ({ gain: mockParam(), connect: vi.fn() }));
      createOscillator = vi.fn(() => ({
        type: 'sine',
        frequency: mockParam(),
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

    vi.stubGlobal('window', { AudioContext: MockAudioContext });
    try {
      setSoundEnabled(true);
      for (const cue of ALL_CUES) {
        expect(() => play(cue)).not.toThrow();
      }
      expect(startSpy.mock.calls.length).toBeGreaterThanOrEqual(ALL_CUES.length);
      expect(stopSpy.mock.calls.length).toBe(startSpy.mock.calls.length);

      const callsBeforeMute = startSpy.mock.calls.length;
      setSoundEnabled(false);
      play('plasma_hit');
      play('enemy_collapse');
      expect(startSpy.mock.calls.length).toBe(callsBeforeMute);
      setSoundEnabled(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
