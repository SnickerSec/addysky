import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';
import { EMPTY_META, createProgressSync, parseMeta, withoutCountingAsPlay, type SyncMeta, type SyncStatus } from '@/lib/progressSync';
import { createInitialState, dateKey, hashString, rollover, shiftKey, type RetentionState } from '@/lib/retentionStore';
import { passkeyName } from '@/lib/passkeyClient';
import { createNewRun } from '@/lib/spire/engine';
import { isValidRun } from '@/lib/spire/validRun';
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
    row: null as null | { save: ProgressSave; revision: number; replacedAt?: number | null },
    /** Saves the next upload, but the reply never arrives. */
    loseReply: false,
    onPut: null as null | (() => void),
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
        return json({ save: s.row?.save ?? null, revision: s.row?.revision ?? null, replacedAt: s.row?.replacedAt ?? null });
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
      const revision = (s.row?.revision ?? 0) + 1;
      s.row = { save: body.save, revision, replacedAt: body.replace ? revision : s.row?.replacedAt };
      s.onPut?.();
      if (s.loseReply) {
        s.loseReply = false;
        throw new TypeError('Failed to fetch');
      }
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
    fingerprint: () => hashString(JSON.stringify(b.local)),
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

describe('a second device that was left idle', () => {
  const run = (floor: number, patch = {}) => ({ ...createNewRun(7), floor, ...patch });
  const tomorrow = new Date(Date.now() + 86_400_000);

  async function idlePair(start: ProgressSave) {
    const server = fakeServer();
    const phone = browser(server, start);
    await phone.sync.sync();
    const laptop = browser(server, save());
    await laptop.sync.sync();
    return { server, phone, laptop };
  }
  const newDay = (b: ReturnType<typeof browser>) =>
    withoutCountingAsPlay(
      { fingerprint: () => hashString(JSON.stringify(b.local)), readMeta: () => b.meta, writeMeta: (m) => void (b.meta = m) },
      () => void (b.local = { ...b.local, state: rollover(b.local.state, tomorrow) }),
    );

  it.each([
    ['a longer climb', played(500, { gems: 60 }), { activeRun: run(7) }],
    ['a purchase', played(500, { gems: 10, nebulaShields: 2 }), {}],
    ['a new nickname', played(500, { profile: { nickname: 'New Name', icon: 'sun' } }), {}],
  ])('takes %s from the other device after midnight', async (_name, next, spire) => {
    const start = played(500, { gems: 60, profile: { nickname: 'Old Name', icon: 'moon' } });
    const { server, phone, laptop } = await idlePair({ ...start, spire: { career: NO_CAREER, activeRun: run(2) } });
    phone.local = { ...next, spire: { ...phone.local.spire, ...spire } };
    await phone.sync.sync();
    const puts = server.puts;
    newDay(laptop);
    const reopened = browser(server, laptop.local, laptop.meta);
    await reopened.sync.sync();
    expect(reopened.local).toEqual(phone.local);
    expect(server.puts).toBe(puts);
  });

  it('cannot undo a reset, even with unsaved play of its own', async () => {
    const { server, phone, laptop } = await idlePair(played(500));
    phone.sync.replaceOnline();
    phone.local = save();
    await phone.sync.sync();
    laptop.local = played(520);
    await laptop.sync.sync();
    expect(laptop.local.state.xp).toBe(0);
    expect(server.row?.save.state.xp).toBe(0);
  });

  it('keeps the run that got further when a reply was lost', async () => {
    const { server, phone, laptop } = await idlePair(played(500));
    laptop.local = { ...played(500), spire: { career: NO_CAREER, activeRun: run(3) } };
    server.loseReply = true;
    await laptop.sync.sync(true);
    const picked = browser(server, phone.local, phone.meta);
    await picked.sync.sync();
    picked.local = { ...played(500), spire: { career: NO_CAREER, activeRun: run(6) } };
    await picked.sync.sync();
    const reopened = browser(server, laptop.local, laptop.meta);
    await reopened.sync.sync();
    expect(reopened.local.spire.activeRun?.floor).toBe(6);
    expect(server.row?.save.spire.activeRun?.floor).toBe(6);
  });
});

