import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';

/*
 * Online saving. localStorage stays the copy the game plays from; this mirrors it to
 * /api/progress and only reads back when this browser has lost or fallen behind its save.
 */

export const SYNC_META_KEY = 'addysky.sync.v1';
const SAVE_DELAY_MS = 4_000;
const RETRY_MIN_MS = 15_000;
const RETRY_MAX_MS = 10 * 60_000;
/** Coming back to the app after this long checks for progress made on another device. */
const RECHECK_MS = 60_000;
/** Browsers reject keepalive requests over 64 KB. */
const KEEPALIVE_LIMIT = 60_000;

export interface SyncMeta {
  /** Server revision this browser last saw; null when nothing is saved online yet. */
  revision: number | null;
  /** Fingerprint of the save at that revision. A different local fingerprint means unsaved changes. */
  hash: number | null;
  savedAt: number | null;
  /** The player deleted their online copy, so stay local until they turn saving back on. */
  off: boolean;
  /** The player has a passkey, so other devices may share this save. */
  protected: boolean;
  /** A reset or restored backup should replace the online copy, even if another device changed it. */
  replace: boolean;
}

export type SyncStatus = 'checking' | 'empty' | 'saving' | 'saved' | 'local' | 'off';

export interface SyncDeps {
  read: () => ProgressSave;
  apply: (save: ProgressSave) => void;
  /** Changes whenever the stored progress does. */
  fingerprint: () => number;
  readMeta: () => SyncMeta;
  writeMeta: (meta: SyncMeta) => void;
  fetch: typeof fetch;
  /** Runs one job at a time across every open tab. */
  lock: <T>(job: () => Promise<T>) => Promise<T>;
  onStatus: (status: SyncStatus, meta: SyncMeta) => void;
}

export const EMPTY_META: SyncMeta = { revision: null, hash: null, savedAt: null, off: false, protected: false, replace: false };

export function parseMeta(raw: string | null): SyncMeta {
  try {
    const p = JSON.parse(raw ?? 'null') as Partial<SyncMeta> | null;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    return {
      revision: num(p?.revision),
      hash: num(p?.hash),
      savedAt: num(p?.savedAt),
      off: p?.off === true,
      protected: p?.protected === true,
      replace: p?.replace === true,
    };
  } catch {
    return EMPTY_META;
  }
}

interface Remote {
  save: ProgressSave;
  revision: number;
  protected: boolean;
  /** The last revision that was a deliberate reset or restored backup. */
  replacedAt: number | null;
}

class SyncError extends Error {
  constructor(readonly permanent = false) {
    super('Online saving is unavailable');
  }
}

