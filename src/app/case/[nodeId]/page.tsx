'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Award, BatteryCharging, Check, Eye, Lightbulb, Lock, Sigma, Target, X } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { SimControls, SimStage, describeOutcome, type SimParams } from '@/components/sims/Simulator';
import { Celebration } from '@/components/Celebration';
import { CompletionSheet } from '@/components/CompletionSheet';
import { getNode, isUnlocked, type InvestigationNode } from '@/data/curriculum';
import { transitGeometry } from '@/lib/physics/transit';
import type { CompletionSummary } from '@/lib/retentionStore';
import { haptic, play } from '@/lib/audio';

export default function CasePage() {
  const { nodeId } = useParams<{ nodeId: string }>();
  const node = getNode(decodeURIComponent(nodeId));
  const { state } = useStore();
  if (!node) {
    return (
      <div className="px-5 py-16 text-center">
        <p className="font-display text-2xl text-white">That star isn’t on any chart.</p>
        <Link href="/atlas" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-gold px-4 font-semibold text-ink">
          Back to the Atlas
        </Link>
      </div>
    );
  }
  if (!isUnlocked(node, state.completedNodeIds)) {
    return (
      <div className="px-5 py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-slate-500" />
        <p className="mt-3 font-display text-2xl text-white">This star is still dark.</p>
        <p className="mt-1 text-sm text-haze">Solve its prerequisite investigations on the Atlas first.</p>
        <Link href="/atlas" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-gold px-4 font-semibold text-ink">
          Back to the Atlas
        </Link>
      </div>
    );
  }
  return <Workspace key={node.id} node={node} />;
}

type Status = 'idle' | 'wrong' | 'solved';

