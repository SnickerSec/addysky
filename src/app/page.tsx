'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Flame, Sparkles } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { RangeSlider } from '@/components/RangeSlider';
import { Celebration } from '@/components/Celebration';
import { useAnimatedCanvas, makeStarfield, drawStarfield } from '@/lib/useCanvas';
import { kelvinToRgb, rgbString, wienPeakNm } from '@/lib/physics/blackbody';
import { haptic, play } from '@/lib/audio';

const RIGEL_T = 12100;
const STARS = makeStarfield(120, 3);

function StarGlow({ temperature }: { temperature: number }) {
  const shown = useRef(temperature);
  const ref = useAnimatedCanvas((ctx, w, h, dt, t, reducedMotion) => {
    shown.current = reducedMotion
      ? temperature
      : shown.current + (temperature - shown.current) * (1 - Math.exp(-dt * 8));
    const T = shown.current;
    ctx.fillStyle = '#080A12';
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, STARS, w, h, t, reducedMotion);
    const rgb = kelvinToRgb(T);
    const cx = w * 0.42;
    const cy = h * 0.52;
    const r = Math.min(w, h) * 0.17;
    const pulse = reducedMotion ? 1 : 1 + 0.03 * Math.sin(t * 2);
    // rays
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6 + Math.sin(t * 0.3) * 0.002);
      const len = r * (2.2 + 0.4 * Math.sin(t * 1.5 + i));
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, rgbString(rgb, 0.35));
      g.addColorStop(1, rgbString(rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.08);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, r * 0.08);
      ctx.fill();
    }
    ctx.restore();
    const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3 * pulse);
    glow.addColorStop(0, rgbString(rgb, 0.95));
    glow.addColorStop(0.3, rgbString(rgb, 0.45));
    glow.addColorStop(1, rgbString(rgb, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 3 * pulse, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 0, cx, cy, r);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.5, rgbString(rgb, 1));
    core.addColorStop(1, rgbString(rgb.map((c) => c * 0.8) as [number, number, number], 1));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // target: Rigel
    const tx = w - 46;
    const ty = 54;
    const trgb = kelvinToRgb(RIGEL_T);
    const tg = ctx.createRadialGradient(tx, ty, 0, tx, ty, 28);
    tg.addColorStop(0, '#FFFFFF');
    tg.addColorStop(0.3, rgbString(trgb, 1));
    tg.addColorStop(1, rgbString(trgb, 0));
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tx, ty, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = '600 11px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('RIGEL', tx, ty + 42);
    ctx.fillStyle = 'rgba(148,163,184,0.8)';
    ctx.font = '10px ui-sans-serif, system-ui';
    ctx.fillText('target', tx, ty + 55);
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = '600 11px ui-sans-serif, system-ui';
    ctx.fillText('YOUR STAR', cx, cy + r * 3.1 > h - 8 ? h - 10 : cy + r + 30);
  });
  return <canvas ref={ref} className="h-full w-full touch-none" aria-label="A glowing star whose colour follows the temperature slider" />;
}

