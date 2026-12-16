import type {
  AscensionTierDef,
  CardDef,
  CosmicEventDef,
  DailyModifierDef,
  DailyModifierId,
  EnemyDef,
  LoadoutDef,
  LoadoutId,
  RelicDef,
} from './types';

/* -------------------------------------------------------------------------- */
/*                                 CARD POOL                                  */
/* -------------------------------------------------------------------------- */

export const CARDS: Record<string, CardDef> = {
  // ---- Starter Deck ----
  solar_flare: {
    id: 'solar_flare',
    name: 'Solar Flare',
    type: 'attack',
    rarity: 'starter',
    target: 'enemy',
    cost: 1,
    icon: 'flare',
    flavor: 'A sudden magnetic snap hurls superheated plasma across the corona.',
    base: { damage: 6 },
    upgraded: { damage: 9 },
  },
  magnetosphere: {
    id: 'magnetosphere',
    name: 'Magnetosphere',
    type: 'skill',
    rarity: 'starter',
    target: 'self',
    cost: 1,
    icon: 'shield',
    flavor: 'Deflect charged solar wind along planetary field lines.',
    base: { block: 5 },
    upgraded: { block: 8 },
  },
  gravity_well: {
    id: 'gravity_well',
    name: 'Gravity Well',
    type: 'attack',
    rarity: 'starter',
    target: 'enemy',
    cost: 2,
    icon: 'gravity',
    flavor: 'Bend spacetime around a target so every follow-up strikes harder.',
    base: { damage: 8, applyVulnerable: 2 },
    upgraded: { damage: 11, applyVulnerable: 3 },
  },
  wien_shift: {
    id: 'wien_shift',
    name: 'Wien Shift',
    type: 'skill',
    rarity: 'starter',
    target: 'self',
    cost: 1,
    icon: 'prism',
    flavor: 'Tune to shorter wavelengths to spot incoming hazards sooner.',
    base: { block: 4, draw: 1 },
    upgraded: { block: 7, draw: 1 },
  },

  // ---- Common Cards ----
  perihelion_slingshot: {
    id: 'perihelion_slingshot',
    name: 'Perihelion Slingshot',
    type: 'attack',
    rarity: 'common',
    target: 'enemy',
    cost: 1,
    icon: 'orbit',
    flavor: 'Whip around closest approach for a rapid double strike.',
    base: { damage: 4, hits: 2 },
    upgraded: { damage: 6, hits: 2 },
  },
  corona_ignition: {
    id: 'corona_ignition',
    name: 'Corona Ignition',
    type: 'attack',
    rarity: 'common',
    target: 'enemy',
    cost: 1,
    icon: 'flame',
    flavor: 'Scorch the outer atmosphere so it keeps smoldering each turn.',
    base: { damage: 5, applyBurn: 4 },
    upgraded: { damage: 7, applyBurn: 6 },
  },
  redshift_beam: {
    id: 'redshift_beam',
    name: 'Redshift Beam',
    type: 'attack',
    rarity: 'common',
    target: 'enemy',
    cost: 1,
    icon: 'beam',
    flavor: 'Stretch enemy radiation to lower energy, sapping their strike power.',
    base: { damage: 7, applyWeak: 2 },
    upgraded: { damage: 10, applyWeak: 3 },
  },
  meteor_shower: {
    id: 'meteor_shower',
    name: 'Meteor Shower',
    type: 'attack',
    rarity: 'common',
    target: 'all_enemies',
    cost: 1,
    icon: 'meteor',
    flavor: 'A cometary debris stream peppers every hostile in the sector.',
    base: { damage: 4, hits: 2 },
    upgraded: { damage: 6, hits: 2 },
  },
  dark_matter_lens: {
    id: 'dark_matter_lens',
    name: 'Dark Matter Lens',
    type: 'attack',
    rarity: 'common',
    target: 'enemy',
    cost: 0,
    icon: 'lens',
    flavor: 'Unseen mass bends starlight — zero flux cost, instant intel.',
    base: { damage: 4, draw: 1 },
    upgraded: { damage: 7, draw: 1 },
  },
  escape_velocity: {
    id: 'escape_velocity',
    name: 'Escape Velocity',
    type: 'skill',
    rarity: 'common',
    target: 'self',
    cost: 1,
    icon: 'escape',
    flavor: 'Accelerate past √2 × circular speed to dodge and reposition.',
    base: { block: 6, draw: 2 },
    upgraded: { block: 9, draw: 2 },
  },
  tidal_lock: {
    id: 'tidal_lock',
    name: 'Tidal Lock',
    type: 'skill',
    rarity: 'common',
    target: 'enemy',
    cost: 1,
    icon: 'orbit',
    flavor: 'Pin an enemy in synchronous spin, exposing its vulnerable face.',
    base: { applyWeak: 2, applyVulnerable: 2 },
    upgraded: { applyWeak: 3, applyVulnerable: 3 },
  },
  heliosphere: {
    id: 'heliosphere',
    name: 'Heliosphere',
    type: 'skill',
    rarity: 'common',
    target: 'self',
    cost: 2,
    icon: 'shield',
    flavor: 'A vast bubble of solar wind that shrugs off cosmic rays.',
    base: { block: 14 },
    upgraded: { block: 19 },
  },
  roche_limit: {
    id: 'roche_limit',
    name: 'Roche Limit',
    type: 'skill',
    rarity: 'common',
    target: 'all_enemies',
    cost: 1,
    icon: 'gravity',
    flavor: 'Brace your hull while tidal stress cracks every nearby threat.',
    base: { block: 7, applyVulnerable: 1 },
    upgraded: { block: 10, applyVulnerable: 2 },
  },

  // ---- Uncommon Cards ----
  transit_eclipse: {
    id: 'transit_eclipse',
    name: 'Transit Eclipse',
    type: 'attack',
    rarity: 'uncommon',
    target: 'enemy',
    cost: 1,
    upgradedCost: 0,
    icon: 'eclipse',
    flavor: 'Convert your Magnetosphere directly into crushing kinetic impact.',
    base: { damageEqualsBlock: true },
    upgraded: { damageEqualsBlock: true },
  },
  planck_spike: {
    id: 'planck_spike',
    name: 'Planck Spike',
    type: 'attack',
    rarity: 'uncommon',
    target: 'enemy',
    cost: 2,
    icon: 'prism',
    flavor: 'Deals +8 bonus damage if the target is already suffering Solar Burn.',
    base: { damage: 13, bonusIfBurn: 8 },
    upgraded: { damage: 17, bonusIfBurn: 12 },
  },
  hydrogen_balmer: {
    id: 'hydrogen_balmer',
    name: 'Hydrogen Balmer',
    type: 'skill',
    rarity: 'uncommon',
    target: 'all_enemies',
    cost: 1,
    icon: 'flame',
    flavor: 'Ignite n = 2 excitation bands across every foe in the system.',
    base: { applyBurn: 5 },
    upgraded: { applyBurn: 8 },
  },
  kepler_resonance: {
    id: 'kepler_resonance',
    name: 'Kepler Resonance',
    type: 'skill',
    rarity: 'uncommon',
    target: 'self',
    cost: 0,
    exhaust: true,
    icon: 'energy',
    flavor: 'Lock orbital harmonics to surge with sudden Starlight flux.',
    base: { energy: 1, draw: 2 },
    upgraded: { energy: 2, draw: 2 },
  },
  binary_alignment: {
    id: 'binary_alignment',
    name: 'Binary Alignment',
    type: 'skill',
    rarity: 'uncommon',
    target: 'self',
    cost: 1,
    icon: 'orbit',
    flavor: 'Syzygy opens a clear observation window.',
    base: { draw: 3 },
    upgraded: { draw: 4 },
  },
  thermal_runaway: {
    id: 'thermal_runaway',
    name: 'Thermal Runaway',
    type: 'skill',
    rarity: 'uncommon',
    target: 'enemy',
    cost: 1,
    exhaust: true,
    icon: 'flame',
    flavor: 'Trigger a runaway helium flash — doubles the target’s Solar Burn.',
    base: { doubleBurn: true },
    upgraded: { applyBurn: 3, doubleBurn: true },
  },
  van_allen_belt: {
    id: 'van_allen_belt',
    name: 'Van Allen Belt',
    type: 'power',
    rarity: 'uncommon',
    target: 'self',
    cost: 1,
    icon: 'shield',
    flavor: 'Trapped radiation belts automatically weave Magnetosphere each turn.',
    base: { gainOrbitShield: 4 },
    upgraded: { gainOrbitShield: 6 },
  },
  magnetic_field: {
    id: 'magnetic_field',
    name: 'Dynamo Field',
    type: 'power',
    rarity: 'uncommon',
    target: 'self',
    cost: 1,
    icon: 'shield',
    flavor: 'Convecting core currents permanently strengthen your shielding.',
    base: { gainDexterity: 2 },
    upgraded: { gainDexterity: 3 },
  },
  fusion_core: {
    id: 'fusion_core',
    name: 'Fusion Core',
    type: 'power',
    rarity: 'uncommon',
    target: 'self',
    cost: 1,
    icon: 'flare',
    flavor: 'Ignite steady hydrogen fusion for permanent +Radiance.',
    base: { gainStrength: 2 },
    upgraded: { gainStrength: 3 },
  },
  nebula_veil: {
    id: 'nebula_veil',
    name: 'Nebula Veil',
    type: 'skill',
    rarity: 'uncommon',
    target: 'self',
    cost: 1,
    exhaust: true,
    icon: 'lens',
    flavor: 'Slip into ionized dust to shield and patch micro-fractures.',
    base: { block: 8, heal: 4 },
    upgraded: { block: 11, heal: 6 },
  },

  // ---- Rare Cards ----
  supernova: {
    id: 'supernova',
    name: 'Supernova',
    type: 'attack',
    rarity: 'rare',
    target: 'all_enemies',
    cost: 2,
    exhaust: true,
    icon: 'supernova',
    flavor: 'Outshine an entire galaxy in a single blinding detonation.',
    base: { damage: 24 },
    upgraded: { damage: 34 },
  },
  pulsar_beam: {
    id: 'pulsar_beam',
    name: 'Pulsar Beam',
    type: 'attack',
    rarity: 'rare',
    target: 'enemy',
    cost: 1,
    icon: 'beam',
    flavor: 'Lighthouse sweep of relativistic radiation — multiplies Radiance 4×.',
    base: { damage: 3, hits: 4 },
    upgraded: { damage: 4, hits: 4 },
  },
  accretion_disk: {
    id: 'accretion_disk',
    name: 'Accretion Disk',
    type: 'power',
    rarity: 'rare',
    target: 'self',
    cost: 2,
    icon: 'gravity',
    flavor: 'Matter spirals inward every turn, endlessly escalating Radiance.',
    base: { gainAccretion: 2 },
    upgraded: { gainAccretion: 3 },
  },
  gamma_ray_burst: {
    id: 'gamma_ray_burst',
    name: 'Gamma-Ray Burst',
    type: 'attack',
    rarity: 'rare',
    target: 'enemy',
    cost: 3,
    icon: 'supernova',
    flavor: 'The most luminous electromagnetic blast in the universe.',
    base: { damage: 32, applyVulnerable: 2 },
    upgraded: { damage: 42, applyVulnerable: 3 },
  },
  event_horizon: {
    id: 'event_horizon',
    name: 'Event Horizon',
    type: 'skill',
    rarity: 'rare',
    target: 'self',
    cost: 1,
    exhaust: true,
    icon: 'eclipse',
    flavor: 'Nothing crosses the Schwarzschild boundary — gain huge Block and draw.',
    base: { block: 14, draw: 2 },
    upgraded: { block: 18, draw: 3 },
  },

  // --- Atlas Mastery Unlocks (Rare) ---
  lagrange_anchor: {
    id: 'lagrange_anchor',
    name: 'Lagrange Anchor',
    type: 'skill',
    rarity: 'rare',
    target: 'self',
    cost: 1,
    unlockedByCase: 1,
    icon: 'orbit',
    flavor: 'Park at L2 where Sun and Earth balance in silent equilibrium.',
    base: { block: 9, gainOrbitShield: 2, draw: 1 },
    upgraded: { block: 12, gainOrbitShield: 3, draw: 1 },
  },
  fraunhofer_prism: {
    id: 'fraunhofer_prism',
    name: 'Fraunhofer Prism',
    type: 'power',
    rarity: 'rare',
    target: 'all_enemies',
    cost: 1,
    unlockedByCase: 2,
    icon: 'prism',
    flavor: 'Split starlight into dark absorption fingerprints — and turn up the heat.',
    base: { gainStrength: 2, applyBurn: 3 },
    upgraded: { gainStrength: 3, applyBurn: 5 },
  },
  kepler_photometer: {
    id: 'kepler_photometer',
    name: 'Kepler Photometer',
    type: 'skill',
    rarity: 'rare',
    target: 'all_enemies',
    cost: 1,
    unlockedByCase: 3,
    icon: 'eclipse',
    flavor: 'Catch a 0.01% transit dip across a thousand light-years.',
    base: { block: 8, applyVulnerable: 2, applyWeak: 2 },
    upgraded: { block: 11, applyVulnerable: 3, applyWeak: 3 },
  },
  chandrasekhar_limit: {
    id: 'chandrasekhar_limit',
    name: 'Chandrasekhar Limit',
    type: 'attack',
    rarity: 'rare',
    target: 'all_enemies',
    cost: 2,
    exhaust: true,
    unlockedByCase: 4,
    icon: 'supernova',
    flavor: 'Cross 1.4 solar masses and detonate in a blinding Type Ia blast.',
    base: { damage: 20, applyWeak: 2 },
    upgraded: { damage: 26, applyWeak: 3 },
  },
  hubble_horizon: {
    id: 'hubble_horizon',
    name: 'Hubble Horizon',
    type: 'skill',
    rarity: 'rare',
    target: 'self',
    cost: 1,
    exhaust: true,
    unlockedByCase: 5,
    icon: 'energy',
    flavor: 'Tap the expanding cosmic edge for a sudden flood of energy and cards.',
    base: { energy: 2, draw: 3 },
    upgraded: { energy: 3, draw: 4 },
  },
  syzygy_alignment: {
    id: 'syzygy_alignment',
    name: 'Syzygy Alignment',
    type: 'power',
    rarity: 'rare',
    target: 'self',
    cost: 1,
    unlockedByCase: 6,
    icon: 'eclipse',
    flavor: 'Sun, Earth, and Moon snap into one razor-sharp line of defensive harmony.',
    base: { gainDexterity: 2, gainOrbitShield: 3 },
    upgraded: { gainDexterity: 3, gainOrbitShield: 4 },
  },
  goldilocks_surge: {
    id: 'goldilocks_surge',
    name: 'Goldilocks Surge',
    type: 'skill',
    rarity: 'rare',
    target: 'self',
    cost: 1,
    exhaust: true,
    unlockedByCase: 7,
    icon: 'orbit',
    flavor: 'A world in perfect balance radiates steady warmth, shielding the hull while fueling the next wave.',
    base: { block: 10, energy: 1, draw: 1, heal: 4 },
    upgraded: { block: 14, energy: 1, draw: 2, heal: 6 },
  },
  aperture_array: {
    id: 'aperture_array',
    name: 'Aperture Array',
    type: 'skill',
    rarity: 'rare',
    target: 'self',
    cost: 1,
    exhaust: true,
    unlockedByCase: 8,
    icon: 'lens',
    flavor: 'Linked mirrors gather faint photons across a vast baseline, revealing the enemy’s next move with crystal clarity.',
    base: { block: 8, draw: 2, energy: 1 },
    upgraded: { block: 12, draw: 3, energy: 1 },
  },
};

