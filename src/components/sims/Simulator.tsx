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
import { HrStage } from './HrStage';
import { LifeStageView } from './LifeStage';
import { DopplerStage } from './DopplerStage';
import { SeasonsStage } from './SeasonsStage';
import { MoonPhaseStage } from './MoonPhaseStage';
import { HabitableTidesStage } from './HabitableTidesStage';
import { TelescopeOpticsStage } from './TelescopeOpticsStage';
import { KeplerStage } from './KeplerStage';
import { describeLife, describeStar } from '@/lib/physics/stars';
import { describeDoppler } from '@/lib/physics/doppler';
import { describeMoonEclipse, describeSeasons } from '@/lib/physics/skyGeometry';
import { describeHabitableTides } from '@/lib/physics/habitableTides';
import { describeOptics } from '@/lib/physics/optics';
import { describeKeplerOrbit } from '@/lib/physics/kepler';
import { play } from '@/lib/audio';
import { SLIDERS, type SimParams, type SliderDef } from './sliders';

export { SLIDERS, WIDE_TRANSIT_SLIDERS, type SimParams } from './sliders';

export function enabledElements(p: SimParams): ElementId[] {
  return ELEMENTS.filter((e) => (p[`el_${e.id}`] ?? 0) > 0).map((e) => e.id);
}

export function SimStage({ type, params, realStars }: { type: SimulatorType; params: SimParams; realStars?: boolean }) {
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
      starMass: params.starMass,
      ghostDepth: params.ghostDepth ?? 0,
      referenceDepth: params.referenceDepth ?? 0,
    }),
    [params.planetRadius, params.starRadius, params.inclination, params.orbitalDistance, params.starMass, params.ghostDepth, params.referenceDepth],
  );
  const hr = useMemo(
    () => ({ temperature: params.temperature, radius: params.radius, targetTemp: params.targetTemp ?? 0, targetRadius: params.targetRadius ?? 1 }),
    [params.temperature, params.radius, params.targetTemp, params.targetRadius],
  );
  const life = useMemo(() => ({ mass: params.mass, life: params.life }), [params.mass, params.life]);
  const doppler = useMemo(() => ({ velocity: params.velocity ?? 0 }), [params.velocity]);
  const seasons = useMemo(
    () => ({
      orbitAngle: params.orbitAngle ?? 90,
      axialTilt: params.axialTilt ?? 23.5,
      latitude: params.latitude ?? 40,
    }),
    [params.orbitAngle, params.axialTilt, params.latitude],
  );
  const moonEclipses = useMemo(
    () => ({ moonAngle: params.moonAngle ?? 90, nodeTilt: params.nodeTilt ?? 3.5 }),
    [params.moonAngle, params.nodeTilt],
  );
  const habitableTides = useMemo(
    () => ({
      starLuminosity: params.starLuminosity ?? 1,
      planetDistance: params.planetDistance ?? 1,
      albedo: params.albedo ?? 0.3,
      moonDistance: params.moonDistance ?? 6,
    }),
    [params.starLuminosity, params.planetDistance, params.albedo, params.moonDistance],
  );
  const telescopeOptics = useMemo(
    () => ({
      aperture: params.aperture ?? 2.4,
      wavelength: params.wavelength ?? 550,
      separation: params.separation ?? 0.12,
      seeing: params.seeing ?? 0,
    }),
    [params.aperture, params.wavelength, params.separation, params.seeing],
  );
  const keplerOrbits = useMemo(
    () => ({
      semiMajorAxis: params.semiMajorAxis ?? 1.0,
      eccentricity: params.eccentricity ?? 0.017,
      starMass: params.starMass ?? 1.0,
    }),
    [params.semiMajorAxis, params.eccentricity, params.starMass],
  );
  if (type === 'hr_diagram') return <HrStage params={hr} realStars={realStars} />;
  if (type === 'stellar_life') return <LifeStageView params={life} />;
  if (type === 'doppler_redshift') return <DopplerStage params={doppler} />;
  if (type === 'seasons_tilt') return <SeasonsStage params={seasons} />;
  if (type === 'moon_eclipses') return <MoonPhaseStage params={moonEclipses} />;
  if (type === 'habitable_tides') return <HabitableTidesStage params={habitableTides} />;
  if (type === 'telescope_optics') return <TelescopeOpticsStage params={telescopeOptics} />;
  if (type === 'kepler_orbits') return <KeplerStage params={keplerOrbits} />;
  if (type === 'orbital_sandbox') return <OrbitalStage params={orbital} />;
  if (type === 'stellar_spectra') return <SpectraStage params={spectra} />;
  // Remount when a target dip appears or goes away, so the light curve starts on the right scale.
  return <TransitStage key={transit.referenceDepth > 0 ? 'target' : 'free'} params={transit} />;
}