function Workspace({ node }: { node: InvestigationNode }) {
  const { state, loseCharge, completeInvestigation, markSpectraInspected, setUi } = useStore();
  const router = useRouter();
  const mode = state.mathMode;
  const content = node.content[mode];
  const q = content.question;
  const locked = node.lockedParams ?? [];
  const solvedModes = state.completedModes[node.id] ?? [];
  const alreadySolved = state.completedNodeIds.includes(node.id);
  const modeSolvedPreviously = solvedModes.includes(mode);

  const [params, setParams] = useState<SimParams>(() => ({ ...node.simulatorDefaults }));
  const [status, setStatus] = useState<Status>('idle');
  const [feedback, setFeedback] = useState<{ text: string; telemetry?: string } | null>(null);
  const [wrongOptions, setWrongOptions] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [shake, setShake] = useState(0);
  const [burst, setBurst] = useState(0);
  const [summary, setSummary] = useState<CompletionSummary | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(mode === 'deep_dive' || alreadySolved);
  const inspected = useRef(false);
  const sheetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sheetTimerRef.current !== null) window.clearTimeout(sheetTimerRef.current);
    };
  }, []);

  // Switching the Math Dial swaps the question while keeping the live simulation parameters.
  useEffect(() => {
    setFormulaOpen(mode === 'deep_dive' || alreadySolved);
    if (sheetTimerRef.current !== null) {
      window.clearTimeout(sheetTimerRef.current);
      sheetTimerRef.current = null;
    }
    setStatus('idle');
    setFeedback(null);
    setWrongOptions([]);
    setTyped('');
    setSheetOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const setParam = (key: string, v: number) => {
    if (locked.includes(key)) return;
    setParams((p) => ({ ...p, [key]: v }));
    if (node.simulator === 'stellar_spectra' && !inspected.current) {
      inspected.current = true;
      markSpectraInspected();
    }
  };

  const outOfCharges = state.charges <= 0;

  const fail = (key: string, withTelemetry: boolean, customMessage?: string) => {
    play('wrong');
    haptic(40);
    setShake((s) => s + 1);
    setStatus('wrong');
    loseCharge(node.id);
    setFeedback({
      text: customMessage ?? q.consequenceFeedback[key] ?? 'Not quite — watch what the simulation does and try again.',
      telemetry: withTelemetry ? describeOutcome(node.simulator, params) : undefined,
    });
  };

  const succeed = (key: string) => {
    play('chime');
    setBurst((b) => b + 1);
    setStatus('solved');
    setFormulaOpen(true);
    setFeedback({ text: q.consequenceFeedback[key] ?? q.consequenceFeedback.correct ?? 'Solved!' });
    const s = completeInvestigation(node.id, node.xpReward, node.simulator === 'stellar_spectra', mode);
    setSummary(s);
    if (sheetTimerRef.current !== null) window.clearTimeout(sheetTimerRef.current);
    sheetTimerRef.current = window.setTimeout(() => setSheetOpen(true), 1800);
  };

  const submitNumeric = (value: number) => {
    if (outOfCharges) {
      setUi({ calibrationOpen: true });
      return;
    }
    const t = q.numericTarget!;
    if (q.simChecks?.mustTransit && node.simulator === 'exoplanet_transit') {
      const g = transitGeometry({
        planetRadius: params.planetRadius,
        starRadius: params.starRadius,
        inclination: params.inclination,
        orbitalDistance: params.orbitalDistance,
      });
      if (!g.transits) {
        fail('no_transit', true);
        return;
      }
    }
    const err = t.expectedValue !== 0 ? (value - t.expectedValue) / t.expectedValue : value;
    if (Math.abs(err) * 100 > t.tolerancePercent) {
      fail(err < 0 ? 'too_low' : 'too_high', !!t.simParam);
      return;
    }
    if (q.simChecks?.secondaryParam) {
      const sec = q.simChecks.secondaryParam;
      const secVal = params[sec.simParam];
      const secErr = sec.expectedValue !== 0 ? (secVal - sec.expectedValue) / sec.expectedValue : secVal;
      if (Math.abs(secErr) * 100 > sec.tolerancePercent) {
        fail('secondary', true, secErr < 0 ? sec.failLow : sec.failHigh);
        return;
      }
    }
    succeed('correct');
  };

  const submitOption = (opt: string, i: number) => {
    if (outOfCharges) {
      setUi({ calibrationOpen: true });
      return;
    }
    if (i === q.correctOption) succeed(opt);
    else {
      setWrongOptions((w) => [...w, opt]);
      fail(opt, false);
    }
  };

  const typedValue = Number(typed.replace(/,/g, '').trim());
  const simValue = q.numericTarget?.simParam ? params[q.numericTarget.simParam] : undefined;
  const solved = status === 'solved';
  const formulaUnlocked = solved || mode === 'deep_dive' || alreadySolved;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6 lg:px-6 lg:pt-6">
      <Celebration trigger={burst} originY={0.25} />

      {/* ---------- Canvas stage: sticky top on mobile, right pane on desktop ---------- */}
      <div className="sticky top-[calc(var(--hud-h)+var(--safe-top))] z-20 bg-ink px-2 pb-2 pt-2 lg:order-2 lg:top-[calc(var(--hud-h)+24px)] lg:self-start lg:p-0">
        <div className="relative h-[42dvh] overflow-hidden rounded-3xl border border-white/10 bg-ink-900 shadow-[0_20px_60px_rgba(0,0,0,0.45)] lg:h-[calc(100dvh-var(--hud-h)-48px)]">
          <SimStage type={node.simulator} params={params} />
        </div>
      </div>

      {/* ---------- Mission & controls card ---------- */}
      <div className="px-4 pt-3 lg:order-1 lg:px-0 lg:pt-0">
        <div className="mb-3 flex items-center gap-2">
          <Link
            href="/atlas"
            aria-label="Back to Atlas"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-haze hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              Case {node.caseNumber} · {node.caseTitle}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-2xl leading-tight text-white">
                {node.id} {node.title}
              </h1>
              {solvedModes.includes('intuition') && solvedModes.includes('deep_dive') ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">
                  <Award className="h-3.5 w-3.5" /> Mastered
                </span>
              ) : modeSolvedPreviously ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-2 py-0.5 text-[11px] font-semibold text-mint-soft">
                  <Check className="h-3 w-3" /> Replay
                </span>
              ) : alreadySolved ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-nebula/15 px-2 py-0.5 text-[11px] font-semibold text-nebula-soft">
                  Bonus {mode === 'deep_dive' ? 'Deep Dive' : 'Intuition'}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <section className="rounded-3xl border border-card-line bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-haze">
            {mode === 'intuition' ? <Lightbulb className="h-4 w-4 text-gold" /> : <Sigma className="h-4 w-4 text-nebula" />}
            {mode === 'intuition' ? 'Intuition briefing' : 'Deep Dive briefing'}
          </div>
          <p className="text-[15px] leading-relaxed text-slate-200">{content.briefing}</p>
          <div className="mt-3 flex gap-2 rounded-2xl bg-gold/10 p-3 text-sm text-gold-soft">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <span>{content.missionGoal}</span>
          </div>
        </section>

        <section className="mt-3 rounded-3xl border border-card-line bg-card p-4">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-haze">Instrument controls</h2>
          <SimControls type={node.simulator} params={params} locked={locked} setParam={setParam} onInspect={markSpectraInspected} />
        </section>

        {/* ---------- Question ---------- */}
        <section key={shake} className={`mt-3 rounded-3xl border bg-card p-4 ${shake ? 'animate-shake' : ''} ${solved ? 'border-mint/40' : 'border-card-line'}`}>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-haze">Your call, detective</h2>
          <p className="mb-4 text-[16px] font-medium leading-snug text-white">{q.prompt}</p>

          {q.options && (
            <div className="space-y-2.5">
              {q.options.map((opt, i) => {
                const wrong = wrongOptions.includes(opt);
                const right = solved && i === q.correctOption;
                return (
                  <button
                    key={opt}
                    disabled={solved || wrong || outOfCharges}
                    onClick={() => submitOption(opt, i)}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-[15px] transition active:scale-[0.99] ${
                      right
                        ? 'border-mint/60 bg-mint/10 text-mint-soft'
                        : wrong
                          ? 'border-coral/40 bg-coral/5 text-coral-soft/70 line-through decoration-coral/50'
                          : 'border-card-line bg-ink-700 text-slate-200 hover:border-nebula/50 disabled:opacity-60'
                    }`}
                  >
                    {opt}
                    {right && <Check className="h-5 w-5" />}
                    {wrong && <X className="h-5 w-5" />}
                  </button>
                );
              })}
            </div>
          )}

          {q.numericTarget?.simParam && (
            <button
              disabled={solved || outOfCharges}
              onClick={() => submitNumeric(simValue!)}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold px-4 text-base font-bold text-ink shadow-[0_8px_30px_rgba(251,191,36,0.25)] transition active:scale-[0.99] disabled:opacity-50"
            >
              {solved ? <Check className="h-5 w-5" /> : <Target className="h-5 w-5" />}
              {solved ? 'Locked in' : 'Lock in'}{' '}
              <span className="font-mono">
                {formatValue(simValue!, q.numericTarget.unit)} {q.numericTarget.unit}
              </span>
            </button>
          )}

          {q.numericTarget && !q.numericTarget.simParam && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!Number.isFinite(typedValue) || typed.trim() === '') return;
                submitNumeric(typedValue);
              }}
              className="flex gap-2"
            >
              <label className="relative flex-1">
                <span className="sr-only">Your answer in {q.numericTarget.unit}</span>
                <input
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={typed}
                  disabled={solved}
                  onChange={(e) => setTyped(e.target.value.replace(/[^0-9.,eE+-]/g, ''))}
                  placeholder="Your answer"
                  className="h-14 w-full rounded-2xl border border-card-line bg-ink-700 px-4 pr-14 font-mono text-lg text-white placeholder:text-slate-500 focus:border-gold focus:outline-none"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-haze">{q.numericTarget.unit}</span>
              </label>
              <button
                type="submit"
                disabled={solved || outOfCharges || typed.trim() === ''}
                className="h-14 shrink-0 rounded-2xl bg-gold px-5 font-bold text-ink disabled:opacity-50"
              >
                Check
              </button>
            </form>
          )}

          {outOfCharges && !solved && (
            <button
              onClick={() => setUi({ calibrationOpen: true })}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-coral/40 bg-coral/15 text-sm font-semibold text-coral transition hover:bg-coral/20"
            >
              <BatteryCharging className="h-5 w-5" /> Out of charges — Quick Calibration to recharge
            </button>
          )}

          <div aria-live="polite" aria-atomic="true">
            {feedback && (
              <div
                className={`mt-4 animate-rise rounded-2xl border p-4 text-sm leading-relaxed ${
                  solved ? 'border-mint/30 bg-mint/5 text-mint-soft' : 'border-coral/30 bg-coral/5 text-coral-soft'
                }`}
              >
                <p className="mb-1 font-semibold">{solved ? 'Case cracked.' : 'Here’s what physically happened:'}</p>
                <p className="text-slate-200">{feedback.text}</p>
                {feedback.telemetry && <p className="mt-2 font-mono text-xs text-slate-400">{feedback.telemetry}</p>}
                {!solved && <p className="mt-2 text-xs text-haze">−1 Telemetry Charge · {state.charges} left</p>}
              </div>
            )}
          </div>
        </section>

        {/* ---------- Math Dial formula reveal ---------- */}
        <section className="mt-3 rounded-3xl border border-card-line bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-haze">
              <Sigma className="h-4 w-4 text-nebula" /> The math behind it
            </h2>
            {formulaUnlocked && (
              <button
                onClick={() => setFormulaOpen((o) => !o)}
                className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-nebula-soft"
              >
                <Eye className="h-4 w-4" /> {formulaOpen ? 'Hide' : 'Show'}
              </button>
            )}
          </div>
          {formulaUnlocked ? (
            formulaOpen && (
              <div className="formula mt-3 animate-rise rounded-2xl border border-nebula/30 bg-nebula/10 p-4 text-[13px] leading-relaxed text-nebula-soft">
                {content.formulaReveal}
              </div>
            )
          ) : (
            <p className="mt-2 flex items-center gap-2 text-sm text-haze">
              <Lock className="h-4 w-4 shrink-0" /> Visual first — the formula unlocks when you crack the mystery. (Or flip the Math Dial to Deep Dive.)
            </p>
          )}
        </section>

        {solved && summary && !sheetOpen && (
          <button
            onClick={() => setSheetOpen(true)}
            className="mt-3 min-h-12 w-full rounded-2xl bg-gold font-semibold text-ink"
          >
            See rewards & next case
          </button>
        )}
        <div className="h-6" />
      </div>

      {summary && (
        <CompletionSheet
          open={sheetOpen}
          node={node}
          summary={summary}
          onClose={() => setSheetOpen(false)}
          onNext={(id) => router.push(id ? `/case/${id}` : '/atlas')}
        />
      )}
    </div>
  );
}

function formatValue(v: number, unit: string): string {
  if (unit === 'K') return Math.round(v).toLocaleString();
  if (unit === 'AU') return v.toFixed(3);
  return v.toFixed(unit === 'km/s' ? 1 : 2);
}

