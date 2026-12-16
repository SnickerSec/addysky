import { describe, expect, it } from 'vitest';
import {
  circularVelocityKms,
  escapeVelocityKms,
  initialBody,
  orbitElements,
  verletAdvance,
} from '../orbital';
import {
  ELEMENTS,
  SUN_TEMP,
  absorptionAt,
  kelvinToRgb,
  lineStrength,
  planck,
  spectralClass,
  wienPeakNm,
} from '../blackbody';
import {
  circleOverlapArea,
  inclinationSliderMin,
  radiusFromDepth,
  relativeFlux,
  relativeFluxLimbDarkened,
  transitGeometry,
} from '../transit';
import {
  H_ALPHA_NM,
  dopplerZ,
  hubbleDistanceMpc,
  hubbleVelocityKms,
  observedWavelengthNm,
  velocityFromWavelengthKms,
} from '../doppler';
import {
  binaryIntensityAt,
  collectingAreaM2,
  diffractionLimitArcsec,
  effectiveResolutionArcsec,
  inverseSquareFlux,
  lightGatheringPower,
  limitingMagnitude,
  requiredApertureMeters,
  resolutionStatus,
} from '../optics';
import {
  beamIntensityPct,
  daylightHours,
  eclipseStatus,
  extraSynodicDegrees,
  moonCycleDay,
  moonIlluminationPct,
  moonPhaseNameFromAngle,
  noonSunAltitudeDeg,
  solarDeclinationDeg,
  sunMoonDiameterRatio,
} from '../skyGeometry';
import {
  climateZone,
  equilibriumTempK,
  hzCenterAu,
  hzInnerAu,
  hzOuterAu,
  isInsideRocheLimit,
  relativeTidalForce,
  rocheLimitRadii,
  stellarFluxEarth,
  surfaceTempK,
} from '../habitableTides';

describe('orbital mechanics physics', () => {
  it('computes Earth circular and escape velocities at 1 AU around 1 M☉', () => {
    const vCirc = circularVelocityKms(1, 1);
    const vEsc = escapeVelocityKms(1, 1);
    expect(vCirc).toBeCloseTo(29.785, 2);
    expect(vEsc).toBeCloseTo(vCirc * Math.SQRT2, 5);
    expect(vEsc).toBeCloseTo(42.122, 2);
  });

  it('classifies circular, elliptical, crash, and escape orbits accurately', () => {
    expect(orbitElements({ starMass: 1, distance: 1, velocity: 29.785 }).fate).toBe('circular');
    expect(orbitElements({ starMass: 1, distance: 1, velocity: 22 }).fate).toBe('ellipse');
    expect(orbitElements({ starMass: 1, distance: 1, velocity: 5 }).fate).toBe('crash');
    const esc = orbitElements({ starMass: 1, distance: 1, velocity: 43 });
    expect(esc.fate).toBe('escape');
    expect(esc.energy).toBeGreaterThan(0);
    expect(esc.periodYears).toBeNull();
  });

  it('conserves radius and specific energy over a full circular orbit with velocity-Verlet', () => {
    const params = { starMass: 1, distance: 1, velocity: circularVelocityKms(1, 1) };
    const el = orbitElements(params);
    const body = initialBody(params);
    verletAdvance(body, el.mu, 1.0, 1 / 1500);
    const r = Math.hypot(body.x, body.y);
    const v2 = body.vx * body.vx + body.vy * body.vy;
    const energyAfter = 0.5 * v2 - el.mu / r;
    expect(r).toBeCloseTo(1.0, 4);
    expect(energyAfter).toBeCloseTo(el.energy, 4);
  });
});

describe('blackbody & stellar spectra physics', () => {
  it('follows Wien displacement law and spectral classification', () => {
    expect(wienPeakNm(SUN_TEMP)).toBeCloseTo(502.04, 1);
    expect(wienPeakNm(3491)).toBeCloseTo(830, 0);
    expect(spectralClass(32000)).toBe('O');
    expect(spectralClass(12100)).toBe('B');
    expect(spectralClass(9600)).toBe('A');
    expect(spectralClass(6500)).toBe('F');
    expect(spectralClass(5772)).toBe('G');
    expect(spectralClass(4200)).toBe('K');
    expect(spectralClass(3200)).toBe('M');
  });

  it('Planck function peaks at Wien wavelength', () => {
    const peak = wienPeakNm(6000);
    const atPeak = planck(peak, 6000);
    expect(atPeak).toBeGreaterThan(planck(peak - 80, 6000));
    expect(atPeak).toBeGreaterThan(planck(peak + 80, 6000));
  });

  it('models Hydrogen Balmer line strength peaking near A0 (~9,500 K)', () => {
    const h = ELEMENTS.find((e) => e.id === 'hydrogen')!;
    expect(lineStrength(h, 9500)).toBeCloseTo(1, 4);
    expect(lineStrength(h, 9500)).toBeGreaterThan(lineStrength(h, 5800));
    expect(lineStrength(h, 9500)).toBeGreaterThan(lineStrength(h, 25000));
    expect(absorptionAt(656.3, 9500, ['hydrogen'])).toBeLessThan(0.25);
    expect(absorptionAt(656.3, 9500, [])).toBe(1);
  });

  it('returns valid clamped RGB triples across extreme temperatures', () => {
    for (const T of [1000, 3000, 5800, 12000, 40000]) {
      const [r, g, b] = kelvinToRgb(T);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(255);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(255);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(255);
    }
  });
});