export function createProgressSync(deps: SyncDeps) {
  let checked = false;
  let checkedAt = 0;
  let stopped = false;
  let gaveUp = false;
  let retryMs = RETRY_MIN_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let retrying = false;
  /** Saving was just turned back on, so an ID left over from a deleted save isn't a reason to stop. */
  let startingOver = false;

  const status = (s: SyncStatus) => !stopped && deps.onStatus(s, deps.readMeta());

  const request = async (method: string, body?: string, closing = false): Promise<Response> => {
    const res = await deps.fetch('/api/progress', {
      method,
      body,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: closing && (body?.length ?? 0) < KEEPALIVE_LIMIT,
      signal: AbortSignal.timeout?.(15_000), // Missing before Safari 16.
    });
    if (res.status === 501) throw new SyncError(true);
    return res;
  };

  const parseRemote = (body: { save?: unknown; revision?: unknown; protected?: unknown; replacedAt?: unknown }): Remote | null => {
    if (body.save == null) return null;
    const save = normalizeSave(body.save);
    if (!save || typeof body.revision !== 'number') throw new SyncError();
    return { save, revision: body.revision, protected: body.protected === true, replacedAt: typeof body.replacedAt === 'number' ? body.replacedAt : null };
  };

  const reconcile = (remote: Remote | null) => {
    const meta = deps.readMeta();
    if (!remote) {
      deps.writeMeta({ ...EMPTY_META, off: meta.off });
      return;
    }
    if (remote.revision === meta.revision) {
      if (remote.protected !== meta.protected) deps.writeMeta({ ...meta, protected: remote.protected });
      return;
    }
    if (meta.replace) {
      deps.writeMeta({ ...meta, revision: remote.revision, hash: null, protected: remote.protected });
      return;
    }
    const local = deps.read();
    // Another device reset or restored since this one last synced: merging would undo that.
    const replaced = meta.revision !== null && remote.replacedAt !== null && remote.replacedAt > meta.revision;
    const unchanged = replaced || (meta.hash !== null ? deps.fingerprint() === meta.hash : !hasProgress(local));
    deps.apply(unchanged ? remote.save : mergeSaves(local, remote.save));
    deps.writeMeta({
      ...meta,
      revision: remote.revision,
      hash: unchanged ? deps.fingerprint() : null,
      savedAt: Date.now(),
      protected: remote.protected,
    });
  };

  /** The player deleted their online data from another device. Keep this copy, but don't upload it. */
  const deletedElsewhere = () => {
    checked = false;
    if (!startingOver) deps.writeMeta({ ...EMPTY_META, off: true });
    startingOver = false;
  };

  const check = async () => {
    const res = await request('GET');
    if (res.status === 410) return deletedElsewhere();
    if (!res.ok) throw new SyncError();
    const remote = parseRemote(await res.json());
    if (stopped) return;
    reconcile(remote);
    startingOver = false;
    checked = true;
    checkedAt = Date.now();
  };

  const run = async (closing: boolean) => {
    // Each pass either finishes or resolves one conflict, so a few passes are plenty.
    for (let pass = 0; pass < 4; pass++) {
      if (stopped) return;
      if (deps.readMeta().off) return status('off');
      if (!checked) await check();
      if (stopped) return;
      if (deps.readMeta().off) return status('off');
      if (!checked) continue;

      const meta = deps.readMeta();
      const local = deps.read();
      const hash = deps.fingerprint();
      if (hash === meta.hash) {
        if (meta.replace) deps.writeMeta({ ...meta, replace: false });
        return status('saved');
      }
      if (meta.revision === null && !hasProgress(local)) return status('empty');

      status('saving');
      const res = await request('PUT', JSON.stringify({ save: local, baseRevision: meta.revision, replace: meta.replace }), closing);
      if (res.status === 409) {
        const remote = parseRemote(await res.json());
        if (stopped) return;
        reconcile(remote);
      } else if (res.status === 410) {
        deletedElsewhere();
      } else if (res.status === 428) {
        checked = false; // The cookie is gone: ask for a new one, then save again.
      } else if (res.ok) {
        const { revision } = (await res.json()) as { revision: number };
        const changedSince = deps.fingerprint() !== hash;
        // A reset made during the upload still has to replace the online copy.
        deps.writeMeta({ ...meta, revision, hash, savedAt: Date.now(), replace: changedSince && deps.readMeta().replace });
        if (changedSince) schedule(SAVE_DELAY_MS);
        return status('saved');
      } else {
        throw new SyncError(res.status === 400 || res.status === 413);
      }
    }
    throw new SyncError();
  };

  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    retrying = false;
  };

  const schedule = (ms: number) => {
    if (stopped || timer) return;
    timer = setTimeout(() => void sync(), ms);
  };

  const sync = async (closing = false): Promise<void> => {
    if (stopped || gaveUp) return;
    clearTimer();
    try {
      await deps.lock(() => run(closing));
      retryMs = RETRY_MIN_MS;
    } catch (e) {
      status('local');
      if (e instanceof SyncError && e.permanent) {
        gaveUp = true; // Until the next visit.
        return;
      }
      clearTimer();
      schedule(retryMs);
      retrying = true;
      retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
    }
  };

  return {
    sync,
    /** Progress changed: save soon, grouping quick changes together. */
    changed: () => schedule(SAVE_DELAY_MS),
    /** The player came back to the app. */
    resumed: () => {
      if (!checked || Date.now() - checkedAt < RECHECK_MS) return;
      checked = false;
      void sync();
    },
    /** Call when the player resets or restores a backup, so a merge can't undo it. */
    replaceOnline: () => {
      const meta = deps.readMeta();
      if (!meta.off) deps.writeMeta({ ...meta, replace: true });
    },
    setProtected: (on: boolean) => {
      deps.writeMeta({ ...deps.readMeta(), protected: on });
      status(deps.readMeta().off ? 'off' : 'saved');
    },
    /**
     * Switches to the save a passkey unlocked. `verify` runs with other saving paused, because it
     * changes which online save this browser writes to.
     */
    signIn: async (verify: () => Promise<unknown>): Promise<void> => {
      await deps.lock(async () => {
        // If this is interrupted after the server switches saves, the next visit must merge rather
        // than trust a revision number that belonged to the old save.
        const { off, protected: isProtected } = deps.readMeta();
        deps.writeMeta({ ...EMPTY_META, off, protected: isProtected });
        checked = false;
        const remote = parseRemote((await verify()) as Parameters<typeof parseRemote>[0]);
        if (!remote) throw new SyncError();
        const local = deps.read();
        const { profile } = remote.save.state;
        const merged = mergeSaves(local, remote.save);
        // They are signing in as this player, so that profile wins over one made here.
        deps.apply(profile ? { ...merged, state: { ...merged.state, profile } } : merged);
        deps.writeMeta({ ...EMPTY_META, revision: remote.revision, savedAt: Date.now(), protected: true });
        checked = true;
        checkedAt = Date.now();
        gaveUp = false;
      }).catch((e) => {
        void sync(); // Still unsure which save this browser uses, so check.
        throw e;
      });
      await sync();
    },
    /** The connection came back, so don't wait out a long retry. */
    online: () => {
      if (retrying) void sync();
    },
    /** Deletes the online copy and turns saving off. Progress on this device is kept. */
    deleteOnline: (): Promise<boolean> =>
      deps.lock(async () => {
        try {
          const res = await request('DELETE');
          if (!res.ok) return false;
        } catch {
          return false;
        }
        clearTimer();
        checked = false;
        deps.writeMeta({ ...EMPTY_META, off: true });
        status('off');
        return true;
      }),
    turnOn: () => {
      deps.writeMeta(EMPTY_META);
      checked = false;
      startingOver = true;
      gaveUp = false;
      status('checking');
      return sync();
    },
    stop: () => {
      stopped = true;
      clearTimer();
    },
  };
}

/**
 * Runs an automatic change, such as the new-day rollover, without it counting as play. Otherwise an
 * idle device would look as if it had unsaved progress, and merge over what another device did.
 */
export function withoutCountingAsPlay(
  deps: Pick<SyncDeps, 'fingerprint' | 'readMeta' | 'writeMeta'>,
  change: () => void,
): void {
  const before = deps.fingerprint();
  change();
  const after = deps.fingerprint();
  const meta = deps.readMeta();
  if (after !== before && meta.hash === before) deps.writeMeta({ ...meta, hash: after });
}
