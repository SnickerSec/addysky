import {
  WebAuthnError,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

/** Carries a message that can be shown to the player. `cancelled` means they backed out, so say nothing. */
export class PasskeyError extends Error {
  constructor(message: string, readonly cancelled = false) {
    super(message);
  }
}

const OFFLINE = 'Couldn’t reach the server. Check your connection and try again.';

async function post<T>(action: string, body?: unknown, messages: Record<string, string> = {}): Promise<T> {
  let res: Response;
  let data: { error?: string };
  try {
    res = await fetch(`/api/passkey/${action}`, {
      method: 'POST',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout?.(15_000), // Missing before Safari 16.
    });
    data = await res.json();
  } catch {
    throw new PasskeyError(OFFLINE);
  }
  if (!res.ok) {
    throw new PasskeyError(messages[data.error ?? ''] ?? (res.status >= 500 ? OFFLINE : 'That didn’t work. Please try again.'));
  }
  return data as T;
}

function explain(e: unknown): never {
  if (e instanceof WebAuthnError && e.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
    throw new PasskeyError('This device already protects your progress.');
  }
  const name = e instanceof Error ? e.name : '';
  // Browsers report "cancelled", "timed out" and "no passkey found" the same way.
  if (name === 'NotAllowedError' || name === 'AbortError') throw new PasskeyError('', true);
  throw new PasskeyError('This browser couldn’t use a passkey.');
}

export async function createPasskey(): Promise<void> {
  const optionsJSON = await post<PublicKeyCredentialCreationOptionsJSON>('register-options', undefined, {
    nothing_saved: 'Play a little first, so there is progress to protect.',
    too_many_passkeys: 'You have reached the limit of 10 passkeys.',
  });
  const response = await startRegistration({ optionsJSON }).catch(explain);
  await post('register', response);
}

/** Asks for the passkey, then returns the step that switches this browser to the player's save. */
export async function askForPasskey(): Promise<() => Promise<unknown>> {
  const optionsJSON = await post<PublicKeyCredentialRequestOptionsJSON>('sign-in-options');
  const response = await startAuthentication({ optionsJSON }).catch(explain);
  return () =>
    post('sign-in', response, {
      unknown_passkey: 'That passkey has no saved progress. It may have been deleted.',
    });
}

export const removeAllPasskeys = () => post('remove');

/** The name people know: Face ID on an iPhone, Touch ID on a Mac, and the screen lock on Android. */
export function passkeyName(userAgent: string, touchPoints: number): string {
  if (/iPhone|iPad/.test(userAgent)) return 'Face ID';
  // iPads call themselves Macs, but Macs have no touch screen.
  if (/Macintosh/.test(userAgent)) return touchPoints > 1 ? 'Face ID' : 'Touch ID';
  // Android accepts a fingerprint, face or PIN, and calls all of them the screen lock.
  if (/Android/.test(userAgent)) return 'screen lock';
  return 'a passkey';
}
