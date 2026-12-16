'use client';

import { useEffect, useRef } from 'react';

export type DrawFn = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dt: number,
  t: number,
  reducedMotion: boolean,
) => void;

/**
 * Retina-crisp animated canvas: watches its parent with ResizeObserver, scales the backing store by
 * devicePixelRatio and calls `draw` every animation frame in CSS-pixel coordinates.
 * Pauses automatically when the tab is hidden and exposes `prefers-reduced-motion`.
 * The latest `draw` closure is always used without restarting the loop.
 */
export function useAnimatedCanvas(draw: DrawFn, active = true) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduced = mq?.matches ?? false;
    const onMq = (e: MediaQueryListEvent) => {
      reduced = e.matches;
    };
    mq?.addEventListener?.('change', onMq);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    let last = performance.now();
    const start = last;

    const loop = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (w >= 8 && h >= 8) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawRef.current(ctx, w, h, dt, (now - start) / 1000, reduced);
      }
      raf = requestAnimationFrame(loop);
    };

    const onVis = () => {
      if (!document.hidden && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      mq?.removeEventListener?.('change', onMq);
      ro.disconnect();
    };
  }, [active]);

  return canvasRef;
}

/** Deterministic background starfield shared by all stages. */
export function makeStarfield(count: number, seed = 7): Array<{ x: number; y: number; r: number; a: number; tw: number }> {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return Array.from({ length: count }, () => ({
    x: rnd(),
    y: rnd(),
    r: 0.3 + rnd() * 1.1,
    a: 0.25 + rnd() * 0.6,
    tw: rnd() * Math.PI * 2,
  }));
}

export function drawStarfield(
  ctx: CanvasRenderingContext2D,
  stars: ReturnType<typeof makeStarfield>,
  w: number,
  h: number,
  t: number,
  reducedMotion = false,
): void {
  for (const st of stars) {
    const a = reducedMotion ? st.a * 0.85 : st.a * (0.75 + 0.25 * Math.sin(t * 1.3 + st.tw));
    ctx.fillStyle = `rgba(226,232,255,${a})`;
    ctx.beginPath();
    ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
}