export const STARTER_DECK_IDS: string[] = [
  'solar_flare',
  'solar_flare',
  'solar_flare',
  'solar_flare',
  'magnetosphere',
  'magnetosphere',
  'magnetosphere',
  'magnetosphere',
  'gravity_well',
  'wien_shift',
];

export const REWARD_CARD_IDS = Object.values(CARDS)
  .filter((c) => c.rarity !== 'starter' && c.unlockedByCase === undefined)
  .map((c) => c.id);

export const ATLAS_UNLOCK_CARD_IDS = Object.values(CARDS)
  .filter((c) => c.unlockedByCase !== undefined)
  .map((c) => c.id);

export const EXPEDITION_LOADOUTS: Record<LoadoutId, LoadoutDef> = {
  standard: {
    id: 'standard',
    name: 'Standard Probe',
    title: 'Balanced Explorer',
    caseNumber: null,
    requiredNodes: [],
    summary: 'Reliable hull repairs after every sector with a balanced starter deck.',
    maxHp: 70,
    starterRelicId: 'solar_sail',
    deckIds: STARTER_DECK_IDS,
    signatureCardId: 'wien_shift',
    unlockedCardId: null,
    accent: 'gold',
  },
  orbital: {
    id: 'orbital',
    name: 'Orbital Pilot',
    title: 'Case 1 · Gravitational Dance',
    caseNumber: 1,
    requiredNodes: ['1.1', '1.2'],
    summary: 'Fast slingshot tempo with extra Turn 1 energy and card cycling.',
    maxHp: 74,
    starterRelicId: 'kepler_orrery',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'perihelion_slingshot',
      'escape_velocity',
      'kepler_resonance',
    ],
    signatureCardId: 'kepler_resonance',
    unlockedCardId: 'lagrange_anchor',
    accent: 'nebula',
  },
  spectra: {
    id: 'spectra',
    name: 'Spectrum Weaver',
    title: 'Case 2 · Decoding Starlight',
    caseNumber: 2,
    requiredNodes: ['2.1', '2.2'],
    summary: 'Ignite intense Solar Burn stacks and detonate them with spectral spikes.',
    maxHp: 68,
    starterRelicId: 'wien_thermometer',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'corona_ignition',
      'planck_spike',
      'hydrogen_balmer',
    ],
    signatureCardId: 'hydrogen_balmer',
    unlockedCardId: 'fraunhofer_prism',
    accent: 'coral',
  },
  transit: {
    id: 'transit',
    name: 'Transit Warden',
    title: 'Case 3 · Shadows of Distant Worlds',
    caseNumber: 3,
    requiredNodes: ['3.1', '3.2'],
    summary: 'Fortify massive Magnetosphere shields and slam enemies with Transit Eclipse.',
    maxHp: 76,
    starterRelicId: 'magnetar_core',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'transit_eclipse',
      'heliosphere',
      'van_allen_belt',
    ],
    signatureCardId: 'transit_eclipse',
    unlockedCardId: 'kepler_photometer',
    accent: 'mint',
  },
  supergiant: {
    id: 'supergiant',
    name: 'Red Giant Core',
    title: 'Case 4 · Lives of the Stars',
    caseNumber: 4,
    requiredNodes: ['4.1', '4.2', '4.3'],
    summary: 'Towering 82 Hull frame that ignites Helium Flash on Turn 3 to scale into unstoppable Radiance.',
    maxHp: 82,
    starterRelicId: 'helium_flash',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'corona_ignition',
      'thermal_runaway',
      'fusion_core',
    ],
    signatureCardId: 'fusion_core',
    unlockedCardId: 'chandrasekhar_limit',
    accent: 'coral',
  },
  redshift: {
    id: 'redshift',
    name: 'Doppler Scout',
    title: 'Case 5 · The Expanding Sky',
    caseNumber: 5,
    requiredNodes: ['5.1', '5.2'],
    summary: 'Open every combat with extra cards, lock down enemies with Redshift, and cycle cleanly.',
    maxHp: 72,
    starterRelicId: 'binary_stabilizer',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'redshift_beam',
      'dark_matter_lens',
      'binary_alignment',
    ],
    signatureCardId: 'redshift_beam',
    unlockedCardId: 'hubble_horizon',
    accent: 'nebula',
  },
  eclipse: {
    id: 'eclipse',
    name: 'Eclipse Seer',
    title: 'Case 6 · Earth, Sun & Moon',
    caseNumber: 6,
    requiredNodes: ['6.1', '6.2', '6.3'],
    summary: 'Turn shadows into momentum with Horizon Lens rewards on every collapse and fortified Tidal Lock control.',
    maxHp: 74,
    starterRelicId: 'horizon_lens',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'tidal_lock',
      'transit_eclipse',
      'nebula_veil',
    ],
    signatureCardId: 'tidal_lock',
    unlockedCardId: 'syzygy_alignment',
    accent: 'gold',
  },
  tidal: {
    id: 'tidal',
    name: 'Tidal Voyager',
    title: 'Case 7 · Gravity, Tides & Habitable Zones',
    caseNumber: 7,
    requiredNodes: ['7.1', '7.2', '7.3'],
    summary: 'Chain rapid attacks with Nebula Capacitor energy surges and crush foes under Roche Limit tidal shear.',
    maxHp: 76,
    starterRelicId: 'nebula_capacitor',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'roche_limit',
      'gravity_well',
      'meteor_shower',
    ],
    signatureCardId: 'roche_limit',
    unlockedCardId: 'goldilocks_surge',
    accent: 'mint',
  },
  optics: {
    id: 'optics',
    name: 'Deep-Field Surveyor',
    title: 'Case 8 · Eyes on the Cosmos',
    caseNumber: 8,
    requiredNodes: ['8.1', '8.2', '8.3'],
    summary: 'Open wide with Binary Stabilizer draw power and bend incoming strikes through Dark Matter Lensing.',
    maxHp: 74,
    starterRelicId: 'binary_stabilizer',
    deckIds: [
      'solar_flare',
      'solar_flare',
      'solar_flare',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'magnetosphere',
      'dark_matter_lens',
      'redshift_beam',
      'wien_shift',
    ],
    signatureCardId: 'dark_matter_lens',
    unlockedCardId: 'aperture_array',
    accent: 'nebula',
  },
};

