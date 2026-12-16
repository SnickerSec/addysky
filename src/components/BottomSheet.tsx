'use client';

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose?: () => void;
  title?: string;
  children: React.ReactNode;
  dismissible?: boolean;
  labelledBy?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Mobile slide-up sheet; becomes a centred modal on md+ screens. Traps focus and restores it on close. */
export function BottomSheet({ open, onClose, title, children, dismissible = true, labelledBy }: Props) {
  const autoId = useId();
  const titleId = labelledBy ?? (title ? autoId : undefined);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the panel (or its first focusable control) once mounted.
    const focusFrame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const first = panel.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panel).focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) {
        onClose?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (nodes.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !panel.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      previousFocus.current?.focus?.({ preventScroll: true });
    };
  }, [open, dismissible, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={!titleId ? title ?? 'Dialog' : undefined}
    >
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 animate-fade bg-black/65 backdrop-blur-[2px]"
        onClick={() => dismissible && onClose?.()}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative max-h-[92dvh] w-full animate-sheet overflow-y-auto overscroll-contain rounded-t-3xl border border-card-line bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-3 shadow-2xl focus:outline-none md:max-w-lg md:rounded-3xl md:pb-6"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/15 md:hidden" />
        {(title || (dismissible && onClose)) && (
          <div className="mb-3 flex items-center justify-between gap-3">
            {title ? (
              <h2 id={titleId} className="font-display text-xl text-white">
                {title}
              </h2>
            ) : (
              <span />
            )}
            {dismissible && onClose && (
              <button
                type="button"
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
