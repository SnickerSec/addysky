/** Luminosity, main-sequence lifetimes, life stages and endings. All in solar units unless named otherwise. */
import { SUN_TEMP, spectralClass } from './blackbody';

/** Stefan–Boltzmann law compared with the Sun: L = R² × (T / T☉)⁴. */
export function luminosity(radius: number, T: number): number {
  return radius ** 2 * (T / SUN_TEMP) ** 4;
}

/** Simple power laws used in intro courses: L ∝ M^3.5, so lifetime ∝ M / L = M^-2.5. */
export const mainSequenceLuminosity = (mass: number) => mass ** 3.5;
export const mainSequenceLifetimeYears = (mass: number) => 1e10 * mass ** -2.5;

/** Rough main-sequence surface temperatures [mass, kelvin], interpolated on a log scale. */
const MS_TEMPS: Array<[number, number]> = [
  [0.08, 2600], [0.2, 3200], [0.5, 3800], [0.8, 5200], [1, SUN_TEMP], [1.5, 7000], [2, 8500],
  [3, 11000], [5, 16500], [10, 25000], [20, 34000], [40, 43000], [100, 50000],
];

function interpolateLog(x: number, table: Array<[number, number]>): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    if (x > x1) continue;
    const [x0, y0] = table[i - 1];
    return y0 * (y1 / y0) ** (Math.log(x / x0) / Math.log(x1 / x0));
  }
  return table[table.length - 1][1];
}

export const mainSequenceTemp = (mass: number) => interpolateLog(mass, MS_TEMPS);
export const mainSequenceMassAt = (T: number) => interpolateLog(T, MS_TEMPS.map(([m, t]) => [t, m]));

export type StarGroup = 'Main sequence' | 'Giant' | 'Supergiant' | 'White dwarf' | 'Between groups';

/** Which crowd on the H-R diagram a star belongs to. The edges are approximate. */
export function starGroup(radius: number, T: number): StarGroup {
  if (radius < 0.05) return 'White dwarf';
  const L = luminosity(radius, T);
  const ratio = L / mainSequenceLuminosity(mainSequenceMassAt(T));
  if (ratio > 1 / 6 && ratio < 6) return 'Main sequence';
  if (ratio < 1) return 'Between groups';
  if (L >= 1e4) return 'Supergiant';
  return L >= 10 ? 'Giant' : 'Between groups';
}

/** Event horizon radius in km, R = 2GM/c². */
export const SCHWARZSCHILD_KM = 2.953;
export const eventHorizonKm = (mass: number) => SCHWARZSCHILD_KM * mass;

export type StageId = 'protostar' | 'main' | 'giant' | 'supergiant' | 'nebula' | 'supernova' | 'white_dwarf' | 'neutron_star' | 'black_hole';

export interface LifeStage {
  id: StageId;
  name: string;
  note: string;
  /** Slider range, 0–100. Not to scale: real stars spend about 90% of their lives on the main sequence. */
  from: number;
  to: number;
}

/** Mass boundaries follow OpenStax Astronomy 2e, Table 23.1. They shift a little between books. */
export function lifeStages(mass: number): LifeStage[] {
  const birth: LifeStage = { id: 'protostar', name: 'Protostar', note: 'A clump of gas shrinks and heats up. Fusion hasn’t started.', from: 0, to: 10 };
  const main = (to: number): LifeStage => ({ id: 'main', name: 'Main sequence', note: 'Hydrogen fuses into helium in the core. This is about 90% of a star’s life.', from: 10, to });
  const dwarf = (from: number, note: string): LifeStage => ({ id: 'white_dwarf', name: 'White dwarf', note, from, to: 100 });
  if (mass < 0.25) {
    return [birth, main(75), dwarf(75, 'It fades into a small helium core. The universe isn’t old enough for this to have happened yet.')];
  }
  if (mass < 10) {
    return [
      birth,
      main(55),
      { id: 'giant', name: 'Red giant', note: 'The core runs out of hydrogen, and the outer layers swell and cool.', from: 55, to: 75 },
      { id: 'nebula', name: 'Planetary nebula', note: 'The outer layers drift away as a glowing shell. No planets are involved.', from: 75, to: 88 },
      dwarf(88, 'The hot core is left behind, about the size of Earth. It slowly cools.'),
    ];
  }
  return [
    birth,
    main(55),
    { id: 'supergiant', name: mass > 40 ? 'Supergiant' : 'Red supergiant', note: 'The star swells enormously and fuses heavier elements, up to iron.', from: 55, to: 75 },
    { id: 'supernova', name: 'Supernova', note: 'Iron can’t release energy by fusing. The core collapses and the star explodes.', from: 75, to: 88 },
    mass > 40
      ? { id: 'black_hole', name: 'Black hole', note: 'The core is too heavy for anything to stop its collapse.', from: 88, to: 100 }
      : { id: 'neutron_star', name: 'Neutron star', note: 'More mass than the Sun, packed into a ball about 20 km across.', from: 88, to: 100 },
  ];
}

export function stageAt(mass: number, life: number): LifeStage {
  const stages = lifeStages(mass);
  return stages.find((s) => life < s.to) ?? stages[stages.length - 1];
}

export function formatYears(years: number): string {
  const [n, unit] = years >= 1e12 ? [years / 1e12, 'trillion'] : years >= 1e9 ? [years / 1e9, 'billion'] : years >= 1e6 ? [years / 1e6, 'million'] : [years / 1e3, 'thousand'];
  return `${n >= 100 ? Math.round(n) : Number(n.toPrecision(2))} ${unit} years`;
}

/** The power law runs too short for the very heaviest stars, so don't quote a number there. */
export const lifetimeText = (mass: number) => (mass > 40 ? 'a few million years at most' : `about ${formatYears(mainSequenceLifetimeYears(mass))}`);

/** Compact number for anything from 0.0001 to 1,000,000. */
export function formatWide(v: number): string {
  if (v >= 100) return Math.round(Number(v.toPrecision(3))).toLocaleString('en-US');
  return String(Number(v.toPrecision(v >= 1 ? 3 : 2)));
}

export function describeStar(radius: number, T: number): string {
  const group = starGroup(radius, T);
  return `Telemetry: ${Math.round(T).toLocaleString('en-US')} K (type ${spectralClass(T)}) and ${formatWide(radius)} R☉ gives ${formatWide(luminosity(radius, T))} L☉. On the diagram: ${group.toLowerCase()}.`;
}

export function describeLife(mass: number, life: number): string {
  const stages = lifeStages(mass);
  return `Telemetry: a ${formatWide(mass)} M☉ star lasts ${lifetimeText(mass)} on the main sequence and ends as a ${stages[stages.length - 1].name.toLowerCase()}. Now showing: ${stageAt(mass, life).name.toLowerCase()}.`;
}
