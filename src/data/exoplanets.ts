import { circularVelocityKms } from '@/lib/physics/orbital';
import { SUN_RADII_PER_AU } from '@/lib/physics/transit';

/**
 * Measured values for confirmed planets, bundled so the Lab works offline.
 * Source: NASA Exoplanet Archive, Planetary Systems Composite Parameters (pscomppars),
 * fetched 2026-12-16. https://exoplanetarchive.ipac.caltech.edu/
 */
export const EXOPLANET_SOURCE_URL = 'https://exoplanetarchive.ipac.caltech.edu/';

const LIGHT_YEARS_PER_PARSEC = 3.26156;

interface PlanetBase {
  name: string;
  note: string;
  starMass: number; // M☉
  semiMajor: number; // AU
  periodDays: number; // measured
  parsecs: number;
  discovered: number;
}

export interface TransitPlanet extends PlanetBase {
  planetRadius: number; // R⊕
  starRadius: number; // R☉
  impact: number; // stellar radii
  depthPercent: number; // measured
}

export interface OrbitPlanet extends PlanetBase {
  eccentricity: number;
}

export const TRANSIT_PLANETS: TransitPlanet[] = [
  {
    name: 'TRAPPIST-1 e',
    note: 'One of seven rocky planets around a tiny red star. It’s smaller than Earth, but the star is so small that the dip is easy to spot.',
    planetRadius: 0.92, starRadius: 0.1192, starMass: 0.0898, semiMajor: 0.02925, impact: 0.191,
    periodDays: 6.101013, depthPercent: 0.5012, parsecs: 12.42988881, discovered: 2017,
  },
  {
    name: 'HD 209458 b',
    note: 'The first planet ever seen crossing its star. It’s a hot Jupiter, puffed up by the heat.',
    planetRadius: 15.58051, starRadius: 1.19, starMass: 1.23, semiMajor: 0.04707, impact: 0.507,
    periodDays: 3.52474859, depthPercent: 1.5, parsecs: 48.3016, discovered: 1999,
  },
  {
    name: 'HD 189733 b',
    note: 'A hot Jupiter whose deep blue color was measured with the Hubble telescope.',
    planetRadius: 12.66617, starRadius: 0.75, starMass: 0.79, semiMajor: 0.03126, impact: 0.6636,
    periodDays: 2.21857567, depthPercent: 2.4, parsecs: 19.7638, discovered: 2005,
  },
  {
    name: 'GJ 1214 b',
    note: 'A mini-Neptune wrapped in thick haze, circling a small red star.',
    planetRadius: 2.733, starRadius: 0.2162, starMass: 0.182, semiMajor: 0.01505, impact: 0.264,
    periodDays: 1.580404531, depthPercent: 1.343, parsecs: 14.6427, discovered: 2009,
  },
  {
    name: '55 Cancri e',
    note: 'A scorching super-Earth whose whole year lasts less than 18 hours.',
    planetRadius: 1.875, starRadius: 0.943, starMass: 0.905, semiMajor: 0.01544, impact: 0.39,
    periodDays: 0.7365474, depthPercent: 0.03846733, parsecs: 12.5855, discovered: 2004,
  },
  {
    name: 'K2-18 b',
    note: 'The Webb telescope found methane and carbon dioxide in this planet’s air.',
    planetRadius: 2.37, starRadius: 0.411, starMass: 0.359, semiMajor: 0.1429, impact: 0.601,
    periodDays: 32.939623, depthPercent: 0.3098, parsecs: 38.0266, discovered: 2015,
  },
  {
    name: 'TOI-700 d',
    note: 'An Earth-sized planet in its star’s habitable zone, found by NASA’s TESS telescope.',
    planetRadius: 1.145, starRadius: 0.4104, starMass: 0.417, semiMajor: 0.1642, impact: 0.255,
    periodDays: 37.423457, depthPercent: 0.0613, parsecs: 31.1265, discovered: 2020,
  },
  {
    name: 'Kepler-452 b',
    note: 'A bit bigger than Earth, with a year only 20 days longer than ours, around a star much like the Sun.',
    planetRadius: 1.63, starRadius: 1.11, starMass: 1.037, semiMajor: 1.046, impact: 0.69,
    periodDays: 384.843, depthPercent: 0.0199, parsecs: 551.727, discovered: 2015,
  },
];

export const ORBIT_PLANETS: OrbitPlanet[] = [
  {
    name: 'Epsilon Eridani b',
    note: 'A giant planet around one of the closest Sun-like stars.',
    starMass: 0.82, semiMajor: 3.53, eccentricity: 0.06,
    periodDays: 2680, parsecs: 3.2026, discovered: 2000,
  },
  {
    name: '47 Ursae Majoris b',
    note: 'A giant on a nearly circular path, about twice as far out as Earth is from the Sun.',
    starMass: 1.06, semiMajor: 2.1, eccentricity: 0.032,
    periodDays: 1078, parsecs: 13.7967, discovered: 1996,
  },
  {
    name: 'HD 28185 b',
    note: 'A giant planet with a year close to Earth’s.',
    starMass: 0.974, semiMajor: 1.034, eccentricity: 0.063,
    periodDays: 385.92, parsecs: 39.3809, discovered: 2001,
  },
  {
    name: 'Upsilon Andromedae d',
    note: 'A giant on a stretched orbit, in the first multi-planet system found around a Sun-like star.',
    starMass: 1.3, semiMajor: 2.51329, eccentricity: 0.2987,
    periodDays: 1276.46, parsecs: 13.4054, discovered: 1999,
  },
  {
    name: 'Iota Draconis b',
    note: 'A very stretched orbit: it swings from 2.5 AU in to 0.4 AU. You can see its star without a telescope.',
    starMass: 1.54, semiMajor: 1.453, eccentricity: 0.701,
    periodDays: 510.8544, parsecs: 31.32832, discovered: 2002,
  },
];

export function transitParams(p: TransitPlanet) {
  const aOverR = (p.semiMajor * SUN_RADII_PER_AU) / p.starRadius;
  return {
    planetRadius: p.planetRadius,
    starRadius: p.starRadius,
    starMass: p.starMass,
    inclination: (Math.acos(p.impact / aOverR) * 180) / Math.PI,
    orbitalDistance: p.semiMajor,
    ghostDepth: 0,
    referenceDepth: 0,
  };
}

/** Launch from the farthest point of the orbit, where the planet moves purely sideways and slowest. */
export function orbitParams(p: OrbitPlanet) {
  const distance = p.semiMajor * (1 + p.eccentricity);
  return {
    starMass: p.starMass,
    distance,
    velocity: circularVelocityKms(p.starMass, distance) * Math.sqrt(1 - p.eccentricity),
  };
}

/** The real measurements, to compare with what the simulator works out. */
export function measuredFacts(p: TransitPlanet | OrbitPlanet): string {
  const period = p.periodDays >= 400 ? `${(p.periodDays / 365.25).toFixed(2)} years` : `${p.periodDays.toFixed(p.periodDays < 100 ? 2 : 0)} days`;
  const measured = 'depthPercent' in p ? `${p.depthPercent.toFixed(3)}% dip every ${period}` : `one orbit every ${period}`;
  return `Measured: ${measured}. ${Math.round(p.parsecs * LIGHT_YEARS_PER_PARSEC).toLocaleString('en-US')} light-years away, discovered in ${p.discovered}.`;
}