export function describeOutcome(type: SimulatorType, p: SimParams): string {
  if (type === 'orbital_sandbox') return describeOrbit({ starMass: p.starMass, distance: p.distance, velocity: p.velocity });
  if (type === 'stellar_spectra') return describeSpectrum(p.temperature);
  if (type === 'hr_diagram') return describeStar(p.radius, p.temperature);
  if (type === 'stellar_life') return describeLife(p.mass, p.life);
  if (type === 'doppler_redshift') return describeDoppler({ velocity: p.velocity ?? 0 });
  if (type === 'seasons_tilt') {
    return describeSeasons({ orbitAngle: p.orbitAngle ?? 90, axialTilt: p.axialTilt ?? 23.5, latitude: p.latitude ?? 40 });
  }
  if (type === 'moon_eclipses') {
    return describeMoonEclipse({ moonAngle: p.moonAngle ?? 90, nodeTilt: p.nodeTilt ?? 3.5 });
  }
  if (type === 'habitable_tides') {
    return describeHabitableTides({
      starLuminosity: p.starLuminosity ?? 1,
      planetDistance: p.planetDistance ?? 1,
      albedo: p.albedo ?? 0.3,
      moonDistance: p.moonDistance ?? 6,
    });
  }
  if (type === 'telescope_optics') {
    return describeOptics({
      aperture: p.aperture ?? 2.4,
      wavelength: p.wavelength ?? 550,
      separation: p.separation ?? 0.12,
      seeing: p.seeing ?? 0,
    });
  }
  if (type === 'kepler_orbits') {
    return describeKeplerOrbit({
      semiMajorAxis: p.semiMajorAxis ?? 1.0,
      eccentricity: p.eccentricity ?? 0.017,
      starMass: p.starMass ?? 1.0,
    });
  }
  return describeTransit({
    planetRadius: p.planetRadius,
    starRadius: p.starRadius,
    inclination: p.inclination,
    orbitalDistance: p.orbitalDistance,
    starMass: p.starMass,
  });
}

interface ControlsProps {
  type: SimulatorType;
  params: SimParams;
  locked: string[];
  setParam: (key: string, v: number) => void;
  onInspect?: () => void;
  /** Replaces the simulator's usual sliders. */
  sliders?: SliderDef[];
}

export function SimControls({ type, params, locked, setParam, onInspect, sliders = SLIDERS[type] }: ControlsProps) {
  const incMin =
    type === 'exoplanet_transit'
      ? inclinationSliderMin(params.orbitalDistance ?? 0.05, params.starRadius ?? 1)
      : 80;
  return (
    <div className="space-y-5">
      {sliders.map((s) => {
        const isInc = type === 'exoplanet_transit' && s.key === 'inclination';
        const min = isInc ? incMin : s.min;
        const step = isInc && incMin > 87 ? 0.01 : s.step;
        const val = isInc ? Math.max(min, params[s.key]) : params[s.key];
        return (
          <RangeSlider
            key={s.key}
            label={s.label}
            value={s.log ? Math.log10(val) : val}
            min={s.log ? Math.log10(min) : min}
            max={s.log ? Math.log10(s.max) : s.max}
            step={step}
            unit={s.unit}
            format={s.format && ((v) => s.format!(s.log ? 10 ** v : v, params))}
            locked={locked.includes(s.key)}
            hint={locked.includes(s.key) ? 'Locked for this mission' : s.hint}
            onChange={(v) => setParam(s.key, s.log ? 10 ** v : v)}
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
                    <span className="ml-0.5 rounded-full bg-black/20 px-1.5 text-xs tabular-nums">
                      {Math.round(strength * 100)}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {ELEMENTS.filter((e) => (params[`el_${e.id}`] ?? 0) > 0).length > 0 && (
            <ul className="mt-3 space-y-1.5 text-xs leading-snug text-haze">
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
