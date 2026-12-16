import { DAILY_MODIFIERS, EXPEDITION_LOADOUTS } from '@/lib/spire/content';
import { TOTAL_FLOORS } from '@/lib/spire/engine';
import type { SpireRun } from '@/lib/spire/types';

export const SHARE_HOST = 'addysky.com';

/** Everything on a share card. Only game results: never names, questions or answers. */
export interface ShareCard {
  eyebrow: string;
  headline: string;
  detail: string;
  /** One mark per question, in order. */
  marks?: boolean[];
  stats: Array<{ value: string; label: string }>;
  accent: string;
  fileName: string;
  /** Sent alongside the picture, or on its own where pictures can't be shared. */
  text: string;
}

const GOLD = '#FBBF24';
const CORAL = '#FB7185';
const MINT = '#34D399';
const NEBULA = '#818CF8';

const days = (n: number) => `${n}-day streak`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function formatElapsed(seconds: number): string {
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function dailySkyCard(r: {
  dateKey: string;
  dateLabel: string;
  marks: boolean[];
  seconds: number;
  streak: number;
  moonName: string;
}): ShareCard {
  const score = `${r.marks.filter(Boolean).length}/${r.marks.length}`;
  return {
    eyebrow: `Daily Sky · ${r.dateLabel}`,
    headline: score,
    detail: `Tonight’s Moon: ${r.moonName}`,
    marks: r.marks,
    stats: [
      { value: formatElapsed(r.seconds), label: 'Time' },
      { value: String(r.streak), label: 'Day streak' },
    ],
    accent: NEBULA,
    fileName: `addysky-daily-${r.dateKey}.png`,
    text: [
      `AddySky Daily Sky · ${r.dateLabel}`,
      `${r.marks.map((ok) => (ok ? '🟩' : '🟥')).join('')} ${score} in ${formatElapsed(r.seconds)}`,
      `🔥 ${days(r.streak)}`,
      `https://${SHARE_HOST}/daily`,
    ].join('\n'),
  };
}

/** '2026-12-16' to 'Wed, Dec 16'. Midday, so no time zone can tip it into the next day. */
function dayLabel(dayKey: string): string {
  return new Date(`${dayKey}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function spireRunCard(run: SpireRun): ShareCard {
  const won = run.phase === 'victory';
  const loadout = EXPEDITION_LOADOUTS[run.loadoutId ?? 'standard'].name;
  const modifier = run.dailyModifier && DAILY_MODIFIERS[run.dailyModifier]?.name;
  const setup = modifier ? `${loadout} · ${modifier}` : loadout;
  const mode = run.dailyDate
    ? `Starspire Daily · ${dayLabel(run.dailyDate)}`
    : run.ascension
      ? `Starspire · Ascension ${run.ascension}`
      : 'Starspire';
  const result = won ? 'Cosmic Boss defeated' : `Reached Floor ${run.floor} of ${TOTAL_FLOORS}`;
  return {
    eyebrow: mode,
    headline: won ? 'Victory' : `Floor ${run.floor}/${TOTAL_FLOORS}`,
    detail: won && !modifier ? `Cosmic Boss defeated · ${loadout}` : setup,
    stats: [
      { value: String(run.combatsWon), label: run.combatsWon === 1 ? 'Battle won' : 'Battles won' },
      { value: String(run.cardsPlayed), label: run.cardsPlayed === 1 ? 'Card played' : 'Cards played' },
    ],
    accent: won ? GOLD : CORAL,
    fileName: run.dailyDate ? `addysky-starspire-daily-${run.dailyDate}.png` : 'addysky-starspire.png',
    text: [
      `AddySky ${mode}`,
      `${won ? '👑' : '🚀'} ${result}`,
      `🃏 ${setup}`,
      `⚔️ ${count(run.combatsWon, 'battle')} won, ${count(run.cardsPlayed, 'card')} played`,
      `https://${SHARE_HOST}/spire`,
    ].join('\n'),
  };
}

const SIZE = 1080;

