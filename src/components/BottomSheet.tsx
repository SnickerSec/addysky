'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose?: () => void;
  title?: string;
  /** Accessible name when there is no visible title. */
  label?: string;
  children: React.ReactNode;
  dismissible?: boolean;
}

/** Mobile slide-up sheet; becomes a centred modal on md+ screens. */
export function BottomSheet({ open, onClose, title, label, children, dismissible = true }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<(() => void) | undefined>(undefined);
  closeRef.current = dismissible ? onClose : undefined;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current?.();
      if (e.key !== 'Tab' || !panelRef.current) return;
      // Keep Tab inside the sheet. Queried on every press because the contents change.
      const items = [...panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled)')];
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panelRef.current.contains(active);
      if (!first) e.preventDefault();
      else if (e.shiftKey && (outside || active === first || active === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (outside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title ?? label}>
      <button
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 animate-fade bg-black/65 backdrop-blur-[2px]"
        onClick={() => dismissible && onClose?.()}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative max-h-[92dvh] w-full outline-none animate-sheet overflow-y-auto overscroll-contain rounded-t-3xl border border-card-line bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-3 shadow-2xl md:max-w-lg md:rounded-3xl md:pb-6"
      >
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
