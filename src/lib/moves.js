// A pattern is a space-separated list of moves: party moves (sa, qa, and the
// S/B openers) and fin moves, a target pair plus damage (e.g. SQ17). A few
// patterns end in a *[...]* note that is not a move.
// Openers only ever appear as the first move.
export const OPENERS = ['S', 'B'];
export const PARTY_MOVES = ['sa', 'qa'];
// Rows are the pair's first letter, columns its second.
export const FIN_PAIR_GRID = [
  ['SS', 'SQ'],
  ['QS', 'QQ'],
];

const NOTE = /\*[^*]*\*/g;
const FIN_MOVE = /^([SQ]{2})(\d+)$/;
const WHITESPACE = /\s+/;
const MOVE_SEPARATOR = ' ';

const normalizePattern = (text) => text.replace(/\s/g, '').toLowerCase();

export function patternMoves(pattern) {
  const text = pattern.replace(NOTE, '').trim();
  if (text === '') return [];
  return text.split(WHITESPACE);
}

// Each move is followed by a separator, so a finished move reads as finished:
// "S " is the opener, while "S" could still become "sa" or "SQ19".
const joinMoves = (moves) => moves.map((move) => move + MOVE_SEPARATOR).join('');

export const dropLastMove = (pattern) => joinMoves(patternMoves(pattern).slice(0, -1));

// Where each move ends, counted in normalized characters.
function moveEnds(moves) {
  let end = 0;
  return moves.map((move) => (end += move.length));
}

/**
 * Rows whose pattern starts with the typed text, ignoring spaces and case.
 * Wherever the runner did type a space, the row must have a move boundary
 * there too, which is what tells the S opener apart from sa and S-fin moves.
 */
export function matchingRows(rows, pattern) {
  const needle = normalizePattern(pattern);
  const typedEnds = moveEnds(pattern.trimStart().split(WHITESPACE)).slice(0, -1);

  return rows.filter((row) => {
    if (!normalizePattern(row.pattern).startsWith(needle)) return false;
    const rowEnds = moveEnds(patternMoves(row.pattern));
    return typedEnds.every((end) => rowEnds.includes(end));
  });
}

/**
 * The moves that can follow `pattern` among `rows` (already filtered to the
 * rows it matches), each with the pattern text that choosing it produces.
 * Only rows with a move starting exactly where the typing stopped count.
 * Party moves map move -> pattern; fin moves are grouped by target pair into
 * damage options sorted by damage.
 */
export function nextMoves(rows, pattern) {
  const offset = normalizePattern(pattern).length;
  const party = new Map();
  const fins = new Map();

  for (const row of rows) {
    const moves = patternMoves(row.pattern);
    const index = [0, ...moveEnds(moves)].indexOf(offset);
    if (index === -1 || index === moves.length) continue;

    const move = moves[index];
    const completed = joinMoves(moves.slice(0, index + 1));
    const fin = move.match(FIN_MOVE);
    if (!fin) {
      party.set(move, completed);
      continue;
    }

    const [, pair, damage] = fin;
    if (!fins.has(pair)) fins.set(pair, new Map());
    fins.get(pair).set(Number(damage), completed);
  }

  const finOptions = new Map(
    [...fins].map(([pair, damages]) => [
      pair,
      [...damages]
        .sort(([a], [b]) => a - b)
        .map(([damage, completed]) => ({ damage, pattern: completed })),
    ])
  );

  return { party, fins: finOptions };
}
