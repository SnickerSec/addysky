'use client';

import { useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import {
  CRASH_RADIUS_AU,
  initialBody,
  orbitElements,
  verletAdvance,
  type Body,
  type OrbitalParams,
} from '@/lib/physics/orbital';
import { kelvinToRgb, rgbString } from '@/lib/physics/blackbody';
import { Badge, FateTag } from './Badge';

interface SimState {
  key: string;
  body: Body;
  trail: Array<{ x: number; y: number }>;
  status: 'flying' | 'crashed' | 'escaped';
  statusAt: number;
  sparks: Array<{ x: number; y: number; vx: number; vy: number; life: number }>;
  view: { cx: number; cy: number; scale: number } | null;
}

const STARS = makeStarfield(140, 11);
const SPEEDS = [0.5, 1, 2] as const;

export function OrbitalStage({ params }: { params: OrbitalParams }) {
  const el = useMemo(() => orbitElements(params), [params]);
  const key = `${params.starMass}|${params.distance}|${params.velocity}`;
  const sim = useRef<SimState | null>(null);
  const [paused, setPaused] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const speed = SPEEDS[speedIdx];
  const restart = () => {
    sim.current = null;
    setPaused(false);
  };

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    const mu = el.mu;
    if (!sim.current || sim.current.key !== key) {
      sim.current = {
        key,
        body: initialBody(params),
        trail: [],
        status: 'flying',
        statusAt: t,
        sparks: [],
        view: sim.current?.view ?? null,
      };
    }
    const s = sim.current;

    // ---- target view: fit the predicted conic (bound) or a wide field (unbound/crash)
    const d = params.distance;
    let cx = 0;
    let halfW = d * 2.4;
    let halfH = d * 2.4;
    if (el.fate === 'circular' || el.fate === 'ellipse') {
      const other = params.velocity >= el.vCircKms ? el.apoapsis! : el.periapsis;
      cx = (d - other) / 2;
      halfW = (d + other) / 2;
      halfH = el.semiMajor! * Math.sqrt(Math.max(0, 1 - el.eccentricity ** 2));
      halfW = Math.max(halfW, d * 0.6);
      halfH = Math.max(halfH, d * 0.6);
    } else if (el.fate === 'crash') {
      cx = d / 2;
      halfW = d * 0.75;
      halfH = d * 0.75;
    }
    const pad = 1.18;
    const targetScale = Math.max(1e-3, Math.min(w / (2 * halfW * pad), Math.max(10, h - 24) / (2 * halfH * pad)));
    if (!s.view || !(s.view.scale > 0)) s.view = { cx, cy: 0, scale: targetScale };
    const k = 1 - Math.exp(-dt * 6);
    s.view.cx += (cx - s.view.cx) * k;
    s.view.scale += (targetScale - s.view.scale) * k;
    const sc = s.view.scale;
    const X = (x: number) => w / 2 + (x - s.view!.cx) * sc;
    const Y = (y: number) => h / 2 - y * sc;

    // ---- integrate
    const tCirc = 2 * Math.PI * Math.sqrt((d * d * d) / mu);
    const effDt = paused ? 0 : dt * speed;
    if (s.status === 'flying' && effDt > 0) {
      verletAdvance(s.body, mu, (tCirc / 4.5) * effDt, tCirc / 1500);
      const r = Math.hypot(s.body.x, s.body.y);
      s.trail.push({ x: s.body.x, y: s.body.y });
      const maxTrail = el.periodYears ? Math.min(1400, Math.ceil((el.periodYears / tCirc) * 4.5 * 60 * 1.05)) : 900;
      if (s.trail.length > maxTrail) s.trail.splice(0, s.trail.length - maxTrail);
      if (r < CRASH_RADIUS_AU * 1.05) {
        s.status = 'crashed';
        s.statusAt = t;
        for (let i = 0; i < (reducedMotion ? 16 : 70); i++) {
          const a = Math.random() * Math.PI * 2;
          const v = 30 + Math.random() * 140;
          s.sparks.push({ x: X(s.body.x), y: Y(s.body.y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
        }
      } else {
        const px = X(s.body.x);
        const py = Y(s.body.y);
        if (el.energy >= 0 && (px < -40 || px > w + 40 || py < -40 || py > h + 40)) {
          s.status = 'escaped';
          s.statusAt = t;
        }
      }
    } else if (s.status !== 'flying' && !paused && t - s.statusAt > 2.6) {
      sim.current = { ...s, body: initialBody(params), trail: [], status: 'flying', statusAt: t, sparks: [] };
    }

    // ---- draw background
    const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#131A2E');
    bg.addColorStop(1, '#080A12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);

    // launch-distance reference circle (the circle you're aiming for)
    ctx.save();
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = 'rgba(129,140,248,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(X(0), Y(0), d * sc, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // predicted conic (ghost)
    const p = (el.h * el.h) / mu;
    const omega = params.velocity >= el.vCircKms ? 0 : Math.PI;
    ctx.save();
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = 'rgba(251,191,36,0.22)';
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 360; i++) {
      const th = (i / 360) * Math.PI * 2;
      const den = 1 + el.eccentricity * Math.cos(th - omega);
      if (den < 0.04) {
        started = false;
        continue;
      }
      const r = p / den;
      if (r > d * 60) {
        started = false;
        continue;
      }
      const x = X(r * Math.cos(th));
      const y = Y(r * Math.sin(th));
      if (!started) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      started = true;
    }
    ctx.stroke();
    ctx.restore();

    // star
    const starT = 5772 * Math.pow(params.starMass, 0.55);
    const rgb = kelvinToRgb(starT);
    const starR = Math.max(6, Math.min(16, CRASH_RADIUS_AU * sc * 0.8 + 4 * Math.sqrt(params.starMass)));
    const pulse = reducedMotion ? 1 : 1 + 0.04 * Math.sin(t * 2.2);
    const glow = ctx.createRadialGradient(X(0), Y(0), 0, X(0), Y(0), starR * 5 * pulse);
    glow.addColorStop(0, rgbString(rgb, 0.9));
    glow.addColorStop(0.25, rgbString(rgb, 0.35));
    glow.addColorStop(1, rgbString(rgb, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(X(0), Y(0), starR * 5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF8E7';
    ctx.beginPath();
    ctx.arc(X(0), Y(0), starR, 0, Math.PI * 2);
    ctx.fill();
    // danger zone
    ctx.strokeStyle = 'rgba(251,113,133,0.35)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.arc(X(0), Y(0), Math.max(starR + 3, CRASH_RADIUS_AU * sc), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // trail
    const n = s.trail.length;
    if (n > 1) {
      ctx.lineCap = 'round';
      for (let i = 1; i < n; i++) {
        const a = i / n;
        ctx.strokeStyle = `rgba(165,180,252,${0.06 + a * 0.75})`;
        ctx.lineWidth = 1 + a * 2.2;
        ctx.beginPath();
        ctx.moveTo(X(s.trail[i - 1].x), Y(s.trail[i - 1].y));
        ctx.lineTo(X(s.trail[i].x), Y(s.trail[i].y));
        ctx.stroke();
      }
    }

    // planet
    if (s.status === 'flying') {
      const px = X(s.body.x);
      const py = Y(s.body.y);
      const pg = ctx.createRadialGradient(px, py, 0, px, py, 14);
      pg.addColorStop(0, 'rgba(147,197,253,0.9)');
      pg.addColorStop(1, 'rgba(147,197,253,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DBEAFE';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // velocity vector
      const sp = Math.hypot(s.body.vx, s.body.vy);
      if (sp > 0) {
        const L = 16 + Math.min(40, (sp / (el.vCircKms / 4.74)) * 20);
        const ux = s.body.vx / sp;
        const uy = -s.body.vy / sp;
        ctx.strokeStyle = 'rgba(251,191,36,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + ux * L, py + uy * L);
        ctx.stroke();
        ctx.fillStyle = 'rgba(251,191,36,0.85)';
        ctx.beginPath();
        ctx.moveTo(px + ux * (L + 6), py + uy * (L + 6));
        ctx.lineTo(px + ux * L - uy * 4, py + uy * L + ux * 4);
        ctx.lineTo(px + ux * L + uy * 4, py + uy * L - ux * 4);
        ctx.fill();
      }
    }

    // crash sparks
    for (const sp of s.sparks) {
      sp.life -= dt * 0.9;
      if (sp.life <= 0) continue;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.97;
      sp.vy *= 0.97;
      ctx.fillStyle = `rgba(253,186,116,${sp.life})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.2 + sp.life * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // escape arrow
    if (s.status === 'escaped' && n > 0) {
      const last = s.trail[n - 1];
      const ang = Math.atan2(-last.y, last.x);
      const ex = Math.min(w - 24, Math.max(24, X(last.x)));
      const ey = Math.min(h - 24, Math.max(24, Y(last.y)));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = `rgba(52,211,153,${0.6 + 0.4 * Math.sin(t * 8)})`;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 8);
      ctx.fill();
      ctx.restore();
    }
  });

  return (
    <div className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        onPointerDown={restart}
        aria-label="Orbital sandbox simulation. Tap to relaunch the planet."
      />
      <div className="pointer-events-none absolute left-2 top-2 flex max-w-[calc(100%-1rem)] flex-wrap gap-1.5">
        <Badge label="e" value={el.eccentricity.toFixed(3)} />
        <Badge label="T" value={el.periodYears ? `${el.periodYears.toFixed(2)} yr` : '∞'} />
        <Badge label="ε" value={`${el.energyKms >= 0 ? '+' : ''}${el.energyKms.toFixed(0)} km²/s²`} />
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-end justify-between gap-2">
        <FateTag fate={el.fate} />
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/10 bg-black/55 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play orbit simulation' : 'Pause orbit simulation'}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
            aria-label={`Simulation speed ${speed}x — click to change`}
            className="h-8 rounded-lg px-2 font-mono text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            {speed}×
          </button>
          <button
            type="button"
            onClick={restart}
            aria-label="Relaunch planet"
            className="flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-gold-soft transition hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Relaunch</span>
          </button>
        </div>
      </div>
    </div>
  );
}
