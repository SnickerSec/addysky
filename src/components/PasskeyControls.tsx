'use client';

import { useEffect, useState } from 'react';
import { Fingerprint, ScanFace } from 'lucide-react';
import { useStore } from './StoreProvider';
import { PasskeyError, passkeyName } from '@/lib/passkeyClient';
import { play } from '@/lib/audio';

/** What to call a passkey on this device, or null when the browser doesn't support them. */
function usePasskeyName(): string | null {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window.PublicKeyCredential === 'function') setName(passkeyName(navigator.userAgent, navigator.maxTouchPoints));
  }, []);
  return name;
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const run = async (job: () => Promise<void>, success: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await job();
      play('chime');
      setMessage(success);
    } catch (e) {
      setMessage(e instanceof PasskeyError ? e.message || null : 'That didn’t work. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, run };
}

/** Field Kit: protect this save, or bring one over from another device. */
export function PasskeyControls() {
  const { onlineSave, protectWithPasskey, restoreWithPasskey, removePasskeys } = useStore();
  const name = usePasskeyName();
  const { busy, message, run } = useAction();
  const [confirming, setConfirming] = useState(false);
  if (!name) return null;

  const Icon = name === 'Face ID' ? ScanFace : Fingerprint;
  const isProtected = onlineSave.protected && onlineSave.status !== 'off';
  const canProtect = onlineSave.status === 'saved' || onlineSave.status === 'saving';
  return (
    <div className="mt-3 border-t border-card-line pt-3">
      <p className="text-xs text-haze">
        {isProtected
          ? `Protected. On a new device, open AddySky and choose “Played before?” on the home page.`
          : canProtect
            ? 'Protect your progress to get it back on a new phone, or if this browser’s data is cleared.'
            : 'Protected your progress on another device? Bring it here.'}
      </p>
      {confirming ? (
        <div className="mt-2 rounded-xl border border-coral/40 bg-coral/5 p-3 text-sm">
          <p className="mb-2 text-coral-soft">
            Remove protection? You won’t be able to restore this progress on a new device. Devices already signed in stay signed in.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 flex-1 rounded-xl bg-white/5 text-white">
              Keep
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(removePasskeys, 'Protection removed. You can also delete the passkey in your device’s password settings.').then(() => setConfirming(false))}
              className="min-h-11 flex-1 rounded-xl bg-coral font-semibold text-ink disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        </div>
      ) : isProtected ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="min-h-11 text-xs text-haze underline underline-offset-2 hover:text-coral"
        >
          Remove protection
        </button>
      ) : (
        <div className="mt-2 space-y-2">
          {canProtect && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(protectWithPasskey, 'Your progress is protected.')}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold text-sm font-semibold text-ink disabled:opacity-50"
            >
              <Icon className="h-5 w-5" aria-hidden /> Protect with {name}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(restoreWithPasskey, 'Welcome back! Your progress is here.')}
            className="min-h-11 w-full rounded-xl bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            Restore my progress with {name}
          </button>
          <p className="text-xs text-haze">
            {name === 'screen lock' && 'Uses your fingerprint, face or PIN. '}If you’ve already played here, both sets of progress are combined.
          </p>
        </div>
      )}
      <p role="status" className={message ? 'mt-2 text-xs text-white' : 'sr-only'}>
        {message}
      </p>
    </div>
  );
}

/** Home page link for someone opening AddySky on a new device. */
export function RestoreLink() {
  const { restoreWithPasskey } = useStore();
  const name = usePasskeyName();
  const { busy, message, run } = useAction();
  if (!name) return null;
  return (
    <div className="text-center">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(restoreWithPasskey, 'Welcome back! Your progress is here.')}
        className="min-h-11 text-sm text-haze underline underline-offset-4 hover:text-white disabled:opacity-50"
      >
        Played before? Restore with {name}
      </button>
      <p role="status" className={message ? 'text-sm text-white' : 'sr-only'}>
        {message}
      </p>
    </div>
  );
}
