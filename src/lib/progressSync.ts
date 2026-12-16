import { hashString } from '@/lib/retentionStore';
import { hasProgress, mergeSaves, normalizeSave, type ProgressSave } from '@/lib/progressSave';

/*
 * Online saving. localStorage stays the copy the game plays from; this mirrors it to
 * /api/progress and only reads back when this browser has lost or fallen behind its save.
 */

export const SYNC_META_KEY = 'addysky.sync.v1';
const SAVE_DELAY_MS = 4_000;
const RETRY_MIN_MS = 15_000;
const RETRY_MAX_MS = 10 * 60_000;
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
}

export type SyncStatus = 'checking' | 'empty' | 'saving' | 'saved' | 'local' | 'off';

export interface SyncDeps {
  read: () => ProgressSave;
  apply: (save: ProgressSave) => void;
  readMeta: () => SyncMeta;
  writeMeta: (meta: SyncMeta) => void;
  fetch: typeof fetch;
  /** Runs one job at a time across every open tab. */
  lock: <T>(job: () => Promise<T>) => Promise<T>;
  onStatus: (status: SyncStatus, savedAt: number | null) => void;
}

export const EMPTY_META: SyncMeta = { revision: null, hash: null, savedAt: null, off: false };

export function parseMeta(raw: string | null): SyncMeta {
  try {
    const p = JSON.parse(raw ?? 'null') as Partial<SyncMeta> | null;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    return { revision: num(p?.revision), hash: num(p?.hash), savedAt: num(p?.savedAt), off: p?.off === true };
  } catch {
    return EMPTY_META;
  }
}

const fingerprint = (save: ProgressSave) => hashString(JSON.stringify(save));

interface Remote {
  save: ProgressSave;
  revision: number;
}

class SyncError extends Error {
  constructor(readonly permanent = false) {
    super('Online saving is unavailable');
  }
}

export function createProgressSync(deps: SyncDeps) {
  let checked = false;
  let stopped = false;
  let gaveUp = false;
  let retryMs = RETRY_MIN_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let retrying = false;

  const status = (s: SyncStatus) => !stopped && deps.onStatus(s, deps.readMeta().savedAt);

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

  const parseRemote = (body: { save?: unknown; revision?: unknown }): Remote | null => {
    if (body.save == null) return null;
    const save = normalizeSave(body.save);
    if (!save || typeof body.revision !== 'number') throw new SyncError();
    return { save, revision: body.revision };
  };

  const reconcile = (remote: Remote | null) => {
    const meta = deps.readMeta();
    if (!remote) {
      deps.writeMeta({ ...EMPTY_META, off: meta.off });
      return;
    }
    if (remote.revision === meta.revision) return;
    const local = deps.read();
    const unchanged = meta.hash !== null ? fingerprint(local) === meta.hash : !hasProgress(local);
    deps.apply(unchanged ? remote.save : mergeSaves(local, remote.save));
    deps.writeMeta({
      ...meta,
      revision: remote.revision,
      hash: unchanged ? fingerprint(deps.read()) : null,
      savedAt: Date.now(),
    });
  };

  const check = async () => {
    const res = await request('GET');
    if (!res.ok) throw new SyncError();
    const remote = parseRemote(await res.json());
    if (stopped) return;
    reconcile(remote);
    checked = true;
  };

  const run = async (closing: boolean) => {
    // Each pass either finishes or resolves one conflict, so a few passes are plenty.
    for (let pass = 0; pass < 4; pass++) {
      if (stopped) return;
      if (deps.readMeta().off) return status('off');
      if (!checked) await check();
      if (stopped) return;

      const meta = deps.readMeta();
      const local = deps.read();
      const hash = fingerprint(local);
      if (hash === meta.hash) return status('saved');
      if (meta.revision === null && !hasProgress(local)) return status('empty');

      status('saving');
      const res = await request('PUT', JSON.stringify({ save: local, baseRevision: meta.revision }), closing);
      if (res.status === 409) {
        const remote = parseRemote(await res.json());
        if (stopped) return;
        reconcile(remote);
      } else if (res.status === 428) {
        checked = false; // The cookie is gone: ask for a new one, then save again.
      } else if (res.ok) {
        const { revision } = (await res.json()) as { revision: number };
        deps.writeMeta({ ...meta, revision, hash, savedAt: Date.now() });
        if (fingerprint(deps.read()) !== hash) schedule(SAVE_DELAY_MS);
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
