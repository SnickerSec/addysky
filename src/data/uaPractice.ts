import type { ReviewQuestion } from './curriculum';
import type { PracticeAnswer } from '@/lib/retentionStore';
import { AY101, AY102, type CourseModule } from './uaCourse';

/**
 * Practice questions for the UA course guide, two or more per Study-page topic (keyed by OpenStax
 * `reading` slug). Written in the style UA instructors describe for AY 101 exams: understanding
 * and applying principles ("why"), not recalling numbers. The correct answer is always listed
 * first here; QuizCard shuffles the order.
 */
export interface PracticeQuestion {
  id: string;
  reading: string;
  prompt: string;
  /** options[0] is the correct answer. */
  options: [string, string, string, string];
  explanation: string;
}

/**
 * Players' answers are saved by question ID, which numbers each reading's questions in order
 * (`ua-4.2-1`, `ua-4.2-2`…). Add new questions after a reading's existing ones; reordering or
 * removing one moves saved answers onto the wrong question.
 */
const BANK: Array<[reading: string, prompt: string, right: string, wrong: [string, string, string], why: string]> = [
  // Our place in the universe
  ['1-6-a-tour-of-the-universe', 'When you look at a galaxy 2 million light-years away, you see it', 'as it was 2 million years ago', ['as it is right now', 'as it will be in 2 million years', 'as it was 2 million light-years ago, which is a distance, not a time'], 'Light takes time to travel. A light-year is the distance light covers in a year, so light from 2 million light-years away left 2 million years ago.'],
  ['1-6-a-tour-of-the-universe', 'Which list goes from smallest to largest?', 'Earth, solar system, Milky Way, Local Group', ['Solar system, Earth, Local Group, Milky Way', 'Milky Way, solar system, Local Group, Earth', 'Earth, Milky Way, solar system, Local Group'], 'Earth orbits the Sun in the solar system, the Sun is one of hundreds of billions of stars in the Milky Way, and the Milky Way is one galaxy in the Local Group.'],
  ['1-2-the-nature-of-science', 'What makes an idea scientific?', 'It makes predictions that observations could show to be wrong', ['It has been proven true beyond doubt', 'Most experts believe it', 'It explains everything we already know'], 'Science works by testing. A scientific idea has to stick its neck out, so that some possible observation would disprove it.'],
  ['1-2-the-nature-of-science', 'In science, a “theory” such as the theory of gravity is', 'a well-tested explanation that fits a wide range of evidence', ['a guess that hasn’t been tested yet', 'an idea scientists are still arguing about', 'something weaker than a hypothesis'], 'In everyday speech “theory” means a hunch, but in science it is the highest level of explanation, backed by many confirmed predictions.'],
  // The sky
  ['2-1-the-sky-above', 'Why do the stars appear to circle around Polaris during the night?', 'Earth spins on an axis that points almost at Polaris', ['Polaris is the brightest star in the sky', 'The stars orbit Polaris', 'Earth’s orbit around the Sun is centered on Polaris'], 'The whole sky seems to turn because we are turning. Polaris sits almost exactly above Earth’s north pole, so it stays still while everything else wheels around it.'],
  ['2-1-the-sky-above', 'The constellation you see high at midnight changes over the year because', 'Earth moves around the Sun, so the night side faces a different direction', ['the stars move across the galaxy each month', 'Earth’s axis flips during the year', 'the Moon blocks different stars each month'], 'At midnight you face directly away from the Sun. As Earth orbits, “away from the Sun” points at different stars, so the night sky changes with the seasons.'],
  ['4-2-the-seasons', 'Why is it hotter in summer than in winter?', 'Sunlight arrives more directly and the days are longer', ['Earth is closer to the Sun in summer', 'The Sun gives off more energy in summer', 'Earth’s orbit is a very stretched ellipse'], 'Earth is actually closest to the Sun in early January. Seasons come from the 23.5° tilt of Earth’s axis, which changes how steeply sunlight hits the ground and how long the Sun is up.'],
  ['4-2-the-seasons', 'When it is summer in Alabama, in Australia it is', 'winter', ['also summer', 'spring', 'whatever season matches its distance from the Sun'], 'The two hemispheres are tilted toward the Sun at opposite times of year, so their seasons are reversed. That’s strong evidence that tilt, not distance, causes seasons.'],
  ['4-5-phases-and-motions-of-the-moon', 'What causes the phases of the Moon?', 'How much of the Moon’s sunlit half we can see from Earth', ['Earth’s shadow covering part of the Moon', 'Clouds on the Moon', 'The Moon changing its distance from the Sun'], 'Half the Moon is always lit by the Sun. As the Moon orbits Earth, we see different amounts of that lit half. Earth’s shadow only matters during a lunar eclipse.'],
  ['4-5-phases-and-motions-of-the-moon', 'A full Moon rises at about', 'sunset, because it’s opposite the Sun in the sky', ['noon', 'sunrise', 'midnight'], 'At full Moon, the Moon is on the opposite side of Earth from the Sun, so it rises as the Sun sets and is up all night.'],
  ['4-6-ocean-tides-and-the-moon', 'Why are there two high tides a day, not one?', 'The Moon pulls harder on the near side of Earth than on the far side, stretching Earth into two bulges', ['The Sun and the Moon each make one high tide', 'Earth wobbles twice a day', 'The oceans slosh back after each high tide'], 'Tides come from the difference in the Moon’s pull across Earth. The near side is pulled more than the center and the center more than the far side, so there is a bulge on each side.'],
  ['4-6-ocean-tides-and-the-moon', 'Spring tides, the largest tides, happen when', 'the Sun, Earth and Moon line up, at new and full Moon', ['it is spring in the Northern Hemisphere', 'the Moon is at first quarter', 'Earth is farthest from the Sun'], 'When the Sun and Moon line up, their tidal stretches add together. “Spring” here means “springing up”, not the season.'],
  ['4-7-eclipses-of-the-sun-and-moon', 'Why don’t we have a solar eclipse every new Moon?', 'The Moon’s orbit is tilted, so it usually passes above or below the Sun', ['The Moon is too small to block the Sun', 'Earth’s shadow gets in the way', 'Clouds usually hide it'], 'The Moon’s orbit is tilted about 5° to Earth’s. Only when new Moon happens near where the two orbits cross does the Moon pass right in front of the Sun.'],
  ['4-7-eclipses-of-the-sun-and-moon', 'A lunar eclipse can only happen at', 'full Moon', ['new Moon', 'first quarter', 'any phase'], 'A lunar eclipse is the Moon passing through Earth’s shadow, which points away from the Sun. The Moon is only on that side of Earth at full Moon.'],
  // History
  ['2-2-ancient-astronomy', 'Why did many ancient Greeks think Earth was not moving?', 'They saw no stellar parallax and felt no motion', ['They had measured Earth’s speed as zero', 'Their telescopes showed the Sun orbiting Earth', 'Earth’s shadow on the Moon looked still'], 'If Earth moved, nearby stars should seem to shift against distant ones. The shift is real but far too small to see without telescopes, so its absence looked like proof that Earth stood still.'],
  ['2-2-ancient-astronomy', 'Retrograde motion is when a planet', 'seems to drift backward against the stars for a while', ['actually reverses direction in its orbit', 'moves closer to the Sun', 'disappears behind the Sun'], 'Ptolemy explained it with epicycles. The simpler explanation is that Earth overtakes the slower outer planets, just as a passing car seems to slide backward.'],
  ['2-4-the-birth-of-modern-astronomy', 'Galileo saw Venus go through a full set of phases, like the Moon. Why did that matter?', 'It only happens if Venus orbits the Sun, not Earth', ['It proved Venus has an atmosphere', 'It showed Venus is larger than Earth', 'It showed that Venus has a moon'], 'In Ptolemy’s Earth-centered model Venus could never appear full. Seeing a full set of phases meant Venus goes around the Sun.'],
  ['2-4-the-birth-of-modern-astronomy', 'Galileo’s discovery of four moons orbiting Jupiter showed that', 'not everything orbits Earth', ['Jupiter is the center of the universe', 'the Moon orbits Jupiter', 'Earth has no moon of its own'], 'If moons circle Jupiter, Earth can’t be the center of all motion. It also answered the worry that a moving Earth would leave its Moon behind.'],
  ['3-3-newtons-universal-law-of-gravitation', 'If you moved Earth twice as far from the Sun, the Sun’s pull on it would be', 'one-quarter as strong', ['half as strong', 'twice as strong', 'the same'], 'Gravity follows an inverse-square law: doubling the distance divides the force by 2² = 4.'],
  ['3-3-newtons-universal-law-of-gravitation', 'Astronauts float inside the International Space Station because', 'they and the station are falling around Earth together', ['there is no gravity in space', 'they are too far from Earth to feel its gravity', 'the station blocks Earth’s gravity'], 'Gravity at the station’s height is about 90% as strong as on the ground. Everything aboard is in free fall, missing Earth because of its sideways speed.'],
  ['3-5-motions-of-satellites-and-spacecraft', 'A probe launched just slower than escape speed will', 'eventually fall back or stay in orbit', ['leave the solar system', 'stop dead in space', 'speed up forever'], 'Escape speed is the minimum needed to never come back. Anything slower is still bound by gravity and ends up on a closed orbit or falls back.'],
  ['3-5-motions-of-satellites-and-spacecraft', 'Escape speed from a planet depends on', 'the planet’s mass and size', ['the spacecraft’s mass', 'which direction you launch', 'how much air the planet has'], 'Escape speed is √(2GM/r): more mass or a smaller radius makes it higher. A pebble and a spaceship need the same speed.'],
  ['3-1-the-laws-of-planetary-motion', 'By Kepler’s second law, a planet moves fastest when it is', 'closest to the Sun', ['farthest from the Sun', 'halfway around its orbit', 'at the same speed all the time'], 'A line from the Sun to the planet sweeps out equal areas in equal times. Close in, the line is short, so the planet must move faster to sweep the same area.'],
  ['3-1-the-laws-of-planetary-motion', 'Kepler’s third law says planets farther from the Sun', 'take longer to orbit, and move more slowly', ['take less time to orbit', 'have more circular orbits', 'all take one year to orbit'], 'P² = a³: a larger orbit means a much longer period. Neptune takes 165 years.'],
  ['3-2-newtons-great-synthesis', 'Newton showed that Kepler’s laws come from', 'one force of gravity acting between all masses', ['the planets riding on crystal spheres', 'magnetism from the Sun', 'the planets’ own engines'], 'The same gravity that drops an apple holds the Moon in orbit. Kepler described how planets move, and Newton explained why.'],
  ['3-2-newtons-great-synthesis', 'A spacecraft coasting in deep space with its engines off will', 'keep moving in a straight line at constant speed', ['slow down and stop', 'start to circle', 'speed up'], 'Newton’s first law: without a force, motion doesn’t change. Things only slow down on Earth because of friction and air.'],
  // Light
  ['5-1-the-behavior-of-light', 'If you move twice as far from a light bulb, it looks', 'one-quarter as bright', ['half as bright', 'equally bright', 'twice as bright'], 'Light spreads over a sphere whose area grows with distance squared, so brightness falls as 1/distance².'],
  ['5-1-the-behavior-of-light', 'Radio waves, visible light and X-rays are all', 'electromagnetic waves with different wavelengths', ['different kinds of sound', 'made by different kinds of atoms only', 'forms of radioactivity'], 'They are all light, traveling at the same speed. Only the wavelength (and so the energy per photon) differs.'],
  ['5-2-the-electromagnetic-spectrum', 'A blue-white star compared with a red star is', 'hotter', ['cooler', 'closer', 'younger, always'], 'Hotter objects give off most of their light at shorter wavelengths (Wien’s law). Blue is shorter than red, so blue stars are hotter.'],
  ['5-2-the-electromagnetic-spectrum', 'Why do astronomers use infrared telescopes to look inside dusty clouds?', 'Infrared light passes through dust that blocks visible light', ['Infrared is brighter than visible light', 'Dust glows only in ultraviolet', 'Infrared telescopes are cheaper'], 'Longer-wavelength infrared slips past small dust grains, letting us see stars forming inside clouds that look dark in visible light.'],
  ['5-5-formation-of-spectral-lines', 'A dark absorption line in a star’s spectrum forms when', 'cooler gas absorbs light at wavelengths its atoms can take in', ['the star briefly turns off', 'a planet blocks part of the star', 'the telescope lens is dirty'], 'Atoms absorb only photons whose energy matches a jump between their electron levels. Cooler gas in front of a hot source removes those exact colors.'],
  ['5-5-formation-of-spectral-lines', 'Why does each element have its own pattern of spectral lines?', 'Each element’s electrons have their own set of energy levels', ['Each element has a different color of nucleus', 'Heavier elements are hotter', 'Elements reflect sunlight differently'], 'The line pattern is like a fingerprint because it comes from each element’s unique energy levels. That’s how we know what stars are made of.'],
  ['17-3-the-spectra-of-stars-and-brown-dwarfs', 'Stars are sorted into spectral types O, B, A, F, G, K, M mainly by their', 'surface temperature', ['age', 'distance', 'chemical makeup, which is very different from star to star'], 'Most stars are made of nearly the same elements. Their spectra differ because temperature controls which lines atoms can form. O stars are hottest and M stars coolest.'],
  ['17-3-the-spectra-of-stars-and-brown-dwarfs', 'Why are hydrogen lines weak in the spectra of the very hottest stars, even though they are mostly hydrogen?', 'It is so hot that most hydrogen has lost its electron and can’t absorb those colors', ['They have used up their hydrogen', 'Their hydrogen is hidden by dust', 'Hot stars give off no visible light'], 'Hydrogen lines need electrons sitting in the second energy level. In very hot stars, hydrogen is ionized; in cool stars, the electrons stay in the lowest level. A-type stars, in between, show the strongest hydrogen lines.'],
  ['5-3-spectroscopy-in-astronomy', 'The dark lines in the Sun’s spectrum tell us', 'which elements are in the Sun’s outer layers', ['where sunspots are', 'the Sun’s distance', 'that the Sun is shrinking'], 'Each set of dark lines matches an element. That’s how helium was discovered in the Sun before it was found on Earth.'],
  ['5-3-spectroscopy-in-astronomy', 'A hot, thin glowing gas, like a neon sign, gives', 'a bright-line (emission) spectrum', ['a continuous rainbow with no lines', 'a dark-line (absorption) spectrum', 'no spectrum'], 'Kirchhoff’s laws: hot dense objects give a continuous spectrum, hot thin gas gives bright lines, and cool gas in front of a hot source gives dark lines.'],
  ['5-6-the-doppler-effect', 'A star’s spectral lines are shifted toward red. The star is', 'moving away from us', ['moving toward us', 'cooler than we thought', 'getting bigger'], 'Motion away stretches the light waves to longer, redder wavelengths. Motion toward us squeezes them to blue.'],
  ['5-6-the-doppler-effect', 'The Doppler effect measures a star’s motion', 'toward or away from us only', ['across the sky only', 'in every direction', 'only if it’s in a binary'], 'Only motion along the line of sight stretches or squeezes the waves. Sideways motion doesn’t change the wavelength.'],
  ['6-1-telescopes', 'The most important job of a big telescope is to', 'collect more light, to see fainter things', ['magnify objects as much as possible', 'get closer to the stars', 'make stars look bigger'], 'Light-gathering power grows with the area of the mirror. Magnification is easy to change with the eyepiece and matters much less.'],
  ['6-1-telescopes', 'Why are the largest telescopes reflectors (mirrors), not refractors (lenses)?', 'Big lenses sag and bend colors differently; mirrors can be supported from behind', ['Mirrors magnify more', 'Lenses can’t focus starlight', 'Mirrors work only at night'], 'A lens must be held at its edges and splits colors. A mirror can be supported across its whole back and reflects all colors the same way.'],
  ['6-5-observations-outside-earths-atmosphere', 'X-ray telescopes have to be in space because', 'Earth’s atmosphere absorbs X-rays', ['X-rays only exist in space', 'X-rays would be dangerous on the ground', 'they need to be closer to the stars'], 'Our atmosphere blocks most X-rays, ultraviolet and much of the infrared. Space telescopes get above it.'],
  ['6-5-observations-outside-earths-atmosphere', 'Even for visible light, a telescope in space gives sharper images because', 'there is no turbulent air to blur the light', ['it is closer to the stars', 'space is darker than the night sky', 'it has a larger mirror'], 'Moving air makes stars twinkle and smears images. In space, a telescope reaches its full sharpness.'],
  // Solar system
  ['7-1-overview-of-our-planetary-system', 'Compared with the giant planets, the terrestrial planets are', 'small, rocky and dense', ['large and made mostly of gas', 'farther from the Sun', 'surrounded by many rings'], 'Mercury, Venus, Earth and Mars are small and rocky. Jupiter, Saturn, Uranus and Neptune are huge and mostly gas and ice.'],
  ['7-1-overview-of-our-planetary-system', 'All the planets orbit the Sun in the same direction and nearly the same plane. This suggests', 'they formed from one spinning disk', ['they were captured one at a time', 'they formed at different times from different stars', 'the Sun pushes them into line'], 'This orderly pattern is one of the strongest clues that the solar system formed from a single flattened, rotating cloud.'],
  ['14-3-formation-of-the-solar-system', 'Why are there different kinds of planets in our solar system?', 'Only rock and metal could stay solid close to the hot young Sun, while ices also froze farther out', ['The giant planets were captured from other stars', 'The inner planets lost their rings', 'The Sun pushed heavy elements outward'], 'Beyond the frost line, ices added extra solid material, so planets grew big enough to pull in hydrogen and helium. That made the giant planets.'],
  ['14-3-formation-of-the-solar-system', 'Why did the cloud that formed the solar system flatten into a disk as it collapsed?', 'It was spinning, and spinning faster as it shrank', ['The Sun’s light pushed it flat', 'Magnetism squashed it', 'Nearby stars pressed on it'], 'A shrinking, spinning cloud spins faster (like a figure skater pulling in their arms). Material can collapse along the spin axis but not across it, so it flattens.'],
  ['7-3-dating-planetary-surfaces', 'A surface covered in many craters is probably', 'old', ['young', 'volcanic', 'made of ice'], 'Craters build up over time. Few craters means a surface has been renewed by lava, erosion or plate tectonics.'],
  ['7-3-dating-planetary-surfaces', 'We know the solar system is about 4.6 billion years old mostly from', 'radioactive dating of meteorites', ['counting the Sun’s sunspots', 'measuring Earth’s rotation', 'the size of the planets'], 'Radioactive elements decay at steady rates. The oldest meteorites, leftovers from the solar system’s birth, date to 4.6 billion years.'],
  ['10-6-divergent-planetary-evolution', 'Why is Venus hotter than Mercury, even though it is farther from the Sun?', 'Its thick carbon dioxide atmosphere traps heat (a runaway greenhouse effect)', ['It has more volcanoes than Mercury', 'It spins faster', 'Its core is hotter'], 'Venus’s surface is about 460 °C. Its atmosphere lets sunlight in but traps the infrared heat trying to escape.'],
  ['10-6-divergent-planetary-evolution', 'Why did Mars lose most of its air and water?', 'It is small, so it cooled, lost its magnetic field and couldn’t hold its atmosphere', ['It is too close to the Sun', 'Its moons took them', 'It never had any'], 'Small worlds cool off fast. Without a protective magnetic field and with weaker gravity, Mars’s air was stripped away by the solar wind.'],
  ['9-2-the-lunar-surface', 'The dark areas (maria) on the Moon are', 'old lava flows that filled huge basins', ['seas of water', 'shadows of mountains', 'dust blown by wind'], 'The maria are basalt lava plains. They have fewer craters than the bright highlands, so they are younger.'],
  ['9-2-the-lunar-surface', 'Why does the Moon look nearly the same as it did billions of years ago?', 'It has no air, water or plate tectonics to wear its surface down', ['It is protected by Earth', 'It is made of very hard rock', 'Its surface is regularly repaved'], 'Without weather or geology, craters and footprints last for an extremely long time. Only new impacts change the surface.'],
  ['9-3-impact-craters', 'Most craters are round, even though impacts come in at angles, because', 'the impact is an explosion that blasts out in all directions', ['only straight-down impacts make craters', 'the Moon’s gravity straightens the path', 'craters are made by volcanoes'], 'Impactors hit so fast that their energy is released like a bomb, digging a round crater whatever the angle (unless it is very shallow).'],
  ['9-3-impact-craters', 'Why does Earth have far fewer visible craters than the Moon?', 'Erosion, plate tectonics and volcanoes erase them', ['Earth is hit less often', 'The Moon pulls impactors away', 'Earth’s gravity breaks up all impactors'], 'Earth has been hit just as much, but its active surface hides or destroys old craters.'],
  ['11-2-the-giant-planets', 'Why are the giant planets so much more massive than the terrestrial planets?', 'They formed where it was cold enough for ices, grew large, and held onto hydrogen and helium', ['Their faster spin gives them more gravity', 'They are made of heavier elements', 'The Sun removed mass from the inner planets'], 'Extra ice let their cores grow big quickly, and their strong gravity captured the gas that is most of the original nebula.'],
  ['11-2-the-giant-planets', 'Jupiter gives off more energy than it gets from the Sun because', 'it is still slowly contracting and releasing heat from its formation', ['it fuses hydrogen like a star', 'it reflects sunlight very well', 'its moons heat it'], 'Jupiter is too small to fuse hydrogen. It leaks heat left over from its formation and from slow shrinking.'],
  ['12-1-ring-and-moon-systems-introduced', 'Planetary rings are made of', 'countless small pieces of ice and rock, each orbiting on its own', ['one solid sheet', 'gas', 'light reflecting off the atmosphere'], 'Each ring particle is a tiny moon following Kepler’s laws, with inner particles moving faster than outer ones.'],
  ['12-1-ring-and-moon-systems-introduced', 'Why is Jupiter’s moon Io so volcanically active?', 'Tides from Jupiter flex and heat its interior', ['It is very close to the Sun', 'It is radioactive', 'Impacts keep melting it'], 'Io’s orbit is slightly stretched by the other moons, so Jupiter’s tides constantly squeeze it, producing heat that drives volcanoes.'],
  ['13-1-asteroids', 'Why didn’t the asteroid belt form a planet?', 'Jupiter’s gravity stirred it up so the pieces collided too fast to stick', ['There wasn’t any rock there', 'It is too close to the Sun', 'A planet formed there and exploded'], 'Jupiter’s pull kept speeding up the asteroids. Their collisions shattered them instead of building a planet.'],
  ['13-1-asteroids', 'Why do scientists study asteroids and meteorites to learn about the early solar system?', 'Many are leftover building blocks that never changed much', ['They come from other stars', 'They are the youngest objects', 'They are pieces of the Sun'], 'Unlike planets, many small bodies were never melted or reshaped, so they preserve conditions from 4.6 billion years ago.'],
  ['13-3-the-long-haired-comets', 'Why does a comet’s tail always point away from the Sun?', 'Sunlight and the solar wind push the gas and dust away', ['The tail trails behind the comet’s motion', 'Gravity pulls the tail outward', 'The tail is a shadow'], 'The tail isn’t exhaust behind the comet. Solar radiation and wind push it away from the Sun, so it can even lead the comet.'],
  ['13-3-the-long-haired-comets', 'A comet only grows a tail when it gets near the Sun because', 'the heat turns its ice into gas', ['it picks up dust from the planets', 'the Sun’s gravity stretches it', 'it catches fire'], 'Far out, a comet is a frozen “dirty snowball”. Sunlight makes its ices vaporize, releasing gas and dust.'],
  ['8-5-cosmic-influences-on-the-evolution-of-earth', 'The best evidence that an impact helped end the dinosaurs is', 'a worldwide layer rich in iridium and a huge buried crater in Mexico', ['dinosaur bones with crater marks', 'ancient drawings of a comet', 'the shape of the continents'], 'Iridium is rare in Earth’s crust but common in asteroids. The layer and the 180 km Chicxulub crater both date to 66 million years ago.'],
  ['8-5-cosmic-influences-on-the-evolution-of-earth', 'A large impact can cause extinctions mainly because', 'dust and soot block sunlight and upset the climate worldwide', ['the crater is very large', 'it shifts Earth’s orbit', 'it stops Earth spinning'], 'The worst damage isn’t the blast itself but the global darkness and cooling that halts plant growth and collapses food chains.'],
  // Exoplanets and life
  ['21-4-planets-beyond-the-solar-system-search-and-discovery', 'In the transit method, a planet is found because', 'it blocks a little of its star’s light as it passes in front', ['it gives off its own light', 'it makes its star wobble side to side', 'it bends light from a background star'], 'We see a small, regular dip in brightness each orbit. The bigger the planet, the deeper the dip.'],
  ['21-4-planets-beyond-the-solar-system-search-and-discovery', 'The radial velocity (Doppler) method detects a planet by', 'the star’s tiny back-and-forth motion as the planet tugs on it', ['the planet’s reflected light', 'the planet’s shadow', 'radio signals from the planet'], 'Star and planet orbit their shared center of mass. The star’s spectral lines shift slightly red and blue as it wobbles.'],
  ['21-5-exoplanets-everywhere-what-we-are-learning', 'Why were many of the first exoplanets found “hot Jupiters”?', 'Big planets close to their stars are the easiest to detect', ['They are the most common kind of planet', 'They are the only kind that exist', 'They glow very brightly'], 'Big, close planets make the biggest wobbles and the most frequent, deepest transits, so the early surveys found them first.'],
  ['21-5-exoplanets-everywhere-what-we-are-learning', 'Combining a planet’s size from transits with its mass from the Doppler method tells us', 'its density, and so whether it is rocky or gassy', ['its age', 'whether it has life', 'its distance from Earth'], 'Density = mass ÷ volume. A dense planet is probably rocky; a low-density one is mostly gas.'],
  ['30-3-searching-for-life-beyond-earth', 'The habitable zone around a star is where', 'a planet could have liquid water on its surface', ['life has been found', 'there is no radiation', 'planets can form'], 'Too close and water boils; too far and it freezes. The zone is farther out around hotter, brighter stars.'],
  ['30-3-searching-for-life-beyond-earth', 'Why are Europa and Enceladus interesting places to look for life?', 'They likely have liquid water oceans under their ice', ['They have thick, breathable air', 'They are in the Sun’s habitable zone', 'Fossils have been found there'], 'Tidal heating keeps water liquid under their crusts, even far from the Sun. Liquid water is the key ingredient we look for.'],
  ['30-1-the-cosmic-context-for-life', 'The carbon in your body was made', 'inside stars that lived and died before the Sun formed', ['in the Big Bang', 'on Earth by volcanoes', 'by the Sun'], 'The Big Bang made almost only hydrogen and helium. Heavier elements like carbon and oxygen were forged in stars and spread by their deaths.'],
  ['30-1-the-cosmic-context-for-life', 'Extremophiles, microbes living in boiling springs or deep rock, suggest that', 'life can survive in more places than we once thought', ['life on Earth came from space', 'life needs sunlight', 'other planets definitely have life'], 'If life thrives in extreme places on Earth, harsh places elsewhere, like under Mars’s surface, might be habitable too.'],
  ['30-4-the-search-for-extraterrestrial-intelligence', 'SETI mostly searches for intelligent life by', 'listening for narrow-band radio signals that nature doesn’t make', ['sending astronauts to other stars', 'looking for alien spacecraft near Earth', 'studying meteorites'], 'Radio travels far through space cheaply. A signal confined to a very narrow range of frequencies would point to technology.'],
  ['30-4-the-search-for-extraterrestrial-intelligence', 'The Drake equation is used to', 'organize what we’d need to know to estimate how many civilizations might exist', ['calculate the exact number of alien civilizations', 'find the distance to stars', 'send messages to aliens'], 'Many of its factors, like how often life arises, are unknown. Its value is showing which questions matter.'],
  // The Sun
  ['15-1-the-structure-and-composition-of-the-sun', 'The part of the Sun we see as its “surface” is the', 'photosphere', ['core', 'corona', 'radiative zone'], 'The photosphere is the layer where the Sun’s gas becomes transparent enough for light to escape into space.'],
  ['15-1-the-structure-and-composition-of-the-sun', 'The Sun is made mostly of', 'hydrogen and helium', ['iron and nickel', 'carbon and oxygen', 'burning gas, like a fire'], 'About 73% hydrogen and 25% helium by mass. It doesn’t burn like a fire; it shines by nuclear fusion.'],
  ['15-2-the-solar-cycle', 'Sunspots look dark because they are', 'cooler than the surrounding surface', ['holes in the Sun', 'shadows of planets', 'clouds above the surface'], 'Strong magnetic fields hold back the heat flowing up, so spots are up to about 2,000 K cooler. On their own they would still glow brightly.'],
  ['15-2-the-solar-cycle', 'The number of sunspots rises and falls over about', '11 years', ['1 year', '1 month', '100 years'], 'The solar cycle follows the Sun’s magnetic field winding up and flipping, roughly every 11 years.'],
  ['15-3-solar-activity-above-the-photosphere', 'A solar flare is', 'a sudden release of magnetic energy above the Sun’s surface', ['a sunspot', 'the Sun’s light reflecting off a planet', 'a comet hitting the Sun'], 'When tangled magnetic fields snap and reconnect, they release enormous energy as light and fast particles in minutes.'],
  ['15-3-solar-activity-above-the-photosphere', 'How does solar activity affect Earth?', 'Particles from the Sun cause auroras and can disrupt satellites and power grids', ['It changes the seasons', 'It causes the Moon’s phases', 'It makes earthquakes'], 'Coronal mass ejections hit Earth’s magnetic field, lighting up auroras and sometimes damaging electronics. This is called space weather.'],
  ['16-2-mass-energy-and-the-theory-of-relativity', 'How does the Sun shine?', 'Fusing hydrogen into helium in its core, turning a little mass into energy', ['Burning hydrogen gas like a fire', 'Slowly shrinking', 'Splitting heavy atoms like a nuclear power plant'], 'Four hydrogen nuclei make one helium nucleus with slightly less mass. The missing mass becomes energy, E = mc².'],
  ['16-2-mass-energy-and-the-theory-of-relativity', 'Why does fusion only happen in the Sun’s core?', 'Only there is it hot and dense enough to push nuclei together', ['That’s where the oxygen is', 'The core is the coolest part', 'Sunlight starts it at the surface'], 'Nuclei are positively charged and repel each other. It takes about 15 million K and enormous pressure to make them fuse.'],
  // Measuring stars
  ['17-1-the-brightness-of-stars', 'A star can look bright in our sky because it', 'is very powerful, or very close, or both', ['must be very close', 'must be very powerful', 'must be very hot'], 'Apparent brightness depends on luminosity and distance. Sirius looks bright partly because it is close.'],
  ['17-1-the-brightness-of-stars', 'On the magnitude scale, a star of magnitude 1 is', 'brighter than a star of magnitude 5', ['fainter than a star of magnitude 5', 'the same brightness as magnitude 5', 'too faint to see without a telescope'], 'The scale runs backward: smaller numbers mean brighter. Each 5 magnitudes is a factor of 100 in brightness.'],
  ['19-2-surveying-the-stars', 'Stellar parallax is', 'a nearby star’s small apparent shift as Earth orbits the Sun', ['a star’s real motion through space', 'the twinkling of stars', 'the change in a star’s color'], 'Seen from opposite sides of Earth’s orbit, a nearby star shifts against distant ones, just as your thumb jumps when you blink each eye.'],
  ['19-2-surveying-the-stars', 'A star with a smaller parallax angle is', 'farther away', ['closer', 'brighter', 'bigger'], 'Distance in parsecs = 1 ÷ parallax in arcseconds. The farther the star, the smaller its shift.'],
  ['18-2-measuring-stellar-masses', 'We can measure a star’s mass directly only if', 'it is in a binary system and we can measure the orbit', ['it is very bright', 'it has planets we can photograph', 'it is very close'], 'Mass is measured through gravity. Applying Kepler’s third law to two stars orbiting each other gives their masses.'],
  ['18-2-measuring-stellar-masses', 'For main-sequence stars, more massive stars are', 'much more luminous', ['less luminous', 'the same brightness', 'always red'], 'This mass-luminosity relation is steep: a star twice the Sun’s mass is about 10 times as luminous.'],
  ['18-4-the-h-r-diagram', 'An H-R diagram plots stars’ luminosity against their', 'temperature (or spectral type)', ['distance', 'age', 'mass'], 'Temperature runs along the bottom, hot on the left, and luminosity up the side. Most stars fall on the main sequence.'],
  ['18-4-the-h-r-diagram', 'A star in the upper right of the H-R diagram is cool but very luminous, so it must be', 'very large: a red giant or supergiant', ['very small: a white dwarf', 'very close', 'very young'], 'A cool surface gives off little light per square meter. To be luminous anyway, the star must have a huge surface area.'],
  // Lives of stars
  ['20-1-the-interstellar-medium', 'A reddish emission nebula glows because', 'hot young stars nearby make its hydrogen gas glow', ['it reflects red starlight', 'it is on fire', 'it is very cold'], 'Ultraviolet light from hot stars ionizes the hydrogen. When electrons rejoin, the gas emits red light at the H-alpha line.'],
  ['20-1-the-interstellar-medium', 'A reflection nebula often looks blue because', 'dust scatters blue starlight more than red', ['it is very hot', 'it is moving toward us', 'it contains oxygen'], 'It’s the same reason the sky is blue: small particles scatter shorter wavelengths more.'],
  ['21-1-star-formation', 'Stars form when', 'cold, dense clouds of gas and dust collapse under their own gravity', ['old stars split in two', 'planets grow large enough', 'hot gas expands'], 'Cold dense clouds have too little pressure to resist gravity. Once a clump collapses enough, its core heats up until fusion starts.'],
  ['21-1-star-formation', 'A protostar shines before fusion starts because', 'collapsing gas heats up as gravity squeezes it', ['it reflects light from other stars', 'it burns its dust', 'it already has a fusion core'], 'Contraction turns gravitational energy into heat. Fusion only starts when the core reaches about 10 million K.'],
  ['22-1-evolution-from-the-main-sequence-to-red-giants', 'Which star has the shortest life?', 'A 20-solar-mass star', ['A star like the Sun', 'A 0.5-solar-mass star', 'They all live the same time'], 'Massive stars have more fuel but burn it enormously faster. A 20-solar-mass star lasts about 10 million years, the Sun about 10 billion.'],
  ['22-1-evolution-from-the-main-sequence-to-red-giants', 'A star becomes a red giant when', 'hydrogen in its core runs out, the core shrinks and the outer layers swell', ['it gains mass from a neighbor', 'it begins fusing hydrogen for the first time', 'it cools off completely'], 'With no core fusion, the core contracts and heats, hydrogen fuses in a shell around it, and the extra energy puffs the outer layers up.'],
  ['22-2-star-clusters', 'Star clusters are useful for testing ideas about stars because', 'their stars formed at about the same time and distance, but with different masses', ['they are the closest stars', 'all their stars have the same mass', 'they contain no gas'], 'In a cluster, differences between stars are mainly due to mass, so we can watch how mass changes a star’s life.'],
  ['22-2-star-clusters', 'How can you tell a cluster’s age from its H-R diagram?', 'From the turnoff point: the most massive stars still on the main sequence', ['From how many stars it has', 'From the color of its brightest star', 'From its distance'], 'As a cluster ages, its most massive stars leave the main sequence first. The lower the turnoff, the older the cluster.'],
  ['23-1-the-death-of-low-mass-stars', 'What will happen to the Sun at the end of its life?', 'It will shed its outer layers as a planetary nebula and leave a white dwarf', ['It will explode as a supernova', 'It will become a black hole', 'It will become a neutron star'], 'The Sun is too low in mass to explode. Its exposed core will become a white dwarf about the size of Earth.'],
  ['23-1-the-death-of-low-mass-stars', 'A white dwarf doesn’t collapse further because', 'tightly packed electrons resist being squeezed (electron degeneracy pressure)', ['it is still fusing hydrogen', 'it spins very fast', 'it is made of iron'], 'Electrons can’t be packed any closer, and that pressure holds the star up, up to about 1.4 solar masses (the Chandrasekhar limit).'],
  ['23-2-evolution-of-massive-stars-an-explosive-finish', 'A massive star’s core collapses when it makes iron because', 'fusing iron uses up energy instead of releasing it', ['iron is radioactive', 'iron is magnetic', 'iron is lighter than helium'], 'Every fusion step up to iron releases energy. Iron is the end of the line, so the core loses its support and collapses in under a second.'],
  ['23-2-evolution-of-massive-stars-an-explosive-finish', 'Elements heavier than iron, like gold, were mostly made', 'in supernovae and colliding neutron stars', ['in the Big Bang', 'in the Sun’s core', 'by radioactive decay on Earth'], 'These elements need extra energy and floods of neutrons, which only the most violent events supply.'],
  ['23-4-pulsars-and-the-discovery-of-neutron-stars', 'A pulsar is', 'a spinning neutron star whose beam of radio waves sweeps past Earth', ['a star that swells and shrinks', 'a planet with a strong magnetic field', 'a black hole flashing'], 'Like a lighthouse, the beam sweeps across us once per spin, giving pulses that can repeat hundreds of times a second.'],
  ['23-4-pulsars-and-the-discovery-of-neutron-stars', 'Why does a neutron star spin so fast?', 'The core kept its spin as it collapsed to about 20 km across', ['Supernova blasts keep spinning it up', 'Its magnetic field drives it', 'It orbits a companion'], 'Like a figure skater pulling in their arms, a shrinking object spins faster. Shrinking from thousands of km to 20 km speeds it up enormously.'],
  ['24-5-black-holes', 'Nothing can escape from inside a black hole’s event horizon because', 'the escape speed there is faster than light', ['it is completely dark', 'it sucks everything in like a vacuum', 'it is very cold'], 'At the event horizon, escape speed equals the speed of light. Nothing moves faster than light, so nothing gets out.'],
  ['24-5-black-holes', 'If the Sun were replaced by a black hole of the same mass, Earth would', 'keep orbiting the same way, but in the dark', ['be sucked in', 'fly off into space', 'spiral in slowly'], 'Far away, a black hole’s gravity is just like any object of the same mass. Black holes only behave strangely up close.'],
  // Galaxies
  ['25-1-the-architecture-of-the-galaxy', 'Harlow Shapley used globular clusters to show that', 'the Sun is far from the center of the Milky Way', ['the Sun is at the center of the galaxy', 'the Milky Way has spiral arms', 'the galaxy is expanding'], 'Globular clusters surround the galactic center like a halo. They’re concentrated toward Sagittarius, so the center lies that way, about 26,000 light-years off.'],
  ['25-1-the-architecture-of-the-galaxy', 'From inside the Milky Way, it looks like a band of light across the sky because', 'we are inside a flat disk, seeing many stars along its plane', ['it is a long cloud of gas', 'the Sun is at one end of it', 'it is made of nearby stars only'], 'Looking along the disk we see huge numbers of distant stars; looking out of the disk we see far fewer.'],
  ['26-2-types-of-galaxies', 'Compared with spiral galaxies, elliptical galaxies have', 'little gas and dust, and mostly old stars', ['lots of young blue stars', 'more spiral arms', 'more star formation'], 'Without much gas, ellipticals have mostly stopped forming stars, so they look yellow-red with old stars.'],
  ['26-2-types-of-galaxies', 'The blue color of spiral arms comes from', 'young, hot, massive stars that haven’t died yet', ['gas reflecting the sky', 'old red giants', 'dust glowing'], 'Massive blue stars live only a few million years, so they mark where stars are forming right now.'],
  ['26-4-the-extragalactic-distance-scale', 'Cepheid variable stars help measure distances because', 'the longer a Cepheid takes to pulse, the more luminous it is', ['they are all at the same distance', 'they never change brightness', 'they are always the brightest star in a galaxy'], 'Measure the period to get its true luminosity, compare that with how bright it looks, and you get the distance. That makes it a “standard candle”.'],
  ['26-4-the-extragalactic-distance-scale', 'Astronomers use Type Ia supernovae to measure distances to very far galaxies because', 'they all reach about the same peak luminosity and are extremely bright', ['they show parallax', 'they are always nearby', 'they pulse regularly'], 'Their known peak luminosity makes them standard candles visible billions of light-years away.'],
  ['26-5-the-expanding-universe', 'How do we know the universe is expanding?', 'Distant galaxies’ light is redshifted, and the farther they are, the faster they recede', ['Galaxies are getting bigger', 'We have watched galaxies move across the sky', 'The Milky Way is spinning faster'], 'Hubble’s law: recession speed is proportional to distance. This is just what happens if space itself is stretching.'],
  ['26-5-the-expanding-universe', 'If almost all galaxies are moving away from us, does that mean we are at the center?', 'No; in an expanding universe every galaxy sees the others moving away', ['Yes, the Milky Way is at the center', 'Yes, but only approximately', 'No, the center is in the Andromeda galaxy'], 'Think of raisins in rising bread: from any raisin, the others recede faster the farther they are. There is no center.'],
  ['27-1-quasars', 'Quasars are', 'the very bright centers of distant galaxies, powered by supermassive black holes', ['nearby stars', 'exploding stars', 'clouds of gas in our galaxy'], 'They looked like stars at first, but their huge redshifts showed they are billions of light-years away and extraordinarily luminous.'],
  ['27-1-quasars', 'Most quasars are very far away. That tells us', 'they were more common long ago, when the universe was young', ['they are too faint to see nearby', 'they are moving away fast so they never form nearby', 'they are made only at the edge of the universe'], 'Looking far means looking back in time. Quasars were common when galaxies were young and well fed with gas.'],
  ['27-2-supermassive-black-holes-what-quasars-really-are', 'A quasar’s light comes from', 'hot gas swirling into a supermassive black hole', ['the black hole itself glowing', 'billions of normal stars', 'a giant supernova'], 'Gas in the accretion disk heats up as it spirals inward and shines brilliantly before falling in. The black hole itself gives off no light.'],
  ['27-2-supermassive-black-holes-what-quasars-really-are', 'We know there is a supermassive black hole at the center of the Milky Way because', 'stars there orbit something very massive and very small that gives off no light', ['we can see it glowing', 'the galaxy is spinning', 'there is a dark spot in the sky there'], 'Following star orbits around Sagittarius A* for decades revealed about 4 million solar masses packed into a tiny region.'],
  ['28-1-observations-of-distant-galaxies', 'Very distant galaxies look different from nearby ones mainly because', 'we see them as they were billions of years ago, when they were young', ['they are made of different elements', 'light bends on the way', 'they are closer than we think'], 'Looking far is looking back. Young galaxies were smaller, more irregular, and forming stars faster.'],
  ['28-1-observations-of-distant-galaxies', 'Big elliptical galaxies are thought to have grown mainly by', 'merging with other galaxies', ['shrinking from larger galaxies', 'forming all their stars at once recently', 'pulling stars out of the Milky Way'], 'Collisions scramble orderly disks into round ellipticals, and galaxies grow by swallowing smaller neighbors.'],
  ['28-3-the-distribution-of-galaxies-in-space', 'On the largest scales, galaxies are arranged', 'in clusters, filaments and walls around huge empty voids', ['evenly, like a crystal', 'all in one giant cluster', 'randomly with no pattern at all'], 'Maps of millions of galaxies show a cosmic web, which grew from tiny clumps in the early universe.'],
  ['28-3-the-distribution-of-galaxies-in-space', 'The Milky Way belongs to', 'the Local Group, a small group of galaxies with Andromeda', ['no group; it is isolated', 'the Coma Cluster', 'the center of the Virgo Cluster'], 'The Local Group has two big spirals, the Milky Way and Andromeda, plus dozens of small galaxies.'],
  ['28-4-the-challenge-of-dark-matter', 'Stars in the outer parts of spiral galaxies orbit faster than expected. This suggests', 'there is much more mass than we can see', ['the stars are younger than we thought', 'gravity doesn’t apply there', 'the galaxies are about to fly apart'], 'If most mass were in the bright center, outer stars would move slowly, like the outer planets. Flat rotation curves point to a halo of dark matter.'],
  ['28-4-the-challenge-of-dark-matter', 'Dark matter is called “dark” because', 'it doesn’t give off, absorb or reflect light; we only detect its gravity', ['it is black in color', 'it is found only in black holes', 'it is very cold gas'], 'It isn’t just dim stars or dust, which we could detect. It reveals itself only through its gravitational pull.'],
  // Big Bang and cosmology
  ['29-1-the-age-of-the-universe', 'Why is the sky dark at night (Olbers’ paradox)?', 'The universe has a finite age, so light from very distant stars hasn’t reached us yet', ['Dust blocks the light of distant stars', 'There are only a few thousand stars', 'Stars are too far away to see'], 'In an infinite, unchanging universe every line of sight would end on a star and the sky would blaze. A universe 13.8 billion years old can only show us a limited volume.'],
  ['29-1-the-age-of-the-universe', 'The universe must be at least as old as', 'its oldest stars', ['the Sun', 'Earth', 'the most distant planet'], 'Ages of the oldest stars in globular clusters, about 12–13 billion years, fit with the 13.8 billion years from the expansion.'],
  ['29-3-the-beginning-of-the-universe', 'The Big Bang was', 'the rapid expansion of space from a very hot, dense state everywhere at once', ['an explosion at one point in empty space', 'a giant supernova', 'the collision of two galaxies'], 'It wasn’t an explosion into existing space. Space itself began expanding, everywhere.'],
  ['29-3-the-beginning-of-the-universe', 'The Big Bang theory explains why the universe is about a quarter helium because', 'the early universe was hot enough to fuse hydrogen into helium for a few minutes', ['stars made all the helium', 'helium was made on Earth', 'helium falls out of black holes'], 'Stars could not have made this much helium. The predicted amount from the first few minutes matches what we measure.'],
  ['29-6-the-inflationary-universe', 'Inflation is the idea that', 'the universe expanded enormously fast in a tiny fraction of its first second', ['prices rise over time', 'galaxies swell as they age', 'the universe will expand faster in the future'], 'Inflation explains why the universe is so smooth and flat on large scales and where the first small clumps came from.'],
  ['29-6-the-inflationary-universe', 'One problem inflation solves is why', 'opposite sides of the sky have the same temperature, though light hasn’t had time to travel between them', ['the sky is dark at night', 'stars have different colors', 'the Moon has phases'], 'Before inflation those regions were close enough to even out. Inflation then pushed them far apart.'],
  ['29-4-the-cosmic-microwave-background', 'The cosmic microwave background is', 'light left over from when the universe became transparent, about 380,000 years after the Big Bang', ['light from the first stars', 'radio noise from our galaxy', 'heat from the Sun'], 'When the universe cooled enough for atoms to form, light could travel freely. Expansion has stretched it to microwaves at 2.7 K.'],
  ['29-4-the-cosmic-microwave-background', 'Why is the CMB important evidence for the Big Bang?', 'A hot, dense early universe predicts exactly this glow coming from every direction', ['It shows the universe is shrinking', 'It comes from one point in the sky', 'It proves the Sun is old'], 'It is the same in every direction and has a perfect blackbody spectrum, just as the Big Bang predicts.'],
  ['29-5-what-is-the-universe-really-made-of', 'What is the universe mostly made of?', 'Dark energy and dark matter; ordinary matter is only about 5%', ['Stars and gas', 'Black holes', 'Mostly ordinary matter, with a little dark matter'], 'About 68% is dark energy, 27% dark matter and only 5% ordinary atoms, including everything we can see.'],
  ['29-5-what-is-the-universe-really-made-of', 'Dark energy was proposed because distant supernovae showed that', 'the expansion of the universe is speeding up', ['the universe is shrinking', 'galaxies are getting dimmer', 'the expansion is slowing down'], 'Gravity should slow the expansion. Instead, supernovae showed it accelerating, so something is pushing space apart.'],
];

