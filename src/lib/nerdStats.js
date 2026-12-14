import reference from '../data/sheetReference.json';

const HEX_RADIX = 16;
const LIST_SEPARATOR = ', ';
const PART_SEPARATOR = ' · ';
// Keeps a name on the same line as its number.
const NO_BREAK_SPACE = '\u00a0';

const TITLES = {
  opening: 'Opening',
  fish1: '1st fish',
  fish2: '2nd fish',
  fish2Alternate: '2nd fish (alternate)',
};

const LABELS = {
  actions: 'Actions',
  rngPath: 'RNG path',
  startingAtb: 'Starting ATB',
  pingvalIndex: 'Pingval index',
  rngSlots: 'RNG slots',
  rngSlotChosen: 'Chosen slot',
  otherRngs: 'Other RNGs seen',
  globalDamage: 'Global damage',
  manip: 'Manip',
  refreshes: 'Refreshes',
  rngWindow: 'RNG window',
  drop: 'Drop',
  quistisDamage: 'Quistis damage',
};

const UNITS = {
  fins: 'fins',
  ifQuistisHpAtMost: 'if Quistis HP ≤',
  squall: 'Squall',
  quistis: 'Quistis',
  fish1: 'Fish 1',
  fish2: 'Fish 2',
};

export const REFERENCE_TITLES = {
  dropRngs: 'RNG values that drop fins',
  rng: 'RNG',
  maxQuistisHp: 'Max Quistis HP',
  fins: 'Fins',
  atbPerFrame: 'ATB gained per frame',
};

const ATB_SPEED_LABELS = {
  quistis: 'Quistis',
  squall: 'Squall',
  low_level_fish: 'Low level fish',
  high_level_fish: 'High level fish',
};

const formatHex = (value) => `${value} (0x${value.toString(HEX_RADIX).toUpperCase()})`;

const named = (name, value) => `${name} ${value}`.replaceAll(' ', NO_BREAK_SPACE);

const formatDrop = (fins, maxHp) => `${fins} ${UNITS.fins} ${UNITS.ifQuistisHpAtMost} ${maxHp}`;

function fishSection(title, { manip, refreshes, rngPath, rngStart, rngEnd, fins, maxHp }) {
  return {
    title,
    items: [
      { label: LABELS.manip, value: manip, isManip: true },
      { label: LABELS.refreshes, value: refreshes },
      { label: LABELS.rngPath, value: rngPath },
      { label: LABELS.rngWindow, value: `${rngStart} → ${rngEnd}` },
      { label: LABELS.drop, value: formatDrop(fins, maxHp) },
    ],
  };
}

function openingSection(row) {
  const atb = row.starting_atb;
  const items = [
    { label: LABELS.actions, value: row.actions },
    { label: LABELS.rngPath, value: row.rng_path_opening },
    {
      label: LABELS.startingAtb,
      value: [
        named(UNITS.squall, atb.squall),
        named(UNITS.quistis, atb.quistis),
        named(UNITS.fish1, atb.fish1),
        named(UNITS.fish2, atb.fish2),
      ].join(PART_SEPARATOR),
    },
    {
      label: LABELS.globalDamage,
      value: [
        named(UNITS.quistis, row.globaldamage_q),
        named(UNITS.squall, row.globaldamage_s),
      ].join(PART_SEPARATOR),
    },
    { label: LABELS.pingvalIndex, value: formatHex(row.pingval_index) },
  ];
  if (row.rng_slots) {
    items.push({ label: LABELS.rngSlots, value: row.rng_slots.join(LIST_SEPARATOR) });
    items.push({ label: LABELS.rngSlotChosen, value: row.rng_slot_chosen });
  }
  if (row.other_rngs) {
    items.push({ label: LABELS.otherRngs, value: row.other_rngs.join(LIST_SEPARATOR) });
  }
  return { title: TITLES.opening, items };
}

/**
 * Everything the data knows about one opening, grouped for display. The 2nd
 * fish's alternate manip (used when Quistis took enough damage in the 1st fish)
 * only exists for some openings.
 */
export function nerdSections(row) {
  const fish1 = fishSection(TITLES.fish1, {
    manip: row.manip_1,
    refreshes: row.skip_1,
    rngPath: row.rng_path_1,
    rngStart: row.rng_start_1,
    rngEnd: row.rng_end_1,
    fins: row.drop1,
    maxHp: row.hp1,
  });
  // What picks the 2nd fish's manip: Quistis's damage by the end of the 1st fish.
  fish1.items.push({ label: LABELS.quistisDamage, value: row.damage_q1 });

  const sections = [
    openingSection(row),
    fish1,
    fishSection(TITLES.fish2, {
      manip: row.manip_2,
      refreshes: row.skip_2,
      rngPath: row.rng_path_2,
      rngStart: row.rng_start_2,
      rngEnd: row.rng_end_2,
      fins: row.drop2,
      maxHp: row.hp2,
    }),
  ];
  if (!row.manip_3) return sections;

  sections.push(
    fishSection(TITLES.fish2Alternate, {
      manip: row.manip_3,
      refreshes: row.skip_3,
      rngPath: row.rng_path_3,
      rngStart: row.rng_start_3,
      rngEnd: row.rng_end_3,
      fins: row.drop3,
      maxHp: row.hp3,
    })
  );
  return sections;
}

export const finDropRngs = reference.fin_drop_rngs;

export const atbSpeeds = Object.entries(reference.atb_per_frame).map(([key, perFrame]) => ({
  label: ATB_SPEED_LABELS[key],
  perFrame,
}));
