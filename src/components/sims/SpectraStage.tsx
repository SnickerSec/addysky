'use client';

import { useMemo, useRef } from 'react';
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

// Pre-rendered rainbow strip colours
const RAINBOW: string[] = [];
for (let l = 380; l <= 750; l++) RAINBOW.push(rgbString(wavelengthToRgb(l)));

export function SpectraStage({ params }: { params: SpectraParams }) {
  const shownT = useRef(params.temperature);
  const enabledKey = params.enabled.join(',');
  const cache = useRef<{ key: string; data: ReturnType<typeof computeSpectrum> } | null>(null);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t) => {
    // ease the displayed temperature toward the slider for buttery motion
    const target = params.temperature;
    const cur = shownT.current;
    const next = Math.abs(target - cur) < 2 ? target : cur + (target - cur) * (1 - Math.exp(-dt * 10));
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

    // element labels for visible lines
    ctx.font = '700 12px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    for (const el of ELEMENTS) {
      if (!params.enabled.includes(el.id)) continue;
      const s = lineStrength(el, T);
      if (s < 0.12) continue;
      for (const ln of el.lines) {
        const x = X(ln.nm);
        const idx = Math.round((ln.nm - L_MIN) / STEP);
        const y = Y(abs[idx]) + 4;
        ctx.globalAlpha = Math.min(1, s + 0.15);
        ctx.strokeStyle = el.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 8);
        ctx.stroke();
        ctx.fillStyle = el.color;
        ctx.fillText(el.short, x, y + 17);
      }
      ctx.globalAlpha = 1;
    }

    // rainbow band with absorption barcode
    const by = padT + ph + 8;
    const bx0 = X(380);
    const bx1 = X(750);
    for (let l = 380; l <= 750; l++) {
      const x = X(l);
      ctx.fillStyle = RAINBOW[l - 380];
      ctx.fillRect(x, by, (bx1 - bx0) / 370 + 0.6, bandH);
    }
    for (let l = 380; l <= 750; l += 0.5) {
      const tr = absorptionAt(l, T, params.enabled);
      if (tr > 0.97) continue;
      ctx.fillStyle = `rgba(5,6,12,${Math.min(0.95, (1 - tr) * 1.15)})`;
      ctx.fillRect(X(l) - 0.6, by, 1.4, bandH);
    }
    // dim outside visible
    ctx.fillStyle = 'rgba(167,139,250,0.12)';
    ctx.fillRect(padL, by, bx0 - padL, bandH);
    ctx.fillStyle = 'rgba(248,113,113,0.08)';
    ctx.fillRect(bx1, by, padL + pw - bx1, bandH);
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
    const pulse = 1 + 0.06 * Math.sin(t * 2.5);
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
    </div>
  );
}