describe('interrupted changes', () => {
  it('still resets when the reset happens during an upload and another device saves first', async () => {
    const server = fakeServer();
    const b = browser(server, played(100));
    await b.sync.sync();
    b.local = played(110);
    server.onPut = () => {
      server.onPut = null;
      b.sync.replaceOnline();
      b.local = save();
    };
    await b.sync.sync();
    server.row = { save: played(150), revision: server.row!.revision + 1 };
    await vi.advanceTimersByTimeAsync(5_000);
    expect(b.local.state.xp).toBe(0);
    expect(server.row?.save.state.xp).toBe(0);
  });

  it('lets a backup restored before the first check win', async () => {
    const server = fakeServer();
    server.cookie = true;
    server.row = { save: played(900), revision: 4 };
    server.down = true;
    const b = browser(server, save());
    await b.sync.sync();
    b.sync.replaceOnline();
    b.local = played(300);
    server.down = false;
    await b.sync.sync();
    expect(server.row?.save.state.xp).toBe(300);
  });

  it('never overwrites the protected save when sign-in is cut off', async () => {
    const server = fakeServer();
    const b = browser(server, played(25));
    await b.sync.sync();
    const revision = b.meta.revision!;
    await b.sync
      .signIn(async () => {
        server.row = { save: played(900), revision }; // The server switched saves, then the page died.
        server.down = true;
        throw new Error('cut off');
      })
      .catch(() => undefined);
    server.down = false;
    const reopened = browser(server, played(30), b.meta);
    await reopened.sync.sync();
    expect(reopened.local.state.xp).toBe(900);
    expect(server.row?.save.state.xp).toBe(900);
  });

  it('turns saving back on when the browser still has the ID of a deleted save', async () => {
    const server = fakeServer();
    const b = browser(server, played(90), { ...EMPTY_META, off: true });
    const real = server.fetch;
    let gone = true;
    const c = createProgressSync({
      read: () => b.local,
      apply: (s) => void (b.local = s),
      fingerprint: () => hashString(JSON.stringify(b.local)),
      readMeta: () => b.meta,
      writeMeta: (m) => void (b.meta = m),
      lock: (job) => job(),
      onStatus: (s) => void (b.status = s),
      fetch: (async (url: string, init: RequestInit) => {
        if (!gone) return real(url, init);
        gone = false;
        return new Response('{}', { status: 410 });
      }) as typeof fetch,
    });
    await c.turnOn();
    expect(b.status).toBe('saved');
    expect(server.row?.save.state.xp).toBe(90);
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

  it('combines the activity calendars, and a day played anywhere is not a shield day', () => {
    const d = (n: number) => shiftKey(today, -n);
    const laptop = played(300, { activeDays: [d(5), d(3)], shieldedDays: [d(2)] });
    const phone = played(200, { activeDays: [d(4), d(2)], shieldedDays: [d(1)] });
    for (const m of [mergeSaves(laptop, phone), mergeSaves(phone, laptop)]) {
      expect(m.state.activeDays).toEqual([d(5), d(4), d(3), d(2)]);
      expect(m.state.shieldedDays).toEqual([d(1)]);
    }
  });

  it('keeps the newer answer to each practice question from either device', () => {
    const laptop = played(300, { practice: { q1: { right: false, at: 100 }, q2: { right: true, at: 50 } } });
    const phone = played(200, { practice: { q1: { right: true, at: 200 }, q3: { right: false, at: 10 } } });
    for (const m of [mergeSaves(laptop, phone), mergeSaves(phone, laptop)]) {
      expect(m.state.practice).toEqual({ q1: { right: true, at: 200 }, q2: { right: true, at: 50 }, q3: { right: false, at: 10 } });
    }
  });

  it('keeps the newer read choice and the latest open from either device', () => {
    const laptop = played(300, {
      readings: {
        a: { openedAt: 100, read: true, readChangedAt: 100 },
        b: { openedAt: 50, read: true, readChangedAt: 50 },
      },
    });
    const phone = played(200, {
      readings: {
        // Opened later on the phone, which didn't know it was ticked: still read.
        a: { openedAt: 300, read: false, readChangedAt: null },
        // Unticked on the phone after it was ticked on the laptop.
        b: { openedAt: 50, read: false, readChangedAt: 80 },
        c: { openedAt: 10, read: false, readChangedAt: null },
      },
    });
    for (const m of [mergeSaves(laptop, phone), mergeSaves(phone, laptop)]) {
      expect(m.state.readings).toEqual({
        a: { openedAt: 300, read: true, readChangedAt: 100 },
        b: { openedAt: 50, read: false, readChangedAt: 80 },
        c: { openedAt: 10, read: false, readChangedAt: null },
      });
    }
    expect(hasProgress(save({ readings: { c: { openedAt: 10, read: false, readChangedAt: null } } }))).toBe(true);
  });

  it('keeps a lab done on either device, and all right if it was on either', () => {
    const laptop = played(300, { labs: { parallax: { doneAt: 100, allRight: true }, craters: { doneAt: 5, allRight: false } } });
    const phone = played(200, { labs: { parallax: { doneAt: 200, allRight: false }, galaxies: { doneAt: 7, allRight: false } } });
    for (const m of [mergeSaves(laptop, phone), mergeSaves(phone, laptop)]) {
      expect(m.state.labs).toEqual({
        parallax: { doneAt: 200, allRight: true },
        craters: { doneAt: 5, allRight: false },
        galaxies: { doneAt: 7, allRight: false },
      });
    }
    expect(hasProgress(save({ labs: { craters: { doneAt: 5, allRight: false } } }))).toBe(true);
  });

  it('keeps the review step with the newer answer', () => {
    const laptop = played(300, { practice: { q1: { right: true, at: 100, step: 2 } } });
    const phone = played(200, { practice: { q1: { right: true, at: 200, step: 3 } } });
    for (const m of [mergeSaves(laptop, phone), mergeSaves(phone, laptop)]) {
      expect(m.state.practice).toEqual({ q1: { right: true, at: 200, step: 3 } });
    }
  });

  it('treats practice answers alone as progress worth keeping', () => {
    expect(hasProgress(save({ practice: { q1: { right: true, at: 1 } } }))).toBe(true);
  });

  it('keeps a live streak from the save with less XP', () => {
    const laptop = played(900, { streakCount: 10, bestStreak: 10, nebulaShields: 0, lastActiveDate: shiftKey(today, -4) });
    const phone = played(850, { streakCount: 14, bestStreak: 14, lastActiveDate: today });
    for (const m of [mergeSaves(laptop, phone), mergeSaves(phone, laptop)]) {
      expect(m.state).toMatchObject({ xp: 900, streakCount: 14, bestStreak: 14, lastActiveDate: today, brokenStreak: null });
    }
  });

  it('keeps a run started on the other device, but not one finished here', () => {
    const run = createNewRun(7);
    const started = save({ xp: 5 }, { activeRun: run });
    expect(mergeSaves(save({ xp: 9 }), started).spire.activeRun).toEqual(run);
    expect(mergeSaves(save({ xp: 9 }, { career: { ...NO_CAREER, runsPlayed: 1 } }), started).spire.activeRun).toBeNull();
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
    expect(normalizeSave({ state: { xp: 1, completedNodeIds: [], dailyQuests: [null] } })?.state.xp).toBe(1);
  });

  it('repairs damaged fields and keeps the rest', () => {
    const out = normalizeSave({
      state: {
        xp: 70,
        completedNodeIds: ['a'],
        lastActiveDate: 5,
        xpBoostExpiresAt: 'soon',
        brokenStreak: { count: 'x' },
        soundEnabled: 'yes',
        notices: [null, { kind: 'streak_broken' }],
        dailyQuests: [{ id: 'daily_sky', label: {}, target: 1, progress: 0, claimed: false, gemReward: 5 }],
      },
      spire: { career: {}, activeRun: { deck: [], map: [], phase: 'combat' } },
    })!;
    expect(out.state).toMatchObject({ xp: 70, lastActiveDate: null, xpBoostExpiresAt: null, brokenStreak: null, soundEnabled: true, notices: [] });
    expect(out.state.dailyQuests.every((q) => typeof q.label === 'string')).toBe(true);
    expect(out.spire.activeRun).toBeNull();
  });

  it('accepts real runs, with or without newer optional fields', () => {
    const run = createNewRun(3);
    expect(isValidRun(JSON.parse(JSON.stringify(run)))).toBe(true);
    const { loadoutId: _l, ascension: _a, unlockedCardIds: _u, ...older } = run;
    expect(isValidRun(older)).toBe(true);
    expect(isValidRun({ ...run, deck: [{ uid: 'x', defId: 'constructor', upgraded: false }] })).toBe(false);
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