export const PRACTICE: PracticeQuestion[] = (() => {
  const count = new Map<string, number>();
  return BANK.map(([reading, prompt, right, wrong, explanation]) => {
    const n = (count.get(reading) ?? 0) + 1;
    count.set(reading, n);
    return { id: `ua-${reading.split('-').slice(0, 2).join('.')}-${n}`, reading, prompt, options: [right, ...wrong], explanation };
  });
})();

export interface PracticeSet {
  id: string;
  course: 'AY 101' | 'AY 102';
  title: string;
  subtitle: string;
  readings: string[];
}

const readingsOf = (modules: CourseModule[]) => [...new Set(modules.flatMap((m) => m.readings))];

export const PRACTICE_SETS: PracticeSet[] = [
  ...AY101.modules.map((m, i) => ({
    id: `ay101-${i + 1}`,
    course: 'AY 101' as const,
    title: m.title,
    subtitle: `Module ${i + 1}`,
    readings: m.readings,
  })),
  { id: 'ay102-quiz1', course: 'AY 102', title: 'Quiz 1 practice', subtitle: 'Labs 1–3', readings: readingsOf(AY102.modules.slice(0, 3)) },
  { id: 'ay102-quiz2', course: 'AY 102', title: 'Quiz 2 practice', subtitle: 'Labs 4–7', readings: readingsOf(AY102.modules.slice(3, 7)) },
  { id: 'ay102-quiz3', course: 'AY 102', title: 'Quiz 3 practice', subtitle: 'Labs 8–11', readings: readingsOf(AY102.modules.slice(7, 11)) },
];

