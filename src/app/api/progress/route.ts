import type { NextRequest } from 'next/server';
import { MAX_SAVE_BYTES, normalizeSave } from '@/lib/progressSave';
import { clearCookie, clientAddress, handle, newPlayerId, playerId, readBody, reply, withCookie } from '@/lib/server/http';
import { deleteProgress, readProgress, writeProgress } from '@/lib/server/progressDb';
import { createRateLimiter } from '@/lib/server/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const allowNewSave = createRateLimiter(500, 60 * 60_000);
const allowPlayer = createRateLimiter(60, 60_000);

/** The player deleted this save from another device, so this browser starts over with a new ID. */
const deletedElsewhere = (req: NextRequest) => clearCookie(req, reply({ error: 'deleted' }, 410));

/** Returns this browser's save, giving it an ID on the first visit and renewing the ID after that. */
export function GET(req: NextRequest) {
  return handle(req, async () => {
    const id = playerId(req);
    const found = id ? await readProgress(id) : null;
    if (found === 'deleted') return deletedElsewhere(req);
    return withCookie(
      req,
      reply({ save: found?.save ?? null, revision: found?.revision ?? null, protected: found?.protected ?? false, replacedAt: found?.replacedAt ?? null }),
      id ?? newPlayerId(),
    );
  });
}

export function PUT(req: NextRequest) {
  return handle(req, async () => {
    const id = playerId(req);
    if (!id) return reply({ error: 'no_id' }, 428);
    if (!allowPlayer(id)) return reply({ error: 'too_many_requests' }, 429);

    const text = await readBody(req, MAX_SAVE_BYTES);
    if (text === null) return reply({ error: 'too_large' }, 413);
    let body: { save?: unknown; baseRevision?: unknown; replace?: unknown } | null = null;
    try {
      body = JSON.parse(text);
    } catch {
      /* handled below */
    }
    const save = normalizeSave(body?.save);
    const base = body?.baseRevision ?? null;
    // Postgres can't store NUL characters, and no real save has one.
    if (!save || (base !== null && !Number.isInteger(base)) || text.includes('\\u0000')) {
      return reply({ error: 'invalid_save' }, 400);
    }

    const result = await writeProgress(id, save, base as number | null, body?.replace === true, () => allowNewSave(clientAddress(req)));
    if (result.kind === 'deleted') return deletedElsewhere(req);
    if (result.kind === 'limited') return reply({ error: 'too_many_requests' }, 429);
    if (result.kind === 'conflict') return withCookie(req, reply(result.current, 409), id);
    return withCookie(req, reply({ revision: result.revision }), id);
  });
}

export function DELETE(req: NextRequest) {
  return handle(req, async () => {
    const id = playerId(req);
    if (id) await deleteProgress(id);
    return clearCookie(req, reply({ deleted: true }));
  });
}
