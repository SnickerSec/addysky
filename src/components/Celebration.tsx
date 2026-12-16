'use client';

import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  hue: number;
  spin: number;
  star: boolean;
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

/** Full-screen canvas star-burst. Fires a new burst whenever `trigger` changes (non-zero). */
export function Celebration({ trigger, originY = 0.38 }: { trigger: number; originY?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!trigger) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ox = w / 2;
    const oy = h * originY;
    const palette = [45, 43, 235, 245, 350, 160, 200];
    const parts: Particle[] = [];
    const add = (n: number, speed: number, delay: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.75);
        parts.push({
          x: ox,
          y: oy,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 120,
          life: -delay,
          max: 1.4 + Math.random() * 1.1,
          size: 2 + Math.random() * 4.5,
          hue: palette[Math.floor(Math.random() * palette.length)],
          spin: Math.random() * 6,
          star: Math.random() < 0.55,
        });
      }
    };
    add(110, Math.min(w, 700) * 1.1, 0);
    add(70, Math.min(w, 700) * 0.7, 0.25);
    let raf = 0;
    let last = performance.now();
    let ringT = 0;
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - last) / 1000));
      last = now;
      ringT += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // expanding shock ring
      if (ringT < 0.9) {
        const r = ringT * Math.min(w, h) * 0.9;
        ctx.strokeStyle = `rgba(251,191,36,${0.55 * (1 - ringT / 0.9)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.stroke();
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 120);
        g.addColorStop(0, `rgba(255,240,200,${0.7 * (1 - ringT / 0.9)})`);
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g;
        ctx.fillRect(ox - 120, oy - 120, 240, 240);
      }
      let alive = 0;
      ctx.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        p.life += dt;
        if (p.life < 0) {
          alive++;
          continue;
        }
        if (p.life > p.max) continue;
        alive++;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = 1 - p.life / p.max;
        ctx.fillStyle = `hsla(${p.hue},95%,${65 + 15 * k}%,${k})`;
        if (p.star) drawStar(ctx, p.x, p.y, p.size * (0.6 + k * 0.6), p.life * p.spin);
        else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.5 * k + 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      if (alive > 0) raf = requestAnimationFrame(loop);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [trigger, originY]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[80] h-full w-full" />;
}
