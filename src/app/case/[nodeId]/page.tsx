'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Award, Check, Compass, Eye, GraduationCap, Lightbulb, RotateCcw, Sigma, Target, X } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { SimControls, SimStage, describeOutcome, type SimParams } from '@/components/sims/Simulator';
import { Announcer, shakeClass } from '@/components/feedback';
import { Celebration } from '@/components/Celebration';
import { Hints, PracticeSet, WorkedExampleCard, parseAnswer } from '@/components/ClassTools';
import { MathDial } from '@/components/HUD';
import { CompletionSheet } from '@/components/CompletionSheet';
import { getClassTools, getContent, getNode, getSetup, type InvestigationNode } from '@/data/curriculum';
import { transitGeometry } from '@/lib/physics/transit';
import { isMastered, type CompletionSummary } from '@/lib/retentionStore';
import { buildSandboxUrl, paramsMatch } from '@/lib/sandboxUrl';
import { haptic, play } from '@/lib/audio';

export default function CasePage() {
  const { nodeId } = useParams<{ nodeId: string }>();
  const node = getNode(decodeURIComponent(nodeId));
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
  return <Workspace key={node.id} node={node} />;
}

type Status = 'idle' | 'wrong' | 'solved';

function Workspace({ node }: { node: InvestigationNode }) {
  const { state, recordMiss, completeInvestigation, markSpectraInspected } = useStore();
  const router = useRouter();
  const mode = state.mathMode;
  const content = getContent(node, mode);
  const tools = getClassTools(node, mode);
  const q = content.question;
  const setup = getSetup(node, mode);
  const locked = setup.locked;
  const solvedModes = state.completedModes[node.id] ?? [];
  const alreadySolved = state.completedNodeIds.includes(node.id);

  const [params, setParams] = useState<SimParams>(() => ({ ...setup.defaults }));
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
  const sheetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(sheetTimer.current), []);

  // Each level has its own question (and sometimes its own simulator setup), so start it fresh.
  // Finished cases stay finished in the saved progress.
  const lastMode = useRef(mode);
  useEffect(() => {
    if (lastMode.current === mode) return;
    lastMode.current = mode;
    window.clearTimeout(sheetTimer.current);
    setParams({ ...getSetup(node, mode).defaults });
    setFormulaOpen(mode === 'deep_dive');
    setStatus('idle');
    setFeedback(null);
    setWrongOptions([]);
    setTyped('');
    setSummary(null);
    setSheetOpen(false);
  }, [mode, node]);

  const setParam = (key: string, v: number) => {
    if (locked.includes(key)) return;
    setParams((p) => ({ ...p, [key]: v }));
    if (node.simulator === 'stellar_spectra' && !inspected.current) {
      inspected.current = true;
      markSpectraInspected();
    }
  };

  const fail = (key: string, withTelemetry: boolean, customMessage?: string) => {
    play('wrong');
    haptic(40);
    setShake((s) => s + 1);
    setStatus('wrong');
    recordMiss(node.id);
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
    window.clearTimeout(sheetTimer.current);
    sheetTimer.current = window.setTimeout(() => setSheetOpen(true), 1800);
  };

  const submitNumeric = (value: number) => {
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
    const err = t.expectedValue !== 0 ? (value - t.expectedValue) / Math.abs(t.expectedValue) : value;
    if (Math.abs(err) * 100 > t.tolerancePercent) {
      fail(err < 0 ? 'too_low' : 'too_high', !!t.simParam);
      return;
    }
    if (q.simChecks?.secondaryParam) {
      const sec = q.simChecks.secondaryParam;
      const secVal = params[sec.simParam];
      const secErr = sec.expectedValue !== 0 ? (secVal - sec.expectedValue) / Math.abs(sec.expectedValue) : secVal;
      if (Math.abs(secErr) * 100 > sec.tolerancePercent) {
        fail('secondary', true, secErr < 0 ? sec.failLow : sec.failHigh);
        return;
      }
    }
    succeed('correct');
  };

  const submitOption = (opt: string, i: number) => {
    if (i === q.correctOption) succeed(opt);
    else {
      setWrongOptions((w) => [...w, opt]);
      fail(opt, false);
    }
  };

  const typedValue = parseAnswer(typed);
  const simValue = q.numericTarget?.simParam ? params[q.numericTarget.simParam] : undefined;
  const solved = status === 'solved';
  const simModified = !paramsMatch(node.simulator, params, setup.defaults);
  const resetControls = () => {
    play('tap');
    setParams({ ...setup.defaults });
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6 lg:px-6 lg:pt-6">
      <Celebration trigger={burst} originY={0.25} />
      <Announcer
        message={feedback ? `${solved ? 'Correct.' : 'Not quite.'} ${feedback.text} ${feedback.telemetry ?? ''}` : ''}
        nonce={shake}
      />

      {/* ---------- Canvas stage: sticky top on mobile, right pane on desktop ---------- */}
      <div className="sim-pinned sticky top-[calc(var(--hud-shown)+var(--safe-top))] z-20 bg-ink px-2 pb-2 pt-2 lg:order-2 lg:top-[calc(var(--hud-h)+24px)] lg:self-start lg:p-0">
        <div className="relative h-[42dvh] overflow-hidden rounded-3xl border border-white/10 bg-ink-900 shadow-[0_20px_60px_rgba(0,0,0,0.45)] lg:h-[calc(100dvh-var(--hud-h)-48px)]">
          <SimStage type={node.simulator} params={params} />
        </div>
      </div>

      {/* ---------- Mission & controls card ---------- */}
      <div className="px-4 pt-3 lg:order-1 lg:px-0 lg:pt-0">
        <div className="mb-3 flex items-center gap-2">
          <Link
            href="/"
            aria-label="Back to Study"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-haze hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold uppercase tracking-[0.16em] text-gold">
              Case {node.caseNumber} · {node.caseTitle}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl leading-tight text-white">
                {node.id} {node.title}
              </h1>
              {isMastered(solvedModes) ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-xs font-semibold text-gold">
                  <Award className="h-3.5 w-3.5" aria-hidden /> Mastered
                </span>
              ) : solvedModes.includes(mode) ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-2 py-0.5 text-xs font-semibold text-mint-soft">
                  <Check className="h-3 w-3" aria-hidden /> Solved
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mb-3">
          <MathDial />
        </div>

        <section className="rounded-3xl border border-card-line bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-haze">
            {mode === 'intuition' && <Lightbulb className="h-4 w-4 text-gold" />}
            {mode === 'class' && <GraduationCap className="h-4 w-4 text-mint" />}
            {mode === 'deep_dive' && <Sigma className="h-4 w-4 text-nebula" />}
            {{ intuition: 'Intuition briefing', class: 'The idea', deep_dive: 'Deep Dive briefing' }[mode]}
          </div>
          <p className="text-[15px] leading-relaxed text-slate-200">{content.briefing}</p>
          <div className="mt-3 flex gap-2 rounded-2xl bg-gold/10 p-3 text-sm text-gold-soft">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <span>{content.missionGoal}</span>
          </div>
        </section>

        {tools && <WorkedExampleCard key={node.id} example={tools.example} />}

        <section className="mt-3 rounded-3xl border border-card-line bg-card p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-haze">Instrument controls</h2>
            <div className="flex items-center gap-1.5">
              {simModified && (
                <button
                  type="button"
                  onClick={resetControls}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-gold-soft transition hover:bg-white/5"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset
                </button>
              )}
              <Link
                href={buildSandboxUrl(node.simulator, params)}
                onClick={() => play('tap')}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-card-line bg-ink-700 px-2.5 text-xs font-semibold text-slate-300 transition hover:border-mint/50 hover:text-white"
              >
                <Compass className="h-3.5 w-3.5 text-mint" aria-hidden /> Open in Lab
              </Link>
            </div>
          </div>
          <SimControls type={node.simulator} params={params} locked={locked} setParam={setParam} onInspect={markSpectraInspected} />
        </section>

        {/* ---------- Question ---------- */}
        <section className={`mt-3 rounded-3xl border bg-card p-4 ${shakeClass(shake)} ${solved ? 'border-mint/40' : 'border-card-line'}`}>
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
                    aria-disabled={solved || wrong}
                    onClick={() => !solved && !wrong && submitOption(opt, i)}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-[15px] transition active:scale-[0.99] ${
                      right
                        ? 'border-mint/60 bg-mint/10 text-mint-soft'
                        : wrong
                          ? 'border-coral/40 bg-coral/5 text-coral-soft line-through decoration-coral/50'
                          : 'border-card-line bg-ink-700 text-slate-200 hover:border-nebula/50 aria-disabled:opacity-60'
                    }`}
                  >
                    {opt}
                    {right && <><Check className="h-5 w-5 shrink-0" /><span className="sr-only">Correct</span></>}
                    {wrong && <><X className="h-5 w-5 shrink-0" /><span className="sr-only">Already tried, not correct</span></>}
                  </button>
                );
              })}
            </div>
          )}

          {q.numericTarget?.simParam && (
            <button
              aria-disabled={solved}
              onClick={() => !solved && submitNumeric(simValue!)}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold px-4 text-base font-bold text-ink shadow-[0_8px_30px_rgba(251,191,36,0.25)] transition active:scale-[0.99] aria-disabled:opacity-60"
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
                if (solved || typedValue === null) return;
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
                  className="h-14 w-full rounded-2xl border border-card-line bg-ink-700 px-4 pr-14 font-mono text-lg text-white placeholder:text-slate-400 focus:border-gold focus:outline-none"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-haze">{q.numericTarget.unit}</span>
              </label>
              <button
                type="submit"
                disabled={solved || typedValue === null}
                className="h-14 shrink-0 rounded-2xl bg-gold px-5 font-bold text-ink disabled:opacity-50"
              >
                Check
              </button>
            </form>
          )}

          {feedback && (
            <div
              className={`mt-4 animate-rise rounded-2xl border p-4 text-sm leading-relaxed ${
                solved ? 'border-mint/30 bg-mint/5 text-mint-soft' : 'border-coral/30 bg-coral/5 text-coral-soft'
              }`}
            >
              <p className="mb-1 font-semibold">{solved ? 'Case cracked.' : 'Here’s what physically happened:'}</p>
              <p className="text-slate-200">{feedback.text}</p>
              {feedback.telemetry && <p className="mt-2 font-mono text-xs text-slate-400">{feedback.telemetry}</p>}
            </div>
          )}
          {tools && !solved && <Hints hints={tools.hints} />}
        </section>

        {/* ---------- Math Dial formula reveal ---------- */}
        <section className="mt-3 rounded-3xl border border-card-line bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-haze">
              <Sigma className="h-4 w-4 text-nebula" /> The math behind it
            </h2>
            <button
              onClick={() => setFormulaOpen((o) => !o)}
              aria-expanded={formulaOpen}
              className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-nebula-soft"
            >
              <Eye className="h-4 w-4" /> {formulaOpen ? 'Hide' : 'Show'}
            </button>
          </div>
          {formulaOpen ? (
            <div className="formula mt-3 animate-rise rounded-2xl border border-nebula/30 bg-nebula/10 p-4 text-[13px] leading-relaxed text-nebula-soft">
              {content.formulaReveal}
            </div>
          ) : (
            <p className="mt-1 text-sm text-haze">Try the simulation first if you can. The formula is here whenever you need it.</p>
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
        {tools && <PracticeSet problems={tools.practice} />}
        <div className="h-6" />
      </div>

      {summary && (
        <CompletionSheet
          open={sheetOpen}
          node={node}
          summary={summary}
          onClose={() => setSheetOpen(false)}
          onPractice={
            tools
              ? () => {
                  setSheetOpen(false);
                  // After the sheet has closed and handed focus back.
                  window.setTimeout(() => document.getElementById('practice')?.focus(), 50);
                }
              : undefined
          }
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