export default function Home() {
  const { state, hydrated, completeFirstVisit, skipFirstVisit } = useStore();
  const router = useRouter();
  const [T, setT] = useState(3200);
  const [phase, setPhase] = useState<'play' | 'solved'>('play');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [burst, setBurst] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (hydrated && !state.isFirstVisit && !leaving) router.replace('/atlas');
  }, [hydrated, state.isFirstVisit, leaving, router]);

  if (hydrated && !state.isFirstVisit && !leaving) return null;

  const lockIn = () => {
    if (T < 9500) {
      play('wrong');
      haptic(40);
      setShake((s) => s + 1);
      setFeedback(
        T < 5000
          ? 'Your star is glowing orange-red, like a campfire ember — it’s far too cool. Turn up the heat!'
          : 'Getting warmer — it’s now a yellow-white, Sun-like star. Rigel is much hotter still.',
      );
      return;
    }
    if (T > 20000) {
      play('wrong');
      haptic(40);
      setShake((s) => s + 1);
      setFeedback('Whoa — that’s a scorching violet-blue O-type star, hotter than Rigel. Ease it back a little.');
      return;
    }
    play('chime');
    setBurst((b) => b + 1);
    setPhase('solved');
  };

  const finish = () => {
    if (leaving) return;
    play('streak');
    setLeaving(true);
    window.setTimeout(() => {
      completeFirstVisit();
      router.push('/atlas');
    }, 280);
  };

  const skipIntro = () => {
    if (leaving) return;
    play('tap');
    setLeaving(true);
    window.setTimeout(() => {
      skipFirstVisit();
      router.push('/atlas');
    }, 220);
  };

  return (
    <div className={`mx-auto flex min-h-dvh max-w-lg flex-col transition-opacity duration-300 ${leaving ? 'opacity-0' : ''}`}>
      <Celebration trigger={burst} />
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Case 00 · Your first mystery</p>
          <h1 className="mt-1 font-display text-[28px] leading-tight text-white">Why do stars have colors?</h1>
        </div>
        <button
          type="button"
          onClick={skipIntro}
          className="mt-1 shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-haze transition hover:bg-white/5 hover:text-white"
        >
          Skip →
        </button>
      </div>
      <div className="relative mx-3 mt-4 h-[42dvh] overflow-hidden rounded-3xl border border-white/10">
        <StarGlow temperature={T} />
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/45 px-2 py-1 font-mono text-xs text-white backdrop-blur">
          {Math.round(T).toLocaleString()} K
        </div>
      </div>

      <div className="flex-1 px-5 pb-6 pt-5">
        {phase === 'play' ? (
          <div key={shake} className={shake ? 'animate-shake' : ''}>
            <p className="text-[15px] leading-relaxed text-slate-300">
              Look up at Orion and you’ll spot <b className="text-white">Rigel</b> blazing blue-white. Your star is a dull red. What’s the
              difference? <span className="text-gold">Slide to find out — make your star match Rigel.</span>
            </p>
            <div className="mt-6">
              <RangeSlider
                label="Surface temperature"
                value={T}
                min={2500}
                max={30000}
                step={50}
                unit="K"
                format={(v) => Math.round(v).toLocaleString()}
                onChange={(v) => {
                  setT(v);
                  setFeedback(null);
                }}
              />
            </div>
            <div aria-live="polite" aria-atomic="true">
              {feedback && <p className="mt-4 animate-fade rounded-2xl border border-coral/30 bg-coral/5 p-3 text-sm text-coral-soft">{feedback}</p>}
            </div>
            <button onClick={lockIn} className="mt-6 min-h-14 w-full rounded-2xl bg-gold text-base font-bold text-ink shadow-[0_8px_30px_rgba(251,191,36,0.35)] active:scale-[0.99]">
              That’s Rigel’s color!
            </button>
          </div>
        ) : (
          <div className="animate-rise">
            <p className="text-lg font-semibold text-white">You just used a star as a thermometer. 🌡️</p>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-300">
              Hotter stars glow bluer; cooler stars glow redder. Rigel’s surface is about <b className="text-white">12,000 K</b> — twice as hot as
              our Sun. Here’s the rule you just discovered:
            </p>
            <div className="formula mt-4 rounded-2xl border border-nebula/30 bg-nebula/10 p-4 text-sm text-nebula-soft">
              {`λ_peak = 2.898 × 10⁶ nm·K / T\nYour star: λ_peak ≈ ${wienPeakNm(T).toFixed(0)} nm`}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-gold/10 p-3 text-center">
                <Sparkles className="mx-auto h-6 w-6 text-gold" />
                <p className="mt-1 font-display text-2xl text-gold">+25 XP</p>
              </div>
              <div className="rounded-2xl bg-orange-500/10 p-3 text-center">
                <Flame className="mx-auto h-6 w-6 animate-flicker fill-orange-400 text-orange-400" />
                <p className="mt-1 font-display text-2xl text-orange-300">1-day streak</p>
              </div>
            </div>
            <button
              onClick={finish}
              className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-base font-bold text-ink active:scale-[0.99]"
            >
              Open my Sky Atlas <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
