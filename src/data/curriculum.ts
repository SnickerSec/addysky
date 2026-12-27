import { CLASS_CONTENT, type ClassContent } from './classLevel';

export type MathMode = 'intuition' | 'class' | 'deep_dive';
export type SimulatorType =
  | 'orbital_sandbox'
  | 'stellar_spectra'
  | 'exoplanet_transit'
  | 'hr_diagram'
  | 'stellar_life'
  | 'doppler_redshift'
  | 'seasons_tilt'
  | 'moon_eclipses'
  | 'habitable_tides'
  | 'telescope_optics'
  | 'kepler_orbits';

/**
 * Consequence-feedback keys:
 *  - numeric questions: `too_low`, `too_high`, `correct`
 *  - multiple-choice questions: the option text itself, plus `correct`
 */
export interface ModeContent {
  briefing: string;
  formulaReveal: string; // Shown after interaction or toggled in Deep Dive
  missionGoal: string;
  question: {
    prompt: string;
    options?: string[];
    /** Index into `options` of the right answer (multiple-choice only). */
    correctOption?: number;
    numericTarget?: {
      unit: string;
      expectedValue: number;
      tolerancePercent: number;
      /** If set, the answer is "locked in" from this live simulator slider instead of typed. */
      simParam?: string;
    };
    /** Optional extra simulator constraints checked before accepting a solve. */
    simChecks?: {
      /** Require the exoplanet to actually transit the stellar disk (b < 1 + k). */
      mustTransit?: boolean;
      /** Optional second slider parameter that must also match its target. */
      secondaryParam?: {
        simParam: string;
        expectedValue: number;
        tolerancePercent: number;
        failLow: string;
        failHigh: string;
      };
    };
    consequenceFeedback: Record<string, string>;
  };
}

export type CaseNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface InvestigationNode {
  id: string;
  caseNumber: CaseNumber;
  caseTitle: string;
  constellationName: string; // Unlocked on completion in Sky Atlas
  skyTip: string; // Real-world night-sky observation tip
  /** Best viewing season & equipment tag for the collector card. */
  viewingSeason: string;
  viewingGear: 'Naked eye' | 'Binoculars' | 'Small telescope';
  title: string;
  coordinates: { x: number; y: number }; // Responsive percentage coordinates for vertical star path
  /** Suggested order only, drawn as the path on the Atlas. Nothing is ever locked. */
  prerequisites: string[];
  xpReward: number;
  simulator: SimulatorType;
  simulatorDefaults: Record<string, number>;
  /** Simulator parameters frozen for this mission (shown with a lock). */
  lockedParams?: string[];
  /** Deep Dive setup when it needs a different one from the defaults above. */
  deepSetup?: { defaults: Record<string, number>; locked: string[] };
  /** Featured star on the collector card. */
  featuredStar: string;
  /** Class-level content lives in classLevel.ts. */
  content: Record<Exclude<MathMode, 'class'>, ModeContent>;
}

export const CASE_META: Record<CaseNumber, { title: string; constellation: string; blurb: string }> = {
  1: {
    title: 'The Gravitational Dance',
    constellation: 'Lyra',
    blurb: 'Why planets neither fall in nor fly away.',
  },
  2: {
    title: 'Decoding Starlight',
    constellation: 'Orion',
    blurb: 'Reading temperature and chemistry from colour.',
  },
  3: {
    title: 'Shadows of Distant Worlds',
    constellation: 'Cygnus',
    blurb: 'Finding planets by the shadows they cast.',
  },
  4: {
    title: 'Lives of the Stars',
    constellation: 'Taurus',
    blurb: 'How a star’s mass decides its whole life.',
  },
  5: {
    title: 'The Expanding Sky',
    constellation: 'Virgo',
    blurb: 'Reading motion and cosmic distance from shifted starlight.',
  },
  6: {
    title: 'Earth, Sun & Moon',
    constellation: 'Ursa Major',
    blurb: 'How axial tilt, lunar phases, and orbital alignment shape our sky.',
  },
  7: {
    title: 'Gravity, Tides & Habitable Zones',
    constellation: 'Cassiopeia',
    blurb: 'Where liquid water survives, how reflectivity cools worlds, and why moons stretch oceans into rings.',
  },
  8: {
    title: 'Telescopes & Starlight Optics',
    constellation: 'Perseus',
    blurb: 'Why giant mirrors capture fainter galaxies and sharper waves split close double stars.',
  },
  9: {
    title: 'Laws of Planetary Motion',
    constellation: 'Draco',
    blurb: 'Elliptical paths, equal-area speed sweeps, Kepler’s harmonic law, and plunging comets.',
  },
};

