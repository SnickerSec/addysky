import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';
import { EMPTY_META, createProgressSync, parseMeta, type SyncMeta, type SyncStatus } from '@/lib/progressSync';
import { createInitialState, dateKey, shiftKey, type RetentionState } from '@/lib/retentionStore';
import { passkeyName } from '@/lib/passkeyClient';
import { createRateLimiter } from '@/lib/server/rateLimit';

const NO_CAREER = { runsPlayed: 0, wins: 0, bestFloor: 0 };
const today = dateKey();

function save(patch: Partial<RetentionState> = {}, spire: Partial<ProgressSave['spire']> = {}): ProgressSave {
  return { state: { ...createInitialState(), ...patch }, spire: { career: NO_CAREER, activeRun: null, ...spire } };
}
const played = (xp: number, patch: Partial<RetentionState> = {}) => save({ isFirstVisit: false, xp, ...patch });

/** A stand-in for /api/progress with the same rules. */
function fakeServer() {
  const s = {
    cookie: false,
    row: null as null | { save: ProgressSave; revision: number },
    down: false,
    status: 0,
    puts: 0,
    fetch: (async (_url: unknown, init: RequestInit = {}) => {
      if (s.down) throw new TypeError('Failed to fetch');
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
      if (s.status) return json({}, s.status);
      if (init.method === 'GET') {
        if (!s.cookie) s.row = null;
        s.cookie = true;
        return json({ save: s.row?.save ?? null, revision: s.row?.revision ?? null });
      }
      if (init.method === 'DELETE') {
        s.cookie = false;
        s.row = null;
        return json({ deleted: true });
      }
      s.puts++;
      if (!s.cookie) return json({}, 428);
      const body = JSON.parse(init.body as string);
      if (s.row && s.row.revision !== body.baseRevision) return json(s.row, 409);
      s.row = { save: body.save, revision: (s.row?.revision ?? 0) + 1 };
      return json({ revision: s.row.revision });
    }) as typeof fetch,
  };
  return s;
}