export const LOADOUT_LIST: LoadoutDef[] = [
  EXPEDITION_LOADOUTS.standard,
  EXPEDITION_LOADOUTS.orbital,
  EXPEDITION_LOADOUTS.spectra,
  EXPEDITION_LOADOUTS.transit,
  EXPEDITION_LOADOUTS.supergiant,
  EXPEDITION_LOADOUTS.redshift,
  EXPEDITION_LOADOUTS.eclipse,
  EXPEDITION_LOADOUTS.tidal,
  EXPEDITION_LOADOUTS.optics,
];

export const MAX_ASCENSION = 5;

export const ASCENSION_TIERS: AscensionTierDef[] = [
  { level: 0, name: 'Standard', summary: 'Base cosmic climb with standard enemy HP and prices.' },
  { level: 1, name: 'Solar Storm', summary: 'Normal & Elite enemies gain +15% Max HP (+10% XP reward).' },
  { level: 2, name: 'Harsh Vacuum', summary: 'Begin the expedition with −6 Max Hull (+20% XP reward).' },
  { level: 3, name: 'Deadly Foes', summary: 'Every enemy starts combat with +1 Radiance (+30% XP reward).' },
  { level: 4, name: 'Scarce Stardust', summary: 'Start with 50 Stardust and +15% Outpost shop prices (+40% XP).' },
  { level: 5, name: 'Singularity', summary: 'Bosses gain +25% Max HP and an extra +1 Radiance (+50% XP).' },
];

