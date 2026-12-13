// Run with: node src/lib/moves.check.js
// Proves every pattern in the data can be entered on the keypad, tap by tap,
// and that doing so narrows the table to that row (and any row with the same
// moves that differs only by its *[...]* note).
import assert from 'node:assert/strict';
import rows from '../data/kaivel.json' with { type: 'json' };
import {
  FIN_PAIR_GRID,
  OPENERS,
  PARTY_MOVES,
  dropLastMove,
  matchingRows,
  nextMoves,
  patternMoves,
} from './moves.js';

function tap(pattern, move) {
  const options = nextMoves(matchingRows(rows, pattern), pattern);
  if ([...OPENERS, ...PARTY_MOVES].includes(move)) return options.party.get(move);

  const pair = move.slice(0, 2);
  assert.ok(FIN_PAIR_GRID.flat().includes(pair), `no button for move "${move}"`);
  return options.fins.get(pair)?.find(({ damage }) => damage === Number(move.slice(2)))?.pattern;
}

const movesKey = (row) => patternMoves(row.pattern).join(' ');

for (const row of rows) {
  let pattern = '';
  for (const move of patternMoves(row.pattern)) {
    pattern = tap(pattern, move);
    assert.ok(pattern, `row ${row.index}: cannot tap "${move}"`);
  }
  assert.deepEqual(
    matchingRows(rows, pattern).map((match) => match.index),
    rows.filter((other) => movesKey(other) === movesKey(row)).map((other) => other.index),
    `row ${row.index}: full pattern should match only rows with the same moves`
  );
}

assert.ok(matchingRows(rows, 'S ').every((row) => row.pattern.startsWith('S ')), 'S opener excludes sa');
assert.ok(matchingRows(rows, 'qasa').length > 0, 'typing without spaces still matches');
assert.equal(dropLastMove('qa sa QS26 '), 'qa sa ');
assert.equal(dropLastMove('qa '), '');
assert.deepEqual(patternMoves('qa sa QS26 SQ27 *[sa 33%]*'), ['qa', 'sa', 'QS26', 'SQ27']);

console.log(`ok: all ${rows.length} patterns enterable by keypad`);
