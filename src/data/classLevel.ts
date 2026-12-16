import type { ModeContent } from './curriculum';

/**
 * "Class" level: intro college astronomy with algebra and square roots, but no calculus.
 * The worked example never uses the same numbers as the question it prepares her for.
 */
export interface WorkedExample {
  problem: string;
  steps: string[];
  answer: string;
}

export interface PracticeProblem {
  prompt: string;
  solution: string;
  /** Exactly one of `numeric` or `choices` is set. */
  numeric?: { value: number; unit: string; tolerancePercent: number };
  choices?: { options: string[]; correct: number };
}

export interface ClassContent extends ModeContent {
  /** Simulator setup when the class question needs a different one from the node's default. */
  setup?: { defaults: Record<string, number>; locked: string[] };
  example: WorkedExample;
  /** Shown one at a time, from a nudge to nearly the whole method. */
  hints: string[];
  practice: PracticeProblem[];
}

export const CLASS_CONTENT: Record<string, ClassContent> = {
  '1.1': {
    briefing:
      'An orbit is circular when gravity bends the planet’s path by just the right amount. The farther out a planet is, the weaker the pull, so the slower it needs to move. Comparing with Earth saves you from using G and the Sun’s mass in kilograms.',
    missionGoal: 'This planet is 4 AU from a Sun-like star. Calculate its circular speed, then set the slider to check it.',
    formulaReveal:
      'v = √(GM / r)\n\nCompared with Earth:\nv = 29.8 km/s × √(M / r)\n\nM = star’s mass in Suns (M☉)\nr = distance in AU',
    setup: { defaults: { starMass: 1, distance: 4, velocity: 25 }, locked: ['starMass', 'distance'] },
    question: {
      prompt: 'What speed gives a circular orbit 4 AU from a star with the Sun’s mass?',
      numericTarget: { unit: 'km/s', expectedValue: 14.89, tolerancePercent: 3, simParam: 'velocity' },
      consequenceFeedback: {
        too_low: 'Too slow, so gravity pulls the planet inward onto an ellipse. Check that you divided 29.8 by √4, not by 4.',
        too_high: 'Too fast, so the planet swings outward onto a stretched ellipse. Planets farther out move more slowly than Earth’s 29.8 km/s.',
        correct: '29.8 × √(1/4) = 29.8 × ½ = 14.9 km/s. At four times Earth’s distance, the planet moves at half Earth’s speed.',
      },
    },
    example: {
      problem: 'Mars orbits 1.52 AU from the Sun. About how fast does it move?',
      steps: ['Start with v = 29.8 × √(M / r).', 'The star is the Sun, so M = 1. The distance is r = 1.52.', '√(1 / 1.52) = √0.658 = 0.811', 'v = 29.8 × 0.811'],
      answer: 'v ≈ 24.2 km/s, slower than Earth because Mars is farther out.',
    },
    hints: ['Should a planet farther from the Sun than Earth move faster or slower than 29.8 km/s?', 'Use v = 29.8 × √(M / r) with M = 1 and r = 4.', '√(1/4) = ½, so you need half of 29.8.'],
    practice: [
      {
        prompt: 'Jupiter is 5.2 AU from the Sun. What is its orbital speed?',
        numeric: { value: 13.07, unit: 'km/s', tolerancePercent: 3 },
        solution: 'v = 29.8 × √(1 / 5.2) = 29.8 × 0.439 ≈ 13.1 km/s.',
      },
      {
        prompt: 'A planet orbits 1 AU from a star with 4 times the Sun’s mass. What is its circular speed?',
        numeric: { value: 59.6, unit: 'km/s', tolerancePercent: 3 },
        solution: 'v = 29.8 × √(4 / 1) = 29.8 × 2 = 59.6 km/s. A heavier star pulls harder, so the planet must move faster.',
      },
      {
        prompt: 'Planet B is 9 times farther from its star than planet A. How does B’s circular speed compare with A’s?',
        choices: { options: ['9 times faster', '3 times slower', '9 times slower', 'The same'], correct: 1 },
        solution: 'Speed depends on 1/√r. Since √9 = 3, planet B moves at one-third of planet A’s speed.',
      },
    ],
  },
  '1.2': {
    briefing:
      'Escape speed is the least speed needed to leave and never fall back. At any distance it is √2, or about 1.41, times the circular speed there. It also gets smaller as you move away from the star.',
    missionGoal: 'This probe starts 2.25 AU from a Sun-like star. Calculate its escape speed, then set the slider to check it.',
    formulaReveal:
      'v_esc = √(2GM / r) = √2 × v_circ\n\nCompared with Earth’s orbit:\nv_esc = 42.1 km/s × √(M / r)\n\nM in Suns, r in AU',
    setup: { defaults: { starMass: 1, distance: 2.25, velocity: 20 }, locked: ['starMass', 'distance'] },
    question: {
      prompt: 'What is the minimum speed to escape from 2.25 AU?',
      numericTarget: { unit: 'km/s', expectedValue: 28.08, tolerancePercent: 3, simParam: 'velocity' },
      consequenceFeedback: {
        too_low: 'Not fast enough, so the probe climbs, slows and falls back. If you used 29.8 in the formula, that’s for circular orbits. Escape uses 42.1.',
        too_high: 'It escapes, but with speed left over, so this isn’t the minimum. Check that you divided 42.1 by √2.25.',
        correct: '42.1 ÷ √2.25 = 42.1 ÷ 1.5 ≈ 28.1 km/s. That is just enough to keep coasting outward forever.',
      },
    },
    example: {
      problem: 'What speed would a probe need to escape the Sun starting from Jupiter’s distance, 5.2 AU?',
      steps: ['Start with v_esc = 42.1 × √(M / r).', 'M = 1 and r = 5.2.', '√(1 / 5.2) = √0.192 = 0.439', 'v_esc = 42.1 × 0.439'],
      answer: 'v_esc ≈ 18.5 km/s, less than half of what it takes from Earth’s orbit.',
    },
    hints: ['Will the escape speed at 2.25 AU be higher or lower than 42.1 km/s, the value at 1 AU?', 'Use v_esc = 42.1 × √(M / r) with M = 1 and r = 2.25.', '√2.25 = 1.5, so divide 42.1 by 1.5.'],
    practice: [
      {
        prompt: 'Mercury’s circular orbital speed is 47.9 km/s. What is the Sun’s escape speed at that same distance?',
        numeric: { value: 67.74, unit: 'km/s', tolerancePercent: 2 },
        solution: 'v_esc = √2 × v_circ = 1.414 × 47.9 ≈ 67.7 km/s.',
      },
      {
        prompt: 'What is the escape speed 1 AU from a star with 4 times the Sun’s mass?',
        numeric: { value: 84.2, unit: 'km/s', tolerancePercent: 3 },
        solution: 'v_esc = 42.1 × √(4 / 1) = 42.1 × 2 = 84.2 km/s.',
      },
      {
        prompt: 'A comet 1 AU from the Sun is moving at 38 km/s. What will it do?',
        choices: { options: ['Escape the solar system', 'Stay in orbit around the Sun', 'Stop and hover', 'Move in a perfect circle'], correct: 1 },
        solution: 'Escape speed at 1 AU is 42.1 km/s, so 38 km/s isn’t enough. It’s also above the circular speed of 29.8 km/s, so the orbit is a stretched ellipse.',
      },
    ],
  },
  '2.1': {
    briefing:
      'A star’s light is brightest at one wavelength, called its peak. Hotter stars peak at shorter, bluer wavelengths. Wien’s law turns that peak into a surface temperature, so you can measure a star’s heat from its light alone.',
    missionGoal: 'A star’s light peaks at 400 nm. Calculate its temperature, then set the slider to check it.',
    formulaReveal:
      'Wien’s law\nλ_peak = 2,900,000 / T\nT = 2,900,000 / λ_peak\n\nλ_peak in nanometers (nm), T in kelvin (K)\n\nStefan–Boltzmann law\nEnergy per square meter ∝ T⁴',
    question: {
      prompt: 'What is the surface temperature of a star that peaks at 400 nm?',
      numericTarget: { unit: 'K', expectedValue: 7244, tolerancePercent: 3, simParam: 'temperature' },
      consequenceFeedback: {
        too_low: 'Too cool, so the peak sits at a longer, redder wavelength than 400 nm. Divide 2,900,000 by the wavelength.',
        too_high: 'Too hot, so the peak sits at a shorter, bluer wavelength than 400 nm. Divide 2,900,000 by the wavelength.',
        correct: '2,900,000 ÷ 400 = 7,250 K. That’s hotter than the Sun (about 5,800 K), so the peak is bluer than the Sun’s 500 nm.',
      },
    },
    example: {
      problem: 'A cool red star peaks at 1,000 nm. What is its surface temperature?',
      steps: ['Use T = 2,900,000 / λ_peak.', 'λ_peak = 1,000 nm', 'T = 2,900,000 / 1,000'],
      answer: 'T = 2,900 K, about half the Sun’s temperature. Its peak is in the infrared.',
    },
    hints: ['The Sun peaks near 500 nm at about 5,800 K. Is a star that peaks at 400 nm hotter or cooler?', 'Use T = 2,900,000 / λ_peak.', 'Work out 2,900,000 ÷ 400.'],
    practice: [
      {
        prompt: 'A star’s surface is 10,000 K. At what wavelength does its light peak?',
        numeric: { value: 290, unit: 'nm', tolerancePercent: 3 },
        solution: 'λ_peak = 2,900,000 / 10,000 = 290 nm, which is ultraviolet.',
      },
      {
        prompt: 'Your body is about 310 K. At what wavelength do you glow most strongly?',
        numeric: { value: 9350, unit: 'nm', tolerancePercent: 3 },
        solution: 'λ_peak = 2,900,000 / 310 ≈ 9,350 nm. That’s infrared, which is why thermal cameras can see people in the dark.',
      },
      {
        prompt: 'Star A is twice as hot as star B. How much more energy does each square meter of star A give off?',
        choices: { options: ['2 times', '4 times', '8 times', '16 times'], correct: 3 },
        solution: 'Energy per square meter depends on T⁴, and 2⁴ = 16.',
      },
    ],
  },
  '2.2': {
    briefing:
      'Astronomers sort stars by the dark lines in their spectra, from hottest to coolest: O, B, A, F, G, K, M. Most stars are made of nearly the same stuff. Their lines differ mainly because temperature controls which atoms can absorb light.',
    missionGoal: 'Use Wien’s law to find the star’s temperature, then use its lines to confirm the type. Try it in the simulator.',
    formulaReveal:
      'Type   Temperature      Strongest clues\nO      over 30,000 K    ionized helium\nB      10,000–30,000    helium\nA      7,500–10,000     strongest hydrogen\nF      6,000–7,500      hydrogen fading\nG      5,200–6,000      ionized calcium\nK      3,700–5,200      metals\nM      under 3,700      molecules\n\nT = 2,900,000 / λ_peak',
    setup: { defaults: { temperature: 12000, el_hydrogen: 1, el_helium: 1, el_calcium: 1, el_sodium: 1 }, locked: [] },
    question: {
      prompt: 'A star’s light peaks at 520 nm. It has strong calcium lines and weak hydrogen lines. What type is it?',
      options: ['B', 'A', 'G', 'M'],
      correctOption: 2,
      consequenceFeedback: {
        B: 'A B star is over 10,000 K, so it would peak in the ultraviolet, below 290 nm. It would also show helium lines.',
        A: 'An A star has the strongest hydrogen lines of any type, but this star’s hydrogen lines are weak. Work out its temperature first.',
        G: '2,900,000 ÷ 520 ≈ 5,580 K, which is type G. Strong calcium and weak hydrogen fit too. The Sun is also a G star.',
        M: 'An M star is below 3,700 K, so it would peak in the infrared, beyond 780 nm.',
        correct: 'Temperature and spectral lines both point to type G.',
      },
    },
    example: {
      problem: 'A star peaks at 320 nm and has very strong hydrogen lines. What type is it?',
      steps: ['Find the temperature: T = 2,900,000 / 320 ≈ 9,060 K.', 'That falls in the 7,500–10,000 K range, which is type A.', 'Check the lines: hydrogen is strongest in A stars, so it fits.'],
      answer: 'Type A, like Vega and Sirius.',
    },
    hints: ['Start with the 520 nm peak. Which law turns that into a temperature?', 'T = 2,900,000 ÷ 520.', 'That’s about 5,600 K. Find the type whose range includes it.'],
    practice: [
      {
        prompt: 'Which list goes from hottest to coolest?',
        choices: { options: ['A, B, F, G, K, M, O', 'O, B, A, F, G, K, M', 'M, K, G, F, A, B, O', 'O, A, B, G, F, K, M'], correct: 1 },
        solution: 'It’s O, B, A, F, G, K, M. Many students remember it as “Oh Be A Fine Girl/Guy, Kiss Me.”',
      },
      {
        prompt: 'Betelgeuse’s light peaks at about 830 nm. What type is it?',
        choices: { options: ['A', 'G', 'K', 'M'], correct: 3 },
        solution: 'T = 2,900,000 / 830 ≈ 3,490 K. That’s below 3,700 K, so it’s type M.',
      },
      {
        prompt: 'O stars contain plenty of hydrogen. Why are their hydrogen lines weak?',
        choices: { options: ['They used up all their hydrogen', 'They’re so hot that most hydrogen has lost its electron', 'Hydrogen only absorbs light in cool stars', 'Helium covers up the hydrogen'], correct: 1 },
        solution: 'Hydrogen needs its electron to absorb light and make these lines. In an O star, most hydrogen is ionized, so the electron is gone.',
      },
    ],
  },
  '3.1': {
    briefing:
      'When a planet crosses in front of its star, it blocks a small part of the light. The fraction blocked is the planet’s area divided by the star’s area. Area depends on radius squared, so the dip does too.',
    missionGoal: 'Calculate the dip for a Neptune-size planet. Then set the planet radius to 3.9 and read the dip to check it.',
    formulaReveal:
      'dip = (R_planet / R_star)²\n\nMultiply by 100 to get a percentage.\n\nThe Sun’s radius is 109 Earth radii (R⊕).',
    // No 1% reference line here: it belongs to the Intuition question.
    setup: { defaults: { planetRadius: 3, starRadius: 1, inclination: 90, orbitalDistance: 0.05, ghostDepth: 0 }, locked: ['starRadius', 'orbitalDistance'] },
    question: {
      prompt: 'A planet with a radius of 3.9 Earth radii crosses a Sun-size star. How big is the dip, as a percentage?',
      numericTarget: { unit: '%', expectedValue: 0.128, tolerancePercent: 5 },
      consequenceFeedback: {
        too_low: 'That’s too small. If you got about 0.00128, that’s the fraction, so multiply it by 100 to get a percentage.',
        too_high: 'That’s too big. If you got about 3.6, you found the radius ratio as a percentage. Square the ratio before multiplying by 100.',
        correct: '(3.9 / 109)² = 0.0358² = 0.00128, or 0.128%. The star only fades by about one part in 800.',
      },
    },
    example: {
      problem: 'Jupiter’s radius is 11.2 Earth radii. How big a dip would it make crossing the Sun?',
      steps: ['Divide the radii: 11.2 / 109 = 0.103', 'Square it: 0.103² = 0.0106', 'Multiply by 100 to get a percentage.'],
      answer: 'About 1.06%, so the Sun would look roughly 1% dimmer.',
    },
    hints: ['The star is Sun-size. How many Earth radii is that?', 'Divide 3.9 by 109, then square the answer.', '0.0358² = 0.00128. Now turn that into a percentage.'],
    practice: [
      {
        prompt: 'How big a dip would Earth make crossing the Sun? Answer as a percentage.',
        numeric: { value: 0.00842, unit: '%', tolerancePercent: 6 },
        solution: '(1 / 109)² = 0.0000842, or about 0.0084%. That’s why Earth-size planets are so hard to find.',
      },
      {
        prompt: 'The same planet crosses a star with half the radius. What happens to the dip?',
        choices: { options: ['It’s half as deep', 'It stays the same', 'It’s twice as deep', 'It’s four times as deep'], correct: 3 },
        solution: 'Halving the star’s radius doubles the ratio R_planet / R_star. Squaring that gives 2² = 4 times the dip.',
      },
      {
        prompt: 'Planet B and its star are both twice as big as planet A and its star. How do the dips compare?',
        choices: { options: ['They’re the same', 'B’s is twice as deep', 'B’s is four times as deep', 'A’s is twice as deep'], correct: 0 },
        solution: 'The dip depends only on the ratio of the radii. Doubling both leaves the ratio, and the dip, unchanged.',
      },
    ],
  },
  '3.2': {
    briefing:
      'Transits repeat once per orbit, so the time between dips is the planet’s period. Kepler’s third law turns that period into a distance. It works in this simple form for stars with the Sun’s mass, using years and AU.',
    missionGoal: 'This planet’s dips repeat every 88 days. Calculate its orbital distance, then set the slider to check it.',
    formulaReveal:
      'Kepler’s third law (star with the Sun’s mass)\nP² = a³\na = ∛(P²)\n\nP = period in years (days ÷ 365.25)\na = distance in AU\n\nPlanet’s size from the dip\nR_planet = R_star × √dip',
    question: {
      prompt: 'How far from its star is a planet with an 88-day period?',
      numericTarget: { unit: 'AU', expectedValue: 0.387, tolerancePercent: 4, simParam: 'orbitalDistance' },
      simChecks: { mustTransit: true },
      consequenceFeedback: {
        too_low: 'Too close, so the planet would go around in less than 88 days. If you got about 0.24, that’s the period in years. You still need to square it and take the cube root.',
        too_high: 'Too far, so the planet would take longer than 88 days. Check that you squared P first and then took the cube root.',
        no_transit: 'The orbit is tilted, so the planet misses the star and there’s no dip. Set the inclination back near 90°.',
        correct: 'P = 88 / 365.25 = 0.241 years. P² = 0.0580, and its cube root is 0.387 AU. That’s the same distance as Mercury.',
      },
    },
    example: {
      problem: 'A planet’s dips repeat every 45.7 days. How far is it from its Sun-like star?',
      steps: ['Change days to years: 45.7 / 365.25 = 0.125 years', 'Square it: P² = 0.125² = 0.0156', 'Set that equal to a³ and take the cube root: a = ∛0.0156'],
      answer: 'a = 0.25 AU. You can check it: 0.25³ = 0.0156.',
    },
    hints: ['Kepler’s law here needs the period in years, not days.', 'P = 88 / 365.25 = 0.241 years. Now square it.', 'P² = 0.0580. The cube root is a little less than 0.4, because 0.4³ = 0.064.'],
    practice: [
      {
        prompt: 'A planet orbits a Sun-like star at 4 AU. What is its period in years?',
        numeric: { value: 8, unit: 'years', tolerancePercent: 2 },
        solution: 'P² = 4³ = 64, so P = √64 = 8 years.',
      },
      {
        prompt: 'A planet makes a 0.49% dip in the light of a Sun-size star. What is the planet’s radius in Earth radii?',
        numeric: { value: 7.63, unit: 'R⊕', tolerancePercent: 3 },
        solution: 'As a fraction, 0.49% is 0.0049. √0.0049 = 0.07, and 0.07 × 109 ≈ 7.6 Earth radii.',
      },
      {
        prompt: 'A telescope sees equal dips from one planet on days 3, 15 and 27. What is its period in days?',
        numeric: { value: 12, unit: 'days', tolerancePercent: 1 },
        solution: 'The dips are 15 − 3 = 12 and 27 − 15 = 12 days apart, so the period is 12 days.',
      },
    ],
  },
  '4.1': {
    briefing:
      'The H-R diagram plots each star’s true brightness, called luminosity, against its temperature. Luminosity depends on both size and temperature. If you know any two of them, you can calculate the third, even for a star too far away to see as a disk.',
    missionGoal: 'This red giant has half the Sun’s temperature but 100 times its luminosity. Calculate its radius, then set the slider to check it.',
    formulaReveal:
      'Compared with the Sun:\nL = R² × T⁴\nR = √L / T²\n\nL in solar luminosities (L☉)\nR in solar radii (R☉)\nT as a multiple of the Sun’s 5,772 K',
    setup: { defaults: { temperature: 2886, radius: 5 }, locked: ['temperature'] },
    question: {
      prompt: 'A star has half the Sun’s temperature and 100 times its luminosity. What is its radius?',
      numericTarget: { unit: 'R☉', expectedValue: 40, tolerancePercent: 5, simParam: 'radius' },
      consequenceFeedback: {
        too_low: 'Too small to shine like 100 Suns. If you got 20, you divided by ½ but didn’t square it first. If you got 10, you left out the temperature.',
        too_high: 'Too big, so it would outshine 100 Suns. If you got 1,600, that’s R², so take the square root.',
        correct: 'R = √100 / (½)² = 10 / 0.25 = 40. The star is cool, so it needs to be 40 times as wide as the Sun to shine that brightly.',
      },
    },
    example: {
      problem: 'A blue star is twice as hot as the Sun and 64 times as luminous. What is its radius?',
      steps: ['Start with R = √L / T².', 'L = 64, so √L = 8.', 'T = 2, so T² = 4.', 'R = 8 / 4'],
      answer: 'R = 2 R☉. Most of its extra light comes from being hotter, not bigger.',
    },
    hints: ['This star is cooler than the Sun but much brighter. Should it be bigger or smaller than the Sun?', 'Use R = √L / T² with L = 100 and T = ½.', '√100 = 10 and (½)² = ¼. Dividing by ¼ is the same as multiplying by 4.'],
    practice: [
      {
        prompt: 'A star has 3 times the Sun’s radius and twice its temperature. What is its luminosity, compared with the Sun’s?',
        numeric: { value: 144, unit: 'L☉', tolerancePercent: 2 },
        solution: 'L = R² × T⁴ = 3² × 2⁴ = 9 × 16 = 144 L☉.',
      },
      {
        prompt: 'A white dwarf is twice as hot as the Sun but has only 0.0016 times its luminosity. What is its radius in solar radii?',
        numeric: { value: 0.01, unit: 'R☉', tolerancePercent: 5 },
        solution: 'R = √0.0016 / 2² = 0.04 / 4 = 0.01 R☉. That’s about the size of Earth.',
      },
      {
        prompt: 'Where on the H-R diagram would you find a cool, very luminous star?',
        choices: { options: ['Upper left', 'Upper right', 'Lower left', 'Lower right'], correct: 1 },
        solution: 'Luminosity increases upward, and temperature increases to the left. A cool, luminous star is at the upper right, with the red giants.',
      },
    ],
  },
  '4.2': {
    briefing:
      'A star stays on the main sequence until it uses up the hydrogen in its core. A heavier star has more fuel but burns it much faster, so it dies sooner. This formula is an estimate, but it’s close to real values for most stars.',
    missionGoal: 'Calculate how long a star of 4 solar masses lasts. Then set the mass to 4 and read its main-sequence life to check.',
    formulaReveal:
      'lifetime ≈ 10,000 million years / M^2.5\n\nM = mass in Suns (M☉)\nM^2.5 = M² × √M\n\nWhy: lifetime ∝ fuel / burn rate = M / L, and L ∝ M^3.5',
    setup: { defaults: { mass: 1, life: 30 }, locked: [] },
    question: {
      prompt: 'How long does a star of 4 solar masses stay on the main sequence? Answer in millions of years (Myr).',
      numericTarget: { unit: 'Myr', expectedValue: 312.5, tolerancePercent: 4 },
      consequenceFeedback: {
        too_low: 'Too short. If you got about 78, you divided by the burn rate, 4^3.5 = 128, but forgot it also has 4 times the fuel. If you got about 0.31, that’s billions of years.',
        too_high: 'Too long. If you got 625, you divided by 4². You still need to divide by √4. If you got 2,500, you divided by 4 only.',
        correct: '4^2.5 = 4² × √4 = 16 × 2 = 32, and 10,000 / 32 ≈ 313 million years. The Sun will last about 32 times as long.',
      },
    },
    example: {
      problem: 'How long does a star of 9 solar masses stay on the main sequence?',
      steps: ['Use lifetime = 10,000 million years / M^2.5.', '9^2.5 = 9² × √9 = 81 × 3 = 243', 'lifetime = 10,000 / 243'],
      answer: 'About 41 million years. The dinosaurs died out 66 million years ago, so a star like this born then would already be gone.',
    },
    hints: ['Will a star heavier than the Sun last more or less than 10,000 million years?', 'M^2.5 is M² × √M. Work that out for M = 4.', '4^2.5 = 16 × 2 = 32. Now divide 10,000 by 32.'],
    practice: [
      {
        prompt: 'About how long would a red dwarf of 0.25 solar masses last? Answer in billions of years (Gyr).',
        numeric: { value: 320, unit: 'Gyr', tolerancePercent: 4 },
        solution: '0.25^2.5 = 0.25² × √0.25 = 0.0625 × 0.5 = 0.03125. The Sun lasts 10 billion years, and 10 / 0.03125 = 320 billion years. The universe is only 13.8 billion years old.',
      },
      {
        prompt: 'In a star cluster, every star heavier than the Sun has already left the main sequence. About how old is the cluster?',
        choices: { options: ['10 million years', '100 million years', '1 billion years', '10 billion years'], correct: 3 },
        solution: 'Stars like the Sun are just now running out, and they last about 10 billion years. The stars formed together, so that’s the cluster’s age.',
      },
      {
        prompt: 'What happens to a star like the Sun right after its core runs out of hydrogen?',
        choices: { options: ['It explodes as a supernova', 'It becomes a black hole', 'It swells toward becoming a red giant', 'It turns back into a nebula'], correct: 2 },
        solution: 'The core shrinks and heats up, and hydrogen starts fusing in a shell around it. The outer layers swell and cool, so the star becomes a red giant.',
      },
    ],
  },
  '4.3': {
    briefing:
      'A star’s starting mass decides its ending: a white dwarf, a neutron star or a black hole. A black hole’s edge is its event horizon, where escape speed equals the speed of light. Its radius is called the Schwarzschild radius.',
    missionGoal: 'Try a few masses and slide to the end of each star’s life. Then calculate the size of the black hole in the question.',
    formulaReveal:
      'Schwarzschild radius\nR = 2GM / c²\nR ≈ 3 km × M\n\nM = black hole’s mass in Suns (M☉)\n\nStarting mass   Ends as\nunder 10        white dwarf\n10 to 40        neutron star\nover 40         black hole\n(limits are approximate and vary by book)',
    setup: { defaults: { mass: 60, life: 94 }, locked: [] },
    question: {
      prompt: 'A massive star leaves a black hole of 6 solar masses. What is the radius of its event horizon?',
      numericTarget: { unit: 'km', expectedValue: 17.8, tolerancePercent: 4 },
      consequenceFeedback: {
        too_low: 'Too small. Each solar mass adds about 3 km to the radius.',
        too_high: 'Too big. If you got about 36, that’s the diameter. The question asks for the radius.',
        correct: '3 km × 6 ≈ 18 km. Six Suns’ worth of mass fits inside something the size of a city.',
      },
    },
    example: {
      problem: 'The first black hole ever identified, Cygnus X-1, has about 21 solar masses. What is its Schwarzschild radius?',
      steps: ['Use R ≈ 3 km × M.', 'M = 21', 'R ≈ 3 × 21'],
      answer: 'About 63 km, so it’s roughly 126 km across.',
    },
    hints: ['The Sun’s mass squeezed into a black hole would have a radius of about 3 km. This one has more mass.', 'Use R ≈ 3 km × M with M = 6.', 'Work out 3 × 6.'],
    practice: [
      {
        prompt: 'A black hole’s event horizon has a radius of 30 km. What is its mass in solar masses?',
        numeric: { value: 10, unit: 'M☉', tolerancePercent: 4 },
        solution: 'Rearrange R ≈ 3 km × M to get M = R / 3 = 30 / 3 = 10 solar masses.',
      },
      {
        prompt: 'A star starts with 15 times the Sun’s mass. What does it most likely leave behind?',
        choices: { options: ['A white dwarf', 'A neutron star', 'A planetary nebula', 'A red dwarf'], correct: 1 },
        solution: 'Stars of about 10 to 40 solar masses explode as supernovae and usually leave neutron stars.',
      },
      {
        prompt: 'Which is the correct order for a star like the Sun?',
        choices: {
          options: [
            'Protostar, red giant, main sequence, white dwarf',
            'Main sequence, protostar, supernova, neutron star',
            'Protostar, main sequence, red giant, white dwarf',
            'Protostar, main sequence, supernova, black hole',
          ],
          correct: 2,
        },
        solution: 'It forms as a protostar, fuses hydrogen on the main sequence, swells into a red giant, then sheds its outer layers and leaves a white dwarf.',
      },
    ],
  },
  '5.1': {
    briefing:
      'When a star or galaxy moves along our line of sight, every spectral line shifts by the same fraction. That fractional shift Δλ / λ₀ equals the radial speed divided by the speed of light, turning a simple wavelength measurement into a speedometer.',
    missionGoal: 'A galaxy’s Hα line (rest 656.3 nm) is measured at 689.1 nm (Δλ = +32.8 nm). Calculate its speed in km/s, then set the slider to check it.',
    formulaReveal:
      'Doppler shift formula (v ≪ c)\nΔλ / λ₀ = v / c\nv = c × (Δλ / λ₀)\n\nc ≈ 300,000 km/s (exact: 299,792 km/s)\nΔλ = λ_obs − λ₀',
    setup: { defaults: { velocity: 0 }, locked: [] },
    question: {
      prompt: 'What recession speed (km/s) shifts Hα from 656.3 nm to 689.1 nm?',
      numericTarget: { unit: 'km/s', expectedValue: 15000, tolerancePercent: 3, simParam: 'velocity' },
      consequenceFeedback: {
        too_low: 'Check that your observed Hα badge reaches 689.1 nm. Δλ / λ₀ = 32.8 / 656.3 = 0.05, so multiply 0.05 by 300,000 km/s.',
        too_high: 'Too fast — your observed Hα line has moved past 689.1 nm. 5% of 300,000 km/s is 15,000 km/s.',
        correct: 'Δλ / λ₀ = 32.8 / 656.3 = 0.05 (5% shift), and 0.05 × 300,000 = 15,000 km/s!',
      },
    },
    example: {
      problem: 'A galaxy’s Hα line (656.3 nm) is observed at 669.4 nm (Δλ = 13.1 nm). How fast is it receding?',
      steps: ['Find the fractional shift: z = Δλ / λ₀ = 13.1 / 656.3 ≈ 0.020.', 'Multiply by c = 300,000 km/s.', 'v = 0.020 × 300,000 = 6,000 km/s.'],
      answer: 'v ≈ 6,000 km/s moving away from us.',
    },
    hints: [
      'First find the shift Δλ = 689.1 − 656.3 = 32.8 nm.',
      'Divide Δλ by the rest wavelength: 32.8 ÷ 656.3 = 0.05.',
      'Multiply 0.05 by the speed of light (300,000 km/s).',
    ],
    practice: [
      {
        prompt: 'A galaxy has redshift z = 0.04. What is its recession speed in km/s (use c = 300,000 km/s)?',
        numeric: { value: 12000, unit: 'km/s', tolerancePercent: 2 },
        solution: 'v = z × c = 0.04 × 300,000 = 12,000 km/s.',
      },
      {
        prompt: 'A star’s Hβ line (rest 486.1 nm) is shifted by +4.86 nm. What is its radial speed in km/s?',
        numeric: { value: 3000, unit: 'km/s', tolerancePercent: 2 },
        solution: 'z = 4.86 / 486.1 = 0.01, so v = 0.01 × 300,000 = 3,000 km/s.',
      },
      {
        prompt: 'If a star moves purely sideways across our sky (neither toward nor away from Earth), what Doppler shift do we see?',
        choices: { options: ['A large redshift', 'A large blueshift', 'Zero (no shift along the line of sight)', 'Lines disappear'], correct: 2 },
        solution: 'The classical Doppler shift only measures radial velocity — motion toward or away from the observer.',
      },
    ],
  },
  '5.2': {
    briefing:
      'Beyond our Local Group, expanding space carries galaxies apart at a steady rate: H₀ ≈ 70 km/s for every megaparsec of distance. Once a spectrum gives you a galaxy’s speed, Hubble’s law turns that speed straight into a distance.',
    missionGoal: 'The simulator is tuned to a galaxy receding at 21,000 km/s. Use Hubble’s law (H₀ = 70 km/s/Mpc) to calculate its distance in Mpc.',
    formulaReveal:
      'Hubble’s law\nv = H₀ × d\nd = v ÷ H₀\n\nH₀ = 70 km/s/Mpc\nv in km/s, d in megaparsecs (Mpc)',
    setup: { defaults: { velocity: 21000 }, locked: ['velocity'] },
    question: {
      prompt: 'Using H₀ = 70 km/s/Mpc, how far away (in Mpc) is a galaxy receding at 21,000 km/s?',
      numericTarget: { unit: 'Mpc', expectedValue: 300, tolerancePercent: 3 },
      consequenceFeedback: {
        too_low: 'Check your division: 21,000 ÷ 70 = 2,100 ÷ 7.',
        too_high: 'Make sure you divided 21,000 by 70 instead of multiplying.',
        correct: 'd = 21,000 ÷ 70 = 300 Mpc — nearly one billion light-years away!',
      },
    },
    example: {
      problem: 'A galaxy in the Coma Cluster recedes at 7,000 km/s. How far away is it using H₀ = 70 km/s/Mpc?',
      steps: ['Start with d = v ÷ H₀.', 'Plug in v = 7,000 km/s and H₀ = 70 km/s/Mpc.', '7,000 ÷ 70 = 100.'],
      answer: 'd = 100 Mpc (about 326 million light-years).',
    },
    hints: [
      'Hubble’s law is v = H₀ × d, so divide speed by H₀ to solve for distance.',
      'Plug in v = 21,000 km/s and H₀ = 70 km/s/Mpc.',
      '21 ÷ 7 = 3, so 21,000 ÷ 70 = 300 Mpc.',
    ],
    practice: [
      {
        prompt: 'A galaxy sits 50 Mpc away. According to Hubble’s law (H₀ = 70 km/s/Mpc), how fast is it receding in km/s?',
        numeric: { value: 3500, unit: 'km/s', tolerancePercent: 2 },
        solution: 'v = H₀ × d = 70 × 50 = 3,500 km/s.',
      },
      {
        prompt: 'A galaxy is measured receding at 14,000 km/s. What is its distance in Mpc (H₀ = 70 km/s/Mpc)?',
        numeric: { value: 200, unit: 'Mpc', tolerancePercent: 2 },
        solution: 'd = 14,000 ÷ 70 = 200 Mpc.',
      },
      {
        prompt: 'Galaxy B is four times farther away than Galaxy A. According to Hubble’s law, how do their recession speeds compare?',
        choices: { options: ['They recede at the same speed', 'B recedes twice as fast', 'B recedes four times as fast', 'A recedes four times as fast'], correct: 2 },
        solution: 'Because v = H₀ × d is linear, four times the distance means four times the recession speed.',
      },
    ],
  },
  '6.1': {
    briefing:
      'At local noon, how high the Sun climbs above the horizon depends on your latitude and the Sun’s declination (its angle north or south of the celestial equator). On the June Solstice the Sun reaches declination +23.5°, warming the Northern Hemisphere with steep rays.',
    missionGoal: 'Find the Sun’s noon altitude at latitude 40°N on the June Solstice (δ = +23.5°), and verify it on the Seasons simulator.',
    formulaReveal:
      'Noon Sun altitude\nh_noon = 90° − |φ − δ|\n\nφ = your latitude (40°N)\nδ = solar declination (+23.5° on June Solstice, 0° on Equinoxes, −23.5° on Dec Solstice)',
    setup: { defaults: { orbitAngle: 90, axialTilt: 23.5, latitude: 40 }, locked: ['orbitAngle', 'axialTilt', 'latitude'] },
    question: {
      prompt: 'What is the Sun’s noon altitude (in degrees) at latitude 40°N on the June Solstice (δ = +23.5°)?',
      numericTarget: { unit: '°', expectedValue: 73.5, tolerancePercent: 3 },
      consequenceFeedback: {
        too_low: 'Check the sign: on the June Solstice δ = +23.5°, so |40 − 23.5| = 16.5°, and 90° − 16.5° = 73.5°.',
        too_high: 'The Sun only reaches 90° directly overhead inside the tropics (between 23.5°S and 23.5°N). Subtract 16.5° from 90°.',
        correct: '90° − (40° − 23.5°) = 73.5°! High overhead rays concentrate ~96% of peak solar power onto every square meter.',
      },
    },
    example: {
      problem: 'What is the Sun’s noon altitude at latitude 30°N on an equinox (δ = 0°)?',
      steps: ['Start with h_noon = 90° − |φ − δ|.', 'Plug in φ = 30° and δ = 0°.', 'h_noon = 90° − 30° = 60°.'],
      answer: '60° above the southern horizon.',
    },
    hints: [
      'Use h_noon = 90° − |φ − δ| with φ = 40° and δ = +23.5°.',
      'First compute the angular distance from overhead: 40° − 23.5° = 16.5°.',
      'Subtract 16.5° from 90°.',
    ],
    practice: [
      {
        prompt: 'At latitude 50°N on the March Equinox (δ = 0°), what is the Sun’s noon altitude in degrees?',
        numeric: { value: 40, unit: '°', tolerancePercent: 2 },
        solution: 'h_noon = 90° − |50° − 0°| = 40°.',
      },
      {
        prompt: 'At what northern latitude is the Sun directly overhead (90°) at noon on the June Solstice?',
        numeric: { value: 23.5, unit: '°N', tolerancePercent: 2 },
        solution: 'To get h_noon = 90°, we need φ = δ = 23.5°N — the Tropic of Cancer!',
      },
      {
        prompt: 'When it is the June Solstice in the Northern Hemisphere, what season is starting in Australia (Southern Hemisphere)?',
        choices: { options: ['Summer', 'Spring', 'Winter', 'Autumn'], correct: 2 },
        solution: 'When the North Pole leans toward the Sun, the South Pole leans away — so June marks the start of Southern winter.',
      },
    ],
  },
  '6.2': {
    briefing:
      'The Moon completes a full cycle of phases — from New Moon back to New Moon — every 29.53 days (the synodic month). Each quarter of its orbit advances the phase by 90° and roughly one week.',
    missionGoal: 'Use the 29.53-day synodic cycle to calculate how many days pass between New Moon (0°) and First Quarter (90°).',
    formulaReveal:
      'Synodic month ≈ 29.53 days\nCycle day = (θ / 360°) × 29.53 days\n\nQuarter cycle (90°) = 29.53 ÷ 4 ≈ 7.4 days\nHalf cycle (180°, Full) = 29.53 ÷ 2 ≈ 14.8 days',
    setup: { defaults: { moonAngle: 90, nodeTilt: 3.5 }, locked: ['nodeTilt'] },
    question: {
      prompt: 'Starting from New Moon, about how many days later does First Quarter (90°) occur?',
      numericTarget: { unit: 'days', expectedValue: 7.38, tolerancePercent: 4 },
      consequenceFeedback: {
        too_low: 'First Quarter is one-quarter of the 29.53-day lunar cycle: 29.53 ÷ 4.',
        too_high: 'Don’t confuse First Quarter (90°, one-quarter of 29.53 days) with Full Moon (halfway, ~14.8 days).',
        correct: '29.53 ÷ 4 ≈ 7.4 days — almost exactly one week, which is the historical origin of our 7-day week!',
      },
    },
    example: {
      problem: 'About how many days after New Moon does a Full Moon (180°) appear?',
      steps: ['Full Moon is halfway through the synodic month (180° / 360° = 0.5).', 'Multiply 0.5 × 29.53 days.'],
      answer: 'About 14.8 days (roughly two weeks).',
    },
    hints: [
      'First Quarter sits 90° around a 360° circle — one-quarter of the full cycle.',
      'Divide the synodic month (29.53 days) by 4.',
      '29.53 ÷ 4 is just over 7 days.',
    ],
    practice: [
      {
        prompt: 'About how many days after New Moon does Last Quarter (270°) occur?',
        numeric: { value: 22.15, unit: 'days', tolerancePercent: 3 },
        solution: '(270 / 360) × 29.53 = 0.75 × 29.53 ≈ 22.1 days.',
      },
      {
        prompt: 'What percentage of the Moon’s Earth-facing side is lit at First Quarter (90°)?',
        numeric: { value: 50, unit: '%', tolerancePercent: 2 },
        solution: '“Quarter” refers to one-quarter of the orbit, when we see half (50%) of the near side lit.',
      },
      {
        prompt: 'At what time of day does a Full Moon rise?',
        choices: { options: ['Around sunrise', 'Around noon', 'Around sunset', 'Around midnight'], correct: 2 },
        solution: 'Because a Full Moon sits 180° opposite the Sun, it rises in the east just as the Sun sets in the west.',
      },
    ],
  },
  '6.3': {
    briefing:
      'A Total Solar Eclipse works only because of a remarkable geometric coincidence: the Sun and Moon look almost the exact same angular size (~0.5°) in Earth’s sky. For two spheres to share the same angular size, the ratio of their diameters must equal the ratio of their distances.',
    missionGoal: 'Compare the Sun’s diameter (1,392,700 km) to the Moon’s diameter (3,475 km) to find the scale factor that makes total solar eclipses possible.',
    formulaReveal:
      'Same angular size in the sky:\nD_Sun / d_Sun ≈ D_Moon / d_Moon\n\n⟹ D_Sun / D_Moon ≈ d_Sun / d_Moon\n1,392,700 km ÷ 3,475 km ≈ 401',
    setup: { defaults: { moonAngle: 0, nodeTilt: 0 }, locked: [] },
    question: {
      prompt: 'Roughly how many times wider is the Sun (1,392,700 km) than the Moon (3,475 km)?',
      numericTarget: { unit: '×', expectedValue: 400.8, tolerancePercent: 3 },
      consequenceFeedback: {
        too_low: 'Check your powers of ten: 1,392,700 ÷ 3,475 is around 400, not 40.',
        too_high: 'Divide 1,392,700 by 3,475 — about 1.4 million ÷ 3.5 thousand.',
        correct: 'About 400× wider — and the Sun is also about 400× farther away (150 million km vs 384,000 km), so the Moon neatly covers the Sun’s disk!',
      },
    },
    example: {
      problem: 'Earth’s diameter is 12,742 km and the Moon’s is 3,475 km. About how many times wider is Earth than the Moon?',
      steps: ['Divide D_Earth / D_Moon = 12,742 / 3,475.', '12,742 ÷ 3,475 ≈ 3.67.'],
      answer: 'Earth is about 3.7 times wider than the Moon.',
    },
    hints: [
      'Divide the Sun’s diameter (1,392,700 km) by the Moon’s diameter (3,475 km).',
      'Simplify by dividing both by 1,000: 1,392.7 ÷ 3.475.',
      '1,400 ÷ 3.5 = 400.',
    ],
    practice: [
      {
        prompt: 'Earth is 150,000,000 km from the Sun and 384,000 km from the Moon. About how many times farther is the Sun than the Moon?',
        numeric: { value: 390.6, unit: '×', tolerancePercent: 4 },
        solution: '150,000,000 ÷ 384,000 ≈ 391× — nearly matching the 401× diameter ratio!',
      },
      {
        prompt: 'Because the Moon’s orbit is slightly elliptical, what kind of solar eclipse happens when a New Moon aligns at its farthest point (apogee)?',
        choices: { options: ['Total lunar eclipse', 'Annular (“ring of fire”) solar eclipse', 'No eclipse is possible', 'A double eclipse'], correct: 1 },
        solution: 'At apogee the Moon looks slightly smaller than the Sun, leaving a bright ring of sunlight around its edge.',
      },
      {
        prompt: 'Why is a Total Lunar Eclipse safe to watch with naked eyes while the partial phases of a solar eclipse require eclipse glasses?',
        choices: { options: ['Lunar eclipses happen at night when sunlight is weak', 'The Moon only reflects a tiny fraction of sunlight, whereas staring at the Sun’s photosphere damages the retina', 'Earth’s atmosphere blocks all light during lunar eclipses', 'The Moon cools down during eclipses'], correct: 1 },
        solution: 'Even 1% of the exposed solar photosphere can burn your retina; the eclipsed Moon is millions of times fainter.',
      },
    ],
  },
  '7.1': {
    briefing:
      'A star’s liquid-water Habitable Zone shifts outward for brighter stars and inward for dimmer ones. Because light spreads over a sphere of area 4πa², the Earth-equivalent orbit sits where S = L / a² = 1 S⊕ — so a_HZ = √(L / L☉).',
    missionGoal: 'Use the inverse-square luminosity scaling law to find the Earth-equivalent habitable orbit around a 2.25 L☉ star.',
    formulaReveal:
      'Stellar flux: S / S⊕ = (L / L☉) / a²\nEarth-like orbit (S = 1 S⊕):\n\na_HZ = √(L / L☉) AU\nFor L = 2.25 L☉ → a_HZ = √2.25 = 1.50 AU',
    setup: { defaults: { starLuminosity: 2.25, planetDistance: 0.75, albedo: 0.3, moonDistance: 6.0 }, locked: ['albedo', 'moonDistance'] },
    question: {
      prompt: 'At what orbital distance (in AU) around a 2.25 L☉ star does a planet receive the same stellar flux as Earth?',
      numericTarget: { unit: 'AU', expectedValue: 1.5, tolerancePercent: 3 },
      consequenceFeedback: {
        too_low: 'Take the square root of 2.25: what number times itself equals 2.25?',
        too_high: 'Remember distance scales with √L, not L directly — √2.25 is less than 2.25.',
        correct: '1.50 AU! Check it: 2.25 / (1.5)² = 2.25 / 2.25 = 1.00 S⊕.',
      },
    },
    example: {
      problem: 'A bright star has luminosity 4 L☉. Where is its Earth-equivalent orbit?',
      steps: ['Use a_HZ = √(L / L☉).', 'Compute √4 = 2.0 AU.'],
      answer: '2.0 AU from the star.',
    },
    hints: [
      'Earth-equivalent insolation happens when L / a² = 1.',
      'Solve for a: a = √L.',
      'Calculate √2.25 (hint: 15² = 225).',
    ],
    practice: [
      {
        prompt: 'A red dwarf has luminosity 0.01 L☉. What is its Earth-equivalent orbit distance in AU?',
        numeric: { value: 0.1, unit: 'AU', tolerancePercent: 3 },
        solution: 'a_HZ = √0.01 = 0.10 AU.',
      },
      {
        prompt: 'A planet orbits a 1 L☉ star at 0.5 AU. How many times Earth’s solar flux (S⊕) does it receive?',
        numeric: { value: 4, unit: 'S⊕', tolerancePercent: 3 },
        solution: 'S = L / a² = 1 / (0.5)² = 1 / 0.25 = 4 S⊕.',
      },
      {
        prompt: 'Why are habitable-zone planets around dim red dwarfs often tidally locked (one side always facing the star)?',
        choices: {
          options: [
            'Their habitable zone lies very close to the star, where strong tidal gravity slows the planet’s spin',
            'Red dwarfs have no gravity beyond 1 AU',
            'Red light stops planets from rotating',
            'Red dwarfs only form moonless gas giants',
          ],
          correct: 0,
        },
        solution: 'Because r_HZ ∝ √L shrinks to ~0.05–0.2 AU around red dwarfs, stellar tidal forces (∝ 1/d³) rapidly synchronize the planet’s rotation.',
      },
    ],
  },
  '7.2': {
    briefing:
      'Without greenhouse gases, a planet settles at its radiative equilibrium temperature: T_eq = 278.5 K × (L × (1 − A))^(1/4) / √a. Earth (L = 1, a = 1 AU, Bond albedo A = 0.30) sits near 255 K, and its natural atmosphere adds +33 K of greenhouse warming.',
    missionGoal: 'Calculate Earth’s airless equilibrium temperature (in Kelvin) for L = 1 L☉, a = 1 AU, and Bond albedo A = 0.30.',
    formulaReveal:
      'T_eq = 278.5 × (1 − A)^(1/4) / √a\n\nFor Earth (A = 0.30, a = 1 AU):\nT_eq = 278.5 × (0.70)^0.25 ≈ 254.7 K (−18°C)',
    setup: { defaults: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 6.0 }, locked: ['starLuminosity', 'planetDistance', 'moonDistance'] },
    question: {
      prompt: 'Using T_eq = 278.5 × (1 − A)^(1/4), what is Earth’s radiative equilibrium temperature (in K) for Bond albedo A = 0.30?',
      numericTarget: { unit: 'K', expectedValue: 254.7, tolerancePercent: 2 },
      consequenceFeedback: {
        too_low: 'First find 1 − 0.30 = 0.70, then take the fourth root (√(√0.70) ≈ 0.9147), and multiply by 278.5 K.',
        too_high: '278.5 K is for a completely black planet (A = 0). Reflecting 30% of sunlight cools it to ~255 K.',
        correct: '254.7 K (~255 K)! Without Earth’s +33 K natural greenhouse effect, our oceans would freeze solid.',
      },
    },
    example: {
      problem: 'Find T_eq at 1 AU for a high-albedo icy world with A = 0.60.',
      steps: ['Compute absorbed fraction: 1 − 0.60 = 0.40.', 'Take fourth root: (0.40)^0.25 ≈ 0.7953.', 'Multiply 278.5 × 0.7953 ≈ 221.5 K.'],
      answer: 'About 221.5 K (−52°C).',
    },
    hints: [
      'Subtract Earth’s albedo from 1: 1 − 0.30 = 0.70.',
      'A fourth root is two square roots in a row: √(√0.70) ≈ 0.9147.',
      'Multiply 278.5 × 0.9147.',
    ],
    practice: [
      {
        prompt: 'What is T_eq (in K) at 1 AU for a jet-black airless asteroid with A = 0.00?',
        numeric: { value: 278.5, unit: 'K', tolerancePercent: 2 },
        solution: 'T_eq = 278.5 × (1 − 0)^0.25 / √1 = 278.5 K.',
      },
      {
        prompt: 'With Earth’s equilibrium temperature at 255 K and a +33 K natural greenhouse effect, what is Earth’s average surface temperature in Kelvin?',
        numeric: { value: 288, unit: 'K', tolerancePercent: 2 },
        solution: '255 K + 33 K = 288 K (about +15°C / 59°F).',
      },
      {
        prompt: 'Venus has a higher Bond albedo (~0.76) than Earth (~0.30), so its equilibrium temperature is actually lower (~227 K). Why is Venus’s real surface a scorching 735 K?',
        choices: {
          options: [
            'A crushing CO₂ atmosphere drives a runaway greenhouse effect of over +500 K',
            'Venus’s clouds absorb 100% of all starlight',
            'Venus orbits closer to Jupiter than Earth does',
            'Venus spins faster than any other planet',
          ],
          correct: 0,
        },
        solution: 'Venus’s 90-bar CO₂ atmosphere traps thermal infrared radiation so strongly that surface temperatures exceed the melting point of lead!',
      },
    ],
  },
  '7.3': {
    briefing:
      'Tidal force comes from the difference in gravity across a body, so it obeys an inverse-cube law (F_tidal ∝ 1 / d³). If a moon gets closer than the fluid Roche limit — d_R ≈ 2.44 × R_p × (ρ_p / ρ_m)^(1/3) — tidal stretching overcomes the moon’s self-gravity and shreds it into rings.',
    missionGoal: 'Calculate how many times stronger tides become when a moon’s orbital distance is cut in half (from 6 R⊕ to 3 R⊕).',
    formulaReveal:
      'Tidal force scaling:\nF_new / F_old = (d_old / d_new)³\n\nHalving distance (6 R⊕ → 3 R⊕):\n(6 / 3)³ = 2³ = 8× stronger tides!',
    setup: { defaults: { starLuminosity: 1.0, planetDistance: 1.0, albedo: 0.3, moonDistance: 3.0 }, locked: ['starLuminosity', 'planetDistance', 'albedo'] },
    question: {
      prompt: 'If a moon moves to half its original distance (from 6 R⊕ to 3 R⊕), how many times stronger do its tides become?',
      numericTarget: { unit: '×', expectedValue: 8, tolerancePercent: 2 },
      consequenceFeedback: {
        too_low: '4× is the inverse-square gravity change — tidal stretching uses the inverse-CUBE law (2³)!',
        too_high: 'Cube the factor of 2: 2 × 2 × 2 = 8.',
        correct: '8× stronger tides! Billions of years ago when our Moon orbited much closer to Earth, ocean tides were hundreds of meters tall.',
      },
    },
    example: {
      problem: 'A moon moves to twice its original distance. By what factor do tides change?',
      steps: ['Use (d_old / d_new)³ = (1 / 2)³.', '(1 / 2)³ = 1/8 = 0.125×.'],
      answer: 'Tides drop to one-eighth (1/8) of their original strength.',
    },
    hints: [
      'Tidal force scales as 1 / d³, not 1 / d².',
      'Find the distance ratio: d_old / d_new = 6 / 3 = 2.',
      'Cube that ratio: 2³ = 2 × 2 × 2.',
    ],
    practice: [
      {
        prompt: 'What is the fluid Roche limit (in R⊕) for an Earth-density planet (5.51 g/cm³) and Moon-density satellite (3.34 g/cm³), using d_R = 2.44 × (5.51 / 3.34)^(1/3)?',
        numeric: { value: 2.88, unit: 'R⊕', tolerancePercent: 3 },
        solution: '(5.51 / 3.34)^(1/3) ≈ 1.182, and 2.44 × 1.182 ≈ 2.88 R⊕.',
      },
      {
        prompt: 'How many high tides occur on an idealized ocean planet during one full 24-hour rotation under a single moon?',
        numeric: { value: 2, unit: 'high tides', tolerancePercent: 2 },
        solution: 'Differential gravity creates two bulges — one facing the Moon and one on the opposite side — producing 2 high tides per day.',
      },
      {
        prompt: 'When do “spring tides” (the highest high tides and lowest low tides of the month) occur?',
        choices: {
          options: [
            'At New Moon and Full Moon, when Sun and Moon tidal pulls align',
            'Only during the March Equinox',
            'At First Quarter and Last Quarter',
            'Only during solar eclipses',
          ],
          correct: 0,
        },
        solution: 'At New and Full Moon, the Sun, Earth, and Moon line up so solar and lunar tidal bulges reinforce each other.',
      },
    ],
  },
  '8.1': {
    briefing:
      'A telescope’s light-gathering power depends on the surface area of its primary mirror or lens: A = π(D/2)². Comparing two telescopes simplifies neatly to the square of their diameter ratio: LGP₁ / LGP₂ = (D₁ / D₂)².',
    missionGoal: 'Calculate how many times more starlight a 1.0 m observatory mirror collects than a 0.25 m backyard telescope.',
    formulaReveal:
      'Light-Gathering Power Ratio:\nLGP₁ / LGP₂ = (D₁ / D₂)²\n\nFor 1.0 m vs 0.25 m:\n(1.0 / 0.25)² = 4² = 16× more light!',
    setup: { defaults: { aperture: 1.0, wavelengthUm: 0.55, separation: 1.5, seeing: 0 }, locked: ['wavelengthUm', 'separation', 'seeing'] },
    question: {
      prompt: 'A 1.0 m observatory mirror is 4 times wider than a 0.25 m backyard telescope. How many times more light does the 1.0 m mirror collect?',
      numericTarget: { unit: '×', expectedValue: 16, tolerancePercent: 2 },
      consequenceFeedback: {
        too_low: '4× is the diameter ratio — square it (4²) to get the collecting AREA ratio!',
        too_high: 'Square the diameter ratio (1.0 ÷ 0.25 = 4): 4 × 4 = 16.',
        correct: '16× more starlight! That lets the 1.0 m mirror reach stars 3 full magnitudes fainter in the same exposure time.',
      },
    },
    example: {
      problem: 'How many times more light does a 30 cm mirror gather than a 10 cm refractor?',
      steps: ['Find the diameter ratio: 30 / 10 = 3.', 'Square the ratio: 3² = 9.'],
      answer: '9× as much light.',
    },
    hints: [
      'Light-gathering power is proportional to mirror area, A ∝ D².',
      'Divide the larger diameter by the smaller: 1.0 / 0.25 = 4.',
      'Square that number: 4² = 4 × 4.',
    ],
    practice: [
      {
        prompt: 'A 10 m Keck mirror is 5× wider than a 2 m telescope. How many times more light does Keck collect?',
        numeric: { value: 25, unit: '×', tolerancePercent: 2 },
        solution: '(10 / 2)² = 5² = 25× more light.',
      },
      {
        prompt: 'By the inverse-square law of light (F ∝ 1/d²), if a star were moved 3× farther away, to what fraction (as a decimal, e.g. 0.25) would its brightness drop?',
        numeric: { value: 0.111, unit: '×', tolerancePercent: 5 },
        solution: '1 / 3² = 1/9 ≈ 0.111 (one-ninth as bright).',
      },
      {
        prompt: 'Why do modern giant research telescopes use curved mirrors (reflectors) instead of giant glass lenses (refractors)?',
        choices: {
          options: [
            'Mirrors can be supported from behind, avoid chromatic aberration, and don’t absorb infrared/UV light',
            'Lenses cannot focus starlight in space',
            'Mirrors double the speed of light',
            'Refractors only work during the daytime',
          ],
          correct: 0,
        },
        solution: 'Large glass lenses sag under their own weight when held only by their edges, split colors (chromatic aberration), and absorb UV/IR wavelengths.',
      },
    ],
  },
  '8.2': {
    briefing:
      'Waves of light diffracting past a circular mirror aperture set a fundamental sharpness limit — the Rayleigh criterion: θ (arcsec) = 1.22 × (λ / D) × 206,265 ≈ 0.2516 × λ_µm / D_m. Smaller θ means sharper detail!',
    missionGoal: 'Compute the Hubble Space Telescope’s diffraction limit (in arcseconds) at visible green light λ = 0.55 µm with its D = 2.4 m mirror.',
    formulaReveal:
      'Rayleigh Diffraction Limit:\nθ = 0.2516 × λ_µm / D_m\n\nFor Hubble (D = 2.4 m, λ = 0.55 µm):\nθ = 0.2516 × 0.55 / 2.4 ≈ 0.058″',
    setup: { defaults: { aperture: 2.4, wavelengthUm: 0.55, separation: 0.08, seeing: 0 }, locked: ['seeing'] },
    question: {
      prompt: 'Using θ = 0.2516 × λ_µm / D_m, what is Hubble’s diffraction limit (in arcseconds) at λ = 0.55 µm with D = 2.4 m?',
      numericTarget: { unit: '″', expectedValue: 0.058, tolerancePercent: 4 },
      consequenceFeedback: {
        too_low: 'Multiply 0.2516 × 0.55 ≈ 0.1384, then divide by 2.4 m.',
        too_high: 'Remember to divide by 2.4 m: 0.1384 / 2.4 is about 0.058 arcseconds!',
        correct: '0.058″! That’s sharp enough to distinguish two fireflies 10 meters apart from 35 kilometers away.',
      },
    },
    example: {
      problem: 'Find the diffraction limit of a 0.50 m space telescope at λ = 0.55 µm.',
      steps: ['Multiply 0.2516 × 0.55 = 0.1384.', 'Divide by D = 0.50 m: 0.1384 / 0.50 ≈ 0.277″.'],
      answer: 'About 0.28 arcseconds.',
    },
    hints: [
      'Use θ = 0.2516 × λ_µm / D_m.',
      'Numerator: 0.2516 × 0.55 ≈ 0.1384.',
      'Divide 0.1384 by Hubble’s 2.4 m aperture.',
    ],
    practice: [
      {
        prompt: 'What is the diffraction limit (in arcseconds) of a 1.0 m space telescope at λ = 0.55 µm?',
        numeric: { value: 0.138, unit: '″', tolerancePercent: 4 },
        solution: 'θ = 0.2516 × 0.55 / 1.0 ≈ 0.138″.',
      },
      {
        prompt: 'What is the diffraction limit (in arcseconds) of JWST (D = 6.5 m) at near-infrared λ = 2.0 µm?',
        numeric: { value: 0.077, unit: '″', tolerancePercent: 4 },
        solution: 'θ = 0.2516 × 2.0 / 6.5 ≈ 0.077″.',
      },
      {
        prompt: 'How does switching from red light (0.65 µm) to blue light (0.45 µm) affect a space telescope’s diffraction limit?',
        choices: {
          options: [
            'Resolution gets sharper (smaller θ) because shorter wavelengths diffract less',
            'Resolution gets blurrier (larger θ)',
            'Wavelength has no effect on diffraction',
            'The mirror collects half as much light',
          ],
          correct: 0,
        },
        solution: 'Since θ ∝ λ / D, shorter (bluer) wavelengths produce smaller Airy disks and finer angular resolution.',
      },
    ],
  },
  '8.3': {
    briefing:
      'Two obstacles challenge astronomers: Earth’s turbulent air (“seeing”) blurs visible images to ~0.5″–1.5″, and longer infrared/radio wavelengths diffract more strongly (θ ∝ λ / D). Matching visible sharpness at a longer wavelength requires scaling up the mirror diameter in direct proportion to λ.',
    missionGoal: 'Determine how many times wider an infrared telescope (λ = 2.2 µm) must be than a visible telescope (λ = 0.55 µm) to achieve the exact same angular resolution.',
    formulaReveal:
      'For equal diffraction limit θ:\nλ_IR / D_IR = λ_vis / D_vis  ⇒  D_IR / D_vis = λ_IR / λ_vis\n\n2.2 µm / 0.55 µm = 4× wider mirror!',
    setup: { defaults: { aperture: 4.0, wavelengthUm: 2.2, separation: 0.14, seeing: 0 }, locked: ['separation', 'seeing'] },
    question: {
      prompt: 'Infrared light at λ = 2.2 µm has 4× the wavelength of visible light at λ = 0.55 µm. How many times wider must an infrared mirror be to match a visible mirror’s diffraction limit?',
      numericTarget: { unit: '×', expectedValue: 4, tolerancePercent: 2 },
      consequenceFeedback: {
        too_low: 'Check the ratio λ_IR / λ_vis = 2.2 / 0.55 — D must increase by that exact same factor!',
        too_high: 'Diffraction limit scales linearly with λ / D (not squared): 2.2 / 0.55 = 4×.',
        correct: '4× wider! And at radio wavelengths (centimeters long), astronomers link dishes across entire continents (interferometry) to simulate a planet-sized aperture.',
      },
    },
    example: {
      problem: 'A telescope observes at λ = 1.65 µm instead of 0.55 µm. How much wider must its mirror be for equal sharpness?',
      steps: ['Take the wavelength ratio: 1.65 / 0.55 = 3.', 'Mirror diameter scales linearly with λ, so D must be 3× wider.'],
      answer: '3× wider.',
    },
    hints: [
      'The Rayleigh limit is θ ∝ λ / D.',
      'To keep θ constant when λ increases, D must increase by the same factor.',
      'Compute 2.2 ÷ 0.55.',
    ],
    practice: [
      {
        prompt: 'A ground telescope has a diffraction limit of 0.03″, but sits under 1.20″ atmospheric seeing. Using θ_eff = √(θ_diff² + θ_seeing²), what is its effective resolution in arcseconds?',
        numeric: { value: 1.2, unit: '″', tolerancePercent: 3 },
        solution: '√(0.03² + 1.20²) = √1.4409 ≈ 1.20″ — atmospheric seeing completely dominates!',
      },
      {
        prompt: 'What technology lets giant ground telescopes like Keck and VLT cancel atmospheric twinkling in real time?',
        choices: {
          options: [
            'Adaptive optics — laser guide stars and deformable mirrors flexing hundreds of times per second',
            'Heating the telescope dome to match the Sun',
            'Pointing the telescope only at the horizon',
            'Replacing the mirror with a tinted glass filter',
          ],
          correct: 0,
        },
        solution: 'Adaptive optics measures wavefront distortion from a laser guide star and bends a thin mirror up to 1,000 times per second to restore near-space sharpness.',
      },
      {
        prompt: 'Why must X-ray and far-infrared observatories like Chandra and JWST be placed in space?',
        choices: {
          options: [
            'Earth’s atmosphere absorbs almost all X-rays and most infrared light before they reach the ground',
            'X-rays only travel in a vacuum and stop at clouds',
            'Space is warmer for infrared detectors',
            'Ground telescopes cannot point south of the equator',
          ],
          correct: 0,
        },
        solution: 'Water vapor blocks most infrared bands and upper-atmosphere ozone/oxygen block X-rays and UV, leaving only narrow optical and radio “windows” at the ground.',
      },
    ],
  },
};
