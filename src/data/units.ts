/**
 * Course map: seven units in the order most intro astronomy textbooks use.
 * Every topic links to a section of OpenStax Astronomy 2e (free); topics with `nodeId` also have
 * an interactive investigation here.
 */
export interface Topic {
  title: string;
  blurb: string;
  /** Extra words she might search for. */
  keywords: string;
  /** Section slug in OpenStax Astronomy 2e. */
  reading: string;
  nodeId?: string;
}

export interface Unit {
  id: number;
  title: string;
  blurb: string;
  topics: Topic[];
}

export const readingUrl = (slug: string) => `https://openstax.org/books/astronomy-2e/pages/${slug}`;

/** "3-1-the-laws-of-planetary-motion" → "3.1" */
export const readingSection = (slug: string) => slug.split('-').slice(0, 2).join('.');

export const UNITS: Unit[] = [
  {
    id: 1,
    title: 'The sky',
    blurb: 'What you see overhead, and why it changes',
    topics: [
      { title: 'Constellations and the celestial sphere', blurb: 'How the sky is mapped and why it seems to turn.', keywords: 'stars zodiac ecliptic pole polaris', reading: '2-1-the-sky-above' },
      { title: 'Seasons', blurb: 'Why Earth’s tilt, not its distance, makes summer.', keywords: 'tilt solstice equinox axis sunlight', reading: '4-2-the-seasons', nodeId: '6.1' },
      { title: 'Moon phases', blurb: 'Why the Moon’s shape changes over a month.', keywords: 'lunar crescent gibbous full new quarter', reading: '4-5-phases-and-motions-of-the-moon', nodeId: '6.2' },
      { title: 'Tides', blurb: 'How the Moon’s gravity moves the oceans.', keywords: 'lunar ocean spring neap roche limit', reading: '4-6-ocean-tides-and-the-moon', nodeId: '7.3' },
      { title: 'Eclipses', blurb: 'When the Sun, Earth and Moon line up.', keywords: 'solar lunar umbra penumbra shadow corona', reading: '4-7-eclipses-of-the-sun-and-moon', nodeId: '6.3' },
    ],
  },
  {
    id: 2,
    title: 'Gravity and orbits',
    blurb: 'Why planets neither fall in nor fly away',
    topics: [
      { title: 'Circular orbits', blurb: 'Find the one speed that keeps a planet in a perfect circle.', keywords: 'orbital velocity speed centripetal gravity newton', reading: '3-3-newtons-universal-law-of-gravitation', nodeId: '1.1' },
      { title: 'Escape speed', blurb: 'Launch a probe fast enough that it never comes back.', keywords: 'escape velocity energy ellipse hyperbola parabola spacecraft', reading: '3-5-motions-of-satellites-and-spacecraft', nodeId: '1.2' },
      { title: 'Kepler’s laws', blurb: 'The three rules every planet’s orbit follows.', keywords: 'kepler ellipse period semimajor axis eccentricity third law', reading: '3-1-the-laws-of-planetary-motion' },
      { title: 'Newton’s laws of motion', blurb: 'Force, mass, acceleration and momentum.', keywords: 'newton inertia force momentum density', reading: '3-2-newtons-great-synthesis' },
    ],
  },
  {
    id: 3,
    title: 'Light and telescopes',
    blurb: 'How light tells us what stars are made of',
    topics: [
      { title: 'Color and temperature', blurb: 'Use a star’s color as a thermometer.', keywords: 'colour wien law blackbody peak wavelength stefan boltzmann', reading: '5-2-the-electromagnetic-spectrum', nodeId: '2.1' },
      { title: 'Spectral lines and star types', blurb: 'Read the barcode hidden in starlight.', keywords: 'spectra spectrum absorption hydrogen balmer obafgkm class elements', reading: '17-3-the-spectra-of-stars-and-brown-dwarfs', nodeId: '2.2' },
      { title: 'How light behaves', blurb: 'Waves, photons and the inverse-square law.', keywords: 'wavelength frequency photon wave inverse square aperture mirror area', reading: '5-1-the-behavior-of-light', nodeId: '8.1' },
      { title: 'Doppler shift', blurb: 'How light shows whether something is coming or going.', keywords: 'doppler effect redshift blueshift radial velocity', reading: '5-6-the-doppler-effect', nodeId: '5.1' },
      { title: 'Telescopes', blurb: 'Why bigger mirrors see fainter, sharper things.', keywords: 'mirror lens resolution refractor reflector hubble webb jwst aperture diffraction rayleigh', reading: '6-1-telescopes', nodeId: '8.2' },
      { title: 'Space telescopes & seeing', blurb: 'Beating atmospheric twinkling and infrared diffraction.', keywords: 'seeing atmosphere adaptive optics hubble jwst webb space infrared', reading: '6-5-observations-outside-earths-atmosphere', nodeId: '8.3' },
    ],
  },
  {
    id: 4,
    title: 'The solar system',
    blurb: 'Planets, moons and leftover rubble',
    topics: [
      { title: 'Tour of the solar system', blurb: 'What’s out there and how it’s arranged.', keywords: 'planets overview mercury venus earth mars jupiter saturn uranus neptune', reading: '7-1-overview-of-our-planetary-system' },
      { title: 'How the solar system formed', blurb: 'From a spinning cloud to planets.', keywords: 'nebula formation origin accretion disk', reading: '14-3-formation-of-the-solar-system' },
      { title: 'Rocky planets', blurb: 'Why Venus, Earth and Mars turned out so different.', keywords: 'terrestrial venus mars greenhouse earth mercury albedo', reading: '10-6-divergent-planetary-evolution', nodeId: '7.2' },
      { title: 'Giant planets', blurb: 'Jupiter, Saturn, Uranus and Neptune.', keywords: 'jovian gas giant ice giant jupiter saturn uranus neptune', reading: '11-2-the-giant-planets' },
      { title: 'Moons and rings', blurb: 'From Io’s volcanoes to Saturn’s rings.', keywords: 'galilean io europa ganymede callisto titan saturn', reading: '12-1-ring-and-moon-systems-introduced' },
      { title: 'Asteroids', blurb: 'Rocky leftovers between Mars and Jupiter.', keywords: 'belt ceres impact meteor', reading: '13-1-asteroids' },
      { title: 'Comets', blurb: 'Icy visitors and why they grow tails.', keywords: 'tail coma oort kuiper halley', reading: '13-3-the-long-haired-comets' },
    ],
  },
  {
    id: 5,
    title: 'Exoplanets',
    blurb: 'Finding worlds around other stars',
    topics: [
      { title: 'The transit method', blurb: 'Spot a planet by the light it blocks.', keywords: 'dip light curve kepler tess depth brightness', reading: '21-4-planets-beyond-the-solar-system-search-and-discovery', nodeId: '3.1' },
      { title: 'Measuring an unseen planet', blurb: 'Work out a hidden planet’s size and orbit.', keywords: 'radius period kepler third law light curve', reading: '21-5-exoplanets-everywhere-what-we-are-learning', nodeId: '3.2' },
      { title: 'The search for life', blurb: 'Where scientists are looking beyond Earth.', keywords: 'habitable zone astrobiology biosignature goldilocks', reading: '30-3-searching-for-life-beyond-earth', nodeId: '7.1' },
    ],
  },
  {
    id: 6,
    title: 'Stars',
    blurb: 'How stars shine, live and die',
    topics: [
      { title: 'The Sun', blurb: 'The layers of our nearest star.', keywords: 'photosphere corona chromosphere sunspot solar', reading: '15-1-the-structure-and-composition-of-the-sun' },
      { title: 'Nuclear fusion', blurb: 'How stars turn mass into light.', keywords: 'energy proton helium hydrogen e=mc2 core', reading: '16-2-mass-energy-and-the-theory-of-relativity' },
      { title: 'Brightness and magnitude', blurb: 'Why a bright star isn’t always a powerful one.', keywords: 'luminosity apparent magnitude flux', reading: '17-1-the-brightness-of-stars' },
      { title: 'Parallax and distance', blurb: 'Measure how far away a star is.', keywords: 'parsec light year triangulation', reading: '19-2-surveying-the-stars' },
      { title: 'The H-R diagram', blurb: 'The one chart that sorts every star.', keywords: 'hertzsprung russell main sequence giant dwarf hr', reading: '18-4-the-h-r-diagram', nodeId: '4.1' },
      { title: 'Star birth', blurb: 'How clouds of gas collapse into stars.', keywords: 'nebula protostar stellar nursery life cycle', reading: '21-1-star-formation' },
      { title: 'Star lifetimes and red giants', blurb: 'Why the biggest stars die young, and what happens when fuel runs low.', keywords: 'evolution main sequence life cycle lifespan mass age cluster turnoff', reading: '22-1-evolution-from-the-main-sequence-to-red-giants', nodeId: '4.2' },
      { title: 'White dwarfs', blurb: 'How stars like the Sun end.', keywords: 'death planetary nebula low mass chandrasekhar life cycle', reading: '23-1-the-death-of-low-mass-stars' },
      { title: 'Supernovae', blurb: 'How massive stars explode.', keywords: 'supernova neutron star massive death life cycle', reading: '23-2-evolution-of-massive-stars-an-explosive-finish' },
      { title: 'How stars end, and black holes', blurb: 'See which stars leave what behind, then measure a black hole.', keywords: 'event horizon relativity schwarzschild singularity death fate life cycle neutron star', reading: '24-5-black-holes', nodeId: '4.3' },
    ],
  },
  {
    id: 7,
    title: 'Galaxies and the universe',
    blurb: 'The biggest picture, from here to the beginning',
    topics: [
      { title: 'The Milky Way', blurb: 'The shape of our galaxy and where we sit in it.', keywords: 'galaxy disk halo bulge spiral', reading: '25-1-the-architecture-of-the-galaxy' },
      { title: 'Types of galaxies', blurb: 'Spirals, ellipticals and irregulars.', keywords: 'spiral elliptical irregular hubble', reading: '26-2-types-of-galaxies' },
      { title: 'The expanding universe', blurb: 'Why distant galaxies are rushing away.', keywords: 'redshift hubble law constant expansion', reading: '26-5-the-expanding-universe', nodeId: '5.2' },
      { title: 'Dark matter', blurb: 'The mass we can detect but can’t see.', keywords: 'rotation curve invisible mass', reading: '28-4-the-challenge-of-dark-matter' },
      { title: 'The Big Bang', blurb: 'What we know about the first moments.', keywords: 'beginning origin age universe inflation', reading: '29-3-the-beginning-of-the-universe' },
      { title: 'Cosmic microwave background', blurb: 'The oldest light there is.', keywords: 'cmb radiation big bang', reading: '29-4-the-cosmic-microwave-background' },
      { title: 'Dark energy', blurb: 'What the universe is really made of.', keywords: 'acceleration composition cosmology', reading: '29-5-what-is-the-universe-really-made-of' },
    ],
  },
];

export function topicForNode(nodeId: string): Topic | undefined {
  return UNITS.flatMap((u) => u.topics).find((t) => t.nodeId === nodeId);
}

/** Lower-case, strip accents and punctuation so "keplers", "Kepler’s" and "HR" all match. */
function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ'’.]/g, '')
    .replace(/(\w)-(?=\w\b)/g, '$1')
    .replace(/[^a-z0-9=]+/g, ' ')
    .trim();
}

export function searchTopics(query: string): Array<{ unit: Unit; topic: Topic }> {
  const words = normalise(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = UNITS.flatMap((unit) =>
    unit.topics.map((topic) => {
      const title = normalise(topic.title);
      const all = `${title} ${normalise(`${topic.keywords} ${topic.blurb} ${unit.title}`)}`;
      const tokens = all.split(' ');
      const match = words.every((w) => tokens.some((t) => t.startsWith(w)));
      const inTitle = words.every((w) => title.split(' ').some((t) => t.startsWith(w)));
      return { unit, topic, score: match ? (inTitle ? 2 : 1) : 0 };
    }),
  );
  return hits.filter((h) => h.score > 0).sort((a, b) => b.score - a.score);
}