describe('exoplanet transit physics', () => {
  it('computes exact circle overlap area for disjoint, nested, and partial cases', () => {
    expect(circleOverlapArea(1, 0.1, 2)).toBe(0);
    expect(circleOverlapArea(1, 0.1, 0.2)).toBeCloseTo(Math.PI * 0.01, 10);
    const partial = circleOverlapArea(1, 0.2, 1.0);
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(Math.PI * 0.04);
  });

  it('matches depth = (Rp/R★)² and Kepler III period', () => {
    const g = transitGeometry({ planetRadius: 10.9076, starRadius: 1, inclination: 90, orbitalDistance: 1 });
    expect(g.transits).toBe(true);
    expect(g.depth).toBeCloseTo(0.01, 4);
    expect(g.periodDays).toBeCloseTo(365.25, 2);
    expect(radiusFromDepth(0.0034, 1)).toBeCloseTo(6.36, 2);
  });

  it('detects non-transiting tilted orbits and computes smart inclination slider bounds', () => {
    const miss = transitGeometry({ planetRadius: 6, starRadius: 1, inclination: 80, orbitalDistance: 0.5 });
    expect(miss.transits).toBe(false);
    expect(miss.depth).toBe(0);
    const minFar = inclinationSliderMin(0.5, 1);
    const minNear = inclinationSliderMin(0.05, 1);
    expect(minFar).toBeGreaterThan(88);
    expect(minNear).toBe(80);
  });

  it('limb-darkened flux deepens at disk center vs edge and equals 1 outside transit', () => {
    expect(relativeFluxLimbDarkened(2, 0, 0.1)).toBe(1);
    const uniformCenter = relativeFlux(0, 0, 0.1);
    const ldCenter = relativeFluxLimbDarkened(0, 0, 0.1);
    const ldEdge = relativeFluxLimbDarkened(0.8, 0, 0.1);
    // Center of limb-darkened star is brighter than average, so blocking center gives a deeper dip than uniform or near-edge
    expect(ldCenter).toBeLessThan(uniformCenter);
    expect(ldCenter).toBeLessThan(ldEdge);
  });
});

describe('Doppler shift and Hubble expansion physics', () => {
  it('computes redshift, blueshift, and inverse radial velocity accurately', () => {
    expect(dopplerZ(0)).toBe(0);
    expect(observedWavelengthNm(H_ALPHA_NM, 0)).toBeCloseTo(H_ALPHA_NM, 4);

    const v15k = velocityFromWavelengthKms(689.1, H_ALPHA_NM);
    expect(v15k).toBeCloseTo(15000, -2);
    expect(observedWavelengthNm(H_ALPHA_NM, 15000)).toBeCloseTo(689.1, 0);

    const blue = velocityFromWavelengthKms(649.7, H_ALPHA_NM);
    expect(blue).toBeLessThan(-2900);
    expect(blue).toBeGreaterThan(-3100);
  });

  it('links recession speed and cosmic distance via Hubble’s law', () => {
    expect(hubbleDistanceMpc(21000)).toBeCloseTo(300, 5);
    expect(hubbleDistanceMpc(-3000)).toBe(0);
    expect(hubbleVelocityKms(100)).toBeCloseTo(7000, 5);
  });
});

describe('seasons, lunar phases, and eclipse geometry', () => {
  it('computes solar declination, noon altitude, beam intensity, and daylight hours', () => {
    expect(solarDeclinationDeg(90, 23.5)).toBeCloseTo(23.5, 4);
    expect(solarDeclinationDeg(270, 23.5)).toBeCloseTo(-23.5, 4);
    expect(noonSunAltitudeDeg(40, 23.5, 90)).toBeCloseTo(73.5, 4);
    expect(noonSunAltitudeDeg(40, 23.5, 270)).toBeCloseTo(26.5, 4);
    expect(beamIntensityPct(40, 23.5, 90)).toBeGreaterThan(90);
    expect(beamIntensityPct(40, 23.5, 270)).toBeLessThan(50);
    expect(daylightHours(40, 23.5, 0)).toBeCloseTo(12, 4);
    expect(daylightHours(70, 23.5, 90)).toBe(24); // Arctic midnight sun
  });

  it('models lunar illumination, synodic cycle days, and eclipse alignment', () => {
    expect(moonIlluminationPct(0)).toBe(0);
    expect(moonIlluminationPct(90)).toBe(50);
    expect(moonIlluminationPct(120)).toBe(75);
    expect(moonIlluminationPct(180)).toBe(100);
    expect(moonCycleDay(90)).toBeCloseTo(7.38, 2);
    expect(moonPhaseNameFromAngle(180)).toBe('Full Moon');

    expect(eclipseStatus(0, 0)).toBe('Total Solar Eclipse');
    expect(eclipseStatus(180, 0)).toBe('Total Lunar Eclipse');
    expect(eclipseStatus(180, 3.5)).toBe('None');
    expect(extraSynodicDegrees()).toBeCloseTo(29.1, 1);
    expect(sunMoonDiameterRatio()).toBeCloseTo(400.8, 0);
  });
});