export function practiceSet(id: string): PracticeSet | undefined {
  return PRACTICE_SETS.find((s) => s.id === id);
}

export function questionsFor(set: PracticeSet): PracticeQuestion[] {
  const wanted = new Set(set.readings);
  return PRACTICE.filter((q) => wanted.has(q.reading));
}

/** QuizCard takes the review-bank shape; the correct option is always index 0 here. */
export function asReviewQuestion(q: PracticeQuestion): ReviewQuestion {
  return { id: q.id, nodeId: q.reading, prompt: q.prompt, options: q.options, correct: 0, explanation: q.explanation };
}

export interface SetProgress {
  total: number;
  /** Questions answered at least once. */
  answered: number;
  /** Questions whose latest answer was right. */
  right: number;
  /** When a question in the set was last answered, epoch ms. */
  lastAt: number | null;
  /** Questions not yet answered, or whose latest answer was wrong. */
  toDo: PracticeQuestion[];
}

export function setProgress(set: PracticeSet, answers: Record<string, PracticeAnswer>): SetProgress {
  return progressOf(questionsFor(set), answers);
}

export function progressOf(qs: PracticeQuestion[], answers: Record<string, PracticeAnswer>): SetProgress {
  let answered = 0;
  let right = 0;
  let lastAt: number | null = null;
  const toDo: PracticeQuestion[] = [];
  for (const q of qs) {
    const a = answers[q.id];
    if (a) {
      answered++;
      if (a.right) right++;
      lastAt = Math.max(lastAt ?? 0, a.at);
    }
    if (!a?.right) toDo.push(q);
  }
  return { total: qs.length, answered, right, lastAt, toDo };
}

