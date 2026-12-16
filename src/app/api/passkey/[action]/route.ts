import type { NextRequest, NextResponse } from 'next/server';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import {
  clientAddress,
  handle,
  newPlayerId,
  playerId,
  readBody,
  reply,
  requestHost,
  requestProtocol,
  withCookie,
} from '@/lib/server/http';
import {
  addPasskey,
  findPasskey,
  linkDevice,
  passkeyOwner,
  removePasskeys,
  saveChallenge,
  takeChallenge,
} from '@/lib/server/progressDb';
import { createRateLimiter } from '@/lib/server/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PASSKEYS = 10;
const allowPasskey = createRateLimiter(300, 60_000);

/** www and the bare domain share passkeys. The browser refuses any site that isn't on this domain. */
function site(req: NextRequest) {
  const host = requestHost(req);
  return {
    rpID: host.replace(/:\d+$/, '').replace(/^www\./, ''),
    origin: `${requestProtocol(req)}://${host}`,
  };
}

async function readJson<T>(req: NextRequest): Promise<T | null> {
  const text = await readBody(req, 32 * 1024);
  try {
    const body = JSON.parse(text ?? 'null');
    return body && typeof body === 'object' && typeof body.id === 'string' ? body : null;
  } catch {
    return null;
  }
}

/** A failed check is the sender's problem, not a server fault. */
async function verified<T>(check: Promise<T>): Promise<T | null> {
  try {
    return await check;
  } catch {
    return null;
  }
}

const rejected = () => reply({ error: 'not_verified' }, 400);

const ACTIONS: Record<string, (req: NextRequest) => Promise<NextResponse>> = {
  'register-options': async (req) => {
    const id = playerId(req);
    const owner = id && (await passkeyOwner(id));
    if (!id || !owner) return reply({ error: 'nothing_saved' }, 409);
    if (owner.passkeys.length >= MAX_PASSKEYS) return reply({ error: 'too_many_passkeys' }, 409);
    const name = owner.nickname ?? 'AddySky player';
    const options = await generateRegistrationOptions({
      rpName: 'AddySky',
      rpID: site(req).rpID,
      userID: owner.userId,
      userName: name,
      userDisplayName: name,
      attestationType: 'none',
      excludeCredentials: owner.passkeys.map((k) => ({ id: k.id, transports: k.transports as AuthenticatorTransport[] })),
      // Stored on the device, so a new phone can find it without typing anything.
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    await saveChallenge(id, 'register', options.challenge);
    return reply(options);
  },

  register: async (req) => {
    const id = playerId(req);
    const response = await readJson<RegistrationResponseJSON>(req);
    const challenge = id && (await takeChallenge(id, 'register'));
    if (!id || !response || !challenge) return rejected();
    const { rpID, origin } = site(req);
    const result = await verified(
      verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      }),
    );
    if (!result?.verified) return rejected();
    const { credential } = result.registrationInfo;
    const added = await addPasskey(id, {
      id: credential.id,
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports ?? [],
    });
    return added ? reply({ protected: true }) : rejected();
  },

  'sign-in-options': async (req) => {
    const id = playerId(req) ?? newPlayerId();
    const options = await generateAuthenticationOptions({ rpID: site(req).rpID, userVerification: 'required' });
    await saveChallenge(id, 'sign-in', options.challenge);
    return withCookie(req, reply(options), id);
  },

  'sign-in': async (req) => {
    const id = playerId(req);
    const response = await readJson<AuthenticationResponseJSON>(req);
    const challenge = id && (await takeChallenge(id, 'sign-in'));
    if (!id || !response || !challenge) return rejected();
    const key = await findPasskey(response.id);
    if (!key) return reply({ error: 'unknown_passkey' }, 404);
    const { rpID, origin } = site(req);
    const result = await verified(
      verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
        credential: { ...key, transports: key.transports as AuthenticatorTransport[] },
      }),
    );
    if (!result?.verified) return rejected();
    const newId = newPlayerId();
    const found = await linkDevice(id, newId, key.id, result.authenticationInfo.newCounter);
    if (!found) return reply({ error: 'unknown_passkey' }, 404);
    return withCookie(req, reply(found), newId);
  },

  remove: async (req) => {
    const id = playerId(req);
    if (id) await removePasskeys(id);
    return reply({ protected: false });
  },
};

export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!Object.hasOwn(ACTIONS, action)) return reply({ error: 'not_found' }, 404);
  return handle(req, async () => {
    if (!allowPasskey(clientAddress(req))) return reply({ error: 'too_many_requests' }, 429);
    return ACTIONS[action](req);
  });
}
