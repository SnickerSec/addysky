import { CLASS_CONTENT, type ClassContent } from './classLevel';

export type MathMode = 'intuition' | 'class' | 'deep_dive';
export type SimulatorType = 'orbital_sandbox' | 'stellar_spectra' | 'exoplanet_transit';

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

export interface InvestigationNode {
  id: string;
  caseNumber: 1 | 2 | 3;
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
  /** Featured star on the collector card. */
  featuredStar: string;
  /** Class-level content lives in classLevel.ts. */
  content: Record<Exclude<MathMode, 'class'>, ModeContent>;
}

export const CASE_META: Record<1 | 2 | 3, { title: string; constellation: string; blurb: string }> = {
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
    coordinates: { x: 30, y: 8 },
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
    coordinates: { x: 68, y: 24 },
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
    coordinates: { x: 32, y: 42 },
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
    coordinates: { x: 70, y: 58 },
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
    coordinates: { x: 30, y: 74 },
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
    coordinates: { x: 66, y: 92 },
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
  const own = mode === 'class' ? CLASS_CONTENT[node.id].setup : undefined;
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

export const REVIEW_BANK: ReviewQuestion[] = [
  {
    id: 'r-1.1-a',
    nodeId: '1.1',
    prompt: 'A planet launched slower than circular speed will…',
    options: ['Escape the star', 'Fall onto an ellipse that dips closer to the star', 'Stay perfectly still', 'Orbit in a bigger circle'],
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
    options: ['2×', '√2 ≈ 1.41×', '½×', '4×'],
    correct: 1,
    explanation: 'v_esc = √(2GM/r) = √2 · √(GM/r) = √2 · v_circ.',
  },
  {
    id: 'r-1.2-b',
    nodeId: '1.2',
    prompt: 'A spacecraft has orbital energy ε > 0. Its path around the Sun is…',
    options: ['A circle', 'An ellipse', 'A hyperbola — it escapes', 'A spiral inward'],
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
    options: [
      'They contain almost no hydrogen',
      'Most hydrogen atoms are in the ground state, not the n = 2 level',
      'Hydrogen only absorbs in X-rays',
      'Calcium blocks hydrogen light',
    ],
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
    options: ['They are too small', 'Their orbit is tilted so they pass above or below the star', 'They orbit too slowly', 'They are invisible'],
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
  // Daily Sky — real phenomena you can see
  {
    id: 's-vega',
    nodeId: '2.2',
    sky: true,
    prompt: 'Vega, overhead on summer nights, looks blue-white. Its spectrum is dominated by…',
    options: ['Sodium D lines', 'Deep hydrogen Balmer lines', 'Molecular bands', 'No lines at all'],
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
    options: [
      'There is no gravity in space',
      'It is always falling, but moving sideways fast enough to keep missing Earth',
      'Its engines hold it up constantly',
      'Earth’s magnetic field supports it',
    ],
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
    options: [
      'Planets glow brighter over time',
      'You need to catch repeating dips to measure the orbital period',
      'Stars move out of the way',
      'It lets the telescope cool down',
    ],
    correct: 1,
    explanation: 'A single dip could be anything; three evenly spaced dips confirm a planet and give its period.',
  },
  {
    id: 's-sirius',
    nodeId: '2.2',
    sky: true,
    prompt: 'Sirius, the brightest night-time star, often twinkles in many colours near the horizon. Its true colour comes from a temperature of ~9,900 K, so it is…',
    options: ['Red', 'Orange', 'Blue-white', 'Green'],
    correct: 2,
    explanation: 'The rainbow flashes are atmospheric turbulence; Sirius itself is an A1 blue-white star.',
  },
  {
    id: 's-jupiter-moons',
    nodeId: '1.1',
    sky: true,
    prompt: 'Through binoculars, Io laps Jupiter in 1.8 days while Callisto takes 16.7 days. Callisto is slower because it is…',
    options: ['Smaller', 'Farther from Jupiter', 'Made of ice', 'Orbiting backwards'],
    correct: 1,
    explanation: 'Farther orbits have lower circular speed and a much longer path — P² ∝ a³.',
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
  'Lyra' | 'Orion' | 'Cygnus',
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
};
