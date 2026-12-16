'use client';

import { useMemo, useRef, useState } from 'react';
import { Sun } from 'lucide-react';
import { useAnimatedCanvas } from '@/lib/useCanvas';
import {
  ELEMENTS,
  SUN_TEMP,
  absorptionAt,
  kelvinToRgb,
  lineStrength,
  planck,
  rgbString,
  spectralClass,
  wavelengthToRgb,
  wienPeakNm,
  type ElementId,
} from '@/lib/physics/blackbody';
import { Badge } from './Badge';

const L_MIN = 100;
const L_MAX = 1200;
const STEP = 1; // nm

export interface SpectraParams {
  temperature: number;
  enabled: ElementId[];
}

function computeSpectrum(T: number, enabled: ElementId[]) {
  const n = Math.round((L_MAX - L_MIN) / STEP) + 1;
  const cont = new Float32Array(n);
  const abs = new Float32Array(n);
  let max = 0;
  for (let i = 0; i < n; i++) {
    const l = L_MIN + i * STEP;
    const b = planck(l, T);
    cont[i] = b;
    if (b > max) max = b;
  }
  for (let i = 0; i < n; i++) {
    const l = L_MIN + i * STEP;
    cont[i] /= max;
    abs[i] = cont[i] * absorptionAt(l, T, enabled);
  }
  return { cont, abs, n };
}

// Pre-rendered rainbow strip colours & Sun reference continuum
const RAINBOW: string[] = [];
for (let l = 380; l <= 750; l++) RAINBOW.push(rgbString(wavelengthToRgb(l)));
const SUN_CONT = computeSpectrum(SUN_TEMP, []).cont;

function renderBarcodeStrip(T: number, enabled: ElementId[], width: number, bandH: number, padL: number, pw: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(pw));
  c.height = Math.max(1, Math.round(bandH));
  const bctx = c.getContext('2d');
  if (!bctx) return c;
  const xRel = (l: number) => ((l - L_MIN) / (L_MAX - L_MIN)) * pw;
  const bx0 = xRel(380);
  const bx1 = xRel(750);
  for (let l = 380; l <= 750; l++) {
    bctx.fillStyle = RAINBOW[l - 380];
    bctx.fillRect(xRel(l), 0, (bx1 - bx0) / 370 + 0.6, bandH);
  }
  for (let l = 380; l <= 750; l += 0.5) {
    const tr = absorptionAt(l, T, enabled);
    if (tr > 0.97) continue;
    bctx.fillStyle = `rgba(5,6,12,${Math.min(0.95, (1 - tr) * 1.15)})`;
    bctx.fillRect(xRel(l) - 0.6, 0, 1.4, bandH);
  }
  bctx.fillStyle = 'rgba(167,139,250,0.12)';
  bctx.fillRect(0, 0, bx0, bandH);
  bctx.fillStyle = 'rgba(248,113,113,0.08)';
  bctx.fillRect(bx1, 0, pw - bx1, bandH);
  void width;
  void padL;
  return c;
}