export const DAILY_MODIFIERS: Record<DailyModifierId, DailyModifierDef> = {
  supercharged: {
    id: 'supercharged',
    name: 'Supercharged Core',
    description: 'Begin every combat with +1 Radiance, while enemies gain +12% Max HP.',
  },
  binary_surge: {
    id: 'binary_surge',
    name: 'Binary Surge',
    description: 'Draw +1 extra card on Turn 1 of every combat and start with 120 Stardust.',
  },
  fragile_hull: {
    id: 'fragile_hull',
    name: 'Glass Observatory',
    description: 'Start with −10 Max Hull, but earn +50% bonus AddySky XP & Gems every sector.',
  },
  upgraded_arsenal: {
    id: 'upgraded_arsenal',
    name: 'Pre-Calibrated Deck',
    description: 'Two cards in your starting deck begin Upgraded (+).',
  },
};

export const DAILY_MODIFIER_LIST: DailyModifierDef[] = Object.values(DAILY_MODIFIERS);

/* -------------------------------------------------------------------------- */
/*                               COSMIC RELICS                                */
/* -------------------------------------------------------------------------- */

export const RELICS: Record<string, RelicDef> = {
  solar_sail: {
    id: 'solar_sail',
    name: 'Solar Sail',
    icon: 'sun',
    rarity: 'starter',
    description: 'Repair 6 Hull at the end of every combat.',
  },
  helium_flash: {
    id: 'helium_flash',
    name: 'Helium Flash',
    icon: 'flame',
    rarity: 'starter',
    description: 'At the start of Turn 3 each combat, gain +2 Radiance and draw 2 extra cards.',
  },
  kepler_orrery: {
    id: 'kepler_orrery',
    name: 'Kepler’s Orrery',
    icon: 'orbit',
    rarity: 'rare',
    description: 'Gain +1 Starlight Energy on Turn 1 of every combat.',
  },
  spectrometer_prism: {
    id: 'spectrometer_prism',
    name: 'Spectrometer Prism',
    icon: 'prism',
    rarity: 'common',
    description: 'Begin every combat with +2 Radiance (+2 attack damage).',
  },
  magnetar_core: {
    id: 'magnetar_core',
    name: 'Magnetar Core',
    icon: 'shield',
    rarity: 'common',
    description: 'Begin every combat with 10 Magnetosphere (Block).',
  },
  wien_thermometer: {
    id: 'wien_thermometer',
    name: 'Wien Thermometer',
    icon: 'flame',
    rarity: 'common',
    description: 'Whenever you apply Solar Burn, apply +2 extra stacks.',
  },
  binary_stabilizer: {
    id: 'binary_stabilizer',
    name: 'Binary Stabilizer',
    icon: 'spark',
    rarity: 'common',
    description: 'Draw 2 extra cards on Turn 1 of every combat.',
  },
  nebula_capacitor: {
    id: 'nebula_capacitor',
    name: 'Nebula Capacitor',
    icon: 'zap',
    rarity: 'rare',
    description: 'Every 3rd Attack played in combat grants +1 Energy.',
  },
  dyson_fragment: {
    id: 'dyson_fragment',
    name: 'Dyson Fragment',
    icon: 'core',
    rarity: 'rare',
    description: 'Gain +15 Max Hull immediately and heal 15 Hull.',
  },
  horizon_lens: {
    id: 'horizon_lens',
    name: 'Horizon Lens',
    icon: 'eye',
    rarity: 'common',
    description: 'Whenever an enemy is defeated, gain 6 Block and draw 1 card.',
  },
};