export const CURRICULUM: InvestigationNode[] = [
  {
    id: '1.1',
    caseNumber: 1,
    caseTitle: CASE_META[1].title,
    constellationName: 'Lyra',
    featuredStar: 'Vega',
    viewingSeason: 'Summer evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'Look almost straight overhead on summer evenings (northern hemisphere) for Vega, the brilliant blue-white star of Lyra. It is the 5th-brightest star in the night sky and anchors the Summer Triangle with Deneb and Altair.',
    title: 'Threading the Needle',
    coordinates: { x: 30, y: 4 },
    prerequisites: [],
    xpReward: 40,
    simulator: 'orbital_sandbox',
    simulatorDefaults: { starMass: 1, distance: 1, velocity: 18 },
    lockedParams: ['starMass', 'distance'],
    content: {
      intuition: {
        briefing:
          'A newborn planet sits 1 AU from a Sun-like star — exactly where Earth lives. Push it sideways too gently and it falls inward. Too hard and it swings far away. Somewhere in between, its path closes into a perfect circle.',
        missionGoal: 'Drag the Velocity slider until the glowing trail becomes a circle, then lock it in.',
        formulaReveal:
          'Circular orbit ⇔ gravity supplies exactly the centripetal pull:\nGM/r² = v²/r  ⟹  v_circ = √(GM / r)\nFor the Sun at 1 AU: v_circ ≈ 29.8 km/s — Earth’s actual orbital speed.',
        question: {
          prompt: 'Lock in the launch speed that makes a circular orbit.',
          numericTarget: { unit: 'km/s', expectedValue: 29.78, tolerancePercent: 5, simParam: 'velocity' },
          consequenceFeedback: {
            too_low:
              'Your planet moved too slowly — gravity won the tug-of-war and dragged it inward on a squashed ellipse that dives toward the star. Give it more sideways speed.',
            too_high:
              'Your planet moved too fast — it had extra energy left over, so it swung out to a far-flung, stretched ellipse instead of a circle. Ease off a little.',
            correct:
              'Perfect thread! At ~29.8 km/s the star’s pull bends the path at exactly the rate the planet falls — it keeps “missing” the star forever. That is an orbit.',
          },
        },
      },
      deep_dive: {
        briefing:
          'With M = 1 M☉ and r = 1 AU fixed, find the circular speed. In a circular orbit the centripetal acceleration v²/r must equal the gravitational acceleration GM/r². Use the eccentricity readout e as your diagnostic: a circle has e = 0.',
        missionGoal: 'Tune v until e < 0.02, confirm with v_circ = √(GM/r), then lock in.',
        formulaReveal:
          'v_circ = √(GM/r)   with  GM☉ = 1.327×10²⁰ m³/s², r = 1.496×10¹¹ m\nv_circ = √(8.87×10⁸ m²/s²) ≈ 29.8 km/s\nSpecific energy  ε = v²/2 − GM/r = −GM/(2a)  (negative ⇒ bound)',
        question: {
          prompt: 'Lock in v_circ for M = 1 M☉, r = 1 AU (±2%).',
          numericTarget: { unit: 'km/s', expectedValue: 29.78, tolerancePercent: 2, simParam: 'velocity' },
          consequenceFeedback: {
            too_low:
              'v < v_circ means the launch point becomes aphelion: ε is more negative than −GM/2r, so the semi-major axis shrinks and the orbit dips inside 1 AU (e > 0).',
            too_high:
              'v > v_circ makes the launch point perihelion: the surplus kinetic energy raises the semi-major axis, so the planet swings out beyond 1 AU (e > 0).',
            correct:
              'e ≈ 0 confirmed. v²/r = GM/r² holds at every point, so the radius never changes. Note ε = −v²/2 exactly for a circle (virial theorem: K = −U/2).',
          },
        },
      },
    },
  },
  {
    id: '1.2',
    caseNumber: 1,
    caseTitle: CASE_META[1].title,
    constellationName: 'Lyra',
    featuredStar: 'Ring Nebula (M57)',
    viewingSeason: 'Summer evenings',
    viewingGear: 'Small telescope',
    skyTip:
      'Between Lyra’s two lower parallelogram stars (Sheliak and Sulafat) hides M57, the Ring Nebula — the gas a dying star escaped with. A small telescope at 100× shows a tiny smoke ring.',
    title: 'Breaking Free',
    coordinates: { x: 68, y: 11 },
    prerequisites: ['1.1'],
    xpReward: 45,
    simulator: 'orbital_sandbox',
    simulatorDefaults: { starMass: 1, distance: 1, velocity: 30 },
    lockedParams: ['starMass', 'distance'],
    content: {
      intuition: {
        briefing:
          'Your planet is in a cozy circle. Mission control wants to send a probe out of the star system forever. Speed it up and watch the orbit stretch… at some speed, the ellipse never closes again.',
        missionGoal: 'Find the slowest launch speed where the trail never comes back.',
        formulaReveal:
          'Escape happens when kinetic energy beats the gravitational “well”:\n½v² ≥ GM/r  ⟹  v_esc = √(2GM / r) = √2 · v_circ\nAt 1 AU from the Sun: v_esc ≈ 42.1 km/s.',
        question: {
          prompt: 'Lock in the escape speed (the minimum speed to leave forever).',
          numericTarget: { unit: 'km/s', expectedValue: 42.12, tolerancePercent: 4, simParam: 'velocity' },
          consequenceFeedback: {
            too_low:
              'Not quite free — your planet climbed far out, ran out of speed, and gravity hauled it back around on a long ellipse. It needs a bit more kick.',
            too_high:
              'It escaped, but with lots of speed to spare — you burned far more fuel than the minimum. Find the speed where it barely gets away.',
            correct:
              'Liberated! At ~42 km/s the planet has exactly enough energy to coast to infinity, slowing toward zero but never turning back. That’s √2 × the circular speed.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Specific orbital energy ε = v²/2 − GM/r is conserved along any two-body path. Bound orbits (ellipses) have ε < 0, escape trajectories have ε ≥ 0. Watch the ε readout as you raise v through √2·v_circ.',
        missionGoal: 'Scan v across 40–45 km/s while watching ε change sign, then answer.',
        formulaReveal:
          'ε = v²/2 − GM/r = −GM/(2a)\nε < 0 → ellipse (a > 0)    ε = 0 → parabola (a → ∞)    ε > 0 → hyperbola\nSetting ε = 0:  v_esc = √(2GM/r) ≈ 42.1 km/s at 1 AU',
        question: {
          prompt: 'Exactly at escape speed, the planet’s specific orbital energy ε is…',
          options: ['Negative: ε = −GM/(2r)', 'Exactly zero', 'Positive: ε = +GM/r', 'Equal to v²/2 only'],
          correctOption: 1,
          consequenceFeedback: {
            'Negative: ε = −GM/(2r)':
              'That is the energy of a circular orbit at r. With ε < 0 the planet is still bound — it would trace an ellipse and return.',
            'Exactly zero':
              'Right — kinetic energy exactly cancels the gravitational potential, giving a parabolic trajectory that coasts to infinity with v → 0.',
            'Positive: ε = +GM/r':
              'ε > 0 means a hyperbola — that is faster than the minimum escape speed. The planet leaves with leftover speed “at infinity”.',
            'Equal to v²/2 only':
              'That ignores the potential well −GM/r. Total energy must include both kinetic and potential terms.',
            correct:
              'ε = 0 is the bound/unbound boundary. Notice the eccentricity readout hits e = 1 there — a parabola.',
          },
        },
      },
    },
  },
  {
    id: '2.1',
    caseNumber: 2,
    caseTitle: CASE_META[2].title,
    constellationName: 'Orion',
    featuredStar: 'Betelgeuse & Rigel',
    viewingSeason: 'Winter evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'On winter evenings face south: Orion’s shoulder Betelgeuse glows orange-red (~3,500 K) while his foot Rigel blazes blue-white (~12,000 K). Compare them side by side — you are seeing temperature with your own eyes.',
    title: 'Color as a Thermometer',
    coordinates: { x: 32, y: 18 },
    prerequisites: ['1.1'],
    xpReward: 45,
    simulator: 'stellar_spectra',
    simulatorDefaults: { temperature: 3500, el_hydrogen: 0, el_helium: 0, el_calcium: 0, el_sodium: 0 },
    content: {
      intuition: {
        briefing:
          'Heat a poker and it glows red, then orange, then white-hot. Stars do the same thing. The rainbow band shows which colours each star pours out most strongly — and the curve’s peak moves as you change the heat.',
        missionGoal: 'Slide the temperature until the curve’s peak sits right at 500 nm (blue-green), like our Sun.',
        formulaReveal:
          'Wien’s displacement law: hotter stars peak at shorter (bluer) wavelengths.\nλ_peak = 2.898 × 10⁶ nm·K / T\nT = 5,800 K → λ_peak ≈ 500 nm. Our Sun looks white because it emits strongly across all visible colours.',
        question: {
          prompt: 'Lock in the temperature where the peak lands at 500 nm.',
          numericTarget: { unit: 'K', expectedValue: 5795, tolerancePercent: 5, simParam: 'temperature' },
          consequenceFeedback: {
            too_low:
              'Too cool — the peak slid off toward the red and infrared. Your star now glows orange like Arcturus. Add heat to push the peak bluer.',
            too_high:
              'Too hot — the peak jumped into the blue/ultraviolet and the star turned blue-white like Rigel. Cool it down a bit.',
            correct:
              'Spot on — that’s the Sun’s surface temperature (~5,800 K). Its light peaks in blue-green yet blends to white in our eyes.',
          },
        },
      },
      deep_dive: {
        briefing:
          'The Planck function B_λ(T) gives the radiance of a perfect thermal emitter. Differentiating and setting dB/dλ = 0 yields Wien’s law. Betelgeuse’s measured spectrum peaks near 830 nm, in the near-infrared. Use the simulator to verify your calculation.',
        missionGoal: 'Compute Betelgeuse’s surface temperature from λ_peak = 830 nm.',
        formulaReveal:
          'B_λ(T) = (2hc²/λ⁵) · 1 / (e^{hc/λkT} − 1)\ndB/dλ = 0  ⟹  λ_peak · T = b = 2.898 × 10⁶ nm·K\nT = 2.898×10⁶ / 830 ≈ 3,490 K.  Stefan–Boltzmann: flux per area ∝ T⁴.',
        question: {
          prompt: 'Betelgeuse peaks at λ ≈ 830 nm. What is its surface temperature?',
          numericTarget: { unit: 'K', expectedValue: 3491, tolerancePercent: 5 },
          consequenceFeedback: {
            too_low:
              'Too cold — a star that cool would peak even deeper in the infrared (λ_peak > 870 nm). Check the division: T = b / λ_peak.',
            too_high:
              'Too hot — at that temperature the peak would sit bluer than 830 nm. Remember: λ and T are inversely proportional.',
            correct:
              'T ≈ 3,490 K. Betelgeuse is a red supergiant: cool surface, enormous radius — which is why it’s still among the brightest stars.',
          },
        },
      },
    },
  },
  {
    id: '2.2',
    caseNumber: 2,
    caseTitle: CASE_META[2].title,
    constellationName: 'Orion',
    featuredStar: 'Orion Nebula (M42)',
    viewingSeason: 'Winter evenings',
    viewingGear: 'Binoculars',
    skyTip:
      'Below Orion’s Belt hangs a fuzzy “star” in the Sword — the Orion Nebula, a stellar nursery 1,340 light-years away. Binoculars reveal its glowing hydrogen cloud; its red Hα light is the same Balmer line you just decoded.',
    title: 'Cosmic Barcodes',
    coordinates: { x: 70, y: 25 },
    prerequisites: ['2.1'],
    xpReward: 50,
    simulator: 'stellar_spectra',
    simulatorDefaults: { temperature: 5800, el_hydrogen: 1, el_helium: 1, el_calcium: 1, el_sodium: 1 },
    content: {
      intuition: {
        briefing:
          'Atoms in a star’s outer layers steal very specific colours, leaving dark gaps — a barcode. But which barcode shows up depends on temperature as much as chemistry. Toggle the elements and sweep the temperature to see each barcode fade in and out.',
        missionGoal: 'Find where hydrogen’s lines are darkest, then classify the mystery star.',
        formulaReveal:
          'Spectral sequence (hot → cool): O B A F G K M\nHe lines: O/B (20,000 K+)   H Balmer: strongest in A (~9,500 K)\nCa II H&K: G/K (~5,000 K)   Na D: K/M (< 4,000 K)\nLine strength = how many atoms sit in the right energy level (Boltzmann + Saha).',
        question: {
          prompt: 'A mystery star is blue-white with the strongest hydrogen Balmer lines of any star type. What spectral type is it?',
          options: ['O-type (40,000 K)', 'A-type (9,500 K)', 'G-type (5,800 K)', 'M-type (3,200 K)'],
          correctOption: 1,
          consequenceFeedback: {
            'O-type (40,000 K)':
              'At 40,000 K hydrogen gets fully stripped of its electron — no electron, no absorption. Balmer lines are actually weak in O stars; helium dominates.',
            'A-type (9,500 K)':
              'Yes! A-stars like Vega and Sirius have the deepest Balmer lines — the perfect temperature to excite hydrogen without ionising it.',
            'G-type (5,800 K)':
              'At Sun-like temperatures most hydrogen sits in its ground state, unable to make Balmer lines. Calcium H&K dominate instead.',
            'M-type (3,200 K)':
              'Too cool — hydrogen is barely excited and the spectrum is crowded with sodium and molecular bands instead.',
            correct:
              'Hydrogen is in all stars — temperature decides whether its barcode shows. That insight (Cecilia Payne, 1925) revealed stars are mostly hydrogen.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Balmer absorption needs atoms in the n = 2 level. The Boltzmann equation sets the excited fraction (rising with T), while the Saha equation sets the neutral fraction (falling with T as hydrogen ionises). Their product peaks at one temperature.',
        missionGoal: 'Sweep T and lock in the temperature where Balmer absorption is deepest.',
        formulaReveal:
          'Boltzmann: N₂/N₁ = (g₂/g₁) e^{−(E₂−E₁)/kT},  E₂ − E₁ = 10.2 eV\nSaha: N_II/N_I ∝ (T^{3/2}/n_e) e^{−13.6 eV / kT}\nN₂/N_total = [N₂/N₁]·[N_I/N_total] → maximum near T ≈ 9,500 K (A0 stars).',
        question: {
          prompt: 'Lock in the temperature where Hydrogen Balmer lines are deepest (±12%).',
          numericTarget: { unit: 'K', expectedValue: 9500, tolerancePercent: 12, simParam: 'temperature' },
          consequenceFeedback: {
            too_low:
              'Below the peak the Boltzmann factor e^{−10.2 eV/kT} starves the n = 2 level — almost every H atom sits in the ground state and cannot absorb Balmer photons.',
            too_high:
              'Past the peak the Saha equation wins: hydrogen is ionised, and bare protons have no electrons to absorb anything.',
            correct:
              'Nailed the Boltzmann–Saha balance. A0 stars (Vega, Sirius A) sit right on this peak.',
          },
        },
      },
    },
  },
  {
    id: '3.1',
    caseNumber: 3,
    caseTitle: CASE_META[3].title,
    constellationName: 'Cygnus',
    featuredStar: 'Deneb',
    viewingSeason: 'Summer & autumn',
    viewingGear: 'Naked eye',
    skyTip:
      'Cygnus the Swan flies along the summer Milky Way as the “Northern Cross”. Its tail star Deneb is a white supergiant ~2,600 light-years away. NASA’s Kepler telescope stared at this patch of sky for 4 years hunting transits.',
    title: 'The Blinking Star',
    coordinates: { x: 30, y: 32 },
    prerequisites: ['2.1'],
    xpReward: 50,
    simulator: 'exoplanet_transit',
    simulatorDefaults: { planetRadius: 3, starRadius: 1, inclination: 90, orbitalDistance: 0.05, ghostDepth: 0, referenceDepth: 0.01 },
    lockedParams: ['starRadius', 'orbitalDistance'],
    content: {
      intuition: {
        briefing:
          'We can’t see most exoplanets — they’re lost in their star’s glare. But when one passes in front, the star blinks dimmer for a few hours. The bigger the planet, the bigger the shadow.',
        missionGoal: 'Grow the planet until the star dims by exactly 1% (flux 0.990) at mid-transit.',
        formulaReveal:
          'The dip is the fraction of the star’s disk the planet covers:\nΔF / F = (R_planet / R_star)²\n1% dip ⇒ R_planet = 0.1 R_star ≈ 10.9 R⊕ — a Jupiter-sized world.',
        question: {
          prompt: 'Lock in the planet radius that creates a 1.0% dip.',
          numericTarget: { unit: 'R⊕', expectedValue: 10.91, tolerancePercent: 8, simParam: 'planetRadius' },
          simChecks: { mustTransit: true },
          consequenceFeedback: {
            no_transit:
              'Your planet’s orbit is tilted too far — it sails right past the star without crossing its disk, so the dip is 0%. Bring inclination back close to 90°.',
            too_low:
              'Your planet’s shadow is too small — it blocks less than 1% of the star’s glowing disk, so the dip is shallow. Grow it.',
            too_high:
              'That shadow is too big — the planet covers more than 1% of the star’s face and the light curve plunges too deep.',
            correct:
              'A Jupiter-sized planet dims a Sun-like star by ~1%. Earth would dim it by only 0.008% — that’s why finding Earths is so hard!',
          },
        },
      },
      deep_dive: {
        briefing:
          'For a uniform disk the flux deficit equals the occulted area fraction. When the planet is fully inside the stellar disk the overlap is πR_p², so depth δ = (R_p/R_★)² independent of where on the chord it sits. Ingress/egress are the partial-overlap segments.',
        missionGoal: 'Experiment with the planet radius, then reason about scaling.',
        formulaReveal:
          'δ = ΔF/F = (R_p / R_★)²   (uniform disk, full overlap)\nPartial overlap: A = r₁²cos⁻¹(…) + r₂²cos⁻¹(…) − ½√[(−d+r₁+r₂)(d+r₁−r₂)(d−r₁+r₂)(d+r₁+r₂)]\nDoubling R_p ⇒ δ × 4.',
        question: {
          prompt: 'If a transiting planet’s radius doubles (same star), the transit depth…',
          options: ['Doubles', 'Quadruples', 'Stays the same', 'Halves'],
          correctOption: 1,
          consequenceFeedback: {
            Doubles:
              'Depth tracks covered area, not radius. Area scales as R², so doubling R does more than double the dip. Try it on the slider!',
            Quadruples:
              'Correct — δ ∝ R_p², so 2× radius blocks 4× the area.',
            'Stays the same':
              'A bigger disk blocks more starlight — drag the slider and watch the light curve deepen.',
            Halves: 'A larger planet blocks more light, not less — the dip gets deeper.',
            correct: 'δ = (R_p/R_★)² — a squared ratio, so radius changes are amplified in the light curve.',
          },
        },
      },
    },
  },
  {
    id: '3.2',
    caseNumber: 3,
    caseTitle: CASE_META[3].title,
    constellationName: 'Cygnus',
    featuredStar: 'Albireo',
    viewingSeason: 'Summer & autumn',
    viewingGear: 'Small telescope',
    skyTip:
      'Cygnus’s beak, Albireo, looks like one star — but any small telescope splits it into a gold and a sapphire-blue pair, a stunning colour-temperature contrast. Kepler-186f, the first Earth-sized planet in a habitable zone, orbits a dim star in Cygnus.',
    title: 'Measuring an Unseen Planet',
    coordinates: { x: 66, y: 39 },
    prerequisites: ['3.1', '1.2'],
    xpReward: 60,
    simulator: 'exoplanet_transit',
    simulatorDefaults: { planetRadius: 2, starRadius: 1, inclination: 90, orbitalDistance: 0.5, ghostDepth: 0.0034 },
    lockedParams: ['starRadius'],
    content: {
      intuition: {
        briefing:
          'A telescope recorded a mystery dip — the dashed gold curve. Nobody has ever seen this planet. Can you rebuild it from its shadow alone? Match your planet’s light curve to the mystery dip.',
        missionGoal: 'Resize the planet until your light curve’s depth matches the dashed mystery curve.',
        formulaReveal:
          'Run the transit formula backwards:\nR_planet = R_star · √(ΔF/F)\n√0.0034 ≈ 0.058 → R ≈ 0.058 × 109 R⊕ ≈ 6.4 R⊕ — a Neptune-class world.',
        question: {
          prompt: 'Lock in the planet radius that matches the 0.34% mystery dip.',
          numericTarget: { unit: 'R⊕', expectedValue: 6.36, tolerancePercent: 7, simParam: 'planetRadius' },
          simChecks: { mustTransit: true },
          consequenceFeedback: {
            no_transit:
              'Your orbit is tilted out of our line of sight, so no transit occurs. Bring inclination back near 90° so the planet crosses the star.',
            too_low:
              'Your curve is shallower than the mystery dip — your planet is too small to cast that much shadow.',
            too_high:
              'Your curve plunges deeper than the mystery dip — a planet that big would block more light than was recorded.',
            correct:
              'Case cracked: ~6.4 Earth radii, a mini-Neptune, measured without ever seeing it. Real astronomers did exactly this for thousands of Kepler planets.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Transits repeat once per orbit, so the spacing between dips is the orbital period P. Kepler’s third law (for a 1 M☉ host, P in years, a in AU) gives P² = a³. Kepler observed the mystery planet’s dips repeating every 36.5 days.',
        missionGoal: 'Match the dip depth, then set the orbital distance so the period readout reads 36.5 days.',
        formulaReveal:
          'Kepler III:  P² = (4π² / GM) a³   →  P[yr]² = a[AU]³ for 1 M☉\nP = 36.5 d = 0.0999 yr  ⇒  a = P^{2/3} ≈ 0.215 AU\nTransit duration ≈ (P/π) · asin(√((1+k)² − b²) / (a/R★))',
        question: {
          prompt: 'Lock in the orbital distance that gives a 36.5-day period (±6%) while matching the 0.34% dip.',
          numericTarget: { unit: 'AU', expectedValue: 0.2153, tolerancePercent: 6, simParam: 'orbitalDistance' },
          simChecks: {
            mustTransit: true,
            secondaryParam: {
              simParam: 'planetRadius',
              expectedValue: 6.36,
              tolerancePercent: 10,
              failLow:
                'Your orbital period looks right, but your planet is still too small — grow Planet Radius until your dip matches the 0.34% mystery curve (~6.4 R⊕).',
              failHigh:
                'Your orbital period looks right, but your planet is too large — shrink Planet Radius until your dip matches the 0.34% mystery curve (~6.4 R⊕).',
            },
          },
          consequenceFeedback: {
            no_transit:
              'Your planet isn’t crossing the stellar disk! Keep inclination near 90° so the transit is visible.',
            too_low:
              'Too close: inner orbits are shorter (P ∝ a^{3/2}), so the dips would repeat more often than every 36.5 days.',
            too_high:
              'Too far: the planet takes longer than 36.5 days per lap — the transits would be spaced further apart.',
            correct:
              'a ≈ 0.215 AU — about half of Mercury’s distance. Depth gave the size; timing gave the orbit. Combine with radial velocity and you get its density!',
          },
        },
      },
    },
  },
  {
    id: '4.1',
    caseNumber: 4,
    caseTitle: CASE_META[4].title,
    constellationName: 'Taurus',
    featuredStar: 'Aldebaran',
    viewingSeason: 'Winter evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'Follow Orion’s Belt up and to the right (from the northern hemisphere) to a bright orange star. That’s Aldebaran, the eye of Taurus the Bull, a giant about 44 times as wide as the Sun and 65 light-years away.',
    title: 'The Star Chart',
    coordinates: { x: 32, y: 46 },
    prerequisites: ['3.2'],
    xpReward: 50,
    simulator: 'hr_diagram',
    simulatorDefaults: { temperature: 5772, radius: 1, targetTemp: 3900, targetRadius: 44 },
    deepSetup: { defaults: { temperature: 5772, radius: 1 }, locked: [] },
    content: {
      intuition: {
        briefing:
          'The H-R diagram sorts stars by temperature (hot on the left) and brightness (bright at the top). Most stars, including the Sun, fall on a diagonal band called the main sequence. A cool star can still be very bright if it’s huge.',
        missionGoal: 'Turn your Sun into Aldebaran. Change its temperature and radius until it sits inside the dashed ring.',
        formulaReveal:
          'Two things make a star bright: being hot and being big.\n\nbrightness = radius² × temperature⁴\n(all compared with the Sun)\n\nAldebaran: 44² × (3,900 / 5,772)⁴ ≈ 400 Suns',
        question: {
          prompt: 'Lock in the radius that matches Aldebaran. Check that the temperature matches too.',
          numericTarget: { unit: 'R☉', expectedValue: 44, tolerancePercent: 12, simParam: 'radius' },
          simChecks: {
            secondaryParam: {
              simParam: 'temperature',
              expectedValue: 3900,
              tolerancePercent: 6,
              failLow: 'The size is right, but your star is too cool, so it sits to the right of the ring. Warm it up a little.',
              failHigh: 'The size is right, but your star is too hot, so it sits to the left of the ring. Cool it down.',
            },
          },
          consequenceFeedback: {
            too_low: 'Your star is too small. A cool star gives off little light from each patch of its surface, so it needs a lot of surface to be this bright. Make it bigger.',
            too_high: 'Your star is too big. With that much surface, it would outshine Aldebaran. Shrink it.',
            correct: 'That’s a red giant. It’s cooler than the Sun but about 400 times brighter, because it’s 44 times as wide.',
          },
        },
      },
      deep_dive: {
        briefing:
          'A star radiates like a blackbody, so L = 4πR²σT⁴. Dividing by the Sun’s values removes the constants. On log–log axes each radius becomes a straight line of slope 4, which is why the dashed lines on the diagram are parallel.',
        missionGoal: 'Rigel shines at about 120,000 L☉ with a 12,100 K surface. Calculate its radius, then check it on the diagram.',
        formulaReveal:
          'L = 4πR²σT⁴\nL/L☉ = (R/R☉)² (T/T☉)⁴,  T☉ = 5,772 K\n\nR/R☉ = √(L/L☉) / (T/T☉)²\n\nlog L = 2 log R + 4 log T  (solar units)',
        question: {
          prompt: 'What is Rigel’s radius, in solar radii?',
          numericTarget: { unit: 'R☉', expectedValue: 78.8, tolerancePercent: 5 },
          consequenceFeedback: {
            too_low: 'Too small. Take the square root of L only, then divide by (T/T☉)² = 4.39. Dividing by T⁴ after the root gives about 18.',
            too_high: 'Too big. If you got about 165, you divided by T/T☉ and forgot to square it. If you got thousands, you still need the square root.',
            correct: '√120,000 = 346, and (12,100 / 5,772)² = 4.39, so R ≈ 79 R☉. Rigel is both hot and huge, so it’s a blue supergiant.',
          },
        },
      },
    },
  },
  {
    id: '4.2',
    caseNumber: 4,
    caseTitle: CASE_META[4].title,
    constellationName: 'Taurus',
    featuredStar: 'The Pleiades (M45)',
    viewingSeason: 'Winter evenings',
    viewingGear: 'Binoculars',
    skyTip:
      'The Pleiades look like a tiny misty dipper to the right of Aldebaran (from the northern hemisphere). Binoculars show dozens of blue stars. The cluster is only about 100 million years old, so its hot, short-lived stars are still shining.',
    title: 'Live Fast, Die Young',
    coordinates: { x: 68, y: 53 },
    prerequisites: ['4.1'],
    xpReward: 50,
    simulator: 'stellar_life',
    simulatorDefaults: { mass: 6, life: 30 },
    content: {
      intuition: {
        briefing:
          'A heavier star has more fuel, so you might expect it to live longer. It’s the opposite. Heavy stars burn their fuel so fast that they run out first. Small stars sip theirs slowly and last for ages.',
        missionGoal: 'On Earth, animals took about 4 billion years to appear. Find the heaviest star that stays steady that long.',
        formulaReveal:
          'lifetime = fuel ÷ how fast it burns\n\nTwice the mass means twice the fuel, but it burns about 11 times faster. The star lasts less than a fifth as long.\n\nlifetime ≈ 10 billion years ÷ mass^2.5\n(mass compared with the Sun)',
        question: {
          prompt: 'Lock in the mass of a star with a main-sequence life of 4 billion years.',
          numericTarget: { unit: 'M☉', expectedValue: 1.443, tolerancePercent: 6, simParam: 'mass' },
          consequenceFeedback: {
            too_low: 'This star does last long enough, but a heavier one would too. Raise the mass until its life is down to 4 billion years.',
            too_high: 'This star runs out of hydrogen too soon, before animals would have had time to appear. Try a lighter one.',
            correct: 'A star only about 1.4 times as heavy as the Sun lasts 4 billion years, less than half as long. That’s one reason to look for life around stars like ours or smaller.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Fuel scales with M and the burn rate is L ∝ M^3.5, so t ∝ M/L = M^−2.5. All the stars in a cluster form together, and the heaviest leave the main sequence first. The brightest star still on it, the turnoff point, tells you the cluster’s age.',
        missionGoal: 'A cluster’s turnoff stars shine at 11.3 L☉. Find their mass, then the cluster’s age.',
        formulaReveal:
          'L/L☉ = (M/M☉)^3.5   ⟹   M = L^(1/3.5)\nt ≈ 10 Gyr × (M/M☉)^−2.5\n\n1 Gyr = 1 billion years\nThis is an approximation. The exponent changes with mass.',
        question: {
          prompt: 'How old is the cluster, in billions of years (Gyr)?',
          numericTarget: { unit: 'Gyr', expectedValue: 1.768, tolerancePercent: 5 },
          consequenceFeedback: {
            too_low: 'Too young. If you got about 0.9, you divided 10 by the luminosity and left out the extra fuel: t ∝ M/L, not 1/L.',
            too_high: 'Too old. First check the mass: 11.3^(1/3.5) = 2.0. Then raise it to the power 2.5 and divide.',
            correct: 'M = 11.3^(1/3.5) = 2.0 M☉, so t = 10 / 2^2.5 ≈ 1.77 Gyr. Astronomers really do date star clusters this way.',
          },
        },
      },
    },
  },
  {
    id: '4.3',
    caseNumber: 4,
    caseTitle: CASE_META[4].title,
    constellationName: 'Taurus',
    featuredStar: 'Crab Nebula (M1)',
    viewingSeason: 'Winter evenings',
    viewingGear: 'Small telescope',
    skyTip:
      'Near ζ Tauri, the tip of the Bull’s southern horn, a small telescope under dark skies shows a faint smudge. It’s the wreck of a star that people saw explode in the year 1054. A neutron star spins at its center 30 times a second.',
    title: 'How Stars End',
    coordinates: { x: 34, y: 60 },
    prerequisites: ['4.2'],
    xpReward: 60,
    simulator: 'stellar_life',
    simulatorDefaults: { mass: 1, life: 30 },
    content: {
      intuition: {
        briefing:
          'When a star runs out of fuel, gravity squeezes what’s left. A star like the Sun ends quietly. A much heavier one collapses and explodes. How heavy the star was when it was born decides which ending it gets.',
        missionGoal: 'Set a mass, then slide through the star’s life to see how it ends. Try all four stars in the question.',
        formulaReveal:
          'Starting mass        What’s left\nunder 10 Suns        white dwarf\n10 to 40 Suns        neutron star\nover 40 Suns         black hole\n\nThe limits are approximate, and some books put the black hole limit lower.',
        question: {
          prompt: 'Which of these stars is most likely to leave a black hole?',
          options: ['A red dwarf (0.2 Suns)', 'The Sun', 'A star of 5 Suns', 'A star of 60 Suns'],
          correctOption: 3,
          consequenceFeedback: {
            'A red dwarf (0.2 Suns)': 'This star is so light that it just fades into a white dwarf, and that takes hundreds of billions of years.',
            'The Sun': 'The Sun will swell into a red giant, puff off its outer layers and leave a white dwarf. It’s too light to collapse any further.',
            'A star of 5 Suns': 'It’s heavier than the Sun, but it loses most of its gas along the way and still ends as a white dwarf.',
            'A star of 60 Suns': 'Yes. Its core is too heavy for anything to hold up, so it keeps collapsing until not even light can escape.',
            correct: 'The heaviest stars leave black holes.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Set the escape speed √(2GM/r) equal to the speed of light and solve for r. The result, 2GM/c², happens to match the exact answer from general relativity. It grows in proportion to mass, so giant black holes are enormous but not especially dense.',
        missionGoal: 'The black hole in galaxy M87 has about 6.5 billion solar masses. Find the radius of its event horizon in AU.',
        formulaReveal:
          'v_esc = √(2GM/r) = c   ⟹   R_s = 2GM/c²\nR_s = 2.95 km × (M/M☉)\n\n1 AU = 1.496×10⁸ km\n\nMean density ∝ M / R_s³ ∝ 1/M²',
        question: {
          prompt: 'What is the radius of M87’s black hole, in AU?',
          numericTarget: { unit: 'AU', expectedValue: 128.3, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: 'Too small. Check your powers of ten: 2.95 km × 6.5×10⁹ = 1.92×10¹⁰ km. Then divide by 1.496×10⁸ km.',
            too_high: 'Too big. If you got about 257, that’s the diameter. Otherwise, check the conversion from km to AU.',
            correct: 'About 128 AU, more than four times Neptune’s distance from the Sun. In 2019 it became the first black hole ever imaged.',
          },
        },
      },
    },
  },
  {
    id: '5.1',
    caseNumber: 5,
    caseTitle: CASE_META[5].title,
    constellationName: 'Virgo',
    featuredStar: 'Spica',
    viewingSeason: 'Spring evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'Follow the arc of the Big Dipper’s handle (“arc to Arcturus, speed on to Spica”) to reach Spica, the luminous blue binary anchoring Virgo. Spica’s two stars orbit each other every 4 days, making their spectral lines swing back and forth via the Doppler effect.',
    title: 'Chasing the Shifting Lines',
    coordinates: { x: 68, y: 67 },
    prerequisites: ['4.3'],
    xpReward: 55,
    simulator: 'doppler_redshift',
    simulatorDefaults: { velocity: 0 },
    content: {
      intuition: {
        briefing:
          'Hydrogen always absorbs the same set of signature colours in a lab — including its vivid crimson Hα line at 656.3 nm. But if a star or galaxy is moving away from Earth, the light waves stretch out as they travel, sliding every absorption line toward the red end of the spectrum.',
        missionGoal: 'Slide Radial Velocity until the observed Hα line shifts from 656.3 nm to 700 nm, then lock it in.',
        formulaReveal:
          'Doppler shift formula (for v ≪ c):\nz = Δλ / λ₀ = (λ_obs − λ₀) / λ₀ ≈ v / c\n\nWith λ₀ = 656.3 nm and λ_obs = 700 nm:\nz ≈ 43.7 / 656.3 ≈ 0.0666  ⟹  v ≈ 20,000 km/s',
        question: {
          prompt: 'Lock in the recession speed that shifts Hydrogen-alpha from 656.3 nm to 700 nm.',
          numericTarget: { unit: 'km/s', expectedValue: 20000, tolerancePercent: 6, simParam: 'velocity' },
          consequenceFeedback: {
            too_low:
              'Your observed Hα line hasn’t reached 700 nm yet — pull Radial Velocity further to the right to stretch the waves more.',
            too_high:
              'You overshot past 700 nm into the deep near-infrared — ease Radial Velocity back until the Hα obs badge reads ~700 nm.',
            correct:
              'Locked! At ~20,000 km/s (nearly 7% the speed of light), the entire Hydrogen barcode slides 44 nm redward — a textbook cosmic redshift.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Doppler shifts work in both directions: receding objects stretch light to longer wavelengths (z > 0, redshift), while approaching objects compress light to shorter wavelengths (z < 0, blueshift). Nearby galaxies bound by local gravity can even be blueshifted!',
        missionGoal: 'Use Δλ / λ₀ = v / c (c = 299,792 km/s) to determine the signed radial velocity of an approaching galaxy.',
        formulaReveal:
          'v = c × (λ_obs − λ₀) / λ₀\n\nWith λ₀ = 656.28 nm and λ_obs = 649.7 nm:\nΔλ = −6.58 nm  ⟹  v ≈ 299,792 × (−6.58 / 656.28) ≈ −3,006 km/s',
        question: {
          prompt: 'A galaxy’s Hα line (rest 656.28 nm) is measured at 649.7 nm. What is its radial velocity in km/s (include the minus sign)?',
          numericTarget: { unit: 'km/s', expectedValue: -3000, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: 'Magnitude is a bit too large (too negative). Check Δλ = 649.7 − 656.28 = −6.58 nm, roughly −1% of λ₀.',
            too_high: 'Did you forget the minus sign, or divide instead of multiply by c? A shorter observed wavelength means negative velocity (approaching).',
            correct: '−3,000 km/s! A 1% shift toward the blue equals 1% of the speed of light moving straight toward us.',
          },
        },
      },
    },
  },
  {
    id: '5.2',
    caseNumber: 5,
    caseTitle: CASE_META[5].title,
    constellationName: 'Virgo',
    featuredStar: 'Virgo Cluster (M87)',
    viewingSeason: 'Spring evenings',
    viewingGear: 'Small telescope',
    skyTip:
      'Sweeping a small telescope across the northern bowl of Virgo reveals a treasure chest of over a thousand galaxies — the Virgo Cluster, ~54 million light-years away. Its giant elliptical heart, M87, is receding from us at ~1,300 km/s.',
    title: 'Measuring the Expanding Universe',
    coordinates: { x: 32, y: 74 },
    prerequisites: ['5.1'],
    xpReward: 60,
    simulator: 'doppler_redshift',
    simulatorDefaults: { velocity: 30000 },
    content: {
      intuition: {
        briefing:
          'In 1929, Edwin Hubble compared galaxy redshifts against their distances and uncovered one of science’s greatest surprises: almost every distant galaxy is racing away, and the farther away a galaxy is, the faster it recedes.',
        missionGoal: 'Watch how the Hubble Distance badge grows alongside Redshift as you sweep Radial Velocity across receding galaxies.',
        formulaReveal:
          'Hubble’s Law:\nv = H₀ × d   ⟹   d = v / H₀\n\nWith H₀ ≈ 70 km/s per megaparsec (Mpc):\nA galaxy receding at 30,000 km/s lies roughly 429 Mpc (~1.4 billion light-years) away.',
        question: {
          prompt: 'Why do more distant galaxies have larger redshifts and faster recession speeds?',
          options: [
            'Earth sits at the exact center of an explosion pushing galaxies outward.',
            'Space itself is expanding everywhere, so more space between us and a galaxy stretches faster.',
            'Light grows tired and turns red purely from colliding with intergalactic dust.',
            'Distant galaxies are heavier, so their gravity speeds them up.',
          ],
          correctOption: 1,
          consequenceFeedback: {
            'Earth sits at the exact center of an explosion pushing galaxies outward.':
              'Every observer in an expanding universe sees the exact same Hubble law around them — like raisins in rising bread dough, there is no special center.',
            'Light grows tired and turns red purely from colliding with intergalactic dust.':
              'Dust dims and reddens the overall continuum, whereas cosmological expansion shifts every spectral line by the exact same factor (1 + z).',
            'Distant galaxies are heavier, so their gravity speeds them up.':
              'Gravity pulls galaxies together rather than pushing distant galaxies away proportionally to distance.',
            'Space itself is expanding everywhere, so more space between us and a galaxy stretches faster.':
              'Exactly right! Every megaparsec of space stretches by ~70 km/s, so twice the distance means twice the stretching — turning redshift into a cosmic tape measure.',
            correct:
              'Exactly right! Every megaparsec of space stretches by ~70 km/s, so twice the distance means twice the stretching — turning redshift into a cosmic tape measure.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Combining spectroscopy with Hubble’s law lets astronomers map the 3D universe from a single spectrum: measure a line’s shift Δλ/λ₀ to obtain v = c·z, then divide by H₀ = 70 km/s/Mpc to find distance d.',
        missionGoal: 'Chain the Doppler formula and Hubble’s law to measure the distance to a galaxy whose Hα line sits at 715.4 nm.',
        formulaReveal:
          '1) z = (715.4 − 656.3) / 656.3 = 59.1 / 656.3 ≈ 0.0900\n2) v = c × z ≈ 299,792 × 0.0900 ≈ 27,000 km/s\n3) d = v / H₀ = 27,000 / 70 ≈ 386 Mpc',
        question: {
          prompt: 'A galaxy’s Hα line (656.3 nm) is observed at 715.4 nm. Using H₀ = 70 km/s/Mpc, how far away is it in Mpc?',
          numericTarget: { unit: 'Mpc', expectedValue: 386, tolerancePercent: 3 },
          consequenceFeedback: {
            too_low: 'Check both steps: z = (715.4 − 656.3) / 656.3 ≈ 0.09, then v = c·z ≈ 27,000 km/s, then divide by 70.',
            too_high: 'Make sure you subtracted rest λ₀ = 656.3 nm before dividing to get z ≈ 0.09, then divided v ≈ 27,000 km/s by 70.',
            correct: '386 Mpc — over 1.25 billion light-years away! From a single dark line in a spectrum, you just measured across the cosmos.',
          },
        },
      },
    },
  },

  /* ----------------------- CASE 6: EARTH, SUN & MOON ---------------------- */
  {
    id: '6.1',
    caseNumber: 6,
    caseTitle: CASE_META[6].title,
    constellationName: 'Ursa Major',
    featuredStar: 'Polaris (via the Big Dipper)',
    viewingSeason: 'Year-round (Northern sky)',
    viewingGear: 'Naked eye',
    skyTip:
      'Find the two outer stars of the Big Dipper’s bowl (Merak and Dubhe) and follow them five bowl-widths straight to Polaris. Earth’s 23.5° tilted spin axis points right at Polaris all year long — that fixed tilt is what creates our seasons.',
    title: 'Why Earth Has Seasons',
    coordinates: { x: 68, y: 81 },
    prerequisites: ['5.2'],
    xpReward: 50,
    simulator: 'seasons_tilt',
    simulatorDefaults: { orbitAngle: 270, axialTilt: 23.5, latitude: 40 },
    lockedParams: ['axialTilt', 'latitude'],
    content: {
      intuition: {
        briefing:
          'Many people guess summer happens when Earth is closer to the Sun — yet Earth is actually closest to the Sun in early January! Seasons come from Earth’s fixed 23.5° axial tilt, which leans your hemisphere toward the Sun in summer and away in winter.',
        missionGoal: 'Drag Earth Orbit Position from December (270°) until the Northern Hemisphere tilts maximally toward the Sun at the June Solstice, then lock it in.',
        formulaReveal:
          'Solar declination: δ = 23.5° × sin(orbit angle)\nNoon Sun altitude: h = 90° − |latitude − δ|\n\nAt 40°N:\nJune Solstice (90°): h = 73.5° (~15h daylight, 96% beam)\nDec Solstice (270°): h = 26.5° (~9h daylight, 45% beam)',
        question: {
          prompt: 'Lock in the orbit angle that brings peak Northern Hemisphere summer (the June Solstice).',
          numericTarget: { unit: '°', expectedValue: 90, tolerancePercent: 12, simParam: 'orbitAngle' },
          consequenceFeedback: {
            too_low:
              'You’re still in spring — watch the North Pole arrow (`N`) lean closer to the Sun and Noon Sun altitude climb toward 73.5° around 90°.',
            too_high:
              'You’ve moved past the June Solstice toward autumn and winter — pull Orbit Position back near 90° where daylight and beam intensity peak.',
            correct:
              'June Solstice (90°)! With the North Pole leaning toward the Sun, noon rays strike at a steep 73.5° angle and daylight stretches to ~15 hours.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Because Earth’s spin axis stays tilted by 23.5°, the Sun’s declination swings between +23.5° on the June Solstice and −23.5° on the December Solstice. Noon altitude follows h_noon = 90° − |φ − δ|, directly controlling how spread out each square meter of sunlight becomes.',
        missionGoal: 'Calculate the Sun’s maximum noon altitude at latitude 40°N on the December Solstice (δ = −23.5°).',
        formulaReveal:
          'h_noon = 90° − |φ − δ|\n\nAt φ = 40°N on the December Solstice (δ = −23.5°):\n|40° − (−23.5°)| = 63.5°\nh_noon = 90° − 63.5° = 26.5°',
        question: {
          prompt: 'What is the Sun’s noon altitude (in degrees) at 40°N on the December Solstice (δ = −23.5°)?',
          numericTarget: { unit: '°', expectedValue: 26.5, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: 'Check your subtraction: 40° − (−23.5°) = 63.5°, and 90° − 63.5° = 26.5°.',
            too_high: 'Careful with the minus sign on δ = −23.5°! Subtracting a negative adds 23.5°, pulling the winter Sun 47° lower than in June.',
            correct: '26.5°! At that shallow angle, sin(26.5°) ≈ 0.45 — the exact same sunbeam spreads across more than twice as much ground as in June.',
          },
        },
      },
    },
  },
  {
    id: '6.2',
    caseNumber: 6,
    caseTitle: CASE_META[6].title,
    constellationName: 'Ursa Major',
    featuredStar: 'Dubhe',
    viewingSeason: 'Year-round (Northern sky)',
    viewingGear: 'Naked eye',
    skyTip:
      'Watch the Moon over a single week alongside high northern stars like Dubhe: each night it shifts about 12° eastward across the background stars as its illuminated fraction smoothly grows from crescent to quarter to full.',
    title: 'The Changing Face of the Moon',
    coordinates: { x: 32, y: 88 },
    prerequisites: ['6.1'],
    xpReward: 50,
    simulator: 'moon_eclipses',
    simulatorDefaults: { moonAngle: 45, nodeTilt: 3.5 },
    lockedParams: ['nodeTilt'],
    content: {
      intuition: {
        briefing:
          'Half of the Moon is ALWAYS lit by the Sun (just like Earth!). Moon phases aren’t caused by Earth’s shadow — they happen because as the Moon orbits us every 29.5 days, we view its sunlit half from changing angles.',
        missionGoal: 'Slide Moon Orbit Angle until Earth sees a 100% lit Full Moon directly opposite the Sun, then lock it in.',
        formulaReveal:
          'Lit fraction = (1 − cos θ) / 2\n\nθ = 0° → New Moon (0%)\nθ = 90° → First Quarter (50%)\nθ = 180° → Full Moon (100%)\nθ = 270° → Last Quarter (50%)',
        question: {
          prompt: 'Lock in the Moon Orbit Angle where Earth sees a Full Moon.',
          numericTarget: { unit: '°', expectedValue: 180, tolerancePercent: 8, simParam: 'moonAngle' },
          consequenceFeedback: {
            too_low:
              'Not quite opposite the Sun yet — keep moving the Moon past First Quarter until the View from Earth shows a complete lit disk at 180°.',
            too_high:
              'You’ve moved past Full Moon into the waning phases — slide back to 180°, directly opposite the Sun.',
            correct:
              'Full Moon at 180°! Notice Earth’s shadow missed the Moon because of its 3.5° orbital tilt — so the entire sun-facing side shines straight back at us.',
          },
        },
      },
      deep_dive: {
        briefing:
          'As the Moon’s elongation angle θ increases from 0° (New) to 180° (Full), the sunlit fraction visible from Earth follows the smooth phase law f = (1 − cos θ) / 2.',
        missionGoal: 'Compute the exact illuminated percentage of a Waxing Gibbous Moon at orbital angle θ = 120°.',
        formulaReveal:
          'f = (1 − cos θ) / 2\n\nAt θ = 120°, cos(120°) = −0.5:\nf = (1 − (−0.5)) / 2 = 1.5 / 2 = 0.75 = 75%',
        question: {
          prompt: 'At Moon Orbit Angle θ = 120° (Waxing Gibbous), what percentage of the Moon’s disk is illuminated?',
          numericTarget: { unit: '%', expectedValue: 75, tolerancePercent: 3 },
          consequenceFeedback: {
            too_low: 'Remember cos(120°) is negative (−0.5), so 1 − cos(120°) = 1.5, not 0.5.',
            too_high: 'Divide (1 − cos 120°) = 1.5 by 2 to get 0.75, or 75%.',
            correct: '75% illuminated! Because the phase curve follows (1 − cos θ)/2, brightness ramps fastest near the quarters and lingers near New and Full.',
          },
        },
      },
    },
  },
  {
    id: '6.3',
    caseNumber: 6,
    caseTitle: CASE_META[6].title,
    constellationName: 'Ursa Major',
    featuredStar: 'Mizar & Alcor',
    viewingSeason: 'Spring & summer overhead',
    viewingGear: 'Naked eye',
    skyTip:
      'Look at the bend in the Big Dipper’s handle for Mizar and its faint companion Alcor — a famous naked-eye acuity test. Just as sharp alignment splits Mizar and Alcor, razor-thin alignment along the ecliptic creates solar and lunar eclipses.',
    title: 'Shadows in Alignment',
    coordinates: { x: 68, y: 95 },
    prerequisites: ['6.2'],
    xpReward: 55,
    simulator: 'moon_eclipses',
    simulatorDefaults: { moonAngle: 180, nodeTilt: 4.0 },
    content: {
      intuition: {
        briefing:
          'Slide Ecliptic Offset down from +4.0° to 0.0° at Full Moon (180°) to watch the Moon slip into Earth’s shadow and glow copper-red — then slide Moon Angle to 0° for a Total Solar Eclipse! Why doesn’t this happen every single month?',
        missionGoal: 'Experiment with Ecliptic Offset at 0° and 180°, then answer why eclipses are rare.',
        formulaReveal:
          'The Moon’s orbit is tilted by ~5.1° relative to Earth’s orbital plane (the ecliptic).\n\nEclipses only happen during eclipse seasons (~twice a year) when New or Full Moon occurs near an orbital node (offset ≈ 0°).',
        question: {
          prompt: 'Why don’t we see a solar eclipse at every New Moon and a lunar eclipse at every Full Moon?',
          options: [
            'The Moon’s orbit is tilted by about 5°, so most months its shadow passes above or below Earth.',
            'The Moon stops reflecting sunlight during most months.',
            'Earth’s shadow is too short to reach the Moon’s orbit.',
            'Eclipses only occur when Earth is farthest from the Sun in July.',
          ],
          correctOption: 0,
          consequenceFeedback: {
            'The Moon’s orbit is tilted by about 5°, so most months its shadow passes above or below Earth.':
              'Exactly right! Try sliding Ecliptic Offset from +4° down to 0° — only when New or Full Moon meets a node do the shadows line up.',
            'The Moon stops reflecting sunlight during most months.':
              'The Moon reflects sunlight every single day — look at the bottom ecliptic alignment bar to see why the shadow misses!',
            'Earth’s shadow is too short to reach the Moon’s orbit.':
              'Earth’s umbra actually extends over 1.3 million km — more than three times the Moon’s distance! Slide Ecliptic Offset to 0° at 180° to see it engulf the Moon.',
            'Eclipses only occur when Earth is farthest from the Sun in July.':
              'Eclipses can happen in any month whenever the Moon crosses the ecliptic plane at New or Full phase.',
            correct:
              'Exactly right! Try sliding Ecliptic Offset from +4° down to 0° — only when New or Full Moon meets a node do the shadows line up.',
          },
        },
      },
      deep_dive: {
        briefing:
          'The Moon completes one 360° orbit relative to distant stars in a sidereal month (27.32 days), yet takes 29.53 days to return to New Moon (the synodic month) because Earth has moved forward around the Sun in the meantime.',
        missionGoal: 'Calculate how many extra degrees past 360° the Moon must travel after one sidereal month to catch up to New Moon.',
        formulaReveal:
          'Extra time = 29.53 − 27.32 = 2.21 days\nExtra angle = (2.21 / 27.32) × 360° ≈ 29.1°\n\nThat matches how far Earth orbits the Sun in ~29.5 days (~29°)!',
        question: {
          prompt: 'How many extra degrees past 360° must the Moon orbit after a sidereal month (27.32 d) to reach New Moon (29.53 d)?',
          numericTarget: { unit: '°', expectedValue: 29.1, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: 'Divide the extra 2.21 days by the 27.32-day sidereal month, then multiply by 360°.',
            too_high: 'The Moon advances about 13.2° per day, so 2.21 extra days is just under 30°.',
            correct: '29.1°! In one lunar month Earth glides nearly a twelfth of the way around the Sun (~30°), so the Moon has to travel ~389° to line up again.',
          },
        },
      },
    },
  },
  {
    id: '7.1',
    caseNumber: 7,
    caseTitle: CASE_META[7].title,
    constellationName: 'Cassiopeia',
    featuredStar: 'Schedar (α Cas)',
    viewingSeason: 'Autumn & winter high in north',
    viewingGear: 'Naked eye',
    skyTip:
      'Spot Cassiopeia’s unmistakable W-shape across the North Star from the Big Dipper. Its brightest star, orange giant Schedar (~670 L☉), pushes its habitable zone out past 25 AU — farther than Uranus orbits our Sun!',
    title: 'The Goldilocks Zone',
    coordinates: { x: 34, y: 97 },
    prerequisites: ['6.3'],
    xpReward: 50,
    simulator: 'habitable_tides',
    simulatorDefaults: { starLuminosity: 0.04, planetDistance: 1.0, albedo: 0.3, moonDistance: 6.0 },
    lockedParams: ['starLuminosity', 'albedo', 'moonDistance'],
    deepSetup: { defaults: { starLuminosity: 4.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 6.0 }, locked: ['starLuminosity', 'albedo', 'moonDistance'] },
    content: {
      intuition: {
        briefing:
          'This world orbits a dim red dwarf shining at just 4% of the Sun’s brightness (0.04 L☉). At 1 AU it is a frozen snowball! Drag Planet Orbit Distance inward until the world sits squarely inside the emerald Habitable Zone.',
        missionGoal: 'Move the planet into the red dwarf’s Earth-equivalent Habitable Zone (~0.20 AU), then lock in your orbit.',
        formulaReveal:
          'Because starlight spreads out as 1 / a², a dimmer star warms a much smaller ring:\n\nr_HZ = √(L / L☉) AU\n\nFor L = 0.04 L☉ → r_HZ = √0.04 = 0.20 AU!',
        question: {
          prompt: 'Lock in the Planet Orbit Distance where this 0.04 L☉ red dwarf delivers Earth-like warmth:',
          numericTarget: { unit: 'AU', expectedValue: 0.2, tolerancePercent: 18, simParam: 'planetDistance' },
          consequenceFeedback: {
            too_low: 'Too close — the planet is inside the inner edge and boiling into runaway steam!',
            too_high: 'Still too far out — pull Planet Orbit Distance closer into the glowing green Habitable Zone band (~0.20 AU).',
            correct: 'Splashdown! Around a faint red dwarf, the Goldilocks Zone hugs close at ~0.20 AU — just like TRAPPIST-1 and Proxima Centauri b.',
          },
        },
      },
      deep_dive: {
        briefing:
          'A bright F-type star radiates 4 times the Sun’s luminosity (4.0 L☉). To receive the exact same stellar flux as Earth (S = L / a² = 1 S⊕), how far out must a rocky planet orbit?',
        missionGoal: 'Use inverse-square flux scaling (S = L / a²) to place the planet at the Earth-equivalent orbit around a 4 L☉ star.',
        formulaReveal:
          'Stellar flux S / S⊕ = (L / L☉) / a²\nSet S / S⊕ = 1:\n\na = √(L / L☉) = √4 = 2.0 AU',
        question: {
          prompt: 'At what orbital distance (in AU) around a 4.0 L☉ star does a planet receive 1.0 S⊕ of sunlight?',
          numericTarget: { unit: 'AU', expectedValue: 2.0, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: 'At 1 AU around a 4 L☉ star, flux is 4× Earth’s! Take the square root of 4 to drop flux back to 1 S⊕.',
            too_high: 'Flux falls off with distance squared (1/a²), so 4× luminosity only requires √4 = 2× the distance.',
            correct: '2.0 AU! Because light dilutes over a sphere of area 4πa², quadrupling star luminosity doubles the Habitable Zone radius.',
          },
        },
      },
    },
  },
  {
    id: '7.2',
    caseNumber: 7,
    caseTitle: CASE_META[7].title,
    constellationName: 'Cassiopeia',
    featuredStar: 'Caph (β Cas)',
    viewingSeason: 'Autumn & winter evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'Caph sits at the western tip of Cassiopeia’s W and spins so rapidly it bulges 24% wider at its equator. Just as spin and surface brightness reshape stars, a planet’s surface reflectivity (Bond albedo) decides whether sunlight warms or bounces away.',
    title: 'Albedo & Frozen Worlds',
    coordinates: { x: 66, y: 98.5 },
    prerequisites: ['7.1'],
    xpReward: 50,
    simulator: 'habitable_tides',
    simulatorDefaults: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 6.0 },
    lockedParams: ['starLuminosity', 'planetDistance', 'moonDistance'],
    content: {
      intuition: {
        briefing:
          'Even at 1 AU around our Sun, a planet’s temperature depends on how much sunlight its clouds and ice reflect back to space — its Bond albedo (A). Slide Surface Reflectivity up from 30% toward 75% and watch what happens to the ocean!',
        missionGoal: 'Test raising Surface Reflectivity (Albedo) in the simulator, then explain ice-albedo cooling.',
        formulaReveal:
          'Absorbed sunlight ∝ (1 − A)\n\nHigher albedo (bright ice & clouds) reflects more starlight, lowering equilibrium temperature T_eq — which grows even more ice (ice-albedo feedback)!',
        question: {
          prompt: 'If an Earth-like planet at 1 AU becomes covered in bright white ice (raising its albedo from 0.30 to 0.70), what happens to its temperature?',
          options: [
            'It cools dramatically because bright ice reflects most incoming sunlight back into space.',
            'It warms up because white ice traps more sunlight.',
            'Its temperature stays identical because distance from the Sun did not change.',
            'Its star becomes dimmer to match the ice.',
          ],
          correctOption: 0,
          consequenceFeedback: {
            'It cools dramatically because bright ice reflects most incoming sunlight back into space.':
              'Spot on! Absorbed energy scales with (1 − A), so jumping from A = 0.30 to 0.70 cuts absorbed sunlight more than in half — locking in a Snowball Earth!',
            'It warms up because white ice traps more sunlight.':
              'Watch the Climate badge as you slide Albedo up to 70% — bright surfaces reflect light rather than absorbing it!',
            'Its temperature stays identical because distance from the Sun did not change.':
              'Distance sets incoming sunlight, but albedo sets what fraction is actually absorbed. Watch T_eq drop from 255 K down below 210 K!',
            'Its star becomes dimmer to match the ice.':
              'The star shines steadily — it’s the planet’s own reflectivity that changes how much light it keeps.',
            correct:
              'Spot on! Absorbed energy scales with (1 − A), so jumping from A = 0.30 to 0.70 cuts absorbed sunlight more than in half — locking in a Snowball Earth!',
          },
        },
      },
      deep_dive: {
        briefing:
          'A planet’s radiative equilibrium temperature balances absorbed starlight against thermal emission: T_eq = 278.5 K × (1 − A)^(1/4) / √a. Notice the gentle 1/4 power — cutting absorbed light to 1/16 cuts T_eq in half.',
        missionGoal: 'Calculate the equilibrium temperature (in Kelvin) of a dark basalt world (A = 0.10) orbiting a 1 L☉ star at 1.0 AU.',
        formulaReveal:
          'T_eq = 278.5 × (1 − A)^(1/4) / √a\n\nFor A = 0.10, a = 1.0 AU:\nT_eq = 278.5 × (0.90)^0.25 ≈ 271.3 K',
        question: {
          prompt: 'Using T_eq = 278.5 × (1 − A)^(1/4) / √a, what is T_eq (in K) for a planet with A = 0.10 at 1.0 AU from a 1 L☉ star?',
          numericTarget: { unit: 'K', expectedValue: 271.3, tolerancePercent: 2 },
          consequenceFeedback: {
            too_low: 'Check the exponent: take (1 − 0.10) = 0.90 to the 0.25 power (≈ 0.974), then multiply by 278.5 K.',
            too_high: 'At A = 0.00 the maximum is 278.5 K; with 10% reflected (A = 0.10), T_eq is slightly lower (~271 K).',
            correct: '271.3 K! Only ~17 K warmer than Earth’s 255 K despite absorbing ~29% more sunlight — thanks to the T⁴ Stefan–Boltzmann radiation law.',
          },
        },
      },
    },
  },
  {
    id: '7.3',
    caseNumber: 7,
    caseTitle: CASE_META[7].title,
    constellationName: 'Cassiopeia',
    featuredStar: 'Gamma Cassiopeiae',
    viewingSeason: 'Circumpolar (all year)',
    viewingGear: 'Naked eye',
    skyTip:
      'Gamma Cas sits at the center peak of Cassiopeia’s W — a fierce, rapidly spinning Be star that flings off glowing equatorial gas disks. Closer to home, differential tidal gravity can also build rings when a moon ventures inside a planet’s Roche limit!',
    title: 'Tidal Bulges & the Roche Limit',
    coordinates: { x: 42, y: 100 },
    prerequisites: ['7.2'],
    xpReward: 55,
    simulator: 'habitable_tides',
    simulatorDefaults: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 8.0 },
    lockedParams: ['starLuminosity', 'planetDistance', 'albedo'],
    content: {
      intuition: {
        briefing:
          'Tides happen because gravity pulls harder on a world’s near side than its far side — stretching oceans into twin bulges! Slowly drag Moon Distance inward from 8.0 R⊕ toward 2.0 R⊕ and watch what happens when the moon crosses the dashed red Roche Limit.',
        missionGoal: 'Pull Moon Distance inside the Roche Limit (< 2.88 R⊕) to create a planetary ring system, then lock it in.',
        formulaReveal:
          'Tidal stretching follows an inverse-cube law: F_tidal ∝ 1 / d³\n\nInside the fluid Roche limit (d_R ≈ 2.44 × R_p × (ρ_p / ρ_m)^(1/3) ≈ 2.88 R⊕), tidal pull overcomes the moon’s own gravity and tears it into rings!',
        question: {
          prompt: 'Lock in a Moon Distance inside the Roche Limit where differential gravity shreds the moon into planetary rings:',
          numericTarget: { unit: 'R⊕', expectedValue: 2.3, tolerancePercent: 25, simParam: 'moonDistance' },
          consequenceFeedback: {
            too_low: 'Keep the moon inside the ring zone (between 1.8 and 2.85 R⊕)!',
            too_high: 'Still intact! Drag Moon Distance below the dashed red 2.88 R⊕ Roche Limit ring to watch it break apart.',
            correct: 'Ring system formed! Inside 2.88 R⊕, the planet’s near-side vs. far-side gravity tug overpowers the moon’s self-gravity — just like the icy moons that sculpted Saturn’s rings.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Unlike ordinary gravity (which falls as 1/d²), tidal stretching depends on the gradient of gravity — giving an inverse-cube law: F_tidal ∝ 1/d³. Even small shifts in lunar orbit cause huge tidal swings.',
        missionGoal: 'Calculate how many times stronger tides become if a moon’s orbital distance shrinks from 9 R⊕ to 3 R⊕.',
        formulaReveal:
          'Tidal force ratio = (d₁ / d₂)³\n\nCutting distance to 1/3 (9 R⊕ → 3 R⊕):\n(9 / 3)³ = 3³ = 27× stronger tides!',
        question: {
          prompt: 'If a moon moves 3 times closer to its planet (from 9 R⊕ to 3 R⊕), how many times stronger do the planet’s tides become?',
          numericTarget: { unit: '×', expectedValue: 27, tolerancePercent: 3 },
          consequenceFeedback: {
            too_low: 'Remember tides follow an inverse-CUBE law (1/d³), not inverse-square (1/d²)! Compute 3³.',
            too_high: 'Raise the distance ratio (9 ÷ 3 = 3) to the 3rd power: 3 × 3 × 3.',
            correct: '27× stronger! That steep 1/d³ law is why our Moon raises bigger ocean tides on Earth than the vastly more massive — but 390× farther — Sun.',
          },
        },
      },
    },
  },
  {
    id: '8.1',
    caseNumber: 8,
    caseTitle: CASE_META[8].title,
    constellationName: 'Perseus',
    featuredStar: 'Mirfak (α Per)',
    viewingSeason: 'Autumn & winter high overhead',
    viewingGear: 'Binoculars',
    skyTip:
      'Sweep binoculars along Perseus from yellow supergiant Mirfak toward Cassiopeia to find the Double Cluster (NGC 869 & 884) — a dazzling pair of young star clusters that springs to life the moment you collect more starlight than the naked eye.',
    title: 'Light Buckets & Aperture',
    coordinates: { x: 66, y: 100 },
    prerequisites: ['7.3'],
    xpReward: 50,
    simulator: 'telescope_optics',
    simulatorDefaults: { aperture: 0.2, wavelength: 550, separation: 0.5, seeing: 0 },
    lockedParams: ['wavelength', 'separation', 'seeing'],
    deepSetup: { defaults: { aperture: 2.4, wavelength: 550, separation: 0.12, seeing: 0 }, locked: ['wavelength', 'separation', 'seeing'] },
    content: {
      intuition: {
        briefing:
          'A telescope’s most important job isn’t magnification — it’s acting as a giant light bucket! Slide Mirror / Lens Diameter up from 0.20 m toward 6.5 m (JWST) and watch the incoming starlight photons and Light Power badge explode.',
        missionGoal: 'Compare small vs. large mirrors in the simulator, then explain how doubling mirror diameter changes light-gathering power.',
        formulaReveal:
          'A circular mirror’s collecting area is A = π (D / 2)² ∝ D².\n\nDoubling mirror diameter collects 2² = 4× as many photons per second!',
        question: {
          prompt: 'If you double a telescope’s mirror diameter from 1 m to 2 m, how much more starlight does it gather?',
          options: [
            '4 times as much light (area scales as D²)',
            '2 times as much light',
            '8 times as much light',
            'The same amount — only magnification changes',
          ],
          correctOption: 0,
          consequenceFeedback: {
            '4 times as much light (area scales as D²)':
              'Exactly right! Collecting area grows with diameter squared (πr²), so doubling width quadruples the photon bucket.',
            '2 times as much light':
              'Remember a mirror is a 2D circle, not a 1D line — doubling both width and height multiplies area by 2 × 2 = 4×!',
            '8 times as much light':
              '8× would be a volume (2³) — mirrors catch light on a flat circular area (2² = 4×).',
            'The same amount — only magnification changes':
              'Magnification spreads the same light thinner; aperture diameter is what actually collects more photons from faint galaxies!',
            correct:
              'Exactly right! Collecting area grows with diameter squared (πr²), so doubling width quadruples the photon bucket.',
          },
        },
      },
      deep_dive: {
        briefing:
          'The James Webb Space Telescope (D = 6.5 m) replaced the 2.4 m Hubble Space Telescope as humanity’s largest space mirror. Because collecting area scales with D², even a modest jump in diameter delivers a huge leap in sensitivity.',
        missionGoal: 'Calculate how many times more light-gathering area JWST’s 6.5 m mirror has compared with Hubble’s 2.4 m mirror.',
        formulaReveal:
          'Area ratio = (D_JWST / D_Hubble)²\n\n= (6.5 / 2.4)² ≈ (2.708)² ≈ 7.33× more light!',
        question: {
          prompt: 'Roughly how many times greater is the collecting area of JWST (6.5 m) than Hubble (2.4 m)?',
          numericTarget: { unit: '×', expectedValue: 7.33, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: '2.7 is the diameter ratio (6.5 ÷ 2.4) — remember to square it for collecting area!',
            too_high: 'Divide 6.5 by 2.4 (≈ 2.71), then square that number (2.71² ≈ 7.33).',
            correct: '7.33× more collecting area! That giant gold honeycomb lets JWST detect galaxies from just 300 million years after the Big Bang.',
          },
        },
      },
    },
  },
  {
    id: '8.2',
    caseNumber: 8,
    caseTitle: CASE_META[8].title,
    constellationName: 'Perseus',
    featuredStar: 'Algol (β Per)',
    viewingSeason: 'Autumn & winter evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'Watch Algol (“the Demon Star”) in Perseus dim by more than a full magnitude every 2.87 days as a cooler companion eclipses it. Even giant optical telescopes cannot easily split Algol’s tight pair without interferometry — pushing right against the diffraction limit!',
    title: 'Splitting Stars & Diffraction',
    coordinates: { x: 34, y: 100 },
    prerequisites: ['8.1'],
    xpReward: 55,
    simulator: 'telescope_optics',
    simulatorDefaults: { aperture: 0.25, wavelength: 550, separation: 0.2, seeing: 0 },
    lockedParams: ['wavelength', 'separation', 'seeing'],
    deepSetup: { defaults: { aperture: 6.5, wavelength: 2000, separation: 0.08, seeing: 0 }, locked: ['separation', 'seeing'] },
    content: {
      intuition: {
        briefing:
          'Even in the vacuum of space, light behaves as a wave and spreads into a tiny Airy diffraction blur when passing through a circular opening. Right now this 0.20" double star is blended together! Slide Mirror Diameter wider until the two Airy disks cleanly split apart.',
        missionGoal: 'Widen Mirror / Lens Diameter in space (0.00" seeing) until the 0.20" binary star splits cleanly (above ~0.70 m), then lock it in.',
        formulaReveal:
          'Rayleigh diffraction limit:\nθ = 1.22 × (λ / D) radians ≈ 251,643 × (λ / D) arcseconds\n\nWider mirrors (larger D) shrink θ and sharpen fine detail; shorter wavelengths (smaller λ) sharpen it too!',
        question: {
          prompt: 'Lock in a Mirror Diameter wide enough to cleanly resolve this 0.20" binary star at 550 nm (0.70 m – 2.5 m):',
          numericTarget: { unit: 'm', expectedValue: 1.4, tolerancePercent: 52, simParam: 'aperture' },
          consequenceFeedback: {
            too_low: 'Still blurred together! At 550 nm, splitting a 0.20" pair requires a mirror wider than 0.69 m.',
            too_high: 'Even a 1–2 m space mirror easily splits 0.20" — dial Mirror Diameter down into the 0.70–2.1 m sweet spot!',
            correct: 'Clean split! Once θ_diff = 1.22 λ/D drops below the 0.20" separation, two distinct Airy disks emerge from the blur.',
          },
        },
      },
      deep_dive: {
        briefing:
          'At longer infrared wavelengths (λ = 2,000 nm), light waves are nearly 4× longer than visible green light (550 nm), making diffraction blur wider unless you build a larger mirror. That is why JWST needed a 6.5 m mirror to match Hubble’s visible sharpness!',
        missionGoal: 'Calculate JWST’s diffraction-limited angular resolution (in arcseconds) at λ = 2,000 nm with its D = 6.5 m mirror.',
        formulaReveal:
          'θ = 1.22 × (λ / D) × 206,265"\n\nλ = 2,000 × 10⁻⁹ m, D = 6.5 m:\nθ = 1.22 × (2×10⁻⁶ / 6.5) × 206,265" ≈ 0.0774"',
        question: {
          prompt: 'Using θ = 1.22 × (λ / D) × 206,265", what is JWST’s diffraction limit (in arcseconds) at λ = 2,000 nm and D = 6.5 m?',
          numericTarget: { unit: '"', expectedValue: 0.0774, tolerancePercent: 4 },
          consequenceFeedback: {
            too_low: 'Check your meters conversion: 2,000 nm = 2.0 × 10⁻⁶ m. Then multiply 1.22 × (2×10⁻⁶ / 6.5) × 206,265.',
            too_high: 'Make sure λ is in meters (2,000 × 10⁻⁹ m), not nanometers! The answer is under 0.1 arcseconds.',
            correct: '0.077" — nearly matching Hubble’s 0.058" visible sharpness despite observing infrared waves nearly 4× longer!',
          },
        },
      },
    },
  },
  // =========================================================================
  // CASE 9: LAWS OF PLANETARY MOTION (Draco) — Kepler's Laws & Comets
  // =========================================================================
  {
    id: '9.1',
    caseNumber: 9,
    caseTitle: CASE_META[9].title,
    constellationName: 'Draco',
    featuredStar: 'Thuban',
    viewingSeason: 'Circumpolar (peaks May – August)',
    viewingGear: 'Naked eye',
    skyTip:
      'Trace Draco’s winding tail between the Big Dipper and Little Dipper to spot modest star Thuban. Five thousand years ago, Earth’s slow axial wobble pointed our North Pole straight at Thuban — it was the Pole Star when Egypt’s Great Pyramids were built!',
    title: 'Ellipses & Equal Areas',
    coordinates: { x: 32, y: 100 },
    prerequisites: ['8.2'],
    xpReward: 50,
    simulator: 'kepler_orbits',
    simulatorDefaults: { semiMajorAxis: 2.0, eccentricity: 0.02, starMass: 1.0 },
    lockedParams: ['semiMajorAxis', 'starMass'],
    content: {
      intuition: {
        briefing:
          'Planets don’t travel in perfect circles — Kepler discovered they trace ellipses with the Sun offset at one focus (F₁). Slowly drag Eccentricity up from 0.02 to 0.70 and compare the fat golden wedge near the star with the long skinny blue wedge far away: both take the exact same time (P/12)!',
        missionGoal: 'Watch how the planet’s speed changes across the two shaded equal-time wedges, then pick the rule Kepler discovered.',
        formulaReveal:
          'Kepler’s First & Second Laws:\n1. Every orbit is an ellipse with the star at one focus (q = a(1−e), Q = a(1+e)).\n2. A line from star to planet sweeps equal areas in equal times — so planets move fastest at perihelion and slowest at aphelion!',
        question: {
          prompt: 'In an eccentric orbit, the golden wedge near the star is short and wide, while the blue wedge far away is long and skinny — yet both cover the exact same area in the same time. What does that mean for the planet’s speed?',
          options: [
            'The planet speeds up near perihelion and slows down near aphelion',
            'The planet moves at one constant speed all the way around its ellipse',
            'The planet moves fastest when farthest from the star',
            'The planet stops briefly at the empty focus F₂',
          ],
          correctOption: 0,
          consequenceFeedback: {
            'The planet speeds up near perihelion and slows down near aphelion':
              'Exactly! To sweep the same wedge area with a shorter radius near the star, the planet must travel a much longer arc — whipping past perihelion fast and coasting slowly through aphelion.',
            'The planet moves at one constant speed all the way around its ellipse':
              'Only a perfect circle (e = 0) has constant speed! On an ellipse, gravity accelerates the planet as it falls inward toward perihelion.',
            'The planet moves fastest when farthest from the star':
              'Look at the green velocity arrow: it shrinks to its shortest length at aphelion (Q) and stretches longest at perihelion (q)!',
            'The planet stops briefly at the empty focus F₂':
              'Nothing sits at F₂ — it’s pure geometry! The planet stays on the elliptical path the entire time.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Conservation of angular momentum (r × v = constant at the apsides) gives an exact speed ratio between perihelion and aphelion: v_p / v_a = Q / q = (1 + e) / (1 − e).',
        missionGoal: 'Calculate how many times faster a body moves at perihelion than at aphelion in an orbit with eccentricity e = 0.60.',
        formulaReveal:
          'From angular momentum conservation:\nq · v_p = Q · v_a  ⇒  v_p / v_a = (1 + e) / (1 − e)\n\nFor e = 0.60:\n(1 + 0.60) / (1 − 0.60) = 1.60 / 0.40 = 4.0× faster!',
        question: {
          prompt: 'For an eccentric orbit with e = 0.60, how many times faster does the planet travel at perihelion than at aphelion?',
          numericTarget: { unit: '×', expectedValue: 4, tolerancePercent: 2 },
          consequenceFeedback: {
            too_low: 'Compute (1 + e) / (1 − e) = (1 + 0.60) / (1 − 0.60) = 1.60 / 0.40.',
            too_high: 'Divide 1.60 by 0.40 — it simplifies cleanly to a single whole number!',
            correct: '4.0× faster at perihelion! That angular-momentum whip is Kepler’s Second Law expressed in velocity.',
          },
        },
      },
    },
  },
  {
    id: '9.2',
    caseNumber: 9,
    caseTitle: CASE_META[9].title,
    constellationName: 'Draco',
    featuredStar: 'Eltanin',
    viewingSeason: 'Summer & autumn evenings',
    viewingGear: 'Naked eye',
    skyTip:
      'Find the diamond-shaped head of Draco high overhead in summer — orange giant Eltanin is its brightest star. Observing Eltanin’s tiny annual shift led James Bradley to discover the aberration of starlight in 1728, proving Earth truly orbits the Sun!',
    title: 'The Harmonic Law (P² = a³)',
    coordinates: { x: 68, y: 100 },
    prerequisites: ['9.1'],
    xpReward: 55,
    simulator: 'kepler_orbits',
    simulatorDefaults: { semiMajorAxis: 1.0, eccentricity: 0.05, starMass: 1.0 },
    lockedParams: ['eccentricity', 'starMass'],
    deepSetup: {
      defaults: { semiMajorAxis: 4.0, eccentricity: 0.1, starMass: 1.0 },
      locked: ['semiMajorAxis', 'eccentricity'],
    },
    content: {
      intuition: {
        briefing:
          'Farther planets don’t just have longer tracks to travel — weaker gravity makes them move slower too! That double penalty creates Kepler’s Third Law: P² = a³ (for a 1 M☉ star). Slide Semi-Major Axis (a) outward until the Period badge hits exactly 8.00 years.',
        missionGoal: 'Dial Semi-Major Axis (a) around a 1.0 M☉ star until the orbital period reaches 8.0 years, then lock it in.',
        formulaReveal:
          'Kepler’s Third Law (Harmonic Law):\nP² = a³  ⇒  P = a^(3/2)\n\nWhen a = 4.0 AU:\na³ = 64  ⇒  P = √64 = 8.0 years!',
        question: {
          prompt: 'Lock in the Semi-Major Axis (in AU) around a 1 M☉ star that gives an orbital period of exactly 8.0 years:',
          numericTarget: { unit: 'AU', expectedValue: 4.0, tolerancePercent: 6, simParam: 'semiMajorAxis' },
          consequenceFeedback: {
            too_low: 'Period is still under 8 years! Slide Semi-Major Axis farther out until the Period badge reads ~8.0 yr.',
            too_high: 'Period is over 8 years now — remember 4³ = 64 = 8², so pull Semi-Major Axis back toward 4.0 AU.',
            correct: '4.00 AU! Notice eccentricity doesn’t even affect orbital period — only semi-major axis a and star mass M set the clock.',
          },
        },
      },
      deep_dive: {
        briefing:
          'Newton generalized Kepler’s Third Law to include gravity’s driver — mass: P² = a³ / M (in years, AU, and solar masses). That lets astronomers weigh any star simply by timing a planet’s orbit!',
        missionGoal: 'Find a star’s mass (in M☉) if a planet orbiting at a = 4.0 AU completes one full orbit in P = 4.0 years.',
        formulaReveal:
          'Newton’s generalized Kepler III:\nP² = a³ / M  ⇒  M = a³ / P²\n\nFor a = 4.0 AU, P = 4.0 yr:\nM = 4³ / 4² = 64 / 16 = 4.0 M☉!',
        question: {
          prompt: 'A planet orbits at a = 4.0 AU with period P = 4.0 years. Using M = a³ / P², what is the host star’s mass (in M☉)?',
          numericTarget: { unit: 'M☉', expectedValue: 4, tolerancePercent: 3 },
          consequenceFeedback: {
            too_low: 'Around a 1 M☉ star, a = 4 AU takes 8 years — to complete the orbit in half the time (4 yr), the star must be 4× more massive!',
            too_high: 'Compute a³ / P² = 64 / 16.',
            correct: '4.0 M☉! Timing orbits is the single most accurate way astronomers weigh stars, binary pairs, and even the supermassive black hole at our Galaxy’s core.',
          },
        },
      },
    },
  },
  {
    id: '9.3',
    caseNumber: 9,
    caseTitle: CASE_META[9].title,
    constellationName: 'Draco',
    featuredStar: 'Rastaban',
    viewingSeason: 'Summer & autumn evenings',
    viewingGear: 'Binoculars',
    skyTip:
      'Beside Eltanin in Draco’s head gleams yellow supergiant Rastaban — right near the radiant of the October Draconid meteor shower, debris shed by periodic comet 21P/Giacobini-Zinner along its eccentric ellipse!',
    title: 'Comet Plunge & Halley’s Orbit',
    coordinates: { x: 40, y: 100 },
    prerequisites: ['9.2'],
    xpReward: 55,
    simulator: 'kepler_orbits',
    simulatorDefaults: { semiMajorAxis: 17.8, eccentricity: 0.2, starMass: 1.0 },
    lockedParams: ['semiMajorAxis', 'starMass'],
    content: {
      intuition: {
        briefing:
          'Halley’s Comet has a huge semi-major axis (a = 17.8 AU) — spending almost its entire 75-year orbit frozen in the outer solar system! Drag Eccentricity all the way up past 0.90 until its closest approach (q) plunges inside Earth’s 1 AU orbit and watch twin solar-wind tails ignite!',
        missionGoal: 'Stretch Halley’s eccentricity above 0.90 so perihelion plunges inside ~1 AU (near Halley’s real e = 0.967), then lock it in.',
        formulaReveal:
          'Comet Perihelion & Aphelion:\nq = a(1 − e),   Q = a(1 + e)\n\nFor Halley’s Comet (a = 17.8 AU, e = 0.967):\nq ≈ 0.59 AU (inside Venus’s orbit!) · Q ≈ 35.0 AU (past Neptune!)',
        question: {
          prompt: 'Lock in a comet-like Eccentricity (around 0.94–0.97) that sends this 17.8 AU orbit diving into the inner solar system with blazing tails:',
          numericTarget: { unit: '', expectedValue: 0.94, tolerancePercent: 6, simParam: 'eccentricity' },
          consequenceFeedback: {
            too_low: 'Still far outside Earth’s orbit! Push Eccentricity above 0.90 so q drops near 1 AU and sunlight vaporizes the icy coma.',
            too_high: 'Right on the edge of escape! Keep e in the bound Halley-comet range (0.90–0.97).',
            correct: 'Comet plunge unlocked! Notice its blue ion tail always points straight AWAY from the Sun — blown outward by the solar wind, even as the comet flies away!',
          },
        },
      },
      deep_dive: {
        briefing:
          'Halley’s Comet orbits our 1 M☉ Sun with semi-major axis a = 17.8 AU and extreme eccentricity e = 0.967. Even with that wildly stretched ellipse, Kepler’s Third Law still predicts its exact return period.',
        missionGoal: 'Calculate Halley’s Comet’s orbital period (in years) from a = 17.8 AU using P = √(a³).',
        formulaReveal:
          'Kepler’s Third Law (independent of eccentricity!):\nP = √(a³) = a^(3/2)\n\nFor Halley (a = 17.8 AU):\n17.8³ ≈ 5,639.8  ⇒  P = √5,639.8 ≈ 75.1 years!',
        question: {
          prompt: 'Halley’s Comet has semi-major axis a = 17.8 AU around the Sun (1 M☉). What is its orbital period (in years)?',
          numericTarget: { unit: 'yr', expectedValue: 75.1, tolerancePercent: 3 },
          consequenceFeedback: {
            too_low: 'Cube 17.8 first (17.8 × 17.8 × 17.8 ≈ 5,640), then take the square root.',
            too_high: 'Remember to take the SQUARE ROOT of 17.8³ (~5,640) — Halley returns roughly once per human lifetime (~75 years).',
            correct: '75.1 years! Edmond Halley used Newton’s laws in 1705 to predict its 1758 return — and it will blaze back through our skies again in 2061!',
          },
        },
      },
    },
  },
];

export function getNode(id: string): InvestigationNode | undefined {
  return CURRICULUM.find((n) => n.id === id);
}

export function getContent(node: InvestigationNode, mode: MathMode): ModeContent {
  return mode === 'class' ? CLASS_CONTENT[node.id] : node.content[mode];
}

/** Worked example, hints and practice; only the Class level has them. */
export function getClassTools(node: InvestigationNode, mode: MathMode): ClassContent | null {
  return mode === 'class' ? CLASS_CONTENT[node.id] : null;
}

export function getSetup(node: InvestigationNode, mode: MathMode): { defaults: Record<string, number>; locked: string[] } {
  const own = mode === 'class' ? CLASS_CONTENT[node.id].setup : mode === 'deep_dive' ? node.deepSetup : undefined;
  return own ?? { defaults: node.simulatorDefaults, locked: node.lockedParams ?? [] };
}

/** Next unsolved investigation, looking forward from `afterId` first, then wrapping to the start. */
export function nextInvestigation(completed: string[], afterId?: string): InvestigationNode | undefined {
  const from = CURRICULUM.findIndex((n) => n.id === afterId) + 1;
  const order = [...CURRICULUM.slice(from), ...CURRICULUM.slice(0, from)];
  return order.find((n) => n.id !== afterId && !completed.includes(n.id));
}

/* -------------------------------------------------------------------------- */
/* Review bank — powers Streak Repair and Daily Sky                           */
/* -------------------------------------------------------------------------- */

export interface ReviewQuestion {
  id: string;
  nodeId: string; // concept the question reinforces
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
  /** Daily Sky questions are tied to things you can actually see tonight. */
  sky?: boolean;
}

/** Keep a question's options about the same length, so the longest one isn't a clue. */
export const REVIEW_BANK: ReviewQuestion[] = [
  {
    id: 'r-1.1-a',
    nodeId: '1.1',
    prompt: 'A planet launched slower than circular speed will…',
    options: ['Escape the star and never return', 'Fall into an ellipse closer to the star', 'Stop moving and stay perfectly still', 'Settle into a bigger, slower circle'],
    correct: 1,
    explanation: 'Too little sideways speed means gravity bends the path more sharply — the orbit becomes an ellipse whose closest point is nearer the star.',
  },
  {
    id: 'r-1.1-b',
    nodeId: '1.1',
    prompt: 'Circular orbital speed v = √(GM/r). Moving the planet farther out makes the required speed…',
    options: ['Larger', 'Smaller', 'Unchanged', 'Zero'],
    correct: 1,
    explanation: 'r is in the denominator: farther planets move slower. Neptune crawls along at 5.4 km/s vs Earth’s 29.8 km/s.',
  },
  {
    id: 'r-1.2-a',
    nodeId: '1.2',
    prompt: 'Escape speed is how many times the circular speed at the same distance?',
    options: ['2 times', '√2 ≈ 1.41×', '½ ≈ 0.50×', '4 times'],
    correct: 1,
    explanation: 'v_esc = √(2GM/r) = √2 · √(GM/r) = √2 · v_circ.',
  },
  {
    id: 'r-1.2-b',
    nodeId: '1.2',
    prompt: 'A spacecraft has orbital energy ε > 0. Its path around the Sun is…',
    options: ['A perfect circle', 'A long, thin ellipse', 'An escaping hyperbola', 'A slow inward spiral'],
    correct: 2,
    explanation: 'Positive energy means it is unbound: it follows a hyperbola and never returns (like Voyager 1).',
  },
  {
    id: 'r-2.1-a',
    nodeId: '2.1',
    prompt: 'A star appears distinctly blue. Compared with the Sun, its surface is…',
    options: ['Cooler', 'Hotter', 'The same temperature', 'Made of different light'],
    correct: 1,
    explanation: 'Wien’s law: hotter → shorter peak wavelength → bluer colour.',
  },
  {
    id: 'r-2.1-b',
    nodeId: '2.1',
    prompt: 'If a star’s temperature doubles, its peak wavelength…',
    options: ['Doubles', 'Halves', 'Stays the same', 'Quadruples'],
    correct: 1,
    explanation: 'λ_peak = b / T — inversely proportional, so doubling T halves λ_peak.',
  },
  {
    id: 'r-2.2-a',
    nodeId: '2.2',
    prompt: 'Which star type shows the strongest helium absorption lines?',
    options: ['M-type', 'G-type', 'B-type', 'K-type'],
    correct: 2,
    explanation: 'Helium needs ~20,000 K to be excited — only O and B stars are hot enough.',
  },
  {
    id: 'r-2.2-b',
    nodeId: '2.2',
    prompt: 'Why do G-type stars like the Sun show weak hydrogen lines even though they are mostly hydrogen?',
    options: ['Their surface layers contain almost no hydrogen', 'Few of their hydrogen atoms are in the n = 2 level', 'Their hydrogen absorbs only X-rays, not visible light', 'Their calcium blocks the light that hydrogen absorbs'],
    correct: 1,
    explanation: 'Balmer lines need electrons in level 2. At 5,800 K very few atoms are excited that high.',
  },
  {
    id: 'r-3.1-a',
    nodeId: '3.1',
    prompt: 'A planet with radius 1/10 of its star produces a transit dip of…',
    options: ['10%', '1%', '0.1%', '0.01%'],
    correct: 1,
    explanation: 'Depth = (Rp/R★)² = (0.1)² = 0.01 = 1%.',
  },
  {
    id: 'r-3.1-b',
    nodeId: '3.1',
    prompt: 'Why do some planets never transit from our point of view?',
    options: ['They are too small to block any light', 'Their tilted orbits miss the star’s face', 'They orbit too slowly to pass in front', 'They let their star’s light pass through'],
    correct: 1,
    explanation: 'Only orbits seen nearly edge-on (inclination ≈ 90°) carry the planet across the stellar disk.',
  },
  {
    id: 'r-3.2-a',
    nodeId: '3.2',
    prompt: 'Two transits of the same planet are 10 days apart. The orbital period is…',
    options: ['5 days', '10 days', '20 days', 'Impossible to tell'],
    correct: 1,
    explanation: 'Transits happen once per orbit, so the spacing between dips is the period.',
  },
  {
    id: 'r-3.2-b',
    nodeId: '3.2',
    prompt: 'Kepler’s third law for a Sun-mass star says P² = a³. A planet at 4 AU has a period of…',
    options: ['4 years', '8 years', '16 years', '64 years'],
    correct: 1,
    explanation: 'P = √(4³) = √64 = 8 years.',
  },
  {
    id: 'r-4.1-a',
    nodeId: '4.1',
    prompt: 'On the H-R diagram, a star that is cool but very bright must be…',
    options: ['Very close', 'Very large', 'Very young', 'A white dwarf'],
    correct: 1,
    explanation: 'Each patch of a cool surface gives off little light, so the star needs a huge surface to be bright. Those stars are red giants and supergiants.',
  },
  {
    id: 'r-4.1-b',
    nodeId: '4.1',
    prompt: 'Two stars have the same temperature, but one has 3 times the radius. How much brighter is it really?',
    options: ['3 times', '6 times', '9 times', '81 times'],
    correct: 2,
    explanation: 'At the same temperature, luminosity depends on surface area, which grows as radius squared: 3² = 9.',
  },
  {
    id: 'r-4.2-a',
    nodeId: '4.2',
    prompt: 'Which star stays on the main sequence longest?',
    options: ['A blue O star', 'A white A star', 'The Sun', 'A red dwarf'],
    correct: 3,
    explanation: 'Red dwarfs have the least fuel, but they burn it so slowly that they last far longer than the universe’s current age.',
  },
  {
    id: 'r-4.2-b',
    nodeId: '4.2',
    prompt: 'What is a main-sequence star doing in its core?',
    options: ['Fusing hydrogen into helium', 'Fusing helium into iron', 'Cooling down without fusion', 'Burning oxygen like a fire'],
    correct: 0,
    explanation: 'Turning hydrogen into helium powers a star for about 90% of its life.',
  },
  {
    id: 'r-4.3-a',
    nodeId: '4.3',
    prompt: 'What will be left of the Sun at the end of its life?',
    options: ['A black hole', 'A neutron star', 'A white dwarf', 'Nothing at all'],
    correct: 2,
    explanation: 'The Sun is too light to explode as a supernova. It will become a red giant, shed its outer layers and leave a white dwarf.',
  },
  {
    id: 'r-4.3-b',
    nodeId: '4.3',
    prompt: 'Why does a massive star’s core collapse once it’s made of iron?',
    options: ['Iron’s magnetism pulls it inward', 'Fusing iron doesn’t release energy', 'Iron is too cold to hold up the star', 'Iron melts and flows to the center'],
    correct: 1,
    explanation: 'Fusion up to iron releases energy that holds the star up. Fusing iron uses energy instead, so gravity wins.',
  },
  // Daily Sky — real phenomena you can see
  {
    id: 's-aldebaran',
    nodeId: '4.1',
    sky: true,
    prompt: 'Aldebaran, the orange eye of Taurus, is cooler than the Sun but about 400 times as luminous. It must be…',
    options: ['A giant star', 'A white dwarf', 'A planet', 'A main-sequence star'],
    correct: 0,
    explanation: 'It’s about 44 times as wide as the Sun. All that surface makes up for the lower temperature.',
  },
  {
    id: 's-pleiades',
    nodeId: '4.2',
    sky: true,
    prompt: 'The Pleiades cluster still has many hot blue stars. What does that tell you?',
    options: ['The cluster is young', 'The cluster is very old', 'It’s about to collapse', 'It’s moving toward us'],
    correct: 0,
    explanation: 'Hot blue stars live only a short time, so a cluster that still has them can’t be old. The Pleiades are about 100 million years old.',
  },
  {
    id: 's-crab',
    nodeId: '4.3',
    sky: true,
    prompt: 'In 1054, people saw a “new star” in Taurus bright enough to see by day. The Crab Nebula is there now. What did they see?',
    options: ['A comet', 'A star being born', 'A supernova', 'A planet'],
    correct: 2,
    explanation: 'A massive star exploded. Its gas is still spreading out, and a neutron star is left at the center.',
  },
  {
    id: 's-vega',
    nodeId: '2.2',
    sky: true,
    prompt: 'Vega, overhead on summer nights, looks blue-white. Its spectrum is dominated by…',
    options: ['Strong sodium D lines', 'Deep hydrogen Balmer lines', 'Broad bands from molecules', 'A smooth rainbow with no lines'],
    correct: 1,
    explanation: 'Vega is an A0 star at ~9,600 K — the textbook example of maximum Balmer absorption.',
  },
  {
    id: 's-betelgeuse',
    nodeId: '2.1',
    sky: true,
    prompt: 'Tonight, compare Betelgeuse (orange-red) and Rigel (blue-white) in Orion. Which is hotter?',
    options: ['Betelgeuse', 'Rigel', 'Equal', 'Colour doesn’t indicate temperature'],
    correct: 1,
    explanation: 'Rigel ≈ 12,000 K vs Betelgeuse ≈ 3,500 K. Colour is a thermometer.',
  },
  {
    id: 's-iss',
    nodeId: '1.1',
    sky: true,
    prompt: 'The ISS crosses your sky in ~5 minutes at ~7.7 km/s. Why doesn’t it fall to Earth?',
    options: ['There is no gravity that far above the ground', 'It falls, but its sideways speed keeps missing Earth', 'Its engines fire all the time to hold it up', 'Earth’s magnetic field pushes up on its metal body'],
    correct: 1,
    explanation: 'Gravity at the ISS is ~90% of surface gravity — it is in perpetual free-fall around Earth at circular speed.',
  },
  {
    id: 's-voyager',
    nodeId: '1.2',
    sky: true,
    prompt: 'Voyager 1 is now leaving the solar system forever. Its orbital energy relative to the Sun is…',
    options: ['Negative', 'Zero', 'Positive', 'Undefined'],
    correct: 2,
    explanation: 'It exceeds the Sun’s escape speed, so ε > 0 and it follows a hyperbolic path.',
  },
  {
    id: 's-albireo',
    nodeId: '2.1',
    sky: true,
    prompt: 'Albireo in Cygnus splits into a gold star and a blue star. The blue companion is…',
    options: ['Cooler than the gold one', 'Hotter than the gold one', 'Closer to us', 'A planet'],
    correct: 1,
    explanation: 'The blue component is a B-type star (~13,000 K); the gold one is a K giant (~4,300 K).',
  },
  {
    id: 's-venus-transit',
    nodeId: '3.1',
    sky: true,
    prompt: 'In 2012 Venus crossed the Sun’s face as a tiny black dot. This was a real-life…',
    options: ['Eclipse of the Moon', 'Planetary transit', 'Supernova', 'Meteor shower'],
    correct: 1,
    explanation: 'Exactly the geometry Kepler and TESS use on other stars — the next Venus transit is in 2117.',
  },
  {
    id: 's-kepler-field',
    nodeId: '3.2',
    sky: true,
    prompt: 'Kepler stared at Cygnus & Lyra for years. Why does a long stare help find planets?',
    options: ['Planets glow brighter the longer you watch', 'Repeating dips reveal the orbital period', 'Nearby stars slowly drift out of the way', 'The telescope needs years to cool down'],
    correct: 1,
    explanation: 'A single dip could be anything; three evenly spaced dips confirm a planet and give its period.',
  },
  {
    id: 's-sirius',
    nodeId: '2.2',
    sky: true,
    prompt: 'Sirius, the brightest night-time star, often twinkles in many colours near the horizon. Its true colour comes from a temperature of ~9,900 K, so it is…',
    options: ['Deep red', 'Orange-red', 'Blue-white', 'Yellow-green'],
    correct: 2,
    explanation: 'The rainbow flashes are atmospheric turbulence; Sirius itself is an A1 blue-white star.',
  },
  {
    id: 's-jupiter-moons',
    nodeId: '1.1',
    sky: true,
    prompt: 'Through binoculars, Io laps Jupiter in 1.8 days while Callisto takes 16.7 days. Callisto is slower because it is…',
    options: ['Smaller than Io', 'Farther from Jupiter', 'Made mostly of ice', 'Orbiting backwards'],
    correct: 1,
    explanation: 'Farther orbits have lower circular speed and a much longer path — P² ∝ a³.',
  },
  // Case 5: Doppler Shift & Expanding Universe
  {
    id: 'r-5.1-a',
    nodeId: '5.1',
    prompt: 'If a star’s Hydrogen-alpha line is measured at 650 nm instead of its 656.3 nm lab wavelength, the star is…',
    options: ['Moving toward us (blueshifted)', 'Moving away from us (redshifted)', 'Completely stationary', 'Cooling rapidly'],
    correct: 0,
    explanation: 'A shorter observed wavelength means the light waves are compressed — the source is approaching (blueshift).',
  },
  {
    id: 'r-5.1-b',
    nodeId: '5.1',
    prompt: 'Doubling a receding galaxy’s radial speed (for v ≪ c) makes its wavelength shift Δλ…',
    options: ['Half as large', 'Unchanged', 'Twice as large', 'Four times as large'],
    correct: 2,
    explanation: 'In the Doppler formula Δλ / λ₀ = v / c, wavelength shift scales directly with radial speed.',
  },
  {
    id: 'r-5.2-a',
    nodeId: '5.2',
    prompt: 'According to Hubble’s law (v = H₀·d), a galaxy three times farther away recedes…',
    options: ['Three times slower', 'At the same speed', 'Three times faster', 'Nine times faster'],
    correct: 2,
    explanation: 'Recession velocity is directly proportional to distance — every megaparsec of space stretches at the same rate H₀.',
  },
  {
    id: 'r-5.2-b',
    nodeId: '5.2',
    prompt: 'With H₀ = 70 km/s/Mpc, a galaxy receding at 7,000 km/s is roughly how far away?',
    options: ['10 Mpc', '100 Mpc', '490 Mpc', '700 Mpc'],
    correct: 1,
    explanation: 'd = v / H₀ = 7,000 / 70 = 100 Mpc (about 326 million light-years).',
  },
  {
    id: 's-andromeda',
    nodeId: '5.1',
    sky: true,
    prompt: 'Tonight’s Sky: Unlike most distant galaxies, our neighbor Andromeda (M31) shows a slight blueshift. Why?',
    options: ['Gravity is pulling Andromeda and the Milky Way together', 'Space is shrinking in every direction around our galaxy', 'Andromeda has no hydrogen, so its light looks bluer', 'Andromeda’s stars are all much hotter than the Sun'],
    correct: 0,
    explanation: 'At just 2.5 million light-years away, mutual gravity overcomes cosmic expansion — Andromeda approaches at ~110 km/s.',
  },
  {
    id: 's-virgo-cluster',
    nodeId: '5.2',
    sky: true,
    prompt: 'Tonight’s Sky: Spectra of galaxies in the Virgo Cluster show consistent redshifts (~1,200 km/s). What does that reveal?',
    options: ['The cluster’s galaxies all rotate backward', 'Cosmic expansion is carrying the cluster away', 'The cluster is falling toward the Milky Way', 'The cluster’s stars are nearly all red dwarfs'],
    correct: 1,
    explanation: 'Beyond our Local Group, Hubble expansion dominates — every distant galaxy cluster recedes with redshift proportional to distance.',
  },
  // Case 6: Seasons, Moon Phases & Eclipses
  {
    id: 'r-6.1-a',
    nodeId: '6.1',
    prompt: 'What actually causes Earth’s seasons?',
    options: ['The 23.5° tilt of Earth’s axis', 'Earth’s changing distance from the Sun', 'The Moon blocking sunlight in winter', 'The Sun growing brighter every summer'],
    correct: 0,
    explanation: 'Earth is actually closest to the Sun in January — seasons are driven by our fixed 23.5° axial tilt.',
  },
  {
    id: 'r-6.1-b',
    nodeId: '6.1',
    prompt: 'If Earth had zero axial tilt (0°), how would daylight length change over the year?',
    options: ['Every day would have about 12 hours of daylight', 'Winter days would be half as long as they are now', 'The Sun would never rise at the equator', 'Summer daylight would last for nine months'],
    correct: 0,
    explanation: 'With 0° tilt, solar declination stays at 0° year-round, keeping noon altitude and ~12-hour days constant.',
  },
  {
    id: 'r-6.2-a',
    nodeId: '6.2',
    prompt: 'What causes the Moon’s phases over a month?',
    options: ['Earth’s shadow falling across part of the Moon', 'Our changing view of the Moon’s sunlit half', 'Clouds drifting across the Moon’s surface', 'The Moon’s far side slowly turning to face us'],
    correct: 1,
    explanation: 'Half the Moon is always sunlit; phases are simply how much of that bright hemisphere faces Earth.',
  },
  {
    id: 'r-6.2-b',
    nodeId: '6.2',
    prompt: 'About how many days after New Moon does a Full Moon occur?',
    options: ['~7.4 days', '~14.8 days', '~27.3 days', '~29.5 days'],
    correct: 1,
    explanation: 'Full Moon sits halfway (180°) through the 29.53-day synodic cycle — about 14.8 days after New Moon.',
  },
  {
    id: 'r-6.3-a',
    nodeId: '6.3',
    prompt: 'During which Moon phase can a Total Solar Eclipse occur?',
    options: ['Full Moon', 'First Quarter', 'New Moon', 'Last Quarter'],
    correct: 2,
    explanation: 'The Moon must pass directly between Earth and the Sun — which only happens at New Moon near an orbital node.',
  },
  {
    id: 'r-6.3-b',
    nodeId: '6.3',
    prompt: 'Why does the Moon glow copper-red during a Total Lunar Eclipse instead of vanishing completely?',
    options: ['Its rocks glow from the heat of lava below', 'Earth’s air bends red light into the shadow', 'Light from red stars takes over from sunlight', 'Mars reflects red sunlight onto its surface'],
    correct: 1,
    explanation: 'Earth’s atmosphere scatters blue light and refracts long-wavelength red sunlight right onto the eclipsed Moon.',
  },
  {
    id: 's-big-dipper',
    nodeId: '6.1',
    sky: true,
    prompt: 'Tonight’s Sky: Two stars on the outer bowl of the Big Dipper point straight to Polaris. Why does Polaris barely move all night?',
    options: ['It sits almost directly above Earth’s North Pole', 'It is the closest star to Earth after the Sun', 'It orbits Earth once every 24 hours', 'It is really a planet that has stopped moving'],
    correct: 0,
    explanation: 'Earth’s rotation axis currently points within 1° of Polaris, making the whole northern sky appear to wheel around it.',
  },
  {
    id: 's-lunar-eclipse',
    nodeId: '6.3',
    sky: true,
    prompt: 'Tonight’s Sky: A Total Lunar Eclipse is visible from the entire night side of Earth, while a Total Solar Eclipse covers only a narrow track. Why?',
    options: ['Earth’s shadow is much wider than the Moon’s', 'Lunar eclipses happen closer to the Sun', 'The Sun looks smaller during lunar eclipses', 'Solar eclipses last only a few seconds'],
    correct: 0,
    explanation: 'Earth is nearly 4× wider than the Moon, casting a huge shadow that engulfs the whole Moon for over an hour.',
  },
  {
    id: 'r-7.1-a',
    nodeId: '7.1',
    sky: true,
    prompt: 'Around a dim red dwarf star (0.04 L☉), where does the liquid-water Habitable Zone sit compared with our Sun?',
    options: ['Much closer (~0.2 AU), because r_HZ scales with √L', 'Much farther out (~5 AU)', 'At 1 AU around every star regardless of brightness', 'Red dwarfs cannot have habitable zones'],
    correct: 0,
    explanation: 'Stellar flux falls as L/a², so Earth-like warmth occurs at a = √L = √0.04 = 0.20 AU.',
  },
  {
    id: 'r-7.1-b',
    nodeId: '7.1',
    prompt: 'A star is 9× as luminous as the Sun. At roughly what orbital distance would an Earth-like planet receive the same sunlight as Earth?',
    options: ['3 AU', '9 AU', '1 AU', '81 AU'],
    correct: 0,
    explanation: 'Using r_HZ = √(L/L☉) = √9 = 3 AU — three times farther out keeps flux at 9 / 3² = 1 S⊕.',
  },
  {
    id: 'r-7.2-a',
    nodeId: '7.2',
    sky: true,
    prompt: 'Why does fresh white snow and ice covering a planet accelerate global cooling (ice-albedo feedback)?',
    options: ['They reflect more sunlight back to space', 'They pull the planet farther from its star', 'They absorb more infrared light than oceans do', 'They make the planet spin faster on its axis'],
    correct: 0,
    explanation: 'Absorbed starlight scales with (1 − A), so brighter, icier surfaces reflect away energy and cool the world further.',
  },
  {
    id: 'r-7.2-b',
    nodeId: '7.2',
    prompt: 'Earth’s airless equilibrium temperature is ~255 K (−18°C), yet its real average surface is ~288 K (+15°C). What supplies the extra +33 K?',
    options: ['Greenhouse gases trapping outgoing infrared', 'Heat radiating down from the sunlit Moon', 'Friction from tides raised by Jupiter', 'Earth’s magnetic field trapping sunlight'],
    correct: 0,
    explanation: 'Water vapor and CO₂ let visible sunlight in while slowing outgoing thermal infrared light, warming Earth’s surface by ~33 K.',
  },
  {
    id: 'r-7.3-a',
    nodeId: '7.3',
    sky: true,
    prompt: 'Tonight’s Sky: Why does the tiny Moon raise stronger ocean tides on Earth than the vastly more massive Sun?',
    options: ['Tides weaken as 1/d³, and the Moon is far closer', 'The Moon’s mass is greater than the Sun’s mass', 'Sunlight pushes back against the Sun’s own gravity', 'The Moon’s gravity is the only gravity water can feel'],
    correct: 0,
    explanation: 'Because tides obey an inverse-cube law (M/d³), the Moon’s proximity overwhelms the Sun’s mass by more than 2 to 1.',
  },
  {
    id: 'r-7.3-b',
    nodeId: '7.3',
    prompt: 'What happens to a rocky moon that spirals inside its planet’s Roche Limit (~2.88 R⊕)?',
    options: ['Tidal gravity tears it apart into a ring', 'It freezes solid and turns into a comet', 'It bounces back to twice its distance', 'Its orbital speed drops all the way to zero'],
    correct: 0,
    explanation: 'Inside the Roche limit, the planet’s tidal pull across the moon exceeds the moon’s own self-gravity, shredding it into rings.',
  },
  {
    id: 'r-8.1-a',
    nodeId: '8.1',
    sky: true,
    prompt: 'Why do professional observatories build 8-to-30 meter mirrors instead of simply putting stronger eyepieces on small telescopes?',
    options: ['Large mirrors gather more light and blur it less', 'Large mirrors slow light down so cameras can focus', 'Small mirrors can’t reflect any of the red light', 'Strong eyepieces work only in the vacuum of space'],
    correct: 0,
    explanation: 'Collecting area scales with D² to reveal fainter galaxies, while a wider aperture reduces wave diffraction so magnified images stay sharp.',
  },
  {
    id: 'r-8.1-b',
    nodeId: '8.1',
    prompt: 'A 10 m telescope mirror has how many times the light-gathering area of a 2 m telescope mirror?',
    options: ['25×', '5×', '10×', '100×'],
    correct: 0,
    explanation: 'Collecting area scales with diameter squared: (10 / 2)² = 5² = 25× more starlight.',
  },
  {
    id: 'r-8.2-a',
    nodeId: '8.2',
    sky: true,
    prompt: 'Tonight’s Sky: Why did launching the 2.4 m Hubble Space Telescope into orbit give sharper photos than much larger ground telescopes of its era?',
    options: ['It is above the air that blurs images from the ground', 'It is much closer to the galaxies it photographs', 'It is in weaker gravity, which bends starlight less', 'It has a space mirror, which causes no diffraction at all'],
    correct: 0,
    explanation: 'Earth’s churning air smears ground images to ~1" seeing blur; orbiting above the atmosphere lets Hubble hit its diffraction limit.',
  },
  {
    id: 'r-8.2-b',
    nodeId: '8.2',
    prompt: 'According to the Rayleigh criterion (θ = 1.22 λ / D), how does switching from visible light (500 nm) to infrared (2,000 nm) affect angular resolution on the same mirror?',
    options: ['Resolution becomes 4× blurrier', 'Resolution becomes 4× sharper', 'Resolution doesn’t change at all', 'Resolution becomes 16× sharper'],
    correct: 0,
    explanation: 'Diffraction angle θ is directly proportional to wavelength λ, so 4× longer waves widen the Airy disk by 4×.',
  },
  {
    id: 'r-9.1-a',
    nodeId: '9.1',
    sky: true,
    prompt: 'According to Kepler’s Second Law (equal areas in equal times), where in an elliptical orbit does a planet or comet move fastest?',
    options: ['At perihelion (closest to the star)', 'At aphelion (farthest from the star)', 'Halfway between perihelion and aphelion', 'Its orbital speed never changes'],
    correct: 0,
    explanation: 'Closer to the star the radius vector is shorter, so the body must sweep a faster arc at perihelion to cover the same area per unit time.',
  },
  {
    id: 'r-9.1-b',
    nodeId: '9.1',
    prompt: 'An asteroid has semi-major axis a = 4.0 AU and eccentricity e = 0.50. What is its perihelion distance q = a(1 − e)?',
    options: ['2.0 AU', '6.0 AU', '4.0 AU', '1.0 AU'],
    correct: 0,
    explanation: 'Closest approach is q = a(1 − e) = 4.0 × (1 − 0.50) = 2.0 AU (while aphelion is Q = 4.0 × 1.50 = 6.0 AU).',
  },
  {
    id: 'r-9.2-a',
    nodeId: '9.2',
    sky: true,
    prompt: 'A planet orbits a 1 M☉ star at semi-major axis a = 4 AU. Using Kepler’s Third Law (P² = a³), what is its orbital period?',
    options: ['8 years', '4 years', '16 years', '64 years'],
    correct: 0,
    explanation: 'P = √(a³) = √(4³) = √64 = 8 years.',
  },
  {
    id: 'r-9.2-b',
    nodeId: '9.2',
    prompt: 'How does Newton’s generalized Kepler’s Third Law (P² = a³ / M) change a planet’s orbital period if the host star’s mass M quadruples at the same distance a?',
    options: ['The orbital period is cut in half', 'The orbital period doubles', 'The orbital period drops to one-fourth', 'The orbital period stays the same'],
    correct: 0,
    explanation: 'Since P = √(a³ / M), multiplying M by 4 divides P by √4 = 2.',
  },
  {
    id: 'r-9.3-a',
    nodeId: '9.3',
    sky: true,
    prompt: 'Tonight’s Sky: Which direction does a comet’s glowing blue ion tail always point as it loops around the Sun?',
    options: ['Directly away from the Sun, pushed outward by the solar wind', 'Straight behind the comet’s direction of motion like smoke from a train', 'Directly toward the Sun due to gravity', 'Northward toward Polaris'],
    correct: 0,
    explanation: 'Solar wind particles and radiation pressure blow comet tails away from the Sun — so a receding comet actually flies tail-first!',
  },
  {
    id: 'r-9.3-b',
    nodeId: '9.3',
    prompt: 'Halley’s Comet orbits with a = 17.8 AU and extreme eccentricity e = 0.967. Where does it spend the vast majority of its 75-year orbit?',
    options: ['Moving slowly, far out near aphelion', 'Racing tightly around the inner planets', 'Crossing back and forth over Earth’s orbit', 'Hovering at the empty focus of its orbit'],
    correct: 0,
    explanation: 'By Kepler’s Second Law, Halley crawls at under 1 km/s near aphelion (35 AU) and whips past the Sun at ~55 km/s in just a few months.',
  },
];

export interface ChartStar {
  name: string;
  x: number;
  y: number;
  mag: number;
  spectral: string;
  note: string;
}

export const STAR_CHART: Record<
  'Lyra' | 'Orion' | 'Cygnus' | 'Taurus' | 'Virgo' | 'Ursa Major' | 'Cassiopeia' | 'Perseus' | 'Draco',
  { season: string; summary: string; stars: ChartStar[]; lines: Array<[number, number]> }
> = {
  Lyra: {
    season: 'Best seen June – October',
    summary: 'Compact harp constellation anchored by brilliant blue-white Vega and home to the Ring Nebula (M57).',
    stars: [
      { name: 'Vega', x: 50, y: 12, mag: 0, spectral: 'A0V · ~9,600 K', note: '5th-brightest star in the sky; textbook strong hydrogen Balmer lines.' },
      { name: 'ε Lyr', x: 68, y: 18, mag: 4.7, spectral: 'A4V / F1V', note: 'The famous “Double-Double” — binoculars split it into two, a telescope into four.' },
      { name: 'ζ Lyr', x: 44, y: 36, mag: 4.3, spectral: 'Am · ~8,000 K', note: 'Wide binary star easy to split in small binoculars.' },
      { name: 'δ Lyr', x: 64, y: 42, mag: 4.3, spectral: 'M4II · ~3,500 K', note: 'Red giant paired visually with a blue-white companion.' },
      { name: 'Sulafat', x: 58, y: 82, mag: 3.2, spectral: 'B9III · ~10,000 K', note: 'Forms the lower edge of Lyra’s parallelogram beside the Ring Nebula.' },
      { name: 'Sheliak', x: 38, y: 76, mag: 3.5, spectral: 'B7V eclipsing', note: 'Eclipsing binary whose stars distort each other into egg shapes!' },
    ],
    lines: [
      [0, 1],
      [0, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 2],
    ],
  },
  Orion: {
    season: 'Best seen November – March',
    summary: 'The winter sky’s showcase of stellar temperatures — from cool red Betelgeuse to blazing blue Rigel.',
    stars: [
      { name: 'Meissa', x: 50, y: 8, mag: 3.4, spectral: 'O8III · ~35,000 K', note: 'Scorching O-type giant marking Orion’s head, ionizing a huge ring of gas.' },
      { name: 'Betelgeuse', x: 28, y: 22, mag: 0.5, spectral: 'M1-2Ia · ~3,500 K', note: 'Red supergiant wide enough to swallow Mars’s orbit if placed at our Sun.' },
      { name: 'Bellatrix', x: 70, y: 26, mag: 1.6, spectral: 'B2III · ~22,000 K', note: 'Hot blue-white giant showing strong helium absorption lines.' },
      { name: 'Alnitak', x: 41, y: 54, mag: 1.8, spectral: 'O9.5I · ~29,500 K', note: 'Eastern Belt star; sits right beside the Flame and Horsehead Nebulae.' },
      { name: 'Alnilam', x: 50, y: 51, mag: 1.7, spectral: 'B0Ia · ~27,000 K', note: 'Luminous blue supergiant ~2,000 light-years away, center of the Belt.' },
      { name: 'Mintaka', x: 59, y: 48, mag: 2.2, spectral: 'O9.5II · ~29,500 K', note: 'Sits almost squarely on the celestial equator — rises due east, sets due west.' },
      { name: 'Saiph', x: 34, y: 88, mag: 2.1, spectral: 'B0.5Ia · ~26,500 K', note: 'Radiates most of its energy in the ultraviolet, making it look dimmer than Rigel.' },
      { name: 'Rigel', x: 72, y: 84, mag: 0.1, spectral: 'B8Ia · ~12,100 K', note: 'Blue-white supergiant shining ~120,000× brighter than our Sun.' },
    ],
    lines: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 5],
      [3, 4],
      [4, 5],
      [3, 6],
      [5, 7],
    ],
  },
  Cygnus: {
    season: 'Best seen July – November',
    summary: 'Soars along the summer Milky Way — the very patch of sky NASA’s Kepler stared at to discover thousands of exoplanets.',
    stars: [
      { name: 'Deneb', x: 50, y: 10, mag: 1.3, spectral: 'A2Ia · ~8,500 K', note: 'One of the most luminous stars visible to the naked eye (~200,000 L☉).' },
      { name: 'Sadr', x: 50, y: 40, mag: 2.2, spectral: 'F8Ib · ~6,100 K', note: 'Yellow-white supergiant at the heart of the Northern Cross.' },
      { name: 'η Cyg', x: 50, y: 64, mag: 3.9, spectral: 'K0III · ~4,800 K', note: 'Orange giant near the famous X-ray black hole binary Cygnus X-1.' },
      { name: 'Albireo', x: 50, y: 90, mag: 3.1, spectral: 'K3II + B8V', note: 'Showstopper gold-and-sapphire telescopic double illustrating color vs temperature.' },
      { name: 'Aljanah', x: 22, y: 48, mag: 2.5, spectral: 'K0III · ~4,700 K', note: 'Marks Cygnus’s eastern wing, near the Veil Nebula supernova remnant.' },
      { name: 'δ Cyg', x: 78, y: 32, mag: 2.9, spectral: 'B9.5III · ~10,500 K', note: 'Future northern pole star around 11,250 CE due to Earth’s axial precession.' },
      { name: 'ζ Cyg', x: 10, y: 72, mag: 3.2, spectral: 'G8III + WD', note: 'Yellow giant orbited by a faint white dwarf companion.' },
      { name: 'ι Cyg', x: 90, y: 14, mag: 3.8, spectral: 'A5V · ~8,200 K', note: 'Lies right near the boundary of NASA’s original Kepler transit field.' },
    ],
    lines: [
      [0, 1],
      [1, 4],
      [1, 5],
      [1, 2],
      [2, 3],
      [4, 6],
      [5, 7],
    ],
  },
  Taurus: {
    season: 'Best seen November – March',
    summary: 'The Bull shows a star’s whole life: the young Pleiades, the aging giant Aldebaran, and the wreck of an exploded star.',
    stars: [
      { name: 'Aldebaran', x: 46, y: 62, mag: 0.9, spectral: 'K5III · ~3,900 K', note: 'An orange giant about 44 times as wide as the Sun. It marks the Bull’s eye.' },
      { name: 'Elnath', x: 18, y: 18, mag: 1.7, spectral: 'B7III · ~13,600 K', note: 'A hot blue-white giant at the tip of the northern horn.' },
      { name: 'ζ Tau', x: 10, y: 46, mag: 3, spectral: 'B star · ~15,500 K', note: 'The tip of the southern horn. The Crab Nebula, left by a supernova, is close by.' },
      { name: 'Ain', x: 58, y: 46, mag: 3.5, spectral: 'K0III · ~4,900 K', note: 'A giant in the Hyades, the nearest star cluster you can easily see. It has a known planet.' },
      { name: 'γ Tau', x: 66, y: 68, mag: 3.7, spectral: 'G9.5III · ~4,900 K', note: 'A giant at the point of the V-shaped Hyades cluster.' },
      { name: 'λ Tau', x: 84, y: 80, mag: 3.5, spectral: 'B3V eclipsing', note: 'Two stars that take turns blocking each other, so it dims about every 4 days.' },
      { name: 'Alcyone', x: 86, y: 30, mag: 2.9, spectral: 'B7III · ~12,300 K', note: 'The brightest of the Pleiades, a young cluster about 100 million years old.' },
    ],
    lines: [
      [2, 0],
      [1, 3],
      [3, 4],
      [0, 4],
      [4, 5],
    ],
  },
  Virgo: {
    season: 'Best seen April – July',
    summary: 'Spring’s vast zodiac constellation, anchored by blazing Spica and cradling the thousand-galaxy Virgo Cluster.',
    stars: [
      { name: 'Spica', x: 34, y: 84, mag: 1.0, spectral: 'B1V · ~22,400 K', note: 'Close blue-white binary whose orbital Doppler shifts split its spectral lines.' },
      { name: 'Porrima', x: 52, y: 56, mag: 2.7, spectral: 'F0V + F0V', note: 'Twin yellow-white stars orbiting each other every 169 years.' },
      { name: 'Vindemiatrix', x: 40, y: 20, mag: 2.8, spectral: 'G8III · ~5,000 K', note: 'Yellow giant bordering the giant Virgo Galaxy Cluster (including M87).' },
      { name: 'Auva', x: 58, y: 38, mag: 3.4, spectral: 'M3III · ~3,700 K', note: 'Cool red giant lying near the celestial equator.' },
      { name: 'Zavijava', x: 84, y: 40, mag: 3.6, spectral: 'F9V · ~6,100 K', note: 'Sun-like star just slightly hotter and brighter than our Sun.' },
      { name: 'Heze', x: 26, y: 54, mag: 3.4, spectral: 'A3V · ~8,400 K', note: 'Fast-spinning white Main-Sequence star on Virgo’s eastern flank.' },
      { name: 'Syrma', x: 16, y: 70, mag: 4.1, spectral: 'F7IV · ~6,200 K', note: 'Subgiant star just beginning its climb off the Main Sequence.' },
    ],
    lines: [
      [0, 1],
      [1, 3],
      [3, 2],
      [3, 4],
      [1, 5],
      [5, 0],
      [5, 6],
    ],
  },
  'Ursa Major': {
    season: 'Visible year-round (peaks March – June)',
    summary: 'Home to the iconic Big Dipper asterism whose outer bowl stars point straight to Polaris and Earth’s North Celestial Pole.',
    stars: [
      { name: 'Dubhe', x: 84, y: 24, mag: 1.8, spectral: 'K0III · ~4,660 K', note: 'Northern pointer star — draw a line from Merak through Dubhe to find Polaris.' },
      { name: 'Merak', x: 80, y: 54, mag: 2.4, spectral: 'A1V · ~9,400 K', note: 'Southern pointer star of the Dipper’s bowl, surrounded by a dusty debris disk.' },
      { name: 'Phecda', x: 56, y: 58, mag: 2.4, spectral: 'A0V · ~9,350 K', note: 'Fast-spinning white star at the lower-inner corner of the bowl.' },
      { name: 'Megrez', x: 54, y: 36, mag: 3.3, spectral: 'A3V · ~9,480 K', note: 'Faintest of the seven Dipper stars, joining the bowl to the handle.' },
      { name: 'Alioth', x: 38, y: 34, mag: 1.8, spectral: 'A1III · ~9,000 K', note: 'Brightest star in Ursa Major — chemically peculiar magnetic star.' },
      { name: 'Mizar', x: 24, y: 30, mag: 2.2, spectral: 'A2V quadruple', note: 'Paired visually with faint Alcor — actually a six-star gravitational system!' },
      { name: 'Alkaid', x: 10, y: 46, mag: 1.9, spectral: 'B3V · ~15,500 K', note: 'Hot blue-white star at the handle’s tip; follow its arc toward Arcturus and Spica.' },
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [3, 4],
      [4, 5],
      [5, 6],
    ],
  },
  Cassiopeia: {
    season: 'Visible year-round (peaks October – January)',
    summary: 'The unmistakable northern W-shaped queen opposite the Big Dipper across Polaris, rich with Milky Way star clusters and giant stars.',
    stars: [
      { name: 'Caph', x: 14, y: 36, mag: 2.3, spectral: 'F2III · ~7,080 K', note: 'Fast-spinning yellow-white giant bulging 24% wider at its equator.' },
      { name: 'Schedar', x: 32, y: 68, mag: 2.2, spectral: 'K0IIIa · ~4,530 K', note: 'Brightest star in Cassiopeia (~670 L☉), with a huge ~26 AU habitable zone.' },
      { name: 'Gamma Cas', x: 52, y: 42, mag: 2.5, spectral: 'B0.5IVe · ~25,000 K', note: 'Violent fast rotator shedding an equatorial ring of glowing gas.' },
      { name: 'Ruchbah', x: 70, y: 66, mag: 2.7, spectral: 'A5IV · ~8,400 K', note: 'Eclipsing binary whose pair dims slightly every 2.08 years.' },
      { name: 'Segin', x: 88, y: 28, mag: 3.4, spectral: 'B3III · ~15,200 K', note: 'Blue-white giant marking the eastern tip of the W near the Double Cluster.' },
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  Perseus: {
    season: 'Best seen October – March',
    summary: 'Home to the eclipsing “Demon Star” Algol, brilliant Mirfak, the Double Cluster, and the August Perseid meteor radiant.',
    stars: [
      { name: 'Mirfak', x: 46, y: 34, mag: 1.8, spectral: 'F5Ib · ~6,350 K', note: 'Yellow-white supergiant (~5,000 L☉) anchoring the Alpha Persei open star cluster.' },
      { name: 'Algol', x: 70, y: 50, mag: 2.1, spectral: 'B8V + K0IV eclipsing', note: 'Famous eclipsing binary that visibly dims every 2.87 days when its companion crosses in front.' },
      { name: 'γ Per', x: 34, y: 16, mag: 2.9, spectral: 'G8III + A2V', note: 'Wide spectroscopic binary lying near the radiant of the August Perseid meteor shower.' },
      { name: 'δ Per', x: 38, y: 52, mag: 3.0, spectral: 'B5III · ~14,900 K', note: 'Fast-spinning blue-white giant ~520 light-years away.' },
      { name: 'ε Per', x: 42, y: 72, mag: 2.9, spectral: 'B0.5V · ~27,600 K', note: 'Hot blue multiple star forming Perseus’s southern limb.' },
      { name: 'Atik (ζ Per)', x: 52, y: 88, mag: 2.9, spectral: 'B1Ib · ~20,800 K', note: 'Luminous blue supergiant illuminating nearby dusty star-forming clouds.' },
    ],
    lines: [
      [2, 0],
      [0, 1],
      [0, 3],
      [3, 4],
      [4, 5],
    ],
  },
  Draco: {
    season: 'Visible year-round (peaks May – September)',
    summary: 'The sinuous northern dragon coiling around the north ecliptic pole, home to ancient pole star Thuban and the Draconid meteor radiant.',
    stars: [
      { name: 'Eltanin', x: 80, y: 74, mag: 2.2, spectral: 'K5III · ~3,930 K', note: 'Brightest star in Draco; measuring its tiny annual aberration proved Earth orbits the Sun.' },
      { name: 'Rastaban', x: 68, y: 82, mag: 2.8, spectral: 'G2Ib · ~5,160 K', note: 'Yellow supergiant marking the dragon’s eye beside the October Draconid comet-shower radiant.' },
      { name: 'Kuma', x: 64, y: 66, mag: 4.9, spectral: 'A4V + A4V', note: 'Identical twin white stars easily split in binoculars — nicknamed the “Cat’s Eyes”.' },
      { name: 'Grumium', x: 76, y: 60, mag: 3.7, spectral: 'K2III · ~4,440 K', note: 'Orange giant completing Draco’s distinctive four-star lozenge head.' },
      { name: 'Altais', x: 62, y: 42, mag: 3.1, spectral: 'G9III · ~4,820 K', note: 'Yellow giant along Draco’s upper coil overlooking the Cat’s Eye Nebula (NGC 6543).' },
      { name: 'Edasich', x: 42, y: 30, mag: 3.3, spectral: 'K2III · ~4,500 K', note: 'Orange giant hosting a massive gas giant planet on a strongly eccentric (e = 0.71!) orbit.' },
      { name: 'Thuban', x: 24, y: 46, mag: 3.7, spectral: 'A0III · ~10,100 K', note: 'Earth’s Pole Star ~4,800 years ago when the Great Pyramids of Giza were built.' },
      { name: 'Giausar', x: 14, y: 24, mag: 3.8, spectral: 'M0III · ~3,900 K', note: 'Cool red giant anchoring the far tip of Draco’s tail.' },
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
    ],
  },
};
