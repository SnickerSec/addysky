import { UNITS, type Topic, type Unit } from './units';

/**
 * University of Alabama AY 101 (Introductory Astronomy) and AY 102 (its lab), laid out over the topics
 * on the Study page. AY 102's labs and both courses' details follow the department's course pages;
 * AY 101's order follows past syllabi. Section calendars and exam dates are in Blackboard, so this
 * is a guide, not her actual schedule.
 *
 * Topics are referenced by their OpenStax `reading` slug in units.ts.
 */
export interface CourseModule {
  title: string;
  /** What this part of the course is about, in one line. */
  summary: string;
  readings: string[];
}

export interface Course {
  code: string;
  name: string;
  credits: string;
  catalog: string;
  /** Department course page with the official syllabus. */
  officialUrl: string;
  /** How the course runs, one fact per line. */
  details: string[];
  modules: CourseModule[];
}

export const AY101: Course = {
  code: 'AY 101',
  name: 'Introductory Astronomy',
  credits: '3 credit hours',
  catalog:
    'A one-semester survey for non-majors: the history of astronomy, the Solar System and other planetary systems, and how stars, galaxies and the Universe change over time. Mostly descriptive, with little math.',
  officialUrl:
    'https://astronomy.ua.edu/undergraduate-program/course-resources-astronomy/astronomy-course-descriptions/ay-101-introductory-astronomy/',
  details: [
    'Meets 2–3 times a week, 3 hours in total.',
    'Lectures use images from telescopes on the ground and in space.',
    'Includes rooftop observing sessions at Gallalee Hall.',
    'Counts toward the N (natural science) core requirement when taken with AY 102.',
  ],
  modules: [
    {
      title: 'Our place in the universe',
      summary: 'How big everything is, and how scientists decide what’s true.',
      readings: ['1-6-a-tour-of-the-universe', '1-2-the-nature-of-science'],
    },
    {
      title: 'The sky',
      summary: 'The celestial sphere, seasons, Moon phases and eclipses.',
      readings: ['2-1-the-sky-above', '4-2-the-seasons', '4-5-phases-and-motions-of-the-moon', '4-7-eclipses-of-the-sun-and-moon'],
    },
    {
      title: 'The history of astronomy',
      summary: 'From an Earth-centered sky to Kepler, Galileo and Newton.',
      readings: [
        '2-2-ancient-astronomy',
        '2-4-the-birth-of-modern-astronomy',
        '3-1-the-laws-of-planetary-motion',
        '3-2-newtons-great-synthesis',
        '3-3-newtons-universal-law-of-gravitation',
        '3-5-motions-of-satellites-and-spacecraft',
        '4-6-ocean-tides-and-the-moon',
      ],
    },
    {
      title: 'Light and telescopes',
      summary: 'What light is, what spectra reveal, the Doppler effect and telescopes.',
      readings: [
        '5-1-the-behavior-of-light',
        '5-2-the-electromagnetic-spectrum',
        '5-3-spectroscopy-in-astronomy',
        '5-5-formation-of-spectral-lines',
        '5-6-the-doppler-effect',
        '6-1-telescopes',
        '6-5-observations-outside-earths-atmosphere',
      ],
    },
    {
      title: 'How the solar system formed',
      summary: 'From a spinning cloud to planets, and how we know it’s 4.6 billion years old.',
      readings: ['7-1-overview-of-our-planetary-system', '14-3-formation-of-the-solar-system', '7-3-dating-planetary-surfaces'],
    },
    {
      title: 'Rocky planets',
      summary: 'Surfaces, atmospheres and the greenhouse effect.',
      readings: ['10-6-divergent-planetary-evolution', '9-2-the-lunar-surface', '9-3-impact-craters'],
    },
    {
      title: 'Giant planets and leftovers',
      summary: 'Jupiter to Neptune, their moons and rings, asteroids, comets and mass extinctions.',
      readings: [
        '11-2-the-giant-planets',
        '12-1-ring-and-moon-systems-introduced',
        '13-1-asteroids',
        '13-3-the-long-haired-comets',
        '8-5-cosmic-influences-on-the-evolution-of-earth',
      ],
    },
    {
      title: 'Exoplanets',
      summary: 'How planets around other stars are found, and what they’re like.',
      readings: ['21-4-planets-beyond-the-solar-system-search-and-discovery', '21-5-exoplanets-everywhere-what-we-are-learning'],
    },
    {
      title: 'The Sun',
      summary: 'Its layers, sunspots, flares and how fusion powers it.',
      readings: [
        '15-1-the-structure-and-composition-of-the-sun',
        '15-2-the-solar-cycle',
        '15-3-solar-activity-above-the-photosphere',
        '16-2-mass-energy-and-the-theory-of-relativity',
      ],
    },
    {
      title: 'Measuring stars',
      summary: 'Brightness, distance, temperature and mass, all on the H-R diagram.',
      readings: [
        '17-1-the-brightness-of-stars',
        '19-2-surveying-the-stars',
        '17-3-the-spectra-of-stars-and-brown-dwarfs',
        '18-2-measuring-stellar-masses',
        '18-4-the-h-r-diagram',
      ],
    },
    {
      title: 'Lives of stars',
      summary: 'Star birth, the main sequence, star clusters and red giants.',
      readings: ['20-1-the-interstellar-medium', '21-1-star-formation', '22-1-evolution-from-the-main-sequence-to-red-giants', '22-2-star-clusters'],
    },
    {
      title: 'How stars die',
      summary: 'White dwarfs, supernovae, neutron stars and black holes.',
      readings: [
        '23-1-the-death-of-low-mass-stars',
        '23-2-evolution-of-massive-stars-an-explosive-finish',
        '23-4-pulsars-and-the-discovery-of-neutron-stars',
        '24-5-black-holes',
      ],
    },
    {
      title: 'Galaxies',
      summary: 'The Milky Way, other galaxies, quasars and supermassive black holes.',
      readings: [
        '25-1-the-architecture-of-the-galaxy',
        '26-2-types-of-galaxies',
        '27-1-quasars',
        '27-2-supermassive-black-holes-what-quasars-really-are',
      ],
    },
    {
      title: 'The expanding universe',
      summary: 'Distances to galaxies, Hubble’s law and how galaxies evolve.',
      readings: ['26-4-the-extragalactic-distance-scale', '26-5-the-expanding-universe', '28-1-observations-of-distant-galaxies'],
    },
    {
      title: 'The Big Bang',
      summary: 'Why the sky is dark at night, the first moments, the oldest light and inflation.',
      readings: ['29-1-the-age-of-the-universe', '29-3-the-beginning-of-the-universe', '29-4-the-cosmic-microwave-background', '29-6-the-inflationary-universe'],
    },
    {
      title: 'Dark matter and dark energy',
      summary: 'What the universe is really made of, and its large-scale structure.',
      readings: ['28-4-the-challenge-of-dark-matter', '28-3-the-distribution-of-galaxies-in-space', '29-5-what-is-the-universe-really-made-of'],
    },
    {
      title: 'Life in the universe',
      summary: 'Habitable worlds, astrobiology and the search for intelligent life.',
      readings: ['30-1-the-cosmic-context-for-life', '30-3-searching-for-life-beyond-earth', '30-4-the-search-for-extraterrestrial-intelligence'],
    },
  ],
};