export const COLLECTIBLE_RELIC_IDS = Object.values(RELICS)
  .filter((r) => r.rarity !== 'starter')
  .map((r) => r.id);

/* -------------------------------------------------------------------------- */
/*                             ENEMIES & ENCOUNTERS                           */
/* -------------------------------------------------------------------------- */

export const ENEMIES: Record<string, EnemyDef> = {
  kuiper_comet: {
    id: 'kuiper_comet',
    name: 'Kuiper Comet',
    subtitle: 'Icy Wanderer',
    tier: 'normal',
    art: 'comet',
    maxHp: 24,
    intents: [
      { kind: 'attack', label: 'Ice Jet', damage: 6 },
      { kind: 'attack_defend', label: 'Coma Shield', damage: 4, block: 5 },
      { kind: 'buff', label: 'Perihelion Heat', gainStrength: 2 },
    ],
  },
  rogue_planet: {
    id: 'rogue_planet',
    name: 'Rogue Giant',
    subtitle: 'Starless Wanderer',
    tier: 'normal',
    art: 'rogue',
    maxHp: 44,
    intents: [
      { kind: 'defend', label: 'Dense Core', block: 9 },
      { kind: 'attack', label: 'Gravitational Ram', damage: 11 },
      { kind: 'attack_debuff', label: 'Tidal Shear', damage: 8, applyWeak: 2 },
    ],
  },
  red_dwarf_flare: {
    id: 'red_dwarf_flare',
    name: 'M-Dwarf Flare',
    subtitle: 'Volatile Red Star',
    tier: 'normal',
    art: 'dwarf',
    maxHp: 38,
    intents: [
      { kind: 'attack', label: 'Double Eruption', damage: 5, hits: 2 },
      { kind: 'debuff', label: 'X-Ray Wash', applyWeak: 2, applyVulnerable: 1 },
      { kind: 'attack', label: 'Superflare', damage: 12 },
    ],
  },
  accretion_wisp: {
    id: 'accretion_wisp',
    name: 'Accretion Wisp',
    subtitle: 'Plasma Eddy',
    tier: 'normal',
    art: 'wisp',
    maxHp: 28,
    intents: [
      { kind: 'buff', label: 'Spiral Infall', gainStrength: 2 },
      { kind: 'attack', label: 'Plasma Whip', damage: 7 },
      { kind: 'attack', label: 'Plasma Whip', damage: 7 },
    ],
  },
  binary_sentinel: {
    id: 'binary_sentinel',
    name: 'Binary Sentinel',
    subtitle: 'Locked Companion',
    tier: 'normal',
    art: 'binary',
    maxHp: 36,
    intents: [
      { kind: 'attack_defend', label: 'Orbital Guard', damage: 6, block: 6 },
      { kind: 'attack', label: 'Roche Spill', damage: 10 },
      { kind: 'defend', label: 'Magnetic Bridge', block: 10 },
    ],
  },
  // ---- Elites ----
  magnetar_titan: {
    id: 'magnetar_titan',
    name: 'Magnetar Titan',
    subtitle: 'Elite · 10¹⁵ Gauss Star',
    tier: 'elite',
    art: 'magnetar',
    maxHp: 72,
    intents: [
      { kind: 'attack_defend', label: 'Starquake', damage: 10, block: 10 },
      { kind: 'buff', label: 'Field Twist', gainStrength: 3 },
      { kind: 'attack', label: 'Magnetic Lash', damage: 7, hits: 2 },
      { kind: 'attack_debuff', label: 'Flux Tear', damage: 12, applyVulnerable: 2 },
    ],
  },
  hypergiant_corona: {
    id: 'hypergiant_corona',
    name: 'Hypergiant Corona',
    subtitle: 'Elite · Unstable Supergiant',
    tier: 'elite',
    art: 'hypergiant',
    maxHp: 78,
    intents: [
      { kind: 'attack_debuff', label: 'Gravity Crush', damage: 9, applyVulnerable: 2 },
      { kind: 'attack', label: 'Coronal Mass', damage: 16 },
      { kind: 'defend', label: 'Dust Shell', block: 14 },
      { kind: 'attack', label: 'Photon Storm', damage: 6, hits: 3 },
    ],
  },
  // ---- Bosses ----
  sagittarius_a: {
    id: 'sagittarius_a',
    name: 'Sagittarius A*',
    subtitle: 'Boss · Galactic Singularity',
    tier: 'boss',
    art: 'blackhole',
    maxHp: 120,
    intents: [
      { kind: 'debuff', label: 'Spacetime Warp', applyVulnerable: 2, applyWeak: 1 },
      { kind: 'attack', label: 'Tidal Shred', damage: 7, hits: 2 },
      { kind: 'attack_defend', label: 'Photon Ring', damage: 11, block: 12 },
      { kind: 'buff', label: 'Event Horizon Feed', gainStrength: 3 },
      { kind: 'attack', label: 'Relativistic Jet', damage: 22 },
    ],
  },
  vela_pulsar: {
    id: 'vela_pulsar',
    name: 'Vela Pulsar',
    subtitle: 'Boss · Spinning Neutron Star',
    tier: 'boss',
    art: 'pulsar',
    maxHp: 112,
    intents: [
      { kind: 'attack', label: 'Twin Lighthouse', damage: 5, hits: 3 },
      { kind: 'defend', label: 'Pulsar Wind', block: 14 },
      { kind: 'attack_debuff', label: 'Synchrotron Sweep', damage: 12, applyWeak: 2 },
      { kind: 'buff', label: 'Spin-Up Glitch', gainStrength: 2 },
      { kind: 'attack', label: 'Gamma Cascade', damage: 6, hits: 4 },
    ],
  },
};

