import { REVIEW_BANK, type ReviewQuestion } from '@/data/curriculum';
import { SUN_TEMP, spectralClass, wienPeakNm } from './physics/blackbody';
import { C_KMS, H_ALPHA_NM, HUBBLE_H0, hubbleDistanceMpc, observedWavelengthNm } from './physics/doppler';
import { circularVelocityKms, escapeVelocityKms } from './physics/orbital';
import { moonCycleDay, moonIlluminationPct, moonPhaseNameFromAngle, noonSunAltitudeDeg } from './physics/skyGeometry';
import { hzCenterAu, relativeTidalForce } from './physics/habitableTides';
import { aphelionAu, orbitalPeriodYears, perihelionAu } from './physics/kepler';
import { lightGatheringRatio, rayleighLimitArcsec } from './physics/optics';
import { eventHorizonKm, luminosity } from './physics/stars';
import { hashString, mulberry32 } from './retentionStore';

/**
 * Generates deterministic, parameterized astronomy questions from a seed so Daily Sky
 * and Streak Repair stay fresh beyond the static review bank.
 */
export function generateProceduralQuestions(seed: string): ReviewQuestion[] {
  const rng = mulberry32(hashString('proc:' + seed));
  const out: ReviewQuestion[] = [];

  // 1. Wien's displacement law (node 2.1)
  const wienTemps = [3000, 4000, 5000, 6000, 7500, 10000, 12000, 15000];
  const T = wienTemps[Math.floor(rng() * wienTemps.length)];
  const peak = Math.round(wienPeakNm(T));
  const cls = spectralClass(T);
  const wienDistractors = Array.from(
    new Set([Math.round(peak * 0.5), Math.round(peak * 1.5), Math.round(peak * 2), Math.round(peak * 0.7)]),
  )
    .filter((v) => Math.abs(v - peak) > 35)
    .slice(0, 3);
  out.push({
    id: `proc-wien-${seed}-${T}`,
    nodeId: '2.1',
    sky: true,
    prompt: `A ${cls}-type star has a surface temperature of ${T.toLocaleString()} K. Using Wien’s law (b ≈ 2.90 × 10⁶ nm·K), its spectrum peaks closest to…`,
    options: [`~${peak} nm`, ...wienDistractors.map((v) => `~${v} nm`)],
    correct: 0,
    explanation: `λ_peak = 2.898 × 10⁶ / ${T.toLocaleString()} ≈ ${peak} nm (${peak < 380 ? 'ultraviolet' : peak > 750 ? 'infrared' : 'visible light'}).`,
  });

  // 2. Transit depth scaling (node 3.1)
  const ratios = [
    { frac: '1/20', k: 0.05, pct: '0.25%', wrong: ['5%', '0.5%', '2.5%'] },
    { frac: '1/5', k: 0.2, pct: '4%', wrong: ['20%', '2%', '0.4%'] },
    { frac: '1/25', k: 0.04, pct: '0.16%', wrong: ['4%', '0.4%', '1.6%'] },
    { frac: '1/50', k: 0.02, pct: '0.04%', wrong: ['2%', '0.2%', '0.02%'] },
    { frac: '1/100', k: 0.01, pct: '0.01%', wrong: ['1%', '0.1%', '0.001%'] },
  ];
  const rPick = ratios[Math.floor(rng() * ratios.length)];
  out.push({
    id: `proc-transit-${seed}-${rPick.frac}`,
    nodeId: '3.1',
    sky: true,
    prompt: `An exoplanet whose radius is ${rPick.frac} of its star’s radius causes a transit dip of…`,
    options: [rPick.pct, ...rPick.wrong],
    correct: 0,
    explanation: `Transit depth scales with area: δ = (Rp/R★)² = (${rPick.k})² = ${(rPick.k * rPick.k * 100).toFixed(2).replace(/\.00$/, '')}%.`,
  });

  // 3. Kepler's third law (node 3.2)
  const keplerCases = [
    { a: 1, p: 1, wrong: ['0.5 years', '2 years', '3 years'] },
    { a: 4, p: 8, wrong: ['4 years', '16 years', '2 years'] },
    { a: 9, p: 27, wrong: ['9 years', '18 years', '81 years'] },
    { a: 16, p: 64, wrong: ['16 years', '32 years', '4 years'] },
    { a: 0.25, p: 0.125, wrong: ['0.25 years', '0.5 years', '1 year'] },
  ];
  const kPick = keplerCases[Math.floor(rng() * keplerCases.length)];
  out.push({
    id: `proc-kepler-${seed}-${kPick.a}`,
    nodeId: '3.2',
    prompt: `By Kepler’s third law (P² = a³ for a 1 M☉ star), a planet orbiting at ${kPick.a} AU has an orbital period of…`,
    options: [`${kPick.p} ${kPick.p === 1 ? 'year' : 'years'}`, ...kPick.wrong],
    correct: 0,
    explanation: `P = a^(3/2) = ${kPick.a}^(3/2) = ${kPick.p} ${kPick.p === 1 ? 'year' : 'years'}.`,
  });

  // 4. Circular & escape velocity scaling (node 1.1 / 1.2)
  const dists = [0.25, 4, 9];
  const dPick = dists[Math.floor(rng() * dists.length)];
  const vCirc = circularVelocityKms(1, dPick);
  const vEsc = escapeVelocityKms(1, dPick);
  const factor = Math.round((vCirc / circularVelocityKms(1, 1)) * 100) / 100;
  out.push({
    id: `proc-orbit-${seed}-${dPick}`,
    nodeId: dPick === 4 ? '1.2' : '1.1',
    sky: true,
    prompt:
      dPick === 4
        ? `At 4 AU from a Sun-like star, circular speed is ~${vCirc.toFixed(1)} km/s. Roughly what speed is needed to escape completely?`
        : `Compared with Earth at 1 AU (~29.8 km/s), a planet in a circular orbit at ${dPick} AU from the Sun moves…`,
    options:
      dPick === 4
        ? [`~${vEsc.toFixed(1)} km/s`, `~${(vCirc * 2).toFixed(1)} km/s`, `~${(vCirc * 0.7).toFixed(1)} km/s`, `~${vCirc.toFixed(1)} km/s`]
        : [
            factor > 1 ? `${factor}× faster (~${vCirc.toFixed(0)} km/s)` : `${Math.round(1 / factor)}× slower (~${vCirc.toFixed(0)} km/s)`,
            factor > 1 ? `${factor}× slower` : `${Math.round(1 / factor)}× faster`,
            'At the exact same speed',
            `${Math.max(4, Math.round(Math.max(factor, 1 / factor) ** 2))}× faster`,
          ],
    correct: 0,
    explanation:
      dPick === 4
        ? `Escape speed is always √2 ≈ 1.414× circular speed: ${vCirc.toFixed(1)} × √2 ≈ ${vEsc.toFixed(1)} km/s.`
        : `Circular speed follows v = √(GM/r) ∝ 1/√r, giving ~${vCirc.toFixed(1)} km/s at ${dPick} AU.`,
  });

  // 5. H-R Diagram luminosity scaling (node 4.1)
  const hrCases = [
    { r: 2, tRatio: 2, tText: 'twice', wrong: ['8 L☉', '16 L☉', '32 L☉'] },
    { r: 3, tRatio: 1, tText: 'the same', wrong: ['3 L☉', '27 L☉', '81 L☉'] },
    { r: 1, tRatio: 2, tText: 'twice', wrong: ['2 L☉', '4 L☉', '8 L☉'] },
    { r: 5, tRatio: 1, tText: 'the same', wrong: ['5 L☉', '10 L☉', '125 L☉'] },
    { r: 10, tRatio: 0.5, tText: 'half', wrong: ['25 L☉', '50 L☉', '5 L☉'] },
    { r: 2, tRatio: 3, tText: '3 times', wrong: ['18 L☉', '36 L☉', '108 L☉'] },
  ];
  const hrPick = hrCases[Math.floor(rng() * hrCases.length)];
  const lum = Math.round(luminosity(hrPick.r, SUN_TEMP * hrPick.tRatio) * 100) / 100;
  out.push({
    id: `proc-hr-${seed}-${hrPick.r}-${hrPick.tRatio}`,
    nodeId: '4.1',
    sky: true,
    prompt: `A star has ${hrPick.r}× the Sun’s radius and ${hrPick.tText} the Sun’s surface temperature. Using L/L☉ = (R/R☉)²(T/T☉)⁴, its luminosity is…`,
    options: [`${lum} L☉`, ...hrPick.wrong],
    correct: 0,
    explanation: `L/L☉ = (${hrPick.r})² × (${hrPick.tRatio})⁴ = ${hrPick.r * hrPick.r} × ${Math.pow(hrPick.tRatio, 4)} = ${lum} L☉.`,
  });

  // 6. Black hole Schwarzschild radius (node 4.3)
  const bhMasses = [4, 5, 8, 10, 12, 15, 20, 25];
  const bhM = bhMasses[Math.floor(rng() * bhMasses.length)];
  const rs = Math.round(eventHorizonKm(bhM));
  const rsDistractors = Array.from(new Set([rs * 2, Math.max(2, Math.round(rs / 2)), bhM, rs * 10]))
    .filter((v) => v !== rs)
    .slice(0, 3);
  out.push({
    id: `proc-bh-${seed}-${bhM}`,
    nodeId: '4.3',
    sky: true,
    prompt: `A stellar-mass black hole contains ${bhM} solar masses. Using R_s ≈ 3 km × (M/M☉), its event horizon radius is closest to…`,
    options: [`~${rs} km`, ...rsDistractors.map((v) => `~${v} km`)],
    correct: 0,
    explanation: `Schwarzschild radius scales linearly with mass: 2.95 km × ${bhM} ≈ ${rs} km.`,
  });

  // 7. Doppler redshift / blueshift radial velocity (node 5.1)
  const zChoices = [-0.03, -0.02, -0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08];
  const zPick = zChoices[Math.floor(rng() * zChoices.length)];
  const vRaw = Math.round((zPick * C_KMS) / 100) * 100;
  const vAbs = Math.abs(vRaw);
  const obsHa = observedWavelengthNm(H_ALPHA_NM, vRaw);
  const dirRight = vRaw > 0 ? 'Receding' : 'Approaching';
  const dirWrong = vRaw > 0 ? 'Approaching' : 'Receding';
  out.push({
    id: `proc-doppler-${seed}-${zPick}`,
    nodeId: '5.1',
    sky: true,
    prompt: `A galaxy’s Hα line (lab 656.3 nm) is observed at ${obsHa.toFixed(1)} nm (|z| ≈ ${Math.abs(zPick).toFixed(2)}). How is it moving along our line of sight?`,
    options: [
      `${dirRight} at ~${vAbs.toLocaleString()} km/s`,
      `${dirWrong} at ~${vAbs.toLocaleString()} km/s`,
      `${dirRight} at ~${Math.round(vAbs / 2).toLocaleString()} km/s`,
      `${dirRight} at ~${(vAbs * 2).toLocaleString()} km/s`,
    ],
    correct: 0,
    explanation: `${obsHa > H_ALPHA_NM ? 'Longer wavelength = redshift (receding)' : 'Shorter wavelength = blueshift (approaching)'}, and v = |z| × c ≈ ${Math.abs(zPick).toFixed(2)} × 300,000 ≈ ${vAbs.toLocaleString()} km/s.`,
  });

  // 8. Hubble's Law cosmic distance (node 5.2)
  const hubbleSpeeds = [3500, 7000, 10500, 14000, 21000, 28000, 35000];
  const hv = hubbleSpeeds[Math.floor(rng() * hubbleSpeeds.length)];
  const distMpc = Math.round(hubbleDistanceMpc(hv, HUBBLE_H0));
  const distDistractors = Array.from(new Set([Math.round(distMpc / 2), distMpc * 2, Math.round(hv / 10), distMpc + 70]))
    .filter((v) => v !== distMpc)
    .slice(0, 3);
  out.push({
    id: `proc-hubble-${seed}-${hv}`,
    nodeId: '5.2',
    sky: true,
    prompt: `A distant galaxy recedes at ${hv.toLocaleString()} km/s. Using Hubble’s law (H₀ = ${HUBBLE_H0} km/s/Mpc), its distance is…`,
    options: [`${distMpc} Mpc`, ...distDistractors.map((v) => `${v} Mpc`)],
    correct: 0,
    explanation: `d = v ÷ H₀ = ${hv.toLocaleString()} ÷ ${HUBBLE_H0} = ${distMpc} Mpc.`,
  });

  // 9. Seasons noon Sun altitude (node 6.1)
  const latitudes = [30, 35, 40, 45, 50, 55];
  const seasonAngles: Array<{ angle: number; label: string; declText: string }> = [
    { angle: 90, label: 'June Solstice', declText: '+23.5°' },
    { angle: 0, label: 'March Equinox', declText: '0°' },
    { angle: 270, label: 'December Solstice', declText: '−23.5°' },
  ];
  const lat = latitudes[Math.floor(rng() * latitudes.length)];
  const seas = seasonAngles[Math.floor(rng() * seasonAngles.length)];
  const alt = Math.round(noonSunAltitudeDeg(lat, 23.5, seas.angle) * 10) / 10;
  const altCandidates = [
    Math.round(noonSunAltitudeDeg(lat, 23.5, (seas.angle + 180) % 360) * 10) / 10,
    90 - lat,
    Math.min(90, lat),
    Math.min(89, Math.round((alt + 23.5) * 10) / 10),
    Math.max(5, Math.round((alt - 23.5) * 10) / 10),
    Math.max(5, Math.round((alt - 15) * 10) / 10),
    Math.min(89, Math.round((alt + 15) * 10) / 10),
    Math.max(5, Math.round((alt - 10) * 10) / 10),
    Math.min(89, Math.round((alt + 10) * 10) / 10),
  ];
  const altDistractors = Array.from(new Set(altCandidates))
    .filter((v) => Math.abs(v - alt) >= 2)
    .slice(0, 3);
  out.push({
    id: `proc-seasons-${seed}-${lat}-${seas.angle}`,
    nodeId: '6.1',
    sky: true,
    prompt: `At latitude ${lat}°N on the ${seas.label} (δ = ${seas.declText}), how high does the Sun reach at local noon?`,
    options: [`${alt}°`, ...altDistractors.map((v) => `${v}°`)],
    correct: 0,
    explanation: `h_noon = 90° − |${lat}° − (${seas.declText})| = ${alt}°.`,
  });

  // 10. Lunar phase illumination & cycle timing (node 6.2)
  const moonAngles = [60, 90, 120, 180, 240, 270];
  const mAngle = moonAngles[Math.floor(rng() * moonAngles.length)];
  const mLit = moonIlluminationPct(mAngle);
  const mDay = Math.round(moonCycleDay(mAngle) * 10) / 10;
  const mName = moonPhaseNameFromAngle(mAngle);
  const askLit = rng() < 0.5;
  if (askLit) {
    const litDistractors = [0, 25, 50, 75, 100, 15].filter((v) => v !== mLit).slice(0, 3);
    out.push({
      id: `proc-moon-lit-${seed}-${mAngle}`,
      nodeId: '6.2',
      sky: true,
      prompt: `At orbital angle θ = ${mAngle}° (${mName}), using f = (1 − cos θ) / 2, what percentage of the Moon’s disk is illuminated?`,
      options: [`${mLit}%`, ...litDistractors.map((v) => `${v}%`)],
      correct: 0,
      explanation: `At θ = ${mAngle}°, (1 − cos ${mAngle}°) / 2 = ${mLit}% illuminated (${mName}).`,
    });
  } else {
    const dayDistractors = [3.7, 7.4, 14.8, 22.1, 29.5].filter((v) => Math.abs(v - mDay) > 1.5).slice(0, 3);
    out.push({
      id: `proc-moon-day-${seed}-${mAngle}`,
      nodeId: '6.2',
      sky: true,
      prompt: `Starting from New Moon (synodic month = 29.5 days), roughly how many days later does the Moon reach ${mAngle}° (${mName})?`,
      options: [`~${mDay} days`, ...dayDistractors.map((v) => `~${v} days`)],
      correct: 0,
      explanation: `(${mAngle}° ÷ 360°) × 29.53 days ≈ ${mDay} days.`,
    });
  }

  // 11. Habitable Zone distance scaling (node 7.1)
  const hzCases = [
    { lum: 0.04, wrong: ['0.04 AU', '0.4 AU', '2.5 AU'] },
    { lum: 0.25, wrong: ['0.25 AU', '1.0 AU', '2.0 AU'] },
    { lum: 2.25, wrong: ['2.25 AU', '1.0 AU', '4.5 AU'] },
    { lum: 4, wrong: ['4 AU', '1 AU', '16 AU'] },
    { lum: 9, wrong: ['9 AU', '4.5 AU', '81 AU'] },
    { lum: 16, wrong: ['16 AU', '8 AU', '2 AU'] },
  ];
  const hzPick = hzCases[Math.floor(rng() * hzCases.length)];
  const hzAu = Math.round(hzCenterAu(hzPick.lum) * 100) / 100;
  out.push({
    id: `proc-hz-${seed}-${hzPick.lum}`,
    nodeId: '7.1',
    sky: true,
    prompt: `A star radiates ${hzPick.lum}× the Sun’s luminosity. Using r_HZ = √(L/L☉), where does its Earth-equivalent Habitable Zone sit?`,
    options: [`${hzAu} AU`, ...hzPick.wrong],
    correct: 0,
    explanation: `Because stellar flux falls as L/a², Earth-like insolation occurs at a = √${hzPick.lum} = ${hzAu} AU.`,
  });

  // 12. Inverse-cube tidal force scaling (node 7.3)
  const tideCases = [
    { factor: 2, closer: true, wrong: ['2× stronger', '4× stronger', '16× stronger'] },
    { factor: 3, closer: true, wrong: ['3× stronger', '9× stronger', '81× stronger'] },
    { factor: 4, closer: true, wrong: ['4× stronger', '16× stronger', '12× stronger'] },
    { factor: 2, closer: false, wrong: ['1/2 as strong', '1/4 as strong', '1/16 as strong'] },
    { factor: 3, closer: false, wrong: ['1/3 as strong', '1/9 as strong', '1/6 as strong'] },
  ];
  const tPick = tideCases[Math.floor(rng() * tideCases.length)];
  const tRatio = Math.round(relativeTidalForce(1, tPick.factor));
  out.push({
    id: `proc-tides-${seed}-${tPick.factor}-${tPick.closer ? 'in' : 'out'}`,
    nodeId: '7.3',
    sky: true,
    prompt: tPick.closer
      ? `Tidal stretching obeys an inverse-cube law (F ∝ 1/d³). If a moon moves ${tPick.factor}× closer to its planet, how do the tides change?`
      : `Tidal stretching obeys an inverse-cube law (F ∝ 1/d³). If a moon moves ${tPick.factor}× farther from its planet, how do the tides change?`,
    options: [
      tPick.closer ? `${tRatio}× stronger` : `1/${tRatio} as strong`,
      ...tPick.wrong,
    ],
    correct: 0,
    explanation: tPick.closer
      ? `Moving ${tPick.factor}× closer multiplies tides by ${tPick.factor}³ = ${tRatio}×.`
      : `Moving ${tPick.factor}× farther reduces tides by 1 / ${tPick.factor}³ = 1/${tRatio}.`,
  });

  // 13. Telescope light-gathering area scaling (node 8.1)
  const apCases = [
    { dBig: 4, dSmall: 2, wrong: ['2×', '8×', '16×'] },
    { dBig: 6, dSmall: 2, wrong: ['3×', '6×', '27×'] },
    { dBig: 8, dSmall: 2, wrong: ['4×', '8×', '64×'] },
    { dBig: 10, dSmall: 2, wrong: ['5×', '10×', '50×'] },
    { dBig: 2.4, dSmall: 0.4, wrong: ['6×', '12×', '18×'] },
    { dBig: 5, dSmall: 0.5, wrong: ['10×', '20×', '1,000×'] },
  ];
  const apPick = apCases[Math.floor(rng() * apCases.length)];
  const apRatio = Math.round(lightGatheringRatio(apPick.dBig, apPick.dSmall));
  out.push({
    id: `proc-aperture-${seed}-${apPick.dBig}-${apPick.dSmall}`,
    nodeId: '8.1',
    sky: true,
    prompt: `A ${apPick.dBig} m telescope mirror collects how many times more starlight than a ${apPick.dSmall} m telescope mirror?`,
    options: [`${apRatio}×`, ...apPick.wrong],
    correct: 0,
    explanation: `Light-gathering area scales as D²: (${apPick.dBig} ÷ ${apPick.dSmall})² = ${apRatio}× more photons per second.`,
  });

  // 14. Telescope diffraction resolution limit (node 8.2)
  const diffCases = [
    { d: 0.1, wl: 550, label: '0.10 m backyard scope at 550 nm', wrong: ['0.14"', '0.55"', '5.5"'] },
    { d: 1.0, wl: 500, label: '1.0 m mirror at 500 nm', wrong: ['0.50"', '1.26"', '0.025"'] },
    { d: 2.4, wl: 550, label: '2.4 m Hubble mirror at 550 nm', wrong: ['0.58"', '0.24"', '1.20"'] },
    { d: 6.5, wl: 2000, label: '6.5 m JWST mirror at 2,000 nm', wrong: ['0.77"', '0.31"', '0.015"'] },
  ];
  const dOpt = diffCases[Math.floor(rng() * diffCases.length)];
  const thetaArc = rayleighLimitArcsec(dOpt.wl, dOpt.d);
  const thetaFmt = thetaArc < 0.1 ? `${thetaArc.toFixed(3)}"` : `${thetaArc.toFixed(2)}"`;
  out.push({
    id: `proc-diffraction-${seed}-${dOpt.d}-${dOpt.wl}`,
    nodeId: '8.2',
    sky: true,
    prompt: `Using Rayleigh’s diffraction limit θ = 1.22 (λ / D) × 206,265", the angular resolution of a ${dOpt.label} is closest to…`,
    options: [thetaFmt, ...dOpt.wrong],
    correct: 0,
    explanation: `θ = 1.22 × (${dOpt.wl}×10⁻⁹ / ${dOpt.d}) × 206,265" ≈ ${thetaFmt}.`,
  });

  // 15. Kepler's Third Law orbital period (node 9.2)
  const k3Cases = [
    { a: 4, wrong: ['4 yr', '16 yr', '64 yr'] },
    { a: 9, wrong: ['9 yr', '18 yr', '81 yr'] },
    { a: 16, wrong: ['16 yr', '32 yr', '256 yr'] },
    { a: 0.25, wrong: ['0.25 yr', '0.5 yr', '0.0625 yr'] },
  ];
  const k3Pick = k3Cases[Math.floor(rng() * k3Cases.length)];
  const k3P = orbitalPeriodYears(k3Pick.a, 1);
  const k3Label = k3P < 1 ? `${k3P.toFixed(3)} yr` : `${Math.round(k3P)} yr`;
  out.push({
    id: `proc-kepler3-${seed}-${k3Pick.a}`,
    nodeId: '9.2',
    sky: true,
    prompt: `A planet orbits a 1 M☉ star at semi-major axis a = ${k3Pick.a} AU. Using Kepler’s Third Law (P² = a³), what is its orbital period?`,
    options: [k3Label, ...k3Pick.wrong],
    correct: 0,
    explanation: `P = √(a³) = √(${k3Pick.a}³) = ${k3Label}.`,
  });

  // 16. Perihelion / Aphelion ellipse geometry (node 9.1 / 9.3)
  const ellCases = [
    { a: 4, e: 0.5, askPeri: true, wrong: ['6.0 AU', '4.0 AU', '1.0 AU'] },
    { a: 6, e: 0.5, askPeri: false, wrong: ['3.0 AU', '6.0 AU', '12.0 AU'] },
    { a: 10, e: 0.8, askPeri: true, wrong: ['18.0 AU', '8.0 AU', '5.0 AU'] },
    { a: 10, e: 0.8, askPeri: false, wrong: ['2.0 AU', '8.0 AU', '10.0 AU'] },
  ];
  const ellPick = ellCases[Math.floor(rng() * ellCases.length)];
  const ellVal = ellPick.askPeri ? perihelionAu(ellPick.a, ellPick.e) : aphelionAu(ellPick.a, ellPick.e);
  out.push({
    id: `proc-ellipse-${seed}-${ellPick.a}-${ellPick.e}-${ellPick.askPeri ? 'q' : 'Q'}`,
    nodeId: ellPick.e >= 0.8 ? '9.3' : '9.1',
    sky: true,
    prompt: ellPick.askPeri
      ? `A comet orbits with semi-major axis a = ${ellPick.a} AU and eccentricity e = ${ellPick.e.toFixed(1)}. What is its closest approach (perihelion q = a(1 − e))?`
      : `A comet orbits with semi-major axis a = ${ellPick.a} AU and eccentricity e = ${ellPick.e.toFixed(1)}. What is its farthest distance (aphelion Q = a(1 + e))?`,
    options: [`${ellVal.toFixed(1)} AU`, ...ellPick.wrong],
    correct: 0,
    explanation: ellPick.askPeri
      ? `Perihelion q = a(1 − e) = ${ellPick.a} × (1 − ${ellPick.e.toFixed(1)}) = ${ellVal.toFixed(1)} AU.`
      : `Aphelion Q = a(1 + e) = ${ellPick.a} × (1 + ${ellPick.e.toFixed(1)}) = ${ellVal.toFixed(1)} AU.`,
  });

  return out;
}