/** Questions whose latest answer was wrong, across every set, most recently missed first. */
export function missedQuestions(answers: Record<string, PracticeAnswer>): PracticeQuestion[] {
  return PRACTICE.filter((q) => answers[q.id] && !answers[q.id].right).sort((a, b) => answers[b.id].at - answers[a.id].at);
}

/** Answers within this long of the latest one count as the same sitting. */
const SITTING_MS = 60 * 60 * 1000;

/**
 * Where to pick up: the unfinished set she was last working on, otherwise the first set not yet
 * finished (AY 101 modules come first). Undefined once every set is answered right.
 *
 * AY 102 quizzes share questions with AY 101 modules, so "last working on" means the set that holds
 * most of the latest sitting's answers, and on a tie the smaller set: a module session stays on the
 * module, while a quiz session, which spans several modules, stays on the quiz.
 */
export function nextPracticeSet(
  answers: Record<string, PracticeAnswer>,
  course?: PracticeSet['course'],
): { set: PracticeSet; progress: SetProgress } | undefined {
  const sets = PRACTICE_SETS.filter((s) => !course || s.course === course).map((set) => ({ set, progress: setProgress(set, answers) }));
  const unfinished = sets.filter((s) => s.progress.toDo.length > 0);
  const started = unfinished.filter((s) => s.progress.answered > 0);
  if (started.length === 0) return unfinished[0];
  const latest = Math.max(...started.map((s) => s.progress.lastAt ?? 0));
  const inSitting = (set: PracticeSet) => questionsFor(set).filter((q) => (answers[q.id]?.at ?? -Infinity) >= latest - SITTING_MS).length;
  const scored = started.map((s) => ({ ...s, score: inSitting(s.set) }));
  scored.sort((a, b) => b.score - a.score || a.progress.total - b.progress.total);
  return { set: scored[0].set, progress: scored[0].progress };
}
