'use client';

import { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { REAL_STARS } from '@/data/realStars';
import { useAnimatedCanvas } from '@/lib/useCanvas';
import { SUN_TEMP, kelvinToRgb, rgbString, spectralClass } from '@/lib/physics/blackbody';
import { describeStar, formatWide, luminosity, mainSequenceLuminosity, mainSequenceTemp, starGroup } from '@/lib/physics/stars';
import { Badge } from './Badge';

export interface HrParams {
  temperature: number;
  radius: number;
  /** Star to match, drawn as a dashed ring. 0 = none. */
  targetTemp: number;
  targetRadius: number;
}

const T_HOT = 42000;
const T_COOL = 2400;
const LOG_L_MIN = -5;
const LOG_L_MAX = 6.5;

const REFERENCE: Array<{ name: string; T: number; R: number; side: 1 | -1 }> = [
  { name: 'Sun', T: SUN_TEMP, R: 1, side: 1 },
  { name: 'Sirius A', T: 9940, R: 1.71, side: 1 },
  { name: 'Sirius B', T: 25000, R: 0.0084, side: 1 },
  { name: 'Rigel', T: 12100, R: 79, side: -1 },
  { name: 'Betelgeuse', T: 3500, R: 764, side: -1 },
  { name: 'Aldebaran', T: 3900, R: 44, side: -1 },
  { name: 'Proxima', T: 3040, R: 0.154, side: -1 },
];

const MS_POINTS = Array.from({ length: 50 }, (_, i) => {
  const m = 10 ** (-1.05 + (i / 49) * 2.83);
  return { T: mainSequenceTemp(m), L: mainSequenceLuminosity(m) };
});

const REAL_POINTS = REAL_STARS.map(([T, R]) => ({ T, L: luminosity(R, T), color: rgbString(kelvinToRgb(T), 0.75) }));

const CLASS_EDGES: Array<[string, number, number]> = [
  ['O', T_HOT, 30000], ['B', 30000, 10000], ['A', 10000, 7500], ['F', 7500, 6000], ['G', 6000, 5200], ['K', 5200, 3700], ['M', 3700, T_COOL],
];

/** `realStars` offers the measured stars, switched on to begin with. Cases leave them out. */
export function HrStage({ params, realStars = false }: { params: HrParams; realStars?: boolean }) {
  const [starsOn, setStarsOn] = useState(true);
  const showStars = realStars && starsOn;
  const shown = useRef({ t: Math.log10(params.temperature), r: Math.log10(params.radius) });

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reduced) => {
    const s = shown.current;
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 12);
    s.t += (Math.log10(params.temperature) - s.t) * ease;
    s.r += (Math.log10(params.radius) - s.r) * ease;

    const padL = 52;
    const padR = 10;
    const padT = w < 420 ? 66 : 44;
    const padB = 38;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const X = (T: number) => padL + (Math.log(T_HOT / T) / Math.log(T_HOT / T_COOL)) * pw;
    const Y = (L: number) => padT + ((LOG_L_MAX - Math.log10(L)) / (LOG_L_MAX - LOG_L_MIN)) * ph;

    ctx.fillStyle = '#0A0D18';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, pw, ph);
    ctx.clip();

    // star colors, hot on the left
    for (const [, hot, cool] of CLASS_EDGES) {
      ctx.fillStyle = rgbString(kelvinToRgb(Math.sqrt(hot * cool)), 0.06);
      ctx.fillRect(X(hot), padT, X(cool) - X(hot), ph);
    }
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let e = -4; e <= 6; e += 2) {
      ctx.beginPath();
      ctx.moveTo(padL, Y(10 ** e));
      ctx.lineTo(padL + pw, Y(10 ** e));
      ctx.stroke();
    }

    // lines of equal radius
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    for (const R of [0.01, 1, 100]) {
      ctx.beginPath();
      ctx.moveTo(X(T_HOT), Y(luminosity(R, T_HOT)));
      ctx.lineTo(X(T_COOL), Y(luminosity(R, T_COOL)));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // main sequence band
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(129,140,248,0.22)';
    ctx.lineWidth = Math.max(16, ph * 0.075);
    ctx.beginPath();
    MS_POINTS.forEach((p, i) => (i ? ctx.lineTo(X(p.T), Y(p.L)) : ctx.moveTo(X(p.T), Y(p.L))));
    ctx.stroke();

    if (showStars) {
      for (const p of REAL_POINTS) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(X(p.T), Y(p.L), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.font = '600 12px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(199,210,254,0.95)';
    ctx.fillText('MAIN SEQUENCE', X(13500), Y(1.5));
    ctx.fillText('GIANTS', X(5300), Y(3500));
    ctx.fillText('SUPERGIANTS', X(6300), Y(1.1e6));
    ctx.fillText('WHITE DWARFS', X(13000), Y(1.5e-4));

    // axes
    ctx.fillStyle = 'rgba(203,213,225,0.95)';
    ctx.font = '12px ui-monospace, monospace';
    for (const [name, hot, cool] of CLASS_EDGES) ctx.fillText(name, (X(hot) + X(cool)) / 2, padT + ph + 14);
    ctx.font = '12px ui-sans-serif, system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('← hotter', padL, padT + ph + 30);
    ctx.textAlign = 'right';
    ctx.fillText('cooler →', padL + pw, padT + ph + 30);
    ctx.font = '12px ui-monospace, monospace';
    for (const [e, label] of [[-4, '10⁻⁴'], [-2, '0.01'], [0, '1'], [2, '100'], [4, '10⁴'], [6, '10⁶']] as Array<[number, string]>) {
      ctx.fillText(label, padL - 4, Y(10 ** e) + 4);
    }

    ctx.font = '12px ui-sans-serif, system-ui';
    ctx.save();
    ctx.translate(12, padT + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('luminosity (Sun = 1)', 0, 0);
    ctx.restore();

    // reference stars
    ctx.font = '500 12px ui-sans-serif, system-ui';
    for (const r of REFERENCE) {
      const x = X(r.T);
      const y = Y(luminosity(r.R, r.T));
      ctx.fillStyle = rgbString(kelvinToRgb(r.T));
      ctx.beginPath();
      ctx.arc(x, y, 3 + Math.max(0, Math.log10(r.R)), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(226,232,240,0.95)';
      ctx.textAlign = r.side > 0 ? 'left' : 'right';
      if (showStars) {
        // Outlined, so names stay readable over the dots.
        ctx.strokeStyle = 'rgba(10,13,24,0.9)';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeText(r.name, x + r.side * 9, y + 4);
      }
      ctx.fillText(r.name, x + r.side * 9, y + 4);
    }

    if (params.targetTemp > 0) {
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(X(params.targetTemp), Y(luminosity(params.targetRadius, params.targetTemp)), 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // her star, kept on the chart even when its real position is off the top or bottom
    const T = 10 ** s.t;
    const R = 10 ** s.r;
    const x = X(T);
    const trueY = Y(luminosity(R, T));
    const y = Math.max(padT + 8, Math.min(padT + ph - 8, trueY));
    const size = 7 + Math.max(0, s.r + 2) * 2.2;
    const rgb = kelvinToRgb(T);
    const glow = size * (reduced ? 2 : 2 + 0.15 * Math.sin(t * 2.5));
    const g = ctx.createRadialGradient(x, y, 0, x, y, glow);
    g.addColorStop(0, rgbString(rgb, 0.9));
    g.addColorStop(0.5, rgbString(rgb, 0.45));
    g.addColorStop(1, rgbString(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.stroke();
    if (Math.abs(trueY - y) > 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 14px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(trueY < y ? '↑' : '↓', x, y + 5);
    }
  });

  const { temperature: T, radius: R } = params;
  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label={`H-R diagram: brightness against temperature. ${describeStar(R, T).replace('Telemetry: ', 'Your star: ')}`} />
      <div className="pointer-events-none absolute left-2 right-2 top-2 flex flex-wrap gap-1.5">
        <Badge label="L" value={`${formatWide(luminosity(R, T))} L☉`} tone="gold" />
        <Badge label="T" value={`${Math.round(T).toLocaleString('en-US')} K`} />
        <Badge label="R" value={`${formatWide(R)} R☉`} />
        <Badge label="type" value={spectralClass(T)} tone="violet" />
        <Badge label="group" value={starGroup(R, T)} tone="violet" />
        {realStars && (
          <button
            type="button"
            onClick={() => setStarsOn((on) => !on)}
            aria-pressed={starsOn}
            className={`pointer-events-auto relative flex items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition before:absolute before:-inset-2.5 before:content-[''] ${
              starsOn ? 'border-gold/50 bg-gold/15 text-gold-soft' : 'border-white/15 bg-black/55 text-slate-300'
            }`}
          >
            <Sparkles className="h-3 w-3" aria-hidden /> Real stars
          </button>
        )}
      </div>
    </div>
  );
}
