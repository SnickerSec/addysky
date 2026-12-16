import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { isConfigured } from './progressDb';
import { createRateLimiter } from './rateLimit';

const COOKIE = 'addysky_id';
const YEAR_S = 365 * 24 * 60 * 60;

// Generous enough for a whole classroom sharing one address.
const allowRequest = createRateLimiter(1_200, 60_000);

export const clientAddress = (req: NextRequest) =>
  req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ?? 'unknown';

const firstValue = (v: string | null) => v?.split(',')[0].trim();

export const requestHost = (req: NextRequest) =>
  firstValue(req.headers.get('x-forwarded-host')) ?? req.headers.get('host') ?? req.nextUrl.host;

export const requestProtocol = (req: NextRequest) =>
  firstValue(req.headers.get('x-forwarded-proto')) ?? req.nextUrl.protocol.replace(':', '');

export const newPlayerId = () => randomBytes(32).toString('base64url');

export function playerId(req: NextRequest): string | null {
  const v = req.cookies.get(COOKIE)?.value;
  return v && /^[\w-]{43}$/.test(v) ? v : null;
}

export function reply(body: object, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** Set by the server, because Safari clears anything scripts store after a week away. */
export function withCookie(req: NextRequest, res: NextResponse, id: string, maxAge = YEAR_S): NextResponse {
  res.cookies.set(COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: requestProtocol(req) === 'https',
    path: '/',
    maxAge,
  });
  return res;
}

export const clearCookie = (req: NextRequest, res: NextResponse) => withCookie(req, res, '', 0);

function isSameOrigin(req: NextRequest): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === requestHost(req);
  } catch {
    return false;
  }
}

/** Shared checks for every online-saving request. */
export async function handle(req: NextRequest, job: () => Promise<NextResponse>): Promise<NextResponse> {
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

/** Reads the body, stopping as soon as it is too big. */
export async function readBody(req: NextRequest, maxBytes: number): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}
