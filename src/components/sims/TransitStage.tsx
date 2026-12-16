'use client';

import { useMemo, useRef, useState } from 'react';
import { Lock, Pause, Play, Sparkles, Unlock } from 'lucide-react';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import { relativeFlux, relativeFluxLimbDarkened, transitGeometry, type TransitParams } from '@/lib/physics/transit';
import { Badge } from './Badge';

const STARS = makeStarfield(90, 23);
const SAMPLES = 360;
const SPEEDS = [0.5, 1, 2] as const;

export interface TransitStageParams extends TransitParams {
  ghostDepth: number;
  referenceDepth?: number;
}

export function TransitStage({ params }: { params: TransitStageParams }) {
  const g = useMemo(() => transitGeometry(params), [params]);
  const [paused, setPaused] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [limbDarkening, setLimbDarkening] = useState(false);
  const hasRef = (params.referenceDepth ?? 0) > 0;
  const [fixedScale, setFixedScale] = useState(hasRef);
  const speed = SPEEDS[speedIdx];
  const span = Math.max(2.2, 1 + g.k + 0.9); // half-width of the sky window in stellar radii

  const curves = useMemo(() => {
    const own = new Float32Array(SAMPLES);
    const ghost = new Float32Array(SAMPLES);
    const kG = params.ghostDepth > 0 ? Math.sqrt(params.ghostDepth) : 0;
    const fluxFn = limbDarkening ? relativeFluxLimbDarkened : relativeFlux;
    for (let i = 0; i < SAMPLES; i++) {
      const u = -span + (2 * span * i) / (SAMPLES - 1);
      own[i] = fluxFn(u, g.impact, g.k);
      ghost[i] = kG > 0 ? fluxFn(u, 0, kG) : 1;
    }
    return { own, ghost };
  }, [g, span, params.ghostDepth, limbDarkening]);
  const phase = useRef(0);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    if (!paused) {
      phase.current = (phase.current + (dt * speed) / 5.5) % 1;
    }
    const u = -span + 2 * span * phase.current; // planet sky-x in stellar radii

    ctx.fillStyle = '#080A12';
    ctx.fillRect(0, 0, w, h);

    const sceneH = Math.round(h * 0.54);
    drawStarfield(ctx, STARS, w, sceneH, t, reducedMotion);

    // ---- sky scene
    const cx = w / 2;
    const cy = sceneH / 2 + 16;
    const Rpx = Math.min(w / (2 * span) * 0.95, sceneH * 0.33);
    const toX = (x: number) => cx + x * Rpx;
    const toY = (y: number) => cy - y * Rpx;

    // corona glow
    const halo = ctx.createRadialGradient(cx, cy, Rpx * 0.8, cx, cy, Rpx * 1.7);
    halo.addColorStop(0, 'rgba(253,224,171,0.35)');
    halo.addColorStop(1, 'rgba(253,224,171,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, Rpx * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // limb-darkened disk (visual)
    const disk = ctx.createRadialGradient(cx - Rpx * 0.15, cy - Rpx * 0.15, 0, cx, cy, Rpx);
    disk.addColorStop(0, '#FFF7E0');
    disk.addColorStop(0.55, '#FDE3A7');
    disk.addColorStop(0.85, '#F7B35B');
    disk.addColorStop(1, '#D9792F');
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.arc(cx, cy, Rpx, 0, Math.PI * 2);
    ctx.fill();
    // granulation shimmer
    ctx.globalAlpha = 0.04;
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + t * 0.15;
      const rr = Rpx * (0.25 + 0.6 * ((i * 37) % 10) / 10);
      ctx.fillStyle = i % 2 ? '#FFFFFF' : '#B45309';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, Rpx * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // projected planet path
    const pathY = toY(-g.impact);
    const onScreen = pathY > 6 && pathY < sceneH - 6;
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(129,140,248,0.45)';
    ctx.lineWidth = 1;
    if (onScreen) {
      ctx.beginPath();
      ctx.moveTo(0, pathY);
      ctx.lineTo(w, pathY);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // planet
    const pr = Math.max(1.6, g.k * Rpx);
    if (onScreen) {
      const px = toX(u);
      ctx.fillStyle = '#05060B';
      ctx.beginPath();
      ctx.arc(px, pathY, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(147,197,253,0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, pathY, pr + 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(147,197,253,0.85)';
      ctx.font = '600 11px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`▼ planet passes ${g.impact.toFixed(1)} R★ below the disk`, cx, sceneH - 8);
    }

    // ---- light curve plot
    const top = sceneH + 8;
    const padL = 46;
    const padR = 10;
    const plotH = h - top - 24;
    const pw = w - padL - padR;
    const ownMin = Math.min(...curves.own);
    const ghostMin = params.ghostDepth > 0 ? Math.min(...curves.ghost) : 1;
    const refDepth = params.referenceDepth ?? 0;
    const minF = fixedScale
      ? Math.min(1 - Math.max(refDepth || 0.015, g.depth), ownMin, ghostMin)
      : Math.min(ownMin, ghostMin);
    const depthSpan = Math.max(1 - minF, fixedScale ? Math.max(refDepth * 1.4, 0.015) : 0.0004) * 1.3;
    const fy = (f: number) => top + 6 + ((1 - f) / depthSpan) * (plotH - 10);
    const sx = (i: number) => padL + (i / (SAMPLES - 1)) * pw;

    ctx.fillStyle = 'rgba(20,25,40,0.9)';
    ctx.fillRect(padL, top, pw, plotH);
    ctx.strokeStyle = 'rgba(148,163,184,0.15)';
    ctx.strokeRect(padL + 0.5, top + 0.5, pw - 1, plotH - 1);

    // y ticks
    ctx.fillStyle = 'rgba(148,163,184,0.9)';
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'right';
    const ticks = [1, 1 - depthSpan / 2, 1 - depthSpan / 1.35];
    for (const f of ticks) {
      const y = fy(f);
      if (y > top + plotH) continue;
      ctx.fillText(f.toFixed(depthSpan < 0.004 ? 4 : 3), padL - 4, y + 3);
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();
    }

    // reference depth target line (e.g., 1.0% in Case 3.1)
    if (refDepth > 0) {
      const ry = fy(1 - refDepth);
      if (ry >= top && ry <= top + plotH) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(251,191,36,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, ry);
        ctx.lineTo(padL + pw, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(251,191,36,0.85)';
        ctx.font = '600 9px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`target ${(refDepth * 100).toFixed(1)}% dip`, padL + pw - 4, ry - 4);
      }
    }

    // ghost (mystery) curve
    if (params.ghostDepth > 0) {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(251,191,36,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < SAMPLES; i++) {
        const y = fy(curves.ghost[i]);
        if (i === 0) ctx.moveTo(sx(i), y);
        else ctx.lineTo(sx(i), y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // full predicted curve (faint) + live-drawn portion
    ctx.strokeStyle = 'rgba(165,180,252,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < SAMPLES; i++) {
      const y = fy(curves.own[i]);
      if (i === 0) ctx.moveTo(sx(i), y);
      else ctx.lineTo(sx(i), y);
    }
    ctx.stroke();
    const upto = Math.floor(phase.current * (SAMPLES - 1));
    ctx.strokeStyle = '#A5B4FC';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(129,140,248,0.8)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    for (let i = 0; i <= upto; i++) {
      const y = fy(curves.own[i]);
      if (i === 0) ctx.moveTo(sx(i), y);
      else ctx.lineTo(sx(i), y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    // cursor dot (live flux matching uniform or limb-darkened model)
    const liveF = limbDarkening ? relativeFluxLimbDarkened(u, g.impact, g.k) : relativeFlux(u, g.impact, g.k);
    const cxp = padL + phase.current * pw;
    ctx.fillStyle = '#E0E7FF';
    ctx.beginPath();
    ctx.arc(cxp, fy(liveF), 3.5, 0, Math.PI * 2);
    ctx.fill();

    // time axis (hours from mid-transit)
    const hoursAt = (x: number) => {
      const s = Math.max(-1, Math.min(1, x / g.aOverR));
      return ((Math.asin(s) / (2 * Math.PI)) * g.periodDays * 24);
    };
    ctx.fillStyle = 'rgba(148,163,184,0.9)';
    ctx.textAlign = 'center';
    const hEdge = hoursAt(span);
    ctx.fillText(`${(-hEdge).toFixed(1)} h`, padL + 18, top + plotH + 14);
    ctx.fillText('mid-transit', padL + pw / 2, top + plotH + 14);
    ctx.fillText(`+${hEdge.toFixed(1)} h`, padL + pw - 18, top + plotH + 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(165,180,252,0.8)';
    ctx.fillText('F / F₀', padL + 6, top + plotH - 6);
  });

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full touch-none" aria-label="Exoplanet transit with live light curve" />
      <div className="pointer-events-none absolute left-2 top-2 flex max-w-[calc(100%-1rem)] flex-wrap gap-1.5">
        <Badge label="dip" value={g.transits ? `${(g.depth * 100).toFixed(3)}%` : 'none'} tone="gold" />
        <Badge label="Rp/R★" value={g.k.toFixed(3)} />
        <Badge label="P" value={`${g.periodDays.toFixed(1)} d`} tone="violet" />
        <Badge label="b" value={g.impact.toFixed(2)} />
        {g.transits && <Badge label="dur" value={`${g.durationHours.toFixed(1)} h`} />}
        {params.ghostDepth > 0 && <Badge label="mystery" value={`${(params.ghostDepth * 100).toFixed(2)}%`} tone="gold" />}
      </div>
      <div className="pointer-events-auto absolute right-2 top-[calc(54%-40px)] flex items-center gap-1 rounded-xl border border-white/10 bg-black/55 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Play transit simulation' : 'Pause transit simulation'}
          className="grid h-7 w-7 place-items-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
        >
          {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
          aria-label={`Transit playback speed ${speed}x`}
          className="h-7 rounded-lg px-1.5 font-mono text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
        >
          {speed}×
        </button>
        <button
          type="button"
          onClick={() => setFixedScale((f) => !f)}
          aria-pressed={fixedScale}
          title={fixedScale ? 'Y-axis scale locked so depth changes visibly' : 'Y-axis auto-scales to current dip'}
          className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition ${
            fixedScale ? 'bg-gold/20 text-gold-soft' : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          {fixedScale ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
          <span className="hidden sm:inline">{fixedScale ? 'Fixed Y' : 'Auto Y'}</span>
        </button>
        <button
          type="button"
          onClick={() => setLimbDarkening((l) => !l)}
          aria-pressed={limbDarkening}
          title="Toggle stellar limb darkening (curved U-bottom vs uniform disk)"
          className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition ${
            limbDarkening ? 'bg-nebula/25 text-nebula-soft' : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          <span className="hidden sm:inline">Limb</span>
        </button>
      </div>
    </div>
  );
}
