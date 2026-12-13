import { useState } from 'react';
import PropTypes from 'prop-types';
import { Button, Group, Stack, Text } from '@mantine/core';
import { FIN_PAIR_GRID, OPENERS, PARTY_MOVES } from '../lib/moves';

const BUTTON_SIZE = 'lg';

const LABELS = {
  undo: 'Undo',
  clear: 'Clear',
  damage: 'Damage:',
};

// Every move keeps a fixed position so runners can tap by muscle memory;
// moves that cannot come next are disabled rather than hidden. Groups run
// left to right in fight order, and Clear sits under Undo so a slip cannot
// wipe the entry. A fin pair with only one possible damage is entered in one
// tap. Remount it (key on the pattern) to forget a half-entered fin move.
export default function MoveKeypad({ options, onChoose, onUndo, onClear, canUndo }) {
  const [pendingPair, setPendingPair] = useState(null);
  const damages = options.fins.get(pendingPair) ?? [];

  const choosePair = (pair) => {
    const pairDamages = options.fins.get(pair);
    if (pairDamages.length === 1) {
      onChoose(pairDamages[0].pattern);
      return;
    }
    setPendingPair(pair);
  };

  const renderMove = (move) => (
    <Button
      size={BUTTON_SIZE}
      key={move}
      variant="default"
      disabled={!options.party.has(move)}
      onClick={() => onChoose(options.party.get(move))}
    >
      {move}
    </Button>
  );

  const renderPair = (pair) => (
    <Button
      size={BUTTON_SIZE}
      key={pair}
      variant={pair === pendingPair ? 'filled' : 'default'}
      disabled={!options.fins.has(pair)}
      onClick={() => choosePair(pair)}
    >
      {pair}
    </Button>
  );

  return (
    <Stack gap="xs">
      <Group gap="xl" align="flex-start">
        <Group gap="xs">{OPENERS.map(renderMove)}</Group>
        <Group gap="xs">{PARTY_MOVES.map(renderMove)}</Group>
        <Stack gap="xs">
          {FIN_PAIR_GRID.map((row) => (
            <Group key={row.join()} gap="xs">
              {row.map(renderPair)}
            </Group>
          ))}
        </Stack>
        <Stack gap="xs">
          <Button size={BUTTON_SIZE} variant="subtle" disabled={!canUndo} onClick={onUndo}>
            {LABELS.undo}
          </Button>
          <Button
            size={BUTTON_SIZE}
            variant="subtle"
            color="red"
            disabled={!canUndo}
            onClick={onClear}
          >
            {LABELS.clear}
          </Button>
        </Stack>
      </Group>

      {damages.length > 0 && (
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            {pendingPair} {LABELS.damage}
          </Text>
          {damages.map(({ damage, pattern }) => (
            <Button size={BUTTON_SIZE} key={damage} onClick={() => onChoose(pattern)}>
              {damage}
            </Button>
          ))}
        </Group>
      )}
    </Stack>
  );
}

MoveKeypad.propTypes = {
  options: PropTypes.shape({
    party: PropTypes.instanceOf(Map).isRequired,
    fins: PropTypes.instanceOf(Map).isRequired,
  }).isRequired,
  onChoose: PropTypes.func.isRequired,
  onUndo: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
  canUndo: PropTypes.bool.isRequired,
};
