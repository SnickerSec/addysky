import { UNITS, type Topic, type Unit } from './units';

/**
 * University of Alabama AY 101 (Introductory Astronomy) and AY 102 (its lab), laid out over the topics
 * on the Study page. Course details, AY 101's questions and AY 102's lab subjects and rules are from
 * the department's course and syllabus pages; AY 101's module order follows past syllabi. Section calendars and exam dates are in Blackboard, so this
 * is a guide, not her actual schedule.
 *
 * Topics are referenced by their OpenStax `reading` slug in units.ts.
 */
export interface CourseModule {
  title: string;
  /** What this part of the course is about, in one line. */
  summary: string;
  readings: string[];
  /** Something to know about this week, like a quiz. */
  note?: string;
  /** Hands-on activities in the app that match this lab: a /course/labs activity or a Free Lab simulator. */
  activities?: LabActivity[];
}

export interface LabActivity {
  label: string;
  href: string;
}

const sim = (label: string, id: string): LabActivity => ({ label: `${label} simulator`, href: `/sandbox?sim=${id}` });
const lab = (label: string, id: string): LabActivity => ({ label, href: `/course/labs#${id}` });

export interface Course {
  code: string;
  name: string;
  credits: string;
  catalog: string;
  /** Department course page with the official syllabus. */
  officialUrl: string;
  /** The syllabus as a PDF. */
  pdfUrl: string;
  /** How the course runs, one fact per line. */
  details: string[];
  /** What the numbered modules are called, like "Lab". Unset means plain numbers. */
  moduleLabel?: string;
  /** Shown above the module list. */
  scheduleNote?: string;
  /** The course's own "basic questions", each with the topic that answers it. */
  questions?: Array<{ prompt: string; reading: string }>;
  modules: CourseModule[];
}

