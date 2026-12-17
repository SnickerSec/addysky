/**
 * Course map: seven units in the order most intro astronomy textbooks use. Topics are keyed by `reading`,
 * which the UA course guide (uaCourse.ts) refers to, so keep those slugs stable.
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
      { title: 'The scale of the universe', blurb: 'From Earth to the most distant galaxies, and how to picture the sizes.', keywords: 'scale size distance light year cosmic address tour', reading: '1-6-a-tour-of-the-universe' },
      { title: 'How science works', blurb: 'Hypotheses, evidence and why theories can change.', keywords: 'scientific method hypothesis theory evidence model', reading: '1-2-the-nature-of-science' },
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
      { title: 'Ancient astronomy', blurb: 'How early skywatchers measured Earth and explained the planets.', keywords: 'geocentric ptolemy aristotle epicycle retrograde eratosthenes history greek', reading: '2-2-ancient-astronomy' },
      { title: 'Copernicus and Galileo', blurb: 'How the Sun moved to the center of the solar system.', keywords: 'heliocentric copernicus galileo telescope venus phases jupiter moons history tycho', reading: '2-4-the-birth-of-modern-astronomy' },
      { title: 'Circular orbits', blurb: 'Find the one speed that keeps a planet in a perfect circle.', keywords: 'orbital velocity speed centripetal gravity newton', reading: '3-3-newtons-universal-law-of-gravitation', nodeId: '1.1' },
      { title: 'Escape speed', blurb: 'Launch a probe fast enough that it never comes back.', keywords: 'escape velocity energy ellipse hyperbola parabola spacecraft', reading: '3-5-motions-of-satellites-and-spacecraft', nodeId: '1.2' },
      { title: 'Kepler’s laws', blurb: 'The three rules every planet’s orbit follows.', keywords: 'kepler ellipse period semimajor axis eccentricity third law', reading: '3-1-the-laws-of-planetary-motion', nodeId: '9.1' },
      { title: 'Newton’s laws of motion', blurb: 'Force, mass, acceleration and momentum.', keywords: 'newton inertia force momentum density kepler mass', reading: '3-2-newtons-great-synthesis', nodeId: '9.2' },
    ],
  },
  {
    id: 3,
    title: 'Light and telescopes',
    blurb: 'How light tells us what stars are made of',
    topics: [
      { title: 'Color and temperature', blurb: 'Use a star’s color as a thermometer.', keywords: 'colour wien law blackbody peak wavelength stefan boltzmann', reading: '5-2-the-electromagnetic-spectrum', nodeId: '2.1' },
      { title: 'Spectral lines and star types', blurb: 'Read the barcode hidden in starlight.', keywords: 'spectra spectrum absorption hydrogen balmer obafgkm class elements', reading: '17-3-the-spectra-of-stars-and-brown-dwarfs', nodeId: '2.2' },
      { title: 'Atoms and spectral lines', blurb: 'Why each element absorbs and emits its own colors.', keywords: 'atom electron energy level emission absorption kirchhoff photon', reading: '5-5-formation-of-spectral-lines' },
      { title: 'Spectroscopy and the Sun’s spectrum', blurb: 'Spread sunlight into a rainbow and read the dark lines.', keywords: 'spectroscope spectrum prism fraunhofer solar dark lines composition', reading: '5-3-spectroscopy-in-astronomy' },
      { title: 'How light behaves', blurb: 'Waves, photons and the inverse-square law.', keywords: 'wavelength frequency photon wave inverse square diffraction resolution', reading: '5-1-the-behavior-of-light', nodeId: '8.2' },
      { title: 'Doppler shift', blurb: 'How light shows whether something is coming or going.', keywords: 'doppler effect redshift blueshift radial velocity', reading: '5-6-the-doppler-effect', nodeId: '5.1' },
      { title: 'Telescopes', blurb: 'Why bigger mirrors see fainter, sharper things.', keywords: 'mirror lens resolution refractor reflector hubble webb jwst aperture', reading: '6-1-telescopes', nodeId: '8.1' },
      { title: 'Telescopes in space', blurb: 'Why some light can only be seen from above the atmosphere.', keywords: 'space telescope atmosphere infrared ultraviolet x-ray gamma hubble webb chandra', reading: '6-5-observations-outside-earths-atmosphere' },
    ],
  },
  {
    id: 4,
    title: 'The solar system',
    blurb: 'Planets, moons and leftover rubble',
    topics: [
      { title: 'Tour of the solar system', blurb: 'What’s out there and how it’s arranged.', keywords: 'planets overview mercury venus earth mars jupiter saturn uranus neptune', reading: '7-1-overview-of-our-planetary-system' },
      { title: 'How the solar system formed', blurb: 'From a spinning cloud to planets.', keywords: 'nebula formation origin accretion disk', reading: '14-3-formation-of-the-solar-system' },
      { title: 'The age of the solar system', blurb: 'Radioactive dating and counting craters.', keywords: 'age radioactive dating half life crater counting 4.6 billion meteorite', reading: '7-3-dating-planetary-surfaces' },
      { title: 'Rocky planets', blurb: 'Why Venus, Earth and Mars turned out so different.', keywords: 'terrestrial venus mars greenhouse earth mercury albedo', reading: '10-6-divergent-planetary-evolution', nodeId: '7.2' },
      { title: 'The Moon’s surface', blurb: 'Maria, highlands and what the Apollo rocks told us.', keywords: 'lunar moon maria highlands apollo regolith surface', reading: '9-2-the-lunar-surface' },
      { title: 'Impact craters', blurb: 'How craters form and what they reveal about a surface’s age.', keywords: 'crater impact cratering moon mercury', reading: '9-3-impact-craters' },
      { title: 'Giant planets', blurb: 'Jupiter, Saturn, Uranus and Neptune.', keywords: 'jovian gas giant ice giant jupiter saturn uranus neptune', reading: '11-2-the-giant-planets' },
      { title: 'Moons and rings', blurb: 'From Io’s volcanoes to Saturn’s rings.', keywords: 'galilean io europa ganymede callisto titan saturn', reading: '12-1-ring-and-moon-systems-introduced' },
      { title: 'Asteroids', blurb: 'Rocky leftovers between Mars and Jupiter.', keywords: 'belt ceres impact meteor', reading: '13-1-asteroids' },
      { title: 'Comets', blurb: 'Icy visitors and why they grow tails.', keywords: 'tail coma oort kuiper halley eccentricity perihelion aphelion', reading: '13-3-the-long-haired-comets', nodeId: '9.3' },
      { title: 'Impacts and mass extinctions', blurb: 'The asteroid that ended the dinosaurs, and watching for the next one.', keywords: 'extinction dinosaurs chicxulub impact asteroid planetary defense', reading: '8-5-cosmic-influences-on-the-evolution-of-earth' },
    ],
  },
  {
    id: 5,
    title: 'Exoplanets and life',
    blurb: 'Finding worlds around other stars, and looking for life',
    topics: [
      { title: 'The transit method', blurb: 'Spot a planet by the light it blocks.', keywords: 'dip light curve kepler tess depth brightness', reading: '21-4-planets-beyond-the-solar-system-search-and-discovery', nodeId: '3.1' },
      { title: 'Measuring an unseen planet', blurb: 'Work out a hidden planet’s size and orbit.', keywords: 'radius period kepler third law light curve', reading: '21-5-exoplanets-everywhere-what-we-are-learning', nodeId: '3.2' },
      { title: 'The search for life', blurb: 'Where scientists are looking beyond Earth.', keywords: 'habitable zone astrobiology biosignature goldilocks', reading: '30-3-searching-for-life-beyond-earth', nodeId: '7.1' },
      { title: 'Life in the universe', blurb: 'What life needs, and how it began on Earth.', keywords: 'astrobiology life origin carbon water extremophile', reading: '30-1-the-cosmic-context-for-life' },
      { title: 'The search for intelligent life', blurb: 'SETI, radio signals and the Drake equation.', keywords: 'seti drake equation aliens extraterrestrial intelligence radio signal fermi', reading: '30-4-the-search-for-extraterrestrial-intelligence' },
    ],
  },
  {
    id: 6,
    title: 'Stars',
    blurb: 'How stars shine, live and die',
    topics: [
      { title: 'The Sun', blurb: 'The layers of our nearest star.', keywords: 'photosphere corona chromosphere sunspot solar', reading: '15-1-the-structure-and-composition-of-the-sun' },
      { title: 'Sunspots and the solar cycle', blurb: 'Why the Sun’s surface changes every 11 years.', keywords: 'sunspot solar cycle magnetic field 11 year flare activity', reading: '15-2-the-solar-cycle' },
      { title: 'Solar flares and the corona', blurb: 'Explosions and hot gas above the Sun’s surface.', keywords: 'flare prominence corona coronal mass ejection solar wind activity', reading: '15-3-solar-activity-above-the-photosphere' },
      { title: 'Nuclear fusion', blurb: 'How stars turn mass into light.', keywords: 'energy proton helium hydrogen e=mc2 core', reading: '16-2-mass-energy-and-the-theory-of-relativity' },
      { title: 'Brightness and magnitude', blurb: 'Why a bright star isn’t always a powerful one.', keywords: 'luminosity apparent magnitude flux', reading: '17-1-the-brightness-of-stars' },
      { title: 'Parallax and distance', blurb: 'Measure how far away a star is.', keywords: 'parsec light year triangulation', reading: '19-2-surveying-the-stars' },
      { title: 'Weighing stars', blurb: 'How binary stars reveal stellar masses.', keywords: 'mass binary star orbit mass-luminosity', reading: '18-2-measuring-stellar-masses' },
      { title: 'The H-R diagram', blurb: 'The one chart that sorts every star.', keywords: 'hertzsprung russell main sequence giant dwarf hr', reading: '18-4-the-h-r-diagram', nodeId: '4.1' },
      { title: 'Nebulae and the gas between stars', blurb: 'The clouds of gas and dust that stars form from.', keywords: 'nebula nebulae interstellar medium gas dust emission reflection dark cloud', reading: '20-1-the-interstellar-medium' },
      { title: 'Star birth', blurb: 'How clouds of gas collapse into stars.', keywords: 'nebula protostar stellar nursery life cycle', reading: '21-1-star-formation' },
      { title: 'Star lifetimes and red giants', blurb: 'Why the biggest stars die young, and what happens when fuel runs low.', keywords: 'evolution main sequence life cycle lifespan mass age cluster turnoff', reading: '22-1-evolution-from-the-main-sequence-to-red-giants', nodeId: '4.2' },
      { title: 'Star clusters', blurb: 'Groups of stars born together, and how they show stellar ages.', keywords: 'cluster open globular pleiades age turnoff', reading: '22-2-star-clusters' },
      { title: 'White dwarfs', blurb: 'How stars like the Sun end.', keywords: 'death planetary nebula low mass chandrasekhar life cycle', reading: '23-1-the-death-of-low-mass-stars' },
      { title: 'Supernovae', blurb: 'How massive stars explode.', keywords: 'supernova neutron star massive death life cycle', reading: '23-2-evolution-of-massive-stars-an-explosive-finish' },
      { title: 'Neutron stars and pulsars', blurb: 'City-sized remnants that spin hundreds of times a second.', keywords: 'neutron star pulsar lighthouse magnetar crab', reading: '23-4-pulsars-and-the-discovery-of-neutron-stars' },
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
      { title: 'Measuring distances to galaxies', blurb: 'Cepheids, supernovae and the cosmic distance ladder.', keywords: 'distance ladder cepheid variable standard candle supernova', reading: '26-4-the-extragalactic-distance-scale' },
      { title: 'The expanding universe', blurb: 'Why distant galaxies are rushing away.', keywords: 'redshift hubble law constant expansion', reading: '26-5-the-expanding-universe', nodeId: '5.2' },
      { title: 'Quasars', blurb: 'The brightest objects in the universe.', keywords: 'quasar active galaxy agn bright distant', reading: '27-1-quasars' },
      { title: 'Supermassive black holes', blurb: 'The giant black holes at the centers of galaxies.', keywords: 'supermassive black hole quasar agn galaxy center sagittarius', reading: '27-2-supermassive-black-holes-what-quasars-really-are' },
      { title: 'How galaxies change over time', blurb: 'Looking back in time to see galaxies grow and merge.', keywords: 'galaxy evolution merger collision distant young lookback time', reading: '28-1-observations-of-distant-galaxies' },
      { title: 'Galaxy clusters and cosmic structure', blurb: 'How galaxies gather into clusters, walls and voids.', keywords: 'cluster supercluster local group void filament large scale structure', reading: '28-3-the-distribution-of-galaxies-in-space' },
      { title: 'Dark matter', blurb: 'The mass we can detect but can’t see.', keywords: 'rotation curve invisible mass', reading: '28-4-the-challenge-of-dark-matter' },
      { title: 'Why is the sky dark at night?', blurb: 'Olbers’ paradox, and how the universe’s age answers it.', keywords: 'olbers paradox dark night sky age universe finite', reading: '29-1-the-age-of-the-universe' },
      { title: 'The Big Bang', blurb: 'What we know about the first moments.', keywords: 'beginning origin age universe inflation', reading: '29-3-the-beginning-of-the-universe' },
      { title: 'Inflation', blurb: 'The very fast expansion in the universe’s first instant.', keywords: 'inflation flatness horizon problem early universe', reading: '29-6-the-inflationary-universe' },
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