/** Pick a review question, prioritising missed concepts, then completed ones, then anything. */
export function pickReviewQuestion(missed: string[], completed: string[], exclude: string[] = []): ReviewQuestion {
  const combined = [...REVIEW_BANK, ...generateProceduralQuestions(`cal-${exclude.length}-${missed.join(',')}`)];
  const pool = combined.filter((q) => !exclude.includes(q.id));
  const tiers = [
    pool.filter((q) => missed.includes(q.nodeId)),
    pool.filter((q) => completed.includes(q.nodeId)),
    pool,
  ];
  const chosen = tiers.find((t) => t.length > 0) ?? REVIEW_BANK;
  return chosen[Math.floor(Math.random() * chosen.length)];
}

/**
 * Daily Sky: 3 sky-phenomena questions chosen with simple spaced repetition — missed concepts first,
 * then concepts completed, then fresh ones (blending handcrafted + procedural daily questions) —
 * stable for the whole day.
 */
export function dailySkyQuestions(day: string, missed: string[], completed: string[]): ReviewQuestion[] {
  const rng = mulberry32(hashString('sky:' + day));
  const procedural = generateProceduralQuestions(day).filter((q) => q.sky);
  const sky = [...REVIEW_BANK.filter((q) => q.sky), ...procedural];
  const score = (q: ReviewQuestion) =>
    (missed.includes(q.nodeId) ? 2 : 0) + (completed.includes(q.nodeId) ? 1 : 0) + rng();
  const ranked = [...sky].sort((a, b) => score(b) - score(a));
  const picks: ReviewQuestion[] = [];
  for (const q of ranked) {
    if (picks.length === 3) break;
    if (picks.filter((p) => p.nodeId === q.nodeId).length >= 1 && ranked.length - picks.length > 3) continue;
    picks.push(q);
  }
  // Fill from general bank if needed
  for (const q of REVIEW_BANK) {
    if (picks.length >= 3) break;
    if (!picks.includes(q)) picks.push(q);
  }
  return picks;
}

/** Shuffle options so answers aren't always in the same slot; returns display order of indices. */
export function optionOrder(qid: string, n: number, salt = ''): number[] {
  const rng = mulberry32(hashString(qid + salt));
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}
