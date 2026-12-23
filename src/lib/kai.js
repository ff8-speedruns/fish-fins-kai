import limitRng from '../data/limitRng.json';

export const QUISTIS_MAX_HP = 501;

const STATUS_VALUES = {
  aura: 200,
  slow: 15,
  poison: 30,
  darkness: 30,
  silence: 30,
  petrifying: 30,
  doom: 45,
};

export function limitLevelNumerator(currentHp, maxHp, deadCharacters = 0, statusArray = []) {
  const hpMod = Math.trunc(2500 * (currentHp / maxHp));
  const deathBonus = Math.trunc(1600 + deadCharacters * 200);

  const statusSum = statusArray.reduce(
    (sum, affliction) => sum + (STATUS_VALUES[affliction] ?? 0),
    0
  );
  const statusBonus = Math.trunc(10 * statusSum);

  return statusBonus + deathBonus - hpMod;
}

/**
 * Counts limit breaks available across a window of RNG values.
 *
 * Returns the total, plus the refreshes between the last two limits - that is
 * what "limits + X refresh" in the display is counting.
 */
export function limitsBetweenRng(rngStart, rngEnd, currentHp, maxHp) {
  const result = { limits: 0, refreshesToLastLimit: 0 };

  if (isNaN(parseInt(currentHp))) return result;

  const numerator = limitLevelNumerator(currentHp, maxHp, 0, []);

  // The RNG window wraps around the end of the table.
  let end = rngEnd;
  if (rngStart > end) end += 256;

  const limits = [];
  for (let i = rngStart; i <= end; i++) {
    const limitLevel = Math.trunc(numerator / (160 + limitRng[i % 256]));
    if (limitLevel > 4) limits.push(i);
  }

  result.limits = limits.length;
  if (limits.length === 1) {
    result.refreshesToLastLimit = limits[0];
  } else if (limits.length > 1) {
    result.refreshesToLastLimit = limits[limits.length - 1] - limits[limits.length - 2];
  }

  return result;
}

/**
 * Damage Quistis takes from the fish hits written in a sequence: the second
 * letter of a hit is its target, so "SQ24 > S Thunder" is 24.
 */
export function quistisDamageIn(sequence) {
  return [...String(sequence ?? '').matchAll(/\b[SQ]Q\s?(\d+)/gi)].reduce(
    (sum, match) => sum + Number(match[1]),
    0
  );
}

/**
 * Turns a data row plus the runner's pre-fight Quistis HP into everything the
 * results table needs. A row is a "reset" when Quistis would die or would be
 * left with more HP than the manip allows.
 */
export function buildRow(row, qhpInput) {
  const qHP = parseInt(qhpInput);
  const hasQhp = String(qhpInput ?? '').length > 0;

  // Quistis's HP during each refresh window. The opening and the 1st fish's
  // hits land before the 1st window (damage_q1); each 2nd-fish sequence's own
  // hits land before its window (globaldamage_q counts the manip_2 path).
  const hpFish1 = qHP - row.damage_q1;
  const hpManip2 = qHP - row.globaldamage_q;
  const hpManip3 = hpFish1 - quistisDamageIn(row.manip_3);

  // Which second-phase manip applies depends on Quistis's HP in its window:
  // manip_3 only when she survives its hits and is low enough for its Limit.
  // NaN HP (nothing entered) falls through to skip 3, as before.
  const usePhase2 = hpManip3 > row.hp3 || hpManip3 <= 0;
  const hpFish2 = usePhase2 ? hpManip2 : hpManip3;

  if (hasQhp && (hpFish1 > row.hp1 || hpFish2 <= 0)) {
    return {
      index: row.index,
      pattern: row.pattern,
      reset: hpFish1 > row.hp1 ? "Quistis's HP is too high" : 'Quistis dies',
    };
  }

  const limits1 = limitsBetweenRng(row.rng_start_1 + 1, row.rng_end_1, hpFish1, QUISTIS_MAX_HP);
  const limits2 = limitsBetweenRng(row.rng_start_2 + 1, row.rng_end_2, hpManip2, QUISTIS_MAX_HP);
  const limits3 = limitsBetweenRng(row.rng_start_3 + 1, row.rng_end_3, hpManip3, QUISTIS_MAX_HP);

  const built = {
    index: row.index,
    pattern: row.pattern,
    fish1Sequence: row.manip_1 ?? '?',
    fish1Refreshes: row.skip_1 ?? '?',
    fish1hp: row.hp1 ?? '?',
    fish1limits: limits1.limits,
  };
  built.fish1refreshesToLastLimit =
    limits1.limits <= 1 ? built.fish1Refreshes : limits1.refreshesToLastLimit;

  const source = usePhase2
    ? { manip: row.manip_2, skip: row.skip_2, hp: row.hp2, drop: row.drop2, limits: limits2 }
    : { manip: row.manip_3, skip: row.skip_3, hp: row.hp3, drop: row.drop3, limits: limits3 };

  built.fish2Sequence = source.manip ?? '?';
  built.fish2Refreshes = source.skip ?? '?';
  built.fish2hp = source.hp ?? '?';
  built.fish2limits = source.limits.limits;
  built.fish2refreshesToLastLimit =
    source.limits.limits <= 1 ? built.fish2Refreshes : source.limits.refreshesToLastLimit;

  // Runners only need the fins the whole manip yields, not the split per fish.
  const bothDropsKnown = Number.isFinite(row.drop1) && Number.isFinite(source.drop);
  built.totalDrop = bothDropsKnown ? row.drop1 + source.drop : '?';

  return built;
}
