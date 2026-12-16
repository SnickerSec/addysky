'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose?: () => void;
  title?: string;
  children: React.ReactNode;
  dismissible?: boolean;
  labelledBy?: string;
}

/** Mobile slide-up sheet; becomes a centred modal on md+ screens. */
export function BottomSheet({ open, onClose, title, children, dismissible = true }: Props) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismissible && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, dismissible, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 animate-fade bg-black/65 backdrop-blur-[2px]"
        onClick={() => dismissible && onClose?.()}
      />
      <div className="relative max-h-[92dvh] w-full animate-sheet overflow-y-auto overscroll-contain rounded-t-3xl border border-card-line bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-3 shadow-2xl md:max-w-lg md:rounded-3xl md:pb-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/15 md:hidden" />
        {(title || (dismissible && onClose)) && (
          <div className="mb-3 flex items-center justify-between gap-3">
            {title ? <h2 className="font-display text-xl text-white">{title}</h2> : <span />}
            {dismissible && onClose && (
              <button
                onClick={onClose}
                className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-haze hover:bg-white/5 hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
