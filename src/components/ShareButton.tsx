'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Download, Share2 } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { renderShareCard, type ShareCard } from '@/lib/shareCard';
import { play } from '@/lib/audio';

/** Opens the device's share menu with a picture of the result, or a copy-and-save sheet where there isn't one. */
export function ShareButton({ card, className = '' }: { card: ShareCard; className?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const key = JSON.stringify(card);

  // Drawn ahead of the tap: browsers only open the share menu straight after one.
  useEffect(() => {
    let live = true;
    let url: string | null = null;
    setFile(null);
    setPreview(null);
    const c = JSON.parse(key) as ShareCard;
    renderShareCard(c)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setFile(new File([blob], c.fileName, { type: 'image/png' }));
        setPreview(url);
      })
      .catch(() => undefined); // the text can still be shared
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);

  const share = async () => {
    play('tap');
    const withFile: ShareData | null = file && { files: [file], text: card.text };
    const data = withFile && navigator.canShare?.(withFile) ? withFile : { text: card.text };
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return; // they closed the menu
      }
    }
    setMsg('');
    setOpen(true);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(card.text);
      setMsg('Copied. Paste it anywhere.');
    } catch {
      setMsg('Copying isn’t available here. Select the text above instead.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={share}
        className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-nebula/40 bg-nebula/10 px-4 text-sm font-semibold text-nebula-soft transition hover:bg-nebula/20 ${className}`}
      >
        <Share2 className="h-4 w-4" aria-hidden /> Share result
      </button>
      {/* On <body>, because an animated parent would otherwise pin the sheet inside itself. */}
      {open && createPortal(
        <BottomSheet open onClose={() => setOpen(false)} title="Share your result">
          <div className="space-y-3 text-left">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt={`Share card. ${card.eyebrow}: ${card.headline}`}
                className="mx-auto aspect-square w-full max-w-[280px] rounded-2xl border border-card-line"
              />
            )}
            <p className="select-text whitespace-pre-line break-words rounded-2xl bg-ink-700 p-3 text-sm leading-relaxed text-slate-200">
              {card.text}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copy}
                className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gold text-sm font-bold text-ink"
              >
                <Copy className="h-4 w-4" aria-hidden /> Copy text
              </button>
              {preview && (
                <a
                  href={preview}
                  download={card.fileName}
                  className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-card-line bg-ink-700 text-sm font-semibold text-white"
                >
                  <Download className="h-4 w-4" aria-hidden /> Save image
                </a>
              )}
            </div>
            <p role="status" className="min-h-5 text-center text-xs text-haze">{msg}</p>
          </div>
        </BottomSheet>,
        document.body,
      )}
    </>
  );
}