describe('habitable zones, albedo energy balance, tides, and Roche limit', () => {
  it('scales habitable zone distance with √L and computes Earth equilibrium temperature', () => {
    expect(hzCenterAu(1)).toBeCloseTo(1, 5);
    expect(hzCenterAu(4)).toBeCloseTo(2, 5);
    expect(hzCenterAu(0.04)).toBeCloseTo(0.2, 5);
    expect(hzInnerAu(1)).toBeCloseTo(0.95, 4);
    expect(hzOuterAu(1)).toBeCloseTo(1.67, 4);
    expect(stellarFluxEarth(4, 2)).toBeCloseTo(1, 5);

    // Earth (1 L☉, 1 AU, albedo 0.30) has T_eq ≈ 255 K and +33 K greenhouse -> ~288 K
    expect(equilibriumTempK(1, 1, 0.3)).toBeCloseTo(254.7, 0);
    expect(surfaceTempK(1, 1, 0.3)).toBeCloseTo(287.7, 0);
    expect(climateZone(1, 1, 0.3)).toBe('habitable');

    // Raising Bond albedo to 0.70 freezes an Earth-orbit world
    expect(equilibriumTempK(1, 1, 0.7)).toBeLessThan(210);
    expect(climateZone(1, 1, 0.7)).toBe('frozen');
    // Moving too close scorches the world
    expect(climateZone(1, 0.45, 0.3)).toBe('scorched');
  });

  it('models inverse-cube tidal force scaling and fluid Roche limit disruption', () => {
    expect(relativeTidalForce(3, 6)).toBeCloseTo(8, 5); // halving distance = 8× tides
    expect(relativeTidalForce(12, 6)).toBeCloseTo(0.125, 5); // doubling distance = 1/8 tides

    const roche = rocheLimitRadii();
    expect(roche).toBeCloseTo(2.884, 2);
    expect(isInsideRocheLimit(2.5)).toBe(true);
    expect(isInsideRocheLimit(4.0)).toBe(false);
  });
});

describe('telescope optics, diffraction limit, and seeing', () => {
  it('scales light-gathering power as D² and computes limiting magnitude', () => {
    expect(collectingAreaM2(2)).toBeCloseTo(Math.PI, 5);
    expect(lightGatheringPower(1.0, 0.25)).toBeCloseTo(16, 5);
    expect(lightGatheringPower(6.5, 2.4)).toBeCloseTo(7.335, 2);
    expect(limitingMagnitude(0.007)).toBeCloseTo(6.0, 3);
    expect(limitingMagnitude(2.4)).toBeGreaterThan(18);
    expect(inverseSquareFlux(3)).toBeCloseTo(1 / 9, 5);
  });

  it('computes Rayleigh diffraction limit, required aperture, seeing blur, and binary intensity dip', () => {
    // Hubble (2.4 m, 0.55 µm) ≈ 0.058″; JWST (6.5 m, 2.0 µm) ≈ 0.077″
    expect(diffractionLimitArcsec(2.4, 0.55)).toBeCloseTo(0.0577, 3);
    expect(diffractionLimitArcsec(6.5, 2.0)).toBeCloseTo(0.0774, 3);
    expect(requiredApertureMeters(0.08, 2.0)).toBeCloseTo(6.29, 2);

    // Seeing dominates a giant ground mirror without adaptive optics
    const effGround = effectiveResolutionArcsec(10, 0.55, 1.2);
    expect(effGround).toBeCloseTo(1.2, 2);
    expect(resolutionStatus(0.4, effGround)).toBe('blended');

    // In space (0″ seeing), a 2.4 m mirror cleanly resolves a 0.12″ pair and shows a central dip
    const effSpace = effectiveResolutionArcsec(2.4, 0.55, 0);
    expect(resolutionStatus(0.12, effSpace)).toBe('resolved');
    const center = binaryIntensityAt(0, 0.12, effSpace, 0);
    const peak = binaryIntensityAt(0.06, 0.12, effSpace, 0);
    expect(center).toBeLessThan(peak * 0.8);
  });
});
