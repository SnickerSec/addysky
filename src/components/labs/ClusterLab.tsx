'use client';

import { useRef, useState, type MouseEvent } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { CENTER_KPC, CLUSTER_VIEW, LY_PER_KPC, clusterRound } from '@/lib/labActivities';
import { play } from '@/lib/audio';

/** Pixels per kiloparsec on the map. */
const K = 15;
const W = (CLUSTER_VIEW.maxX - CLUSTER_VIEW.minX) * K;
const H = 2 * CLUSTER_VIEW.maxY * K;
const px = (x: number) => (x - CLUSTER_VIEW.minX) * K;
const py = (y: number) => (CLUSTER_VIEW.maxY - y) * K;

/** How close the mark must be to the clusters' average, in kiloparsecs. */
const CLOSE = 1.5;

/** Called when she checks a round; `allRight` says whether every answer was right. */
export function ClusterLab({ onDone }: { onDone?: (allRight: boolean) => void } = {}) {
  const [round, setRound] = useState(0);
  const [mark, setMark] = useState<{ x: number; y: number } | null>(null);
  const [checked, setChecked] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const { clusters, center } = clusterRound(round);

  const place = (e: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm || checked) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    play('tap');
    setMark({ x: CLUSTER_VIEW.minX + pt.x / K, y: CLUSTER_VIEW.maxY - pt.y / K });
  };

  const fromSun = mark ? Math.hypot(mark.x, mark.y) : 0;
  const off = mark ? Math.hypot(mark.x - center.x, mark.y - center.y) : Infinity;
  const ok = off <= CLOSE;
  const gridX = Array.from({ length: 13 }, (_, i) => CLUSTER_VIEW.minX + i * 2);
  const gridY = Array.from({ length: 11 }, (_, i) => -CLUSTER_VIEW.maxY + i * 2);

  return (
    <div>
      <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-slate-300 marker:text-haze">
        <li>
          Each dot is a globular cluster, placed from its direction in the sky and its distance. You’re looking down on the galaxy from above, with
          the Sun at the yellow dot. Grid squares are 2 kiloparsecs (kpc) across.
        </li>
        <li>
          Globular clusters swarm around the galaxy’s center in a round halo, so the middle of the swarm marks the center. Tap where you think it is.
        </li>
        <li>Check your mark, then read off how far the center is from the Sun.</li>
      </ol>

      <div className="mt-3 overflow-hidden rounded-2xl border border-card-line bg-ink-900">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full cursor-crosshair touch-manipulation"
          onClick={place}
          role="img"
          aria-label="Map of globular clusters around the galaxy, seen from above. Tap to mark the center."
        >
          {gridX.map((x) => (
            <line key={`x${x}`} x1={px(x)} y1={0} x2={px(x)} y2={H} stroke="#262D44" strokeWidth={x === 0 ? 1.2 : 0.7} />
          ))}
          {gridY.map((y) => (
            <line key={`y${y}`} x1={0} y1={py(y)} x2={W} y2={py(y)} stroke="#262D44" strokeWidth={y === 0 ? 1.2 : 0.7} />
          ))}
          {gridX
            .filter((x) => x >= 0 && x % 4 === 0)
            .map((x) => (
              <text key={`l${x}`} x={px(x) + 3} y={H - 6} fill="#94A3B8" fontSize={10}>
                {x} kpc
              </text>
            ))}
          {clusters.map((c, i) => (
            <circle key={i} cx={px(c.x)} cy={py(c.y)} r={3.2} fill="#C7D2FE" opacity={0.9} />
          ))}
          <circle cx={px(0)} cy={py(0)} r={5} fill="#FBBF24" />
          <text x={px(0) + 8} y={py(0) - 8} fill="#FDE68A" fontSize={11} fontWeight={700}>
            Sun
          </text>
          {checked && (
            <g>
              <line x1={px(0)} y1={py(0)} x2={px(center.x)} y2={py(center.y)} stroke="#34D399" strokeDasharray="4 4" strokeWidth={1.2} />
              <circle cx={px(center.x)} cy={py(center.y)} r={CLOSE * K} fill="#34D399" opacity={0.12} />
              <circle cx={px(center.x)} cy={py(center.y)} r={5} fill="none" stroke="#34D399" strokeWidth={2} />
            </g>
          )}
          {mark && (
            <g stroke="#FB7185" strokeWidth={2}>
              <line x1={px(mark.x) - 8} y1={py(mark.y)} x2={px(mark.x) + 8} y2={py(mark.y)} />
              <line x1={px(mark.x)} y1={py(mark.y) - 8} x2={px(mark.x)} y2={py(mark.y) + 8} />
            </g>
          )}
        </svg>
      </div>

      {mark && (
        <p className="mt-2 text-sm text-slate-300">
          Your mark is <b className="text-white">{fromSun.toFixed(1)} kpc</b> from the Sun, about {roundLy(fromSun * LY_PER_KPC)} light-years.
        </p>
      )}

      {checked && mark && (
        <div className={`mt-3 rounded-2xl border p-3 text-sm leading-relaxed ${ok ? 'border-mint/40 bg-mint/10 text-mint-soft' : 'border-coral/40 bg-coral/10 text-coral-soft'}`}>
          <p className="flex gap-2">
            {ok ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
            <span>
              {ok ? 'Good estimate. ' : 'Not quite. '}The green ring is the average position of all {clusters.length} clusters,{' '}
              {Math.hypot(center.x, center.y).toFixed(1)} kpc from the Sun. Your mark is {off.toFixed(1)} kpc from it.
              {!ok && ' Look for the point with as many clusters on each side, left and right, above and below.'}
            </span>
          </p>
          <p className="mt-2 text-slate-300">
            These clusters are simulated around a center {CENTER_KPC} kpc away, the measured distance (about 27,000 light-years). In 1918 Harlow
            Shapley did this with real clusters and found the Sun is nowhere near the middle of the galaxy. His distance was too big, partly because dust
            in the disk dims starlight and made the clusters look farther away.
          </p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!mark || checked}
          onClick={() => {
            setChecked(true);
            play(ok ? 'correct' : 'wrong');
            onDone?.(ok);
          }}
          className="min-h-11 rounded-xl bg-mint px-4 text-sm font-bold text-ink disabled:opacity-50"
        >
          {mark ? 'Check' : 'Tap the map first'}
        </button>
        <button
          type="button"
          onClick={() => {
            play('tap');
            setRound((n) => n + 1);
            setMark(null);
            setChecked(false);
          }}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> New clusters
        </button>
      </div>
    </div>
  );
}

function roundLy(ly: number): string {
  return (Math.round(ly / 1000) * 1000).toLocaleString('en-US');
}