export function SpectraStage({ params }: { params: SpectraParams }) {
  const shownT = useRef(params.temperature);
  const enabledKey = params.enabled.join(',');
  const [compareSun, setCompareSun] = useState(false);
  const cache = useRef<{ key: string; data: ReturnType<typeof computeSpectrum> } | null>(null);
  const barcodeCache = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    // ease the displayed temperature toward the slider for buttery motion
    const target = params.temperature;
    const cur = shownT.current;
    const next = reducedMotion || Math.abs(target - cur) < 2 ? target : cur + (target - cur) * (1 - Math.exp(-dt * 10));
    shownT.current = next;
    const T = next;
    const key = `${Math.round(T)}|${enabledKey}`;
    if (!cache.current || cache.current.key !== key) {
      cache.current = { key, data: computeSpectrum(T, params.enabled) };
    }
    const { cont, abs, n } = cache.current.data;

    ctx.fillStyle = '#0A0D18';
    ctx.fillRect(0, 0, w, h);

    const padL = 30;
    const padR = 12;
    const padT = 58;
    const bandH = Math.max(16, Math.min(26, h * 0.075));
    const axisH = 18;
    const padB = bandH + axisH + 12;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const X = (l: number) => padL + ((l - L_MIN) / (L_MAX - L_MIN)) * pw;
    const Y = (v: number) => padT + ph - v * ph * 0.92;

    // grid
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let l = 200; l <= 1200; l += 200) {
      ctx.beginPath();
      ctx.moveTo(X(l), padT);
      ctx.lineTo(X(l), padT + ph);
      ctx.stroke();
    }
    for (let v = 0.25; v <= 1; v += 0.25) {
      ctx.beginPath();
      ctx.moveTo(padL, Y(v));
      ctx.lineTo(padL + pw, Y(v));
      ctx.stroke();
    }

    // visible window shading
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    ctx.fillRect(X(380), padT, X(750) - X(380), ph);
    ctx.fillStyle = 'rgba(148,163,184,0.55)';
    ctx.font = '600 12px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('UV', (padL + X(380)) / 2, padT + 10);
    ctx.fillText('VISIBLE', (X(380) + X(750)) / 2, padT + 10);
    ctx.fillText('INFRARED', (X(750) + padL + pw) / 2, padT + 10);

    // filled area — coloured within the visible band
    const colW = Math.max(1, pw / n);
    for (let i = 0; i < n; i += 2) {
      const l = L_MIN + i * STEP;
      const x = X(l);
      const y = Y(abs[i]);
      if (l >= 380 && l <= 750) ctx.fillStyle = rgbString(wavelengthToRgb(l), 0.42);
      else ctx.fillStyle = l < 380 ? 'rgba(167,139,250,0.14)' : 'rgba(248,113,113,0.10)';
      ctx.fillRect(x, y, colW * 2 + 0.5, padT + ph - y);
    }

    // Sun (5,772 K) reference curve when toggled
    if (compareSun) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(56,189,248,0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < n; i += 2) {
        const x = X(L_MIN + i * STEP);
        const y = Y(SUN_CONT[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(56,189,248,0.9)';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Sun 5,772 K', X(502), Y(1) + 12);
    }

    // continuum (pure Planck) dashed
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(226,232,240,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < n; i += 2) {
      const x = X(L_MIN + i * STEP);
      const y = Y(cont[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // observed spectrum
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(251,191,36,0.6)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = X(L_MIN + i * STEP);
      const y = Y(abs[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Wien peak marker
    const peak = wienPeakNm(T);
    ctx.fillStyle = '#FBBF24';
    ctx.font = '600 12px ui-monospace, monospace';
    if (peak >= L_MIN && peak <= L_MAX) {
      const px = X(peak);
      ctx.strokeStyle = 'rgba(251,191,36,0.7)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT + 14);
      ctx.lineTo(px, padT + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = px > w - 80 ? 'right' : px < 80 ? 'left' : 'center';
      ctx.fillText(`λpeak ${peak.toFixed(0)} nm`, px, padT + 24);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(`◀ λpeak ${peak.toFixed(0)} nm (UV)`, padL + 4, padT + 24);
    }

    // element labels for visible lines (using real spectral line names + horizontal de-collision)
    ctx.font = '700 12px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    const candidates: Array<{ x: number; y: number; text: string; color: string; alpha: number; priority: number }> = [];
    for (const el of ELEMENTS) {
      if (!params.enabled.includes(el.id)) continue;
      const s = lineStrength(el, T);
      if (s < 0.14) continue;
      for (const ln of el.lines) {
        if (ln.nm < L_MIN + 15 || ln.nm > L_MAX - 15) continue;
        const x = X(ln.nm);
        const idx = Math.round((ln.nm - L_MIN) / STEP);
        const y = Y(abs[idx]) + 4;
        candidates.push({
          x,
          y,
          text: ln.label,
          color: el.color,
          alpha: Math.min(1, s + 0.15),
          priority: s * ln.weight,
        });
      }
    }
    candidates.sort((a, b) => b.priority - a.priority);
    const placed: Array<{ x: number; row: number }> = [];
    for (const c of candidates) {
      let row = 0;
      const collides = (r: number) => placed.some((p) => p.row === r && Math.abs(p.x - c.x) < 24);
      if (collides(0)) row = 1;
      if (row === 1 && collides(1)) continue;
      placed.push({ x: c.x, row });
      const stem = row === 0 ? 8 : 19;
      ctx.globalAlpha = c.alpha;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y + stem);
      ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y + stem + 9);
    }
    ctx.globalAlpha = 1;

    // cached rainbow band with absorption barcode (recomputed only when T, elements, or size changes)
    const by = padT + ph + 8;
    const barcodeKey = `${key}|${Math.round(pw)}|${Math.round(bandH)}`;
    if (!barcodeCache.current || barcodeCache.current.key !== barcodeKey) {
      barcodeCache.current = {
        key: barcodeKey,
        canvas: renderBarcodeStrip(T, params.enabled, w, bandH, padL, pw),
      };
    }
    ctx.drawImage(barcodeCache.current.canvas, padL, by, pw, bandH);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeRect(padL + 0.5, by + 0.5, pw - 1, bandH - 1);

    // x axis labels
    ctx.fillStyle = 'rgba(148,163,184,0.9)';
    ctx.font = '12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let l = 200; l <= (w < 480 ? 800 : 1000); l += 200) ctx.fillText(String(l), X(l), by + bandH + 13);
    ctx.textAlign = 'right';
    ctx.fillText('1200 nm', padL + pw, by + bandH + 13);
    ctx.save();
    ctx.translate(11, padT + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('relative brightness', 0, 0);
    ctx.restore();

    // star preview (top right)
    const rgb = kelvinToRgb(T);
    const sr = Math.min(22, h * 0.07);
    const sx = w - padR - sr - 6;
    const sy = 22;
    const pulse = reducedMotion ? 1 : 1 + 0.06 * Math.sin(t * 2.5);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 2.4 * pulse);
    g.addColorStop(0, rgbString(rgb, 1));
    g.addColorStop(0.42, rgbString(rgb, 0.85));
    g.addColorStop(0.6, rgbString(rgb, 0.25));
    g.addColorStop(1, rgbString(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 2.4 * pulse, 0, Math.PI * 2);
    ctx.fill();
  });

  const T = params.temperature;
  const cls = spectralClass(T);
  const flux = Math.pow(T / SUN_TEMP, 4);
  const info = useMemo(() => ({ peak: wienPeakNm(T) }), [T]);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full touch-none" aria-label="Blackbody spectrum with absorption lines" />
      <div className="pointer-events-none absolute left-2 top-2 flex max-w-[calc(100%-4.5rem)] flex-wrap gap-1.5">
        <Badge label="T" value={`${Math.round(T).toLocaleString()} K`} tone="gold" />
        <Badge label="λpeak" value={`${info.peak.toFixed(0)} nm`} />
        <Badge label="class" value={cls} tone="violet" />
        <Badge label="F/F☉" value={flux < 10 ? flux.toFixed(2) : flux.toFixed(0)} />
      </div>
      <div className="pointer-events-auto absolute right-2 top-[56px]">
        <button
          type="button"
          onClick={() => setCompareSun((c) => !c)}
          aria-pressed={compareSun}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold backdrop-blur-md transition ${
            compareSun
              ? 'border-sky-400/50 bg-sky-400/20 text-sky-200'
              : 'border-white/10 bg-black/50 text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          vs Sun
        </button>
      </div>
    </div>
  );
}
