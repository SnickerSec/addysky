'use client';

import { useMemo } from 'react';
import type { SimulatorType } from '@/data/curriculum';
import { RangeSlider } from '@/components/RangeSlider';
import { ELEMENTS, lineStrength, type ElementId } from '@/lib/physics/blackbody';
import { describeOrbit } from '@/lib/physics/orbital';
import { describeSpectrum } from '@/lib/physics/blackbody';
import { describeTransit, inclinationSliderMin } from '@/lib/physics/transit';
import { OrbitalStage } from './OrbitalStage';
import { SpectraStage } from './SpectraStage';
import { TransitStage } from './TransitStage';
import { play } from '@/lib/audio';

export type SimParams = Record<string, number>;

interface SliderDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  format?: (v: number) => string;
  hint?: string;
}

export const SLIDERS: Record<SimulatorType, SliderDef[]> = {
  orbital_sandbox: [
    { key: 'starMass', label: 'Star Mass', min: 0.5, max: 3, step: 0.05, unit: 'M☉', format: (v) => v.toFixed(2) },
    { key: 'distance', label: 'Distance', min: 0.5, max: 5, step: 0.05, unit: 'AU', format: (v) => v.toFixed(2) },
    {
      key: 'velocity',
      label: 'Tangential Velocity',
      min: 5,
      max: 60,
      step: 0.1,
      unit: 'km/s',
      format: (v) => v.toFixed(1),
    },
  ],
  stellar_spectra: [
    {
      key: 'temperature',
      label: 'Surface Temperature',
      min: 2500,
      max: 30000,
      step: 25,
      unit: 'K',
      format: (v) => Math.round(v).toLocaleString(),
    },
  ],
  exoplanet_transit: [
    { key: 'planetRadius', label: 'Planet Radius', min: 0.5, max: 15, step: 0.05, unit: 'R⊕', format: (v) => v.toFixed(2) },
    { key: 'starRadius', label: 'Star Radius', min: 0.5, max: 2, step: 0.01, unit: 'R☉', format: (v) => v.toFixed(2) },
    { key: 'inclination', label: 'Inclination', min: 80, max: 90, step: 0.05, unit: '°', format: (v) => v.toFixed(2) },
    {
      key: 'orbitalDistance',
      label: 'Orbital Distance',
      min: 0.05,
      max: 1,
      step: 0.0025,
      unit: 'AU',
      format: (v) => v.toFixed(3),
    },
  ],
};

export function enabledElements(p: SimParams): ElementId[] {
  return ELEMENTS.filter((e) => (p[`el_${e.id}`] ?? 0) > 0).map((e) => e.id);
}

export function SimStage({ type, params }: { type: SimulatorType; params: SimParams }) {
  const orbital = useMemo(
    () => ({ starMass: params.starMass, distance: params.distance, velocity: params.velocity }),
    [params.starMass, params.distance, params.velocity],
  );
  const enabledKey = enabledElements(params).join(',');
  const spectra = useMemo(
    () => ({ temperature: params.temperature, enabled: enabledKey ? (enabledKey.split(',') as ElementId[]) : [] }),
    [params.temperature, enabledKey],
  );
  const transit = useMemo(
    () => ({
      planetRadius: params.planetRadius,
      starRadius: params.starRadius,
      inclination: params.inclination,
      orbitalDistance: params.orbitalDistance,
      ghostDepth: params.ghostDepth ?? 0,
      referenceDepth: params.referenceDepth ?? 0,
    }),
    [params.planetRadius, params.starRadius, params.inclination, params.orbitalDistance, params.ghostDepth, params.referenceDepth],
  );
  if (type === 'orbital_sandbox') return <OrbitalStage params={orbital} />;
  if (type === 'stellar_spectra') return <SpectraStage params={spectra} />;
  return <TransitStage params={transit} />;
}

export function describeOutcome(type: SimulatorType, p: SimParams): string {
  if (type === 'orbital_sandbox') return describeOrbit({ starMass: p.starMass, distance: p.distance, velocity: p.velocity });
  if (type === 'stellar_spectra') return describeSpectrum(p.temperature);
  return describeTransit({
    planetRadius: p.planetRadius,
    starRadius: p.starRadius,
    inclination: p.inclination,
    orbitalDistance: p.orbitalDistance,
  });
}

interface ControlsProps {
  type: SimulatorType;
  params: SimParams;
  locked: string[];
  setParam: (key: string, v: number) => void;
  onInspect?: () => void;
}

export function SimControls({ type, params, locked, setParam, onInspect }: ControlsProps) {
  const incMin =
    type === 'exoplanet_transit'
      ? inclinationSliderMin(params.orbitalDistance ?? 0.05, params.starRadius ?? 1)
      : 80;
  return (
    <div className="space-y-5">
      {SLIDERS[type].map((s) => {
        const isInc = type === 'exoplanet_transit' && s.key === 'inclination';
        const min = isInc ? incMin : s.min;
        const step = isInc && incMin > 87 ? 0.01 : s.step;
        const val = isInc ? Math.max(min, params[s.key]) : params[s.key];
        return (
          <RangeSlider
            key={s.key}
            label={s.label}
            value={val}
            min={min}
            max={s.max}
            step={step}
            unit={s.unit}
            format={s.format}
            locked={locked.includes(s.key)}
            hint={locked.includes(s.key) ? 'Locked for this mission' : s.hint}
            onChange={(v) => setParam(s.key, v)}
          />
        );
      })}
      {type === 'stellar_spectra' && (
        <div>
          <p className="mb-2 text-[13px] font-medium text-slate-300">Element filters</p>
          <div className="flex flex-wrap gap-2">
            {ELEMENTS.map((el) => {
              const on = (params[`el_${el.id}`] ?? 0) > 0;
              const strength = lineStrength(el, params.temperature);
              return (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => {
                    play('tap');
                    setParam(`el_${el.id}`, on ? 0 : 1);
                    onInspect?.();
                  }}
                  aria-pressed={on}
                  className={`flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition ${
                    on ? 'border-transparent text-ink' : 'border-card-line bg-ink-700 text-slate-300'
                  }`}
                  style={on ? { background: el.color } : undefined}
                >
                  <span className="font-mono text-xs font-bold">{el.short}</span>
                  {el.label}
                  {on && (
                    <span className="ml-0.5 rounded-full bg-black/20 px-1.5 text-[10px] tabular-nums">
                      {Math.round(strength * 100)}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {ELEMENTS.filter((e) => (params[`el_${e.id}`] ?? 0) > 0).length > 0 && (
            <ul className="mt-3 space-y-1.5 text-[12px] leading-snug text-haze">
              {ELEMENTS.filter((e) => (params[`el_${e.id}`] ?? 0) > 0).map((e) => (
                <li key={e.id}>
                  <span className="font-semibold" style={{ color: e.color }}>
                    {e.label}:
                  </span>{' '}
                  {e.why}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
