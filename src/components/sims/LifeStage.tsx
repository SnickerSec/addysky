'use client';

import { useMemo, useRef } from 'react';
import { drawStarfield, makeStarfield, useAnimatedCanvas } from '@/lib/useCanvas';
import { kelvinToRgb, rgbString } from '@/lib/physics/blackbody';
import { describeLife, formatWide, lifeStages, lifetimeText, mainSequenceTemp, stageAt } from '@/lib/physics/stars';
import { Badge } from './Badge';

export interface LifeParams {
  mass: number;
  /** 0–100 along the stage bar. */
  life: number;
}

/** Star life cycle. Sizes are only suggestive: a supergiant drawn to scale would hide everything else. */
export function LifeStageView({ params }: { params: LifeParams }) {
  const stars = useMemo(() => makeStarfield(90, 23), []);
  const { mass, life } = params;
  const stages = lifeStages(mass);
  const stage = stageAt(mass, life);
  const shownR = useRef(0);

  const canvasRef = useAnimatedCanvas((ctx, w, h, dt, t, reduced) => {
    ctx.fillStyle = '#080B16';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, stars, w, h, t, reduced);

    const top = 44;
    const bottom = 118;
    const room = Math.max(24, Math.min(w, h - top - bottom) / 2);
    const cx = w / 2;
    const cy = top + (h - top - bottom) / 2;
    const f = Math.min(1, (life - stage.from) / (stage.to - stage.from)); // progress through this stage
    const msR = room * (0.2 + 0.1 * Math.log10(mass / 0.08));

    const disc = (r: number, T: number, halo = 1.9) => {
      const rgb = kelvinToRgb(T);
      const pulse = reduced ? 1 : 1 + 0.03 * Math.sin(t * 1.6);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * halo * pulse);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.25 / halo, rgbString(rgb, 1));
      g.addColorStop(1 / halo, rgbString(rgb, 0.85));
      g.addColorStop(Math.min(0.99, 1.1 / halo), rgbString(rgb, 0.3));
      g.addColorStop(1, rgbString(rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r * halo * pulse, 0, Math.PI * 2);
      ctx.fill();
    };
    const cloud = (r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
      g.addColorStop(0, `rgba(${color},${alpha * 0.15})`);
      g.addColorStop(0.75, `rgba(${color},${alpha})`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const T = mainSequenceTemp(mass);
    const target =
      stage.id === 'protostar' ? msR * (2 - f) : stage.id === 'main' ? msR * (1 + 0.2 * f)
      : stage.id === 'giant' ? room * (0.5 + 0.2 * f) : stage.id === 'supergiant' ? room * (0.65 + 0.2 * f) : 0;
    shownR.current = reduced || target === 0 ? target : shownR.current + (target - shownR.current) * (1 - Math.exp(-dt * 10));
    const r = Math.max(2, shownR.current);

    switch (stage.id) {
      case 'protostar':
        cloud(room * (1.15 - 0.3 * f), '251,146,60', 0.22);
        disc(r, 2500 + 500 * f, 2.2);
        break;
      case 'main':
        disc(r, T);
        break;
      case 'giant': // redder than its true ~3,500 K color, so it reads as a red giant
        disc(r, 2500 - 300 * f, 1.35);
        break;
      case 'supergiant':
        disc(r, mass > 40 ? 9000 : 2200 - 200 * f, 1.25);
        break;
      case 'nebula':
        cloud(room * (0.7 + 0.45 * f), '45,212,191', 0.5 * (1 - 0.5 * f));
        cloud(room * (0.55 + 0.35 * f), '244,114,182', 0.35 * (1 - 0.5 * f));
        disc(5, 30000, 3);
        break;
      case 'supernova': // moves only with the slider, so nothing flashes
        cloud(room * (0.35 + 0.95 * f), '251,146,60', 0.75 * (1 - 0.6 * f));
        cloud(room * (0.25 + 0.6 * f), '186,230,253', 0.8 * (1 - 0.7 * f));
        disc(8 * (1 - 0.6 * f) + 2, 30000, 4);
        break;
      case 'white_dwarf':
        disc(7, mass < 0.25 ? 9000 : 26000 - 18000 * f, 2.6);
        break;
      case 'neutron_star': {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(0.5 + (reduced ? 0 : 0.25 * Math.sin(t * 0.8)));
        for (const dir of [-1, 1]) {
          const g = ctx.createLinearGradient(0, 0, 0, dir * room);
          g.addColorStop(0, 'rgba(125,211,252,0.75)');
          g.addColorStop(1, 'rgba(125,211,252,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-room * 0.14, dir * room);
          ctx.lineTo(room * 0.14, dir * room);
          ctx.fill();
        }
        ctx.restore();
        disc(4, 40000, 3);
        break;
      }
      case 'black_hole': {
        const R = room * 0.32;
        ctx.save();
        ctx.translate(cx, cy);
        const g = ctx.createRadialGradient(0, 0, R, 0, 0, R * 2.6);
        g.addColorStop(0, 'rgba(253,186,116,0.95)');
        g.addColorStop(0.4, 'rgba(234,88,12,0.5)');
        g.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.scale(1, 0.38);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, R * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FED7AA';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
    }
  });

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label={describeLife(mass, life).replace('Telemetry: a', 'Star life cycle: a')} />
      <div className="pointer-events-none absolute left-2 right-2 top-2 flex flex-wrap gap-1.5">
        <Badge label="mass" value={`${formatWide(mass)} M☉`} tone="gold" />
        <Badge label="main sequence" value={lifetimeText(mass)} />
      </div>
      <div className="pointer-events-none absolute inset-x-3 bottom-3" aria-hidden>
        <p className="font-display text-xl leading-tight text-white">{stage.name}</p>
        <p className="mt-0.5 min-h-10 text-sm leading-snug text-slate-300">{stage.note}</p>
        <div className="mt-2 flex gap-1">
          {stages.map((s) => (
            <span key={s.id} className="h-2 overflow-hidden rounded-full bg-white/15" style={{ flexGrow: s.to - s.from, flexBasis: 0 }}>
              <span className="block h-full bg-gold" style={{ width: `${Math.max(0, Math.min(1, (life - s.from) / (s.to - s.from))) * 100}%` }} />
            </span>
          ))}
        </div>
        <p className="mt-1 text-xs text-haze">Sizes and times aren’t to scale</p>
      </div>
    </div>
  );
}