function browser(server: ReturnType<typeof fakeServer>, local: ProgressSave, meta: SyncMeta = EMPTY_META) {
  const b = {
    local,
    meta,
    status: null as SyncStatus | null,
    sync: null as unknown as ReturnType<typeof createProgressSync>,
  };
  b.sync = createProgressSync({
    read: () => b.local,
    apply: (s) => void (b.local = s),
    readMeta: () => b.meta,
    writeMeta: (m) => void (b.meta = m),
    fetch: server.fetch,
    lock: (job) => job(),
    onStatus: (s) => void (b.status = s),
  });
  return b;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('online saving', () => {
  it("uploads an existing player's progress on their first visit", async () => {
    const server = fakeServer();
    const b = browser(server, played(120));
    await b.sync.sync();
    expect(server.row?.save.state.xp).toBe(120);
    expect(b.status).toBe('saved');
  });

  it('stores nothing for a new visitor who has not played', async () => {
    const server = fakeServer();
    const b = browser(server, save());
    await b.sync.sync();
    expect(server.puts).toBe(0);
    expect(b.status).toBe('empty');
  });

  it('restores progress when the browser lost its storage', async () => {
    const server = fakeServer();
    await browser(server, played(300)).sync.sync();
    const wiped = browser(server, save());
    await wiped.sync.sync();
    expect(wiped.local.state.xp).toBe(300);
    expect(server.row?.save.state.xp).toBe(300);
    expect(server.puts).toBe(1);
  });

  it('merges when the player got going again before the save came back', async () => {
    const server = fakeServer();
    await browser(server, played(300, { completedNodeIds: ['a'] })).sync.sync();
    const b = browser(server, played(25, { completedNodeIds: ['b'] }));
    await b.sync.sync();
    expect(b.local.state.xp).toBe(300);
    expect(server.row?.save.state.completedNodeIds.sort()).toEqual(['a', 'b']);
  });

  it('groups quick changes into one upload and skips unchanged saves', async () => {
    const server = fakeServer();
    const b = browser(server, played(10));
    await b.sync.sync();
    for (const xp of [20, 30, 40]) {
      b.local = played(xp);
      b.sync.changed();
    }
    await vi.advanceTimersByTimeAsync(5_000);
    expect(server.puts).toBe(2);
    expect(server.row?.save.state.xp).toBe(40);
    b.sync.changed();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(server.puts).toBe(2);
  });

  it('lets a deliberate reset replace the online copy', async () => {
    const server = fakeServer();
    const b = browser(server, played(500));
    await b.sync.sync();
    b.local = save();
    await b.sync.sync();
    expect(server.row?.save.state.xp).toBe(0);
    const next = browser(server, b.local, b.meta);
    await next.sync.sync();
    expect(next.local.state.xp).toBe(0);
  });

  it('keeps playing offline and catches up later', async () => {
    const server = fakeServer();
    server.down = true;
    const b = browser(server, played(50));
    await b.sync.sync();
    expect(b.status).toBe('local');
    expect(b.local.state.xp).toBe(50);
    server.down = false;
    b.sync.online();
    await vi.advanceTimersByTimeAsync(0);
    expect(server.row?.save.state.xp).toBe(50);
  });

  it('retries by itself after a server error', async () => {
    const server = fakeServer();
    server.status = 503;
    const b = browser(server, played(50));
    await b.sync.sync();
    server.status = 0;
    await vi.advanceTimersByTimeAsync(16_000);
    expect(b.status).toBe('saved');
  });

  it('stops asking when the site has no database', async () => {
    const server = fakeServer();
    server.status = 501;
    const b = browser(server, played(50));
    await b.sync.sync();
    expect(b.status).toBe('local');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('saves again under a new ID when only the cookie was cleared', async () => {
    const server = fakeServer();
    const b = browser(server, played(70));
    await b.sync.sync();
    server.cookie = false;
    b.local = played(80);
    await b.sync.sync();
    expect(server.row?.save.state.xp).toBe(80);
    expect(b.status).toBe('saved');
  });

  it('deletes the online copy without uploading it again', async () => {
    const server = fakeServer();
    const b = browser(server, played(90));
    await b.sync.sync();
    expect(await b.sync.deleteOnline()).toBe(true);
    b.local = played(95);
    b.sync.changed();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.row).toBeNull();
    expect(server.cookie).toBe(false);
    expect(b.status).toBe('off');
    expect(b.local.state.xp).toBe(95);

    await b.sync.turnOn();
    expect(server.row).toMatchObject({ save: { state: { xp: 95 } } });
  });

  it('reports a failed delete and leaves saving on', async () => {
    const server = fakeServer();
    const b = browser(server, played(90));
    await b.sync.sync();
    server.down = true;
    expect(await b.sync.deleteOnline()).toBe(false);
    expect(b.meta.off).toBe(false);
  });
});

describe('two devices sharing a save', () => {
  async function pair(xp: number) {
    const server = fakeServer();
    const a = browser(server, played(xp));
    await a.sync.sync();
    const b = browser(server, save());
    await b.sync.sync();
    return { server, a, b };
  }

  it('picks up progress from the other device when the player comes back', async () => {
    const { a, b } = await pair(100);
    b.local = played(150);
    await b.sync.sync();
    a.sync.resumed();
    await vi.advanceTimersByTimeAsync(0);
    expect(a.local.state.xp).toBe(100); // Checked moments ago.
    await vi.advanceTimersByTimeAsync(61_000);
    a.sync.resumed();
    await vi.advanceTimersByTimeAsync(0);
    expect(a.local.state.xp).toBe(150);
  });

  it('combines progress made on both', async () => {
    const { server, a, b } = await pair(100);
    b.local = played(150, { completedNodeIds: ['b'] });
    await b.sync.sync();
    a.local = played(120, { completedNodeIds: ['a'] });
    await a.sync.sync();
    expect(server.row?.save.state.xp).toBe(150);
    expect(server.row?.save.state.completedNodeIds.sort()).toEqual(['a', 'b']);
  });

  it('does not let a merge undo a reset', async () => {
    const { server, a, b } = await pair(100);
    b.local = played(150);
    await b.sync.sync();
    a.sync.replaceOnline();
    a.local = save();
    await a.sync.sync();
    expect(a.local.state.xp).toBe(0);
    expect(server.row?.save.state.xp).toBe(0);
    expect(a.meta.replace).toBe(false);
    const reopened = browser(server, b.local, b.meta);
    await reopened.sync.sync();
    expect(reopened.local.state.xp).toBe(0);
  });

  it('stays local when the save was deleted from the other device', async () => {
    const { server, a } = await pair(100);
    server.status = 410;
    a.local = played(130);
    await a.sync.sync();
    server.status = 0;
    server.row = null;
    a.sync.changed();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(a.status).toBe('off');
    expect(a.local.state.xp).toBe(130);
    expect(server.row).toBeNull();
  });
});

describe('signing in with a passkey', () => {
  const remote = (s: ProgressSave) => ({ save: s, revision: 7, protected: true });

  it('brings the save to a new device and keeps the signed-in profile', async () => {
    const server = fakeServer();
    const mine = played(400, { profile: { nickname: 'Comet Fox', icon: 'moon' } });
    server.cookie = true;
    server.row = { save: mine, revision: 7 };
    const b = browser(server, played(20, { completedNodeIds: ['b'], profile: { nickname: 'Other', icon: 'sun' } }));
    await b.sync.signIn(async () => remote(mine));
    expect(b.local.state).toMatchObject({ xp: 400, completedNodeIds: ['b'], profile: { nickname: 'Comet Fox' } });
    expect(b.meta.protected).toBe(true);
    expect(server.row?.save.state.completedNodeIds).toEqual(['b']);
    expect(b.status).toBe('saved');
  });

  it('turns online saving back on, and changes nothing if it fails', async () => {
    const server = fakeServer();
    server.cookie = true;
    server.row = { save: played(400), revision: 7 };
    const b = browser(server, played(20), { ...EMPTY_META, off: true });
    await expect(b.sync.signIn(async () => Promise.reject(new Error('no')))).rejects.toThrow('no');
    expect(b.local.state.xp).toBe(20);
    expect(b.meta.off).toBe(true);
    await b.sync.signIn(async () => remote(played(400)));
    expect(b.meta.off).toBe(false);
    expect(b.local.state.xp).toBe(400);
  });
});

it('names passkeys the way each device does', () => {
  expect(passkeyName('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5)).toBe('Face ID');
  expect(passkeyName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('Face ID');
  expect(passkeyName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('Touch ID');
  expect(passkeyName('Mozilla/5.0 (Linux; Android 16)', 5)).toBe('screen lock');
  expect(passkeyName('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe('a passkey');
});

describe('mergeSaves', () => {
  it('never lets a blank save win', () => {
    expect(mergeSaves(save(), played(5)).state.xp).toBe(5);
    expect(mergeSaves(played(5), save()).state.xp).toBe(5);
  });

  it('keeps the longer streak going when the player practised today', () => {
    const remote = played(400, { streakCount: 12, bestStreak: 12, lastActiveDate: shiftKey(today, -1) });
    const local = played(25, { streakCount: 1, bestStreak: 1, lastActiveDate: today });
    expect(mergeSaves(local, remote).state).toMatchObject({ streakCount: 13, bestStreak: 13, lastActiveDate: today });
  });

  it('takes gems from the save that is ahead', () => {
    expect(mergeSaves(played(10, { gems: 40 }), played(400, { gems: 3 })).state.gems).toBe(3);
  });

  it('combines solved levels and Starspire records', () => {
    const a = save({ xp: 9, completedModes: { x: ['class'] } }, { career: { runsPlayed: 2, wins: 0, bestFloor: 6, seenCardIds: ['c1'] } });
    const b = save({ xp: 5, completedModes: { x: ['intuition'] } }, {
      career: { runsPlayed: 1, wins: 1, bestFloor: 3, maxAscensionUnlocked: 2, dailyWins: 1, lastDailyCompletedDate: today, seenCardIds: ['c2'] },
    });
    const m = mergeSaves(a, b);
    expect(m.state.completedModes.x).toEqual(['class', 'intuition']);
    expect(m.spire.career).toEqual({
      runsPlayed: 2,
      wins: 1,
      bestFloor: 6,
      maxAscensionUnlocked: 2,
      dailyWins: 1,
      lastDailyCompletedDate: today,
      seenCardIds: ['c1', 'c2'],
      seenRelicIds: [],
    });
  });
});

describe('normalizeSave', () => {
  it('rejects things that are not saves', () => {
    for (const bad of [null, 'x', [], {}, { state: null }, { state: { xp: 1 } }, { state: { xp: 'a', completedNodeIds: [] } }]) {
      expect(normalizeSave(bad)).toBeNull();
    }
    expect(normalizeSave({ state: { xp: 1, completedNodeIds: [], dailyQuests: [null] } })).toBeNull();
  });

  it('drops unknown fields and survives a round trip', () => {
    const s = played(42, { completedNodeIds: ['a'], completedModes: { a: ['class'] } });
    const out = normalizeSave({ state: { ...s.state, email: 'x' }, spire: s.spire, extra: 1 });
    expect(out).toEqual(s);
    expect(hasProgress(out!)).toBe(true);
  });
});

it('parseMeta tolerates missing or damaged data', () => {
  expect(parseMeta(null)).toEqual(EMPTY_META);
  expect(parseMeta('{oops')).toEqual(EMPTY_META);
  expect(parseMeta('{"revision":"3","off":true}')).toEqual({ ...EMPTY_META, off: true });
});

it('rate limiter resets each window', () => {
  const allow = createRateLimiter(2, 1_000);
  expect([allow('a', 5_000), allow('a', 5_001), allow('a', 5_002), allow('b', 5_003)]).toEqual([true, true, false, true]);
  expect(allow('a', 6_001)).toBe(true);
});
