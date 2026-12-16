import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import type { ProgressSave } from '@/lib/progressSave';

export interface StoredProgress {
  save: unknown;
  revision: number;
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

async function db(): Promise<Pool> {
  const p = pool();
  g.addyskySchema ??= p
    .query(
      `CREATE TABLE IF NOT EXISTS player_progress (
         id_hash text PRIMARY KEY,
         save jsonb NOT NULL,
         revision integer NOT NULL DEFAULT 1,
         created_at timestamptz NOT NULL DEFAULT now(),
         last_seen_at timestamptz NOT NULL DEFAULT now()
       )`,
    )
    // The cookie lasts a year from the last visit, so nobody can reach these any more.
    .then(() => p.query(`DELETE FROM player_progress WHERE last_seen_at < now() - interval '13 months'`))
    .catch((e) => {
      g.addyskySchema = undefined; // Try again on the next request.
      throw e;
    });
  await g.addyskySchema;
  return p;
}

/** Only a hash is stored, so reading the database doesn't reveal anyone's cookie. */
const hashId = (id: string) => createHash('sha256').update(id).digest('hex');

export async function readProgress(id: string): Promise<StoredProgress | null> {
  const { rows } = await (await db()).query<StoredProgress>(
    'UPDATE player_progress SET last_seen_at = now() WHERE id_hash = $1 RETURNING save, revision',
    [hashId(id)],
  );
  return rows[0] ?? null;
}

export type WriteResult =
  | { kind: 'saved'; revision: number }
  | { kind: 'conflict'; current: StoredProgress }
  | { kind: 'limited' };

/** Saves only if the browser had seen the latest revision; otherwise hands back what is stored. */
export async function writeProgress(
  id: string,
  save: ProgressSave,
  baseRevision: number | null,
  mayCreate: () => boolean,
): Promise<WriteResult> {
  const p = await db();
  const key = hashId(id);
  const json = JSON.stringify(save);
  if (baseRevision !== null) {
    const { rows } = await p.query<{ revision: number }>(
      `UPDATE player_progress SET save = $2, revision = revision + 1, last_seen_at = now()
       WHERE id_hash = $1 AND revision = $3 RETURNING revision`,
      [key, json, baseRevision],
    );
    if (rows[0]) return { kind: 'saved', revision: rows[0].revision };
  }
  const existing = await readProgress(id);
  if (existing) return { kind: 'conflict', current: existing };
  if (!mayCreate()) return { kind: 'limited' };
  const { rowCount } = await p.query(
    'INSERT INTO player_progress (id_hash, save) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [key, json],
  );
  if (rowCount) return { kind: 'saved', revision: 1 };
  const current = await readProgress(id);
  if (!current) throw new Error('Progress disappeared while saving');
  return { kind: 'conflict', current };
}

export async function deleteProgress(id: string): Promise<void> {
  await (await db()).query('DELETE FROM player_progress WHERE id_hash = $1', [hashId(id)]);
}