export const NORMAL_ENCOUNTERS: string[][] = [
  ['kuiper_comet', 'kuiper_comet'],
  ['rogue_planet'],
  ['red_dwarf_flare'],
  ['accretion_wisp', 'kuiper_comet'],
  ['binary_sentinel', 'accretion_wisp'],
];

export const ELITE_ENCOUNTERS: string[][] = [['magnetar_titan'], ['hypergiant_corona']];

export const BOSS_ENCOUNTERS: string[][] = [['sagittarius_a'], ['vela_pulsar']];

/* -------------------------------------------------------------------------- */
/*                           COSMIC ANOMALY EVENTS                            */
/* -------------------------------------------------------------------------- */

export const COSMIC_EVENTS: CosmicEventDef[] = [
  {
    id: 'dying_red_giant',
    title: 'The Dying Red Giant',
    eyebrow: 'Cosmic Anomaly',
    description:
      'Your sensors lock onto an ageing red giant shedding glowing shells of carbon and oxygen. You can harvest its heavy-element plasma—at the cost of radiation scorching your hull.',
    choices: [
      {
        id: 'harvest',
        label: 'Dive into the shell',
        hint: 'Lose 10 Hull → Gain a random Cosmic Relic',
        tone: 'gold',
      },
      {
        id: 'calibrate',
        label: 'Study its spectrum from orbit',
        hint: 'Upgrade a random card in your deck',
        tone: 'nebula',
      },
      {
        id: 'drift',
        label: 'Skim the outer wind safely',
        hint: 'Gain 45 Stardust',
        tone: 'neutral',
      },
    ],
  },
  {
    id: 'dyson_relay',
    title: 'Ancient Dyson Relay',
    eyebrow: 'Cosmic Anomaly',
    description:
      'A ring of golden mirrors still orbits a quiet white dwarf, humming with stored photon energy. Its maintenance bay responds to your transponder.',
    choices: [
      {
        id: 'repair',
        label: 'Dock for hull fabrication',
        hint: 'Heal 20 Hull',
        tone: 'nebula',
      },
      {
        id: 'overcharge',
        label: 'Tap the core capacitor',
        hint: 'Gain +8 Max Hull and +8 Hull',
        tone: 'gold',
      },
      {
        id: 'salvage',
        label: 'Salvage rare telemetry cards',
        hint: 'Add a random Rare card to your deck (lose 6 Hull)',
        tone: 'coral',
      },
    ],
  },
  {
    id: 'comet_harvest',
    title: 'Interstellar Comet',
    eyebrow: 'Cosmic Anomaly',
    description:
      'A hyperbolic visitor like ‘Oumuamua tumbles past your bow, trailing shimmering Stardust and frozen volatiles.',
    choices: [
      {
        id: 'mine',
        label: 'Mine the tail',
        hint: 'Gain 70 Stardust',
        tone: 'gold',
      },
      {
        id: 'jettison',
        label: 'Use its gravity to sling away dead weight',
        hint: 'Remove a basic Solar Flare or Magnetosphere from your deck',
        tone: 'nebula',
      },
      {
        id: 'collect',
        label: 'Collect cryo-coolant',
        hint: 'Heal 14 Hull',
        tone: 'neutral',
      },
    ],
  },
  {
    id: 'gravitational_lens',
    title: 'Einstein Ring',
    eyebrow: 'Cosmic Anomaly',
    description:
      'A foreground galaxy bends a distant quasar into a luminous golden ring. Passing through its focal line sharpens every instrument aboard.',
    choices: [
      {
        id: 'focus',
        label: 'Align instruments to the ring',
        hint: 'Upgrade 2 random cards in your deck (lose 8 Hull)',
        tone: 'gold',
      },
      {
        id: 'chart',
        label: 'Record the lens geometry',
        hint: 'Gain 40 Stardust and heal 8 Hull',
        tone: 'nebula',
      },
    ],
  },
];

