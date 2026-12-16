import { createHash } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import type { ProgressSave } from '@/lib/progressSave';

export interface StoredProgress {
  save: unknown;
  revision: number;
  /** The player has a passkey, so other devices can reach this save. */
  protected: boolean;
  /** The last revision that was a deliberate reset or restored backup. */
  replacedAt: number | null;
}

export interface StoredPasskey {
  id: string;
  publicKey: Uint8Array<ArrayBuffer>;
  counter: number;
  transports: string[];
}

const g = globalThis as unknown as { addyskyPool?: Pool; addyskySchema?: Promise<unknown> };

export const isConfigured = () => !!process.env.DATABASE_URL;

function pool(): Pool {
  if (!g.addyskyPool) {
    g.addyskyPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 3_000,
      query_timeout: 5_000,
    });
    // Without a listener, a dropped idle connection would crash the server.
    g.addyskyPool.on('error', (e) => console.error('Progress database connection lost:', e.message));
  }
  return g.addyskyPool;
}

/*
 * A save is stored under the hashed ID of the browser that created it. Browsers signed in with a
 * passkey have a row in player_devices pointing at that save. A device row with no player means
 * the save was deleted from another device, so this one must not upload its copy again.
 */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS player_progress (
    id_hash text PRIMARY KEY,
    save jsonb NOT NULL,
    revision integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE player_progress ADD COLUMN IF NOT EXISTS replaced_at integer;
  CREATE TABLE IF NOT EXISTS player_devices (
    id_hash text PRIMARY KEY,
    player text REFERENCES player_progress(id_hash) ON DELETE CASCADE,
    changed_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS player_devices_player ON player_devices(player);
  CREATE TABLE IF NOT EXISTS player_passkeys (
    id text PRIMARY KEY,
    player text NOT NULL REFERENCES player_progress(id_hash) ON DELETE CASCADE,
    public_key bytea NOT NULL,
    counter bigint NOT NULL,
    transports text[] NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS player_passkeys_player ON player_passkeys(player);
  CREATE TABLE IF NOT EXISTS passkey_challenges (
    id_hash text NOT NULL,
    purpose text NOT NULL,
    challenge text NOT NULL,
    expires_at timestamptz NOT NULL,
    PRIMARY KEY (id_hash, purpose)
  );
  -- The cookie lasts a year from the last visit, so without a passkey nobody can reach these any more.
  DELETE FROM player_progress p WHERE last_seen_at < now() - interval '13 months'
    AND NOT EXISTS (SELECT 1 FROM player_passkeys k WHERE k.player = p.id_hash);
  DELETE FROM player_devices WHERE player IS NULL AND changed_at < now() - interval '13 months';
  DELETE FROM passkey_challenges WHERE expires_at < now();`;

async function db(): Promise<Pool> {
  const p = pool();
  g.addyskySchema ??= p.query(SCHEMA).catch((e) => {
    g.addyskySchema = undefined; // Try again on the next request.
    throw e;
  });
  await g.addyskySchema;
  return p;
}

async function transaction<T>(job: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await (await db()).connect();
  let failure: Error | undefined;
  try {
    await c.query('BEGIN');
    const out = await job(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    failure = e as Error;
    await c.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    c.release(failure);
  }
}

/** Only hashes are stored, so reading the database doesn't reveal anyone's cookie. */
const sha256 = (text: string) => createHash('sha256').update(text);
const hashId = (id: string) => sha256(id).digest('hex');

/** Finds which save a browser uses, or null when it was deleted from another device. */
async function findPlayer(q: Pool | PoolClient, id: string): Promise<string | null> {
  const own = hashId(id);
  const { rows } = await q.query<{ player: string | null }>('SELECT player FROM player_devices WHERE id_hash = $1', [own]);
  return rows[0] ? rows[0].player : own;
}

/** Stops creating and deleting the same save at once. Held until the transaction ends. */
const lockPlayer = (c: PoolClient, player: string) => c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [player]);

const READ = `UPDATE player_progress SET last_seen_at = now() WHERE id_hash = $1
  RETURNING save, revision, replaced_at AS "replacedAt", EXISTS (SELECT 1 FROM player_passkeys WHERE player = $1) AS protected`;

export async function readProgress(id: string): Promise<StoredProgress | 'deleted' | null> {
  const p = await db();
  const player = await findPlayer(p, id);
  if (!player) return 'deleted';
  return (await p.query<StoredProgress>(READ, [player])).rows[0] ?? null;
}

export type WriteResult =
  | { kind: 'saved'; revision: number }
  | { kind: 'conflict'; current: StoredProgress }
  | { kind: 'deleted' }
  | { kind: 'limited' };

/** Saves only if the browser had seen the latest revision; otherwise hands back what is stored. */
export async function writeProgress(
  id: string,
  save: ProgressSave,
  baseRevision: number | null,
  replace: boolean,
  mayCreate: () => boolean,
): Promise<WriteResult> {
  const p = await db();
  const player = await findPlayer(p, id);
  if (!player) return { kind: 'deleted' };
  const json = JSON.stringify(save);
  if (baseRevision !== null) {
    const { rows } = await p.query<{ revision: number }>(
      `UPDATE player_progress SET save = $2, revision = revision + 1, last_seen_at = now(),
         replaced_at = CASE WHEN $4 THEN revision + 1 ELSE replaced_at END
       WHERE id_hash = $1 AND revision = $3 RETURNING revision`,
      [player, json, baseRevision, replace],
    );
    if (rows[0]) return { kind: 'saved', revision: rows[0].revision };
  }
  const existing = (await p.query<StoredProgress>(READ, [player])).rows[0];
  if (existing) return { kind: 'conflict', current: existing };
  if (!mayCreate()) return { kind: 'limited' };
  return transaction(async (c): Promise<WriteResult> => {
    await lockPlayer(c, player);
    // The save may have been deleted from another device while this request was running.
    if ((await findPlayer(c, id)) !== player) return { kind: 'deleted' };
    const { rowCount } = await c.query(
      'INSERT INTO player_progress (id_hash, save) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [player, json],
    );
    if (rowCount) return { kind: 'saved', revision: 1 };
    return { kind: 'conflict', current: (await c.query<StoredProgress>(READ, [player])).rows[0] };
  });
}

/** Deletes the save and its passkeys, and stops the player's other devices uploading it again. */
export function deleteProgress(id: string): Promise<void> {
  return transaction(async (c) => {
    const own = hashId(id);
    const player = await findPlayer(c, id);
    if (player) {
      await lockPlayer(c, player);
      await c.query('UPDATE player_devices SET player = NULL, changed_at = now() WHERE player = $1', [player]);
      // Also mark the browser that created the save, and this one: if it never hears back, its next
      // upload must not bring the save back.
      await c.query(
        `INSERT INTO player_devices (id_hash) SELECT unnest($1::text[])
         ON CONFLICT (id_hash) DO UPDATE SET player = NULL, changed_at = now()`,
        [Array.from(new Set([player, own]))],
      );
      await c.query('DELETE FROM player_progress WHERE id_hash = $1', [player]);
    }
  });
}

/* -------------------------------- passkeys -------------------------------- */

export type ChallengePurpose = 'register' | 'sign-in';

export async function saveChallenge(id: string, purpose: ChallengePurpose, challenge: string): Promise<void> {
  const p = await db();
  await p.query('DELETE FROM passkey_challenges WHERE expires_at < now()');
  await p.query(
    `INSERT INTO passkey_challenges VALUES ($1, $2, $3, now() + interval '5 minutes')
     ON CONFLICT (id_hash, purpose) DO UPDATE SET challenge = EXCLUDED.challenge, expires_at = EXCLUDED.expires_at`,
    [hashId(id), purpose, challenge],
  );
}

/** Each challenge works once. */
export async function takeChallenge(id: string, purpose: ChallengePurpose): Promise<string | null> {
  const { rows } = await (await db()).query<{ challenge: string; valid: boolean }>(
    'DELETE FROM passkey_challenges WHERE id_hash = $1 AND purpose = $2 RETURNING challenge, expires_at > now() AS valid',
    [hashId(id), purpose],
  );
  return rows[0]?.valid ? rows[0].challenge : null;
}

/** What a new passkey needs to know about the player. Null when nothing is saved online yet. */
export async function passkeyOwner(
  id: string,
): Promise<{ userId: Uint8Array<ArrayBuffer>; nickname: string | null; passkeys: Array<{ id: string; transports: string[] }> } | null> {
  const p = await db();
  const player = await findPlayer(p, id);
  if (!player) return null;
  const { rows } = await p.query<{ nickname: string | null }>(
    `SELECT save->'state'->'profile'->>'nickname' AS nickname FROM player_progress WHERE id_hash = $1`,
    [player],
  );
  if (!rows[0]) return null;
  const keys = await p.query<{ id: string; transports: string[] }>(
    'SELECT id, transports FROM player_passkeys WHERE player = $1',
    [player],
  );
  return { userId: new Uint8Array(sha256(`passkey:${player}`).digest()), nickname: rows[0].nickname, passkeys: keys.rows };
}

export async function addPasskey(id: string, key: StoredPasskey): Promise<boolean> {
  const p = await db();
  const player = await findPlayer(p, id);
  if (!player) return false;
  const { rowCount } = await p.query(
    `INSERT INTO player_passkeys (id, player, public_key, counter, transports)
     SELECT $1, id_hash, $3, $4, $5 FROM player_progress WHERE id_hash = $2 ON CONFLICT DO NOTHING`,
    [key.id, player, Buffer.from(key.publicKey), key.counter, key.transports],
  );
  return !!rowCount;
}

export async function findPasskey(passkeyId: string): Promise<StoredPasskey | null> {
  const { rows } = await (await db()).query<{ id: string; public_key: Buffer; counter: string; transports: string[] }>(
    'SELECT id, public_key, counter, transports FROM player_passkeys WHERE id = $1',
    [passkeyId],
  );
  const r = rows[0];
  return r ? { id: r.id, publicKey: new Uint8Array(r.public_key), counter: Number(r.counter), transports: r.transports } : null;
}

export async function removePasskeys(id: string): Promise<void> {
  const p = await db();
  const player = await findPlayer(p, id);
  if (player) await p.query('DELETE FROM player_passkeys WHERE player = $1', [player]);
}

/** Points a browser's new ID at the passkey's save. Call only after the passkey has been verified. */
export function linkDevice(
  oldId: string,
  newId: string,
  passkeyId: string,
  counter: number,
): Promise<StoredProgress | null> {
  return transaction(async (c) => {
    const { rows } = await c.query<{ player: string }>(
      'UPDATE player_passkeys SET counter = $2 WHERE id = $1 RETURNING player',
      [passkeyId, counter],
    );
    if (!rows[0]) return null;
    const { player } = rows[0];
    const own = hashId(oldId);
    const previous = await findPlayer(c, oldId);
    await c.query('DELETE FROM player_devices WHERE id_hash = $1', [own]);
    // The browser merges its own progress in, so its old save is only a leftover copy, unless
    // another device can still reach it.
    if (previous === own && own !== player) {
      await c.query(
        `DELETE FROM player_progress p WHERE id_hash = $1
         AND NOT EXISTS (SELECT 1 FROM player_passkeys WHERE player = p.id_hash)
         AND NOT EXISTS (SELECT 1 FROM player_devices WHERE player = p.id_hash)`,
        [own],
      );
    }
    await c.query('INSERT INTO player_devices (id_hash, player) VALUES ($1, $2)', [hashId(newId), player]);
    return (await c.query<StoredProgress>(READ, [player])).rows[0] ?? null;
  });
}
