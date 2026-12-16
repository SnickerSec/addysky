import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { MAX_SAVE_BYTES, normalizeSave } from '@/lib/progressSave';
import { deleteProgress, isConfigured, readProgress, writeProgress } from '@/lib/server/progressDb';
import { createRateLimiter } from '@/lib/server/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOKIE = 'addysky_id';
const YEAR_S = 365 * 24 * 60 * 60;

// Generous enough for a whole classroom sharing one address.
const allowRequest = createRateLimiter(1_200, 60_000);
const allowNewSave = createRateLimiter(500, 60 * 60_000);
const allowPlayer = createRateLimiter(60, 60_000);

const clientAddress = (req: NextRequest) =>
  req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ?? 'unknown';

function playerId(req: NextRequest): string | null {
  const v = req.cookies.get(COOKIE)?.value;
  return v && /^[\w-]{43}$/.test(v) ? v : null;
}

function reply(body: object, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** Set by the server, because Safari clears anything scripts store after a week away. */
function withCookie(req: NextRequest, res: NextResponse, id: string, maxAge = YEAR_S): NextResponse {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0] ?? req.nextUrl.protocol.replace(':', '');
  res.cookies.set(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure: proto === 'https', path: '/', maxAge });
  return res;
}

function isSameOrigin(req: NextRequest): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  } catch {
    return false;
  }
}

async function handle(req: NextRequest, job: () => Promise<NextResponse>): Promise<NextResponse> {
  if (!isConfigured()) return reply({ error: 'not_configured' }, 501);
  if (!isSameOrigin(req)) return reply({ error: 'forbidden' }, 403);
  if (!allowRequest(clientAddress(req))) return reply({ error: 'too_many_requests' }, 429);
  try {
    return await job();
  } catch (e) {
    console.error('Progress request failed:', e instanceof Error ? e.message : e);
    return reply({ error: 'unavailable' }, 503);
  }
}

/** Returns this browser's save, giving it an ID on the first visit and renewing the ID after that. */
export function GET(req: NextRequest) {
  return handle(req, async () => {
    const id = playerId(req);
    const found = id ? await readProgress(id) : null;
    return withCookie(
      req,
      reply({ save: found?.save ?? null, revision: found?.revision ?? null }),
      id ?? randomBytes(32).toString('base64url'),
    );
  });
}

export function PUT(req: NextRequest) {
  return handle(req, async () => {
    const id = playerId(req);
    if (!id) return reply({ error: 'no_id' }, 428);
    if (!allowPlayer(id)) return reply({ error: 'too_many_requests' }, 429);

    const text = await readBody(req);
    if (text === null) return reply({ error: 'too_large' }, 413);
    let body: { save?: unknown; baseRevision?: unknown } | null = null;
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

    const result = await writeProgress(id, save, base as number | null, () => allowNewSave(clientAddress(req)));
    if (result.kind === 'limited') return reply({ error: 'too_many_requests' }, 429);
    if (result.kind === 'conflict') return withCookie(req, reply(result.current, 409), id);
    return withCookie(req, reply({ revision: result.revision }), id);
  });
}

export function DELETE(req: NextRequest) {
  return handle(req, async () => {
    const id = playerId(req);
    if (id) await deleteProgress(id);
    return withCookie(req, reply({ deleted: true }), '', 0);
  });
}

/** Reads the body, stopping as soon as it is too big. */
async function readBody(req: NextRequest): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_SAVE_BYTES) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_SAVE_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}