export function describeCardEffect(def: CardDef, upgraded: boolean, dmgOverride?: number, blockOverride?: number): string {
  const e = upgraded ? def.upgraded : def.base;
  const parts: string[] = [];
  if (e.damageEqualsBlock) {
    parts.push(
      dmgOverride !== undefined
        ? `Deal ${dmgOverride} damage (equals your Block).`
        : 'Deal damage equal to your current Block.',
    );
  } else if (e.damage !== undefined) {
    const d = dmgOverride ?? e.damage;
    const targetTxt = def.target === 'all_enemies' ? ' to ALL enemies' : '';
    const hitsTxt = e.hits && e.hits > 1 ? ` ${e.hits} times` : '';
    parts.push(`Deal ${d} damage${hitsTxt}${targetTxt}.`);
  }
  if (e.bonusIfBurn) parts.push(`+${e.bonusIfBurn} if target has Burn.`);
  if (e.block !== undefined) parts.push(`Gain ${blockOverride ?? e.block} Block.`);
  if (e.applyBurn) {
    const t = def.target === 'all_enemies' ? ' to ALL' : '';
    parts.push(`Apply ${e.applyBurn} Solar Burn${t}.`);
  }
  if (e.doubleBurn) parts.push('Double target’s Solar Burn.');
  if (e.applyVulnerable) {
    const t = def.target === 'all_enemies' ? ' to ALL' : '';
    parts.push(`Apply ${e.applyVulnerable} Gravity Well${t}.`);
  }
  if (e.applyWeak) {
    const t = def.target === 'all_enemies' ? ' to ALL' : '';
    parts.push(`Apply ${e.applyWeak} Redshift${t}.`);
  }
  if (e.draw) parts.push(`Draw ${e.draw} card${e.draw > 1 ? 's' : ''}.`);
  if (e.energy) parts.push(`Gain +${e.energy} Energy.`);
  if (e.heal) parts.push(`Heal ${e.heal} Hull.`);
  if (e.gainStrength) parts.push(`Gain +${e.gainStrength} Radiance.`);
  if (e.gainDexterity) parts.push(`Gain +${e.gainDexterity} Magnetics.`);
  if (e.gainOrbitShield) parts.push(`Gain ${e.gainOrbitShield} Block at end of each turn.`);
  if (e.gainAccretion) parts.push(`Gain +${e.gainAccretion} Radiance each turn.`);
  if (def.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}