export const AY102: Course = {
  code: 'AY 102',
  name: 'Introductory Astronomy Lab',
  credits: '1 credit hour, with AY 101',
  catalog:
    'Hands-on indoor labs on the sky, telescopes, the Moon, the Sun, stars, star clusters and galaxies. Take it with AY 101 or after it.',
  officialUrl:
    'https://astronomy.ua.edu/undergraduate-program/course-resources-astronomy/astronomy-course-descriptions/ay-102-introductory-astronomy-laboratory/',
  details: [
    'Meets once a week for 3 hours in Gallalee Hall.',
    'Plan on about an hour of prep before each lab.',
    'Each session: a short intro, group work, then a lab report due before you leave.',
    'Bring the AY 102 lab manual, a scientific calculator, a registered clicker, and your AY 101 book and notes.',
    'Grade: 60% lab exercises, 40% three quizzes.',
  ],
  modules: [
    {
      title: 'The sky and the Sun’s yearly path',
      summary: 'How the sky looks from Tuscaloosa, and how the Sun’s path shifts with the seasons.',
      readings: ['2-1-the-sky-above', '4-2-the-seasons'],
    },
    {
      title: 'Lenses and telescopes',
      summary: 'How lenses focus light, and why a bigger telescope sees fainter and sharper.',
      readings: ['6-1-telescopes', '5-1-the-behavior-of-light'],
    },
    {
      title: 'Parallax',
      summary: 'Measure how far away a star is from how it shifts against the background.',
      readings: ['19-2-surveying-the-stars'],
    },
    {
      title: 'The Moon’s surface',
      summary: 'Maria, highlands and craters, and dating a surface by counting craters.',
      readings: ['9-2-the-lunar-surface', '9-3-impact-craters', '4-5-phases-and-motions-of-the-moon'],
    },
    {
      title: 'Light spectra and the Sun’s spectrum',
      summary: 'Spread light into its colors and identify elements from their lines.',
      readings: ['5-3-spectroscopy-in-astronomy', '5-5-formation-of-spectral-lines', '5-2-the-electromagnetic-spectrum'],
    },
    {
      title: 'The Sun and solar activity',
      summary: 'Sunspots, the solar cycle, flares and the corona.',
      readings: ['15-1-the-structure-and-composition-of-the-sun', '15-2-the-solar-cycle', '15-3-solar-activity-above-the-photosphere'],
    },
    {
      title: 'How the planets move',
      summary: 'Retrograde motion, Kepler’s laws and Newton’s gravity.',
      readings: ['2-2-ancient-astronomy', '3-1-the-laws-of-planetary-motion', '3-2-newtons-great-synthesis'],
    },
    {
      title: 'Brightness, H-R diagrams and spectral types',
      summary: 'Sort stars by brightness, temperature and spectral class.',
      readings: ['17-1-the-brightness-of-stars', '17-3-the-spectra-of-stars-and-brown-dwarfs', '18-4-the-h-r-diagram'],
    },
    {
      title: 'Globular clusters and the Milky Way',
      summary: 'Use where globular clusters sit to find the center of our galaxy.',
      readings: ['22-2-star-clusters', '25-1-the-architecture-of-the-galaxy'],
    },
    {
      title: 'Galaxies and cosmic expansion',
      summary: 'Classify galaxies, find clusters, and measure how fast galaxies move away.',
      readings: ['26-2-types-of-galaxies', '28-3-the-distribution-of-galaxies-in-space', '5-6-the-doppler-effect', '26-5-the-expanding-universe'],
    },
  ],
};

export const UA_COURSES = [AY101, AY102] as const;

const BY_READING = new Map<string, { unit: Unit; topic: Topic }>(
  UNITS.flatMap((unit) => unit.topics.map((topic) => [topic.reading, { unit, topic }] as const)),
);

export function courseTopics(module: CourseModule): Topic[] {
  return module.readings.flatMap((r) => {
    const hit = BY_READING.get(r);
    return hit ? [hit.topic] : [];
  });
}

export function topicByReading(reading: string): Topic | undefined {
  return BY_READING.get(reading)?.topic;
}
