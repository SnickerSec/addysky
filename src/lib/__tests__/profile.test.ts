import { describe, expect, it } from 'vitest';
import { MAX_NICKNAME, cleanNickname, randomNickname, sanitizeProfile } from '@/lib/profile';
import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';
import { createInitialState, exportStateJson, importStateJson, type RetentionState } from '@/lib/retentionStore';

const save = (patch: Partial<RetentionState> = {}): ProgressSave => ({
  state: { ...createInitialState(), ...patch },
  spire: { career: { runsPlayed: 0, wins: 0, bestFloor: 0 }, activeRun: null },
});
const fox = { nickname: 'Comet Fox', icon: 'moon' as const };

describe('profile', () => {
  it('suggests nicknames that always fit', () => {
    for (let i = 0; i < 1; i += 1 / 64) {
      const name = randomNickname(() => i);
      expect(cleanNickname(name)).toBe(name);
    }
  });

  it('tidies typed nicknames', () => {
    expect(cleanNickname('  Nova \n  Owl ')).toBe('Nova Owl');
    expect(cleanNickname('a‮b\u0000c')).toBe('abc');
    expect(cleanNickname(' ​ ')).toBe('');
    expect(Array.from(cleanNickname('🚀'.repeat(50)))).toHaveLength(MAX_NICKNAME);
  });

  it('drops damaged profiles and replaces unknown icons', () => {
    for (const bad of [undefined, null, 'x', {}, { nickname: 5 }, { nickname: ' ' }]) expect(sanitizeProfile(bad)).toBeNull();
    expect(sanitizeProfile({ nickname: 'Al', icon: 'nope', email: 'x' })).toEqual({ nickname: 'Al', icon: 'rocket' });
  });

  it('survives online saving and backups, and older saves load without one', () => {
    const s = save({ xp: 10, profile: fox });
    expect(normalizeSave(JSON.parse(JSON.stringify(s)))?.state.profile).toEqual(fox);
    const restored = importStateJson(exportStateJson(s.state));
    expect(restored.ok && restored.state.profile).toEqual(fox);
    const { profile: _unused, ...old } = createInitialState();
    expect(normalizeSave({ ...s, state: old })?.state.profile).toBeNull();
  });

  it('is kept when saves merge, whichever side is ahead', () => {
    expect(hasProgress(save({ profile: fox }))).toBe(true);
    expect(mergeSaves(save({ profile: fox }), save({ xp: 500 })).state).toMatchObject({ xp: 500, profile: fox });
    expect(mergeSaves(save({ xp: 500 }), save({ xp: 5, profile: fox })).state).toMatchObject({ xp: 500, profile: fox });
  });
});