export const AY101: Course = {
  code: 'AY 101',
  name: 'Introductory Astronomy',
  credits: '3 credit hours',
  catalog:
    'A one-semester survey of the history of astronomy, planetary systems (especially our own Solar System), and the nature and evolution of stars, galaxies and the Universe. Mostly descriptive, with little math.',
  officialUrl:
    'https://astronomy.ua.edu/undergraduate-program/course-resources-astronomy/astronomy-course-descriptions/ay-101-introductory-astronomy/',
  pdfUrl: 'https://astronomy.ua.edu/wp-content/uploads/sites/2/2016/04/Astronomy-101-Syllabus-1.pdf',
  details: [
    'Meets 2–3 times a week, 3 hours in total.',
    'Lectures use images from telescopes on the ground and in space.',
    'Includes rooftop observing sessions at Gallalee Hall.',
    'Counts toward the N (natural science) core requirement only when AY 102 is also taken.',
    'Want more depth and math? AY 204 and AY 206 cover the same topics over two semesters, using algebra and trigonometry.',
  ],
  questions: [
    { prompt: 'Why does the Earth have seasons?', reading: '4-2-the-seasons' },
    { prompt: 'Why does the Moon have phases?', reading: '4-5-phases-and-motions-of-the-moon' },
    { prompt: 'Why did ancient people believe the Earth is not moving?', reading: '2-2-ancient-astronomy' },
    { prompt: 'Why are there different kinds of planets in our Solar System?', reading: '14-3-formation-of-the-solar-system' },
    { prompt: 'How do stars shine?', reading: '16-2-mass-energy-and-the-theory-of-relativity' },
    { prompt: 'How do stars evolve and die?', reading: '22-1-evolution-from-the-main-sequence-to-red-giants' },
    { prompt: 'What are black holes?', reading: '24-5-black-holes' },
    { prompt: 'How do we know our Universe is expanding?', reading: '26-5-the-expanding-universe' },
    { prompt: 'Why is the sky dark at night?', reading: '29-1-the-age-of-the-universe' },
    { prompt: 'What is the nature of “dark matter” and “dark energy”?', reading: '29-5-what-is-the-universe-really-made-of' },
    { prompt: 'Is there life elsewhere in the Universe?', reading: '30-3-searching-for-life-beyond-earth' },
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
    'The lab that goes with AY 101: observing the Sun, the Moon and daytime sky, plus indoor work analyzing stellar spectra, exploring the celestial sphere and studying astronomical photographs. Take it with AY 101 or after it.',
  officialUrl:
    'https://astronomy.ua.edu/undergraduate-program/course-resources-astronomy/astronomy-course-descriptions/ay-102-introductory-astronomy-laboratory/',
  pdfUrl: 'https://astronomy.ua.edu/wp-content/uploads/sites/2/2016/04/Astronomy-102-Syllabus.pdf',
  details: [
    'Meets once a week for 3 hours in 310 or 313 Gallalee Hall.',
    'Bring the lab manual, a scientific calculator and a registered clicker every week. The lab doesn’t supply them.',
    'Spend at least an hour preparing: read the whole lab, questions included, and review the matching AY 101 notes or textbook.',
    'Each lab opens with 10–15 minutes of background, and may include a pre-test and clicker questions. Take notes: they’re what the quizzes cover.',
    'Work in small groups and hand in the report before you leave.',
    'Grade: 60% the average of lab scores, 40% the average of 3 quizzes. The third quiz is at the last meeting and isn’t optional.',
    'A missed lab counts as 0. To make one up, ask both instructors first, attend another section the same week, and attach the tracking form.',
    'The last lab is optional, and doing it can replace one missed lab score.',
    'If you can’t make a quiz, email your instructor before the lab. For an emergency, bring a doctor’s note within a week.',
  ],
  moduleLabel: 'Lab',
  scheduleNote:
    'Labs follow the order of a past AY 102 lab schedule (spring 2017). Check your own section’s schedule for dates.',
  modules: [
    {
      title: 'The sky',
      summary: 'Find your way around the celestial sphere and follow the Sun’s yearly path.',
      readings: ['2-1-the-sky-above', '4-2-the-seasons'],
      activities: [sim('Seasons', 'seasons_tilt')],
    },
    {
      title: 'Lenses and telescopes',
      summary: 'How lenses focus light, and why a bigger telescope sees fainter and sharper.',
      readings: ['6-1-telescopes', '5-1-the-behavior-of-light'],
      activities: [sim('Telescope', 'telescope_optics')],
    },
    {
      title: 'Spectra and the solar spectrum',
      summary: 'Spread light into its colors and identify elements from their lines.',
      readings: ['5-3-spectroscopy-in-astronomy', '5-5-formation-of-spectral-lines', '5-2-the-electromagnetic-spectrum'],
      activities: [sim('Star spectra', 'stellar_spectra')],
    },
    {
      title: 'Lunar surface',
      summary: 'Maria, highlands and craters, and dating a surface by counting craters.',
      readings: ['9-2-the-lunar-surface', '9-3-impact-craters', '4-5-phases-and-motions-of-the-moon'],
      activities: [lab('Count craters to date the Moon’s surface', 'craters'), sim('Moon phases', 'moon_eclipses')],
      note: 'Quiz 1 is this week. It covers Labs 1–3.',
    },
    {
      title: 'The Sun and solar activity',
      summary: 'Sunspots, the solar cycle, flares and the corona.',
      readings: ['15-1-the-structure-and-composition-of-the-sun', '15-2-the-solar-cycle', '15-3-solar-activity-above-the-photosphere'],
      activities: [lab('Time the Sun’s spin with a sunspot', 'sunspots')],
    },
    {
      title: 'Parallax',
      summary: 'Measure how far away a star is from how it shifts against the background.',
      readings: ['19-2-surveying-the-stars'],
      activities: [lab('Measure a star’s parallax', 'parallax')],
    },
    {
      title: 'The H-R diagram',
      summary: 'Compare how bright stars are, sort them O B A F G K M, and place them on the H-R diagram.',
      readings: ['17-1-the-brightness-of-stars', '17-3-the-spectra-of-stars-and-brown-dwarfs', '18-4-the-h-r-diagram'],
      activities: [sim('H-R diagram', 'hr_diagram')],
    },
    {
      title: 'Distribution of clusters in the galaxy',
      summary: 'Use where globular clusters sit to find the center of our galaxy.',
      readings: ['22-2-star-clusters', '25-1-the-architecture-of-the-galaxy'],
      activities: [lab('Find the galaxy’s center from globular clusters', 'clusters')],
      note: 'Quiz 2 is this week. It covers Labs 4–7.',
    },
    {
      title: 'The Milky Way',
      summary: 'Our galaxy’s disk, bulge and halo, and the dust that hides parts of it.',
      readings: ['25-1-the-architecture-of-the-galaxy', '20-1-the-interstellar-medium'],
      activities: [lab('Map the Milky Way and see through its dust', 'milkyway')],
    },
    {
      title: 'Galaxies and clusters of galaxies',
      summary: 'Classify galaxies by shape and see how they gather into clusters.',
      readings: ['26-2-types-of-galaxies', '28-3-the-distribution-of-galaxies-in-space'],
      activities: [lab('Sort galaxies by shape', 'galaxies')],
    },
    {
      title: 'Galactic redshifts and cosmology',
      summary: 'Measure redshifts and find how fast galaxies move away.',
      readings: ['5-6-the-doppler-effect', '26-5-the-expanding-universe', '26-4-the-extragalactic-distance-scale'],
      activities: [sim('Doppler and redshift', 'doppler_redshift')],
    },
    {
      title: 'The orbital motion of planets',
      summary: 'Retrograde motion, Kepler’s laws and Newton’s gravity.',
      readings: ['2-2-ancient-astronomy', '3-1-the-laws-of-planetary-motion', '3-2-newtons-great-synthesis'],
      activities: [sim('Kepler orbit', 'kepler_orbits')],
      note: 'Quiz 3 is this week and isn’t optional. It covers Labs 8–11. This lab is the optional make-up: doing it can replace one missed lab score.',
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
