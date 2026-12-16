'use client';

import { useSyncExternalStore } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useStore } from './StoreProvider';
import { play } from '@/lib/audio';
import { dismissInstall, installOffer, promptInstall, subscribeInstall } from '@/lib/installPrompt';

/** Offers to put AddySky on the home screen. Hidden once installed or dismissed. */
export function InstallCard({ onOpenFieldKit }: { onOpenFieldKit: () => void }) {
  const { onlineSave } = useStore();
  const offer = useSyncExternalStore(subscribeInstall, installOffer, () => null);
  if (!offer) return null;
  const isProtected = onlineSave.protected && onlineSave.status !== 'off';

  return (
    <section aria-label="Install AddySky" className="mt-5 rounded-2xl border border-nebula/40 bg-nebula/10 p-3">
      <div className="flex items-start gap-3">
        <Smartphone className="mt-0.5 h-6 w-6 shrink-0 text-nebula-soft" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">Install AddySky</p>
          <p className="text-xs text-haze">Open it full screen from your home screen, even offline.</p>
        </div>
        <button
          type="button"
          onClick={dismissInstall}
          aria-label="Don’t show install card again"
          className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-haze hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {offer === 'android' ? (
        <button
          type="button"
          onClick={() => {
            play('tap');
            void promptInstall();
          }}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nebula/25 text-sm font-semibold text-white"
        >
          <Download className="h-4 w-4" aria-hidden /> Install
        </button>
      ) : (
        <>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-slate-200">
            {!isProtected && (
              <li>
                Protect your progress in the{' '}
                <button type="button" onClick={onOpenFieldKit} className="min-h-6 font-semibold text-nebula-soft underline underline-offset-2">
                  Field Kit
                </button>
                , under Online saving.
              </li>
            )}
            <li>
              Tap <Share className="inline h-4 w-4 align-text-bottom" aria-hidden /> <b>Share</b> in your browser. It may be inside the ••• menu.
            </li>
            <li>
              Choose <b>Add to Home Screen</b>.
            </li>
            <li>
              Open the new app and tap <b>Played before?</b> to bring your progress over.
            </li>
          </ol>
          <p className="mt-2 text-xs text-haze">The installed app starts empty because iPhone and iPad store its data separately.</p>
        </>
      )}
    </section>
  );
}