function drawStars(ctx: CanvasRenderingContext2D) {
  // Same scatter every time, so a card looks identical in the preview and when sent.
  for (let i = 0; i < 110; i++) {
    const x = (i * 397.3) % SIZE;
    const y = (i * 683.9 + i * i * 7.1) % SIZE;
    // Clear of the small print, where a star can pass for punctuation.
    const inText = x > 160 && x < SIZE - 160 && ((y > 235 && y < 295) || (y > 575 && y < 640) || (y > 790 && y < 935) || y > 980);
    if (inText) continue;
    ctx.globalAlpha = 0.2 + ((i * 37) % 60) / 100;
    ctx.fillStyle = i % 9 === 0 ? '#FDE68A' : '#E2E8F0';
    ctx.beginPath();
    ctx.arc(x, y, 1 + ((i * 13) % 5) / 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Writes centred text, shrinking it if it would run past the card's margins. */
function centred(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, font: string, weight = 600) {
  ctx.font = `${weight} ${size}px ${font}`;
  const width = ctx.measureText(text).width;
  const max = SIZE - 160;
  if (width > max) ctx.font = `${weight} ${Math.floor((size * max) / width)}px ${font}`;
  ctx.fillText(text, SIZE / 2, y);
}

/** Draws the card as a square PNG in the browser. Nothing is uploaded. */
export async function renderShareCard(card: ShareCard): Promise<Blob> {
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--font-brand').trim() || 'cursive';
  const display = '"Fraunces Variable", Georgia, serif';
  const sans = '"Plus Jakarta Sans Variable", system-ui, sans-serif';
  // Canvas doesn't wait for fonts by itself. A missing one falls back to a system font.
  await Promise.all(
    [`400 90px ${brand}`, `600 200px ${display}`, `600 40px ${sans}`].map((f) => document.fonts.load(f).catch(() => undefined)),
  );

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  bg.addColorStop(0, '#171B36');
  bg.addColorStop(1, '#0B0E17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const glow = ctx.createRadialGradient(SIZE / 2, 470, 0, SIZE / 2, 470, 520);
  glow.addColorStop(0, `${card.accent}40`);
  glow.addColorStop(1, `${card.accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIZE, SIZE);
  drawStars(ctx);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FDE68A';
  centred(ctx, 'AddySky', 170, 110, brand, 400);
  ctx.fillStyle = '#C7D2FE';
  centred(ctx, card.eyebrow, 280, 42, sans, 700);
  ctx.fillStyle = '#FFFFFF';
  centred(ctx, card.headline, 530, 220, display);
  ctx.fillStyle = '#CBD5E1';
  centred(ctx, card.detail, 620, 40, sans);

  if (card.marks) {
    const gap = 116;
    const left = SIZE / 2 - ((card.marks.length - 1) * gap) / 2;
    card.marks.forEach((ok, i) => {
      const x = left + i * gap;
      const y = 706;
      ctx.fillStyle = ok ? MINT : CORAL;
      ctx.beginPath();
      ctx.arc(x, y, 38, 0, Math.PI * 2);
      ctx.fill();
      // A tick or a cross, so the result doesn't rely on color alone.
      ctx.strokeStyle = '#0B0E17';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (ok) {
        ctx.moveTo(x - 16, y + 1);
        ctx.lineTo(x - 4, y + 13);
        ctx.lineTo(x + 17, y - 12);
      } else {
        ctx.moveTo(x - 13, y - 13);
        ctx.lineTo(x + 13, y + 13);
        ctx.moveTo(x + 13, y - 13);
        ctx.lineTo(x - 13, y + 13);
      }
      ctx.stroke();
    });
  }

  card.stats.forEach((s, i) => {
    const x = SIZE / 2 + (i - (card.stats.length - 1) / 2) * 400;
    ctx.fillStyle = card.accent;
    ctx.font = `600 84px ${display}`;
    ctx.fillText(s.value, x, 870);
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 32px ${sans}`;
    ctx.fillText(s.label, x, 920);
  });

  ctx.fillStyle = '#FDE68A';
  centred(ctx, SHARE_HOST, 1020, 36, sans, 700);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'),
  );
}
