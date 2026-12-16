'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface Point {
  x: number;
  y: number;
}

export interface CombatVfxHandle {
  launchBolt: (from: Point, to: Point, opts?: { color?: string; trail?: string; duration?: number; impactParticles?: number }) => void;
  burst: (at: Point, opts?: { color?: string; count?: number; radius?: number; ring?: boolean }) => void;
  supernova: (at: Point, color?: string) => void;
  shieldDome: (at: Point) => void;
  powerSurge: (at: Point, color?: string) => void;
  enemyStrike: (from: Point, to: Point, blocked: boolean, heavy?: boolean) => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  star: boolean;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  r0: number;
  r1: number;
  color: string;
  lineWidth: number;
}

interface Bolt {
  from: Point;
  to: Point;
  ctrl: Point;
  life: number;
  max: number;
  color: string;
  trail: string;
  impactParticles: number;
  impacted: boolean;
}

function drawFourStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.34;
    const a = (i * Math.PI) / 4;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function quadPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export const CombatVfxCanvas = forwardRef<CombatVfxHandle>(function CombatVfxCanvas(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sparksRef = useRef<Spark[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const boltsRef = useRef<Bolt[]>([]);
  const rafRef = useRef<number>(0);
  const lastRef = useRef<number>(0);

  const reducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const spawnBurstInternal = (at: Point, color: string, count: number, radius: number, ring: boolean) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (radius * 2.4 + Math.random() * radius * 2.8);
      sparksRef.current.push({
        x: at.x,
        y: at.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 0.36 + Math.random() * 0.34,
        size: 2.2 + Math.random() * 4.2,
        color,
        gravity: 110,
        star: Math.random() < 0.45,
      });
    }
    if (ring) {
      ringsRef.current.push({
        x: at.x,
        y: at.y,
        life: 0,
        max: 0.44,
        r0: 8,
        r1: radius * 1.45,
        color,
        lineWidth: 3,
      });
    }
  };

  const ensureLoop = () => {
    if (rafRef.current) return;
    lastRef.current = performance.now();

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = 0;
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = 0;
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const dt = Math.max(0.001, Math.min(0.04, (now - lastRef.current) / 1000));
      lastRef.current = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // Update & draw bolts
      const nextBolts: Bolt[] = [];
      for (const b of boltsRef.current) {
        b.life += dt;
        const t = Math.min(1, b.life / b.max);
        const tailT = Math.max(0, t - 0.32);

        const steps = 10;
        ctx.lineCap = 'round';
        for (let s = 0; s < steps; s++) {
          const t0 = tailT + ((t - tailT) * s) / steps;
          const t1 = tailT + ((t - tailT) * (s + 1)) / steps;
          const p0 = quadPoint(b.from, b.ctrl, b.to, t0);
          const p1 = quadPoint(b.from, b.ctrl, b.to, t1);
          const alpha = (s + 1) / steps;
          ctx.strokeStyle = b.trail;
          ctx.globalAlpha = alpha * 0.7;
          ctx.lineWidth = 2 + alpha * 6;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }

        const head = quadPoint(b.from, b.ctrl, b.to, t);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(head.x, head.y, 5.5, 0, Math.PI * 2);
        ctx.fill();

        const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 22);
        glow.addColorStop(0, b.color);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 22, 0, Math.PI * 2);
        ctx.fill();

        // Trail dust
        if (Math.random() < 0.7) {
          sparksRef.current.push({
            x: head.x + (Math.random() - 0.5) * 6,
            y: head.y + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 40,
            vy: (Math.random() - 0.5) * 40,
            life: 0,
            max: 0.25 + Math.random() * 0.15,
            size: 1.8 + Math.random() * 2,
            color: b.color,
            gravity: 0,
            star: false,
          });
        }

        if (t >= 1) {
          if (!b.impacted) {
            b.impacted = true;
            spawnBurstInternal(b.to, b.color, b.impactParticles, 46, true);
          }
        } else {
          nextBolts.push(b);
        }
      }
      boltsRef.current = nextBolts;

      // Update & draw expanding rings
      const nextRings: Ring[] = [];
      for (const r of ringsRef.current) {
        r.life += dt;
        if (r.life >= r.max) continue;
        const p = r.life / r.max;
        const ease = 1 - Math.pow(1 - p, 3);
        const rad = r.r0 + (r.r1 - r.r0) * ease;
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        nextRings.push(r);
      }
      ringsRef.current = nextRings;

      // Update & draw sparks
      const nextSparks: Spark[] = [];
      for (const s of sparksRef.current) {
        s.life += dt;
        if (s.life >= s.max) continue;
        s.vx *= 0.94;
        s.vy = s.vy * 0.94 + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const k = 1 - s.life / s.max;
        ctx.globalAlpha = k;
        ctx.fillStyle = s.color;
        if (s.star) {
          drawFourStar(ctx, s.x, s.y, s.size * (0.5 + k * 0.7));
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.8, s.size * 0.55 * k), 0, Math.PI * 2);
          ctx.fill();
        }
        nextSparks.push(s);
      }
      sparksRef.current = nextSparks;

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (boltsRef.current.length > 0 || ringsRef.current.length > 0 || sparksRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        rafRef.current = 0;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    launchBolt(from, to, opts = {}) {
      if (reducedMotion()) return;
      const color = opts.color ?? '#FB7185';
      const trail = opts.trail ?? color;
      const midX = (from.x + to.x) / 2 + (Math.random() - 0.5) * 90;
      const midY = Math.min(from.y, to.y) - 35 - Math.random() * 45;
      boltsRef.current.push({
        from,
        to,
        ctrl: { x: midX, y: midY },
        life: 0,
        max: opts.duration ?? 0.22,
        color,
        trail,
        impactParticles: opts.impactParticles ?? 22,
        impacted: false,
      });
      ensureLoop();
    },
    burst(at, opts = {}) {
      if (reducedMotion()) return;
      spawnBurstInternal(at, opts.color ?? '#FBBF24', opts.count ?? 22, opts.radius ?? 46, opts.ring ?? true);
      ensureLoop();
    },
    supernova(at, color = '#FBBF24') {
      if (reducedMotion()) return;
      spawnBurstInternal(at, color, 42, 78, true);
      spawnBurstInternal(at, '#FB7185', 22, 54, false);
      ringsRef.current.push(
        { x: at.x, y: at.y, life: 0, max: 0.68, r0: 10, r1: 145, color, lineWidth: 4 },
        { x: at.x, y: at.y, life: 0, max: 0.82, r0: 18, r1: 185, color: '#FDE68A', lineWidth: 2 },
      );
      ensureLoop();
    },
    shieldDome(at) {
      if (reducedMotion()) return;
      ringsRef.current.push(
        { x: at.x, y: at.y, life: 0, max: 0.5, r0: 12, r1: 72, color: '#38BDF8', lineWidth: 3.5 },
        { x: at.x, y: at.y, life: 0, max: 0.62, r0: 20, r1: 96, color: '#818CF8', lineWidth: 2 },
      );
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        sparksRef.current.push({
          x: at.x + Math.cos(a) * 18,
          y: at.y + Math.sin(a) * 12,
          vx: Math.cos(a) * 110,
          vy: Math.sin(a) * 85 - 25,
          life: 0,
          max: 0.48,
          size: 3.2,
          color: i % 2 === 0 ? '#7DD3FC' : '#C7D2FE',
          gravity: -20,
          star: true,
        });
      }
      ensureLoop();
    },
    powerSurge(at, color = '#FBBF24') {
      if (reducedMotion()) return;
      ringsRef.current.push(
        { x: at.x, y: at.y, life: 0, max: 0.55, r0: 10, r1: 110, color, lineWidth: 3.5 },
        { x: at.x, y: at.y, life: 0, max: 0.72, r0: 18, r1: 150, color: '#FDE68A', lineWidth: 2 },
      );
      for (let i = 0; i < 26; i++) {
        sparksRef.current.push({
          x: at.x + (Math.random() - 0.5) * 120,
          y: at.y + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 65,
          vy: -90 - Math.random() * 140,
          life: 0,
          max: 0.55 + Math.random() * 0.4,
          size: 2.5 + Math.random() * 4,
          color: i % 3 === 0 ? '#FDE68A' : color,
          gravity: -35,
          star: true,
        });
      }
      ensureLoop();
    },
    enemyStrike(from, to, blocked, heavy = false) {
      if (reducedMotion()) return;
      const spread = heavy ? 85 : 50;
      boltsRef.current.push({
        from,
        to,
        ctrl: { x: (from.x + to.x) / 2 + (Math.random() - 0.5) * spread, y: (from.y + to.y) / 2 },
        life: 0,
        max: heavy ? 0.22 : 0.2,
        color: blocked ? '#38BDF8' : heavy ? '#FBBF24' : '#FB7185',
        trail: '#FB7185',
        impactParticles: blocked ? (heavy ? 24 : 18) : heavy ? 36 : 26,
        impacted: false,
      });
      if (heavy) {
        boltsRef.current.push({
          from,
          to,
          ctrl: { x: (from.x + to.x) / 2 - (Math.random() - 0.5) * 90, y: (from.y + to.y) / 2 - 24 },
          life: 0,
          max: 0.25,
          color: blocked ? '#7DD3FC' : '#FB7185',
          trail: '#FBBF24',
          impactParticles: 20,
          impacted: false,
        });
      }
      ensureLoop();
    },
  }));

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-40 h-full w-full" />;
});
