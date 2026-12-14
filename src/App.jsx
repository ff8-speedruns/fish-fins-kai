import { memo, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Group,
  NumberInput,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue, useLocalStorage, useMediaQuery } from '@mantine/hooks';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ToolShell } from '@ff8-speedruns/ui';
import rows from './data/kaivel.json';
import { buildRow } from './lib/kai';
import { dropLastMove, matchingRows, nextMoves } from './lib/moves';
import { renderManip, renderPattern } from './lib/markup';
import KaivelButton from './components/KaivelButton';
import MoveKeypad from './components/MoveKeypad';
import MoveLegend from './components/MoveLegend';
import NerdStats, { NerdReference } from './components/NerdStats';
import './app.css';

// The three ways the ATB column can be read. "Limits + refresh" is the default
// and replaces the pair of checkboxes the old page used, which could be put
// into combinations that meant nothing.
const MODES = [
  { value: 'waves', label: 'Limits + refresh' },
  { value: 'limits', label: 'Limits' },
  { value: 'refresh', label: 'Refreshes' },
];

// Header labels in column order. Widths live in .kai-grid (app.css) so the
// header and every row share one grid template. Each fish's columns form a
// group; Fins also opens with a line so the last fish group is closed off.
const COLUMNS = [
  { key: 'pattern', label: 'Pattern' },
  { key: 'fish1', label: 'Manip', groupStart: true },
  { key: 'atb1', label: 'ATB' },
  { key: 'fish2', label: 'Manip', groupStart: true },
  { key: 'atb2', label: 'ATB' },
  { key: 'fins', label: 'Fins', groupStart: true },
];

const COLUMN_GROUPS = [
  { key: 'pattern', label: '', span: 1 },
  { key: 'fish1', label: '1st Fish', span: 2, groupStart: true },
  { key: 'fish2', label: '2nd Fish', span: 2, groupStart: true },
  { key: 'fins', label: '', span: 1, groupStart: true },
];

// groupStart draws the line that opens a fish's columns.
const cellClass = ({ groupStart } = {}) =>
  groupStart ? 'ff8-vtable-cell kai-group-start' : 'ff8-vtable-cell';

// Identifies the row (opening number, then pattern); not an instruction.
function PatternCell({ index, pattern }) {
  return (
    <div role="cell" className="ff8-vtable-cell kai-row-label">
      <span className="kai-opening">{index}</span>
      <span>{renderPattern(pattern)}</span>
    </div>
  );
}

PatternCell.propTypes = {
  index: PropTypes.number.isRequired,
  pattern: PropTypes.string.isRequired,
};

// The table grows with its rows up to this height, then scrolls.
const MAX_TABLE_HEIGHT = 560;

const NERD_STATS_LABEL = 'Stats for nerds';
const KEYPAD_LABEL = 'Input buttons';
const KEYPAD_STORAGE_KEY = 'fish-fins-kai:show-keypad';
const TOUCH_SCREEN_QUERY = '(pointer: coarse)';

const ATB_UNITS = { limits: 'Limits', limit: 'Limit', refresh: 'Refresh' };

// The count is what the runner reads; the unit stays quiet and never wraps
// away from its count.
function Count({ value, unit }) {
  return (
    <span className="kai-count">
      <span className="kai-number">{value}</span>
      {unit && <span className="kai-unit"> {unit}</span>}
    </span>
  );
}

Count.propTypes = {
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  unit: PropTypes.string,
};

const AtbCell = memo(function AtbCell({ limits, refreshes, refreshesToLastLimit, mode }) {
  if (mode === 'waves') {
    return (
      <Text size="sm">
        <Count value={Math.max(limits - 1, 0)} unit={ATB_UNITS.limits} />
        <span className="kai-unit"> +</span>
        <br />
        <Count value={refreshesToLastLimit} unit={ATB_UNITS.refresh} />
      </Text>
    );
  }

  const primary =
    mode === 'limits' ? (
      <Count value={limits} unit={ATB_UNITS.limit} />
    ) : (
      <Count value={refreshes} />
    );
  const secondary = mode === 'limits' ? refreshes : `(${limits} ${ATB_UNITS.limit})`;

  return (
    <>
      <Text size="sm">{primary}</Text>
      <Text size="xs" c="dimmed">
        {secondary}
      </Text>
    </>
  );
});

AtbCell.propTypes = {
  limits: PropTypes.number,
  refreshes: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  refreshesToLastLimit: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  mode: PropTypes.oneOf(['waves', 'limits', 'refresh']),
};

// Every prop here is a primitive (string/number), destructured out of the
// buildRow() result rather than passed as a single object (nerdData is the
// imported data row, so its reference never changes), so that a row
// whose computed values happen to be unchanged between two renders - the
// common case while typing a pattern with Q HP held steady - correctly skips
// re-rendering (React.memo's default comparison works on primitive values;
// buildRow's result object is a new reference every call, which would defeat
// a comparison done on the whole object).
const ResultRow = memo(function ResultRow({
  virtualIndex,
  start,
  measureElement,
  index,
  pattern,
  reset,
  fish1Sequence,
  fish1Refreshes,
  fish1limits,
  fish1refreshesToLastLimit,
  fish2Sequence,
  fish2Refreshes,
  totalDrop,
  fish2limits,
  fish2refreshesToLastLimit,
  mode,
  nerdData,
}) {
  if (reset) {
    return (
      <div
        ref={measureElement}
        data-index={virtualIndex}
        role="row"
        className="ff8-vtable-row kai-grid kai-reset-row"
        style={{ transform: `translateY(${start}px)` }}
      >
        <PatternCell index={index} pattern={pattern} />
        <div role="cell" className="ff8-vtable-cell kai-reset-cell">
          <Text size="sm" c="red">
            RESET because {reset}
          </Text>
        </div>
        {nerdData && <NerdStats data={nerdData} />}
      </div>
    );
  }

  return (
    <div
      ref={measureElement}
      data-index={virtualIndex}
      role="row"
      className="ff8-vtable-row kai-grid"
      style={{ transform: `translateY(${start}px)` }}
    >
      <PatternCell index={index} pattern={pattern} />
      <div role="cell" className={cellClass({ groupStart: true })}>
        <span>{renderManip(fish1Sequence)}</span>
      </div>
      <div role="cell" className="ff8-vtable-cell">
        <AtbCell
          limits={fish1limits}
          refreshes={fish1Refreshes}
          refreshesToLastLimit={fish1refreshesToLastLimit}
          mode={mode}
        />
      </div>
      <div role="cell" className={cellClass({ groupStart: true })}>
        <span>{renderManip(fish2Sequence)}</span>
      </div>
      <div role="cell" className="ff8-vtable-cell">
        <AtbCell
          limits={fish2limits}
          refreshes={fish2Refreshes}
          refreshesToLastLimit={fish2refreshesToLastLimit}
          mode={mode}
        />
      </div>
      <div role="cell" className={cellClass({ groupStart: true })}>
        {totalDrop}
      </div>
      {nerdData && <NerdStats data={nerdData} />}
    </div>
  );
});

ResultRow.propTypes = {
  virtualIndex: PropTypes.number.isRequired,
  start: PropTypes.number.isRequired,
  measureElement: PropTypes.func.isRequired,
  index: PropTypes.number.isRequired,
  pattern: PropTypes.string.isRequired,
  reset: PropTypes.string,
  fish1Sequence: PropTypes.string,
  fish1Refreshes: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  fish1limits: PropTypes.number,
  fish1refreshesToLastLimit: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  fish2Sequence: PropTypes.string,
  fish2Refreshes: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  totalDrop: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  fish2limits: PropTypes.number,
  fish2refreshesToLastLimit: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  mode: PropTypes.oneOf(['waves', 'limits', 'refresh']),
  nerdData: PropTypes.object,
};

export default function App() {
  const [qhp, setQhp] = useState('');
  const [pattern, setPattern] = useState('');
  const [mode, setMode] = useState('waves');
  const [showNerdStats, setShowNerdStats] = useState(false);
  // Touch screens always get the buttons; with a mouse they are opt-in.
  const isTouchScreen = useMediaQuery(TOUCH_SCREEN_QUERY);
  const [keypadChosen, setKeypadChosen] = useLocalStorage({
    key: KEYPAD_STORAGE_KEY,
    defaultValue: false,
  });
  const showKeypad = isTouchScreen || keypadChosen;

  // Both inputs stay controlled and instant; only the RNG recompute (up to
  // three limit-break simulations per row, across every matching row) and the
  // resulting table re-render wait for typing to settle.
  const [debouncedQhp] = useDebouncedValue(qhp, 150);
  const [debouncedPattern] = useDebouncedValue(pattern, 150);

  const results = useMemo(
    // Playable rows first; resets only say which openings to skip.
    () =>
      matchingRows(rows, debouncedPattern)
        .map((row) => ({ ...buildRow(row, debouncedQhp), data: row }))
        .toSorted((a, b) => Boolean(a.reset) - Boolean(b.reset)),
    [debouncedPattern, debouncedQhp]
  );

  // Not debounced: the keypad must reflect each tap immediately.
  const moveOptions = useMemo(() => nextMoves(matchingRows(rows, pattern), pattern), [pattern]);

  const scrollRef = useRef(null);

  // Rows vary in height - manip text wraps at different lengths, and RESET
  // rows are shorter than normal ones - so we estimate up front and let the
  // virtualizer measure each row's real rendered height and adjust.
  // ponytail: the sticky header sits above the rows inside the scroll element
  // without a scrollMargin, so the visible range is off by the header's ~2 rows;
  // overscan covers it. Pass scrollMargin if scrollToIndex is ever used.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: results.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 56,
    overscan: 8,
    getItemKey: (i) => results[i].index,
  });

  return (
    <ToolShell
      title={
        <Group gap="xs" wrap="nowrap">
          <KaivelButton />
          <span>Kaivel&apos;s Fin Manip</span>
        </Group>
      }
      status="working"
      repo="fish-fins-kai"
      intro="Foudre times two was good."
      credits="Kaivel."
      size="xl"
    >
      <Stack gap="md">
        <Group wrap align="flex-end">
          <NumberInput
            label="Pre-fight Q HP"
            placeholder="Quistis HP"
            min={0}
            allowDecimal={false}
            value={qhp}
            onChange={setQhp}
            maw={180}
          />
          <TextInput
            label="Pattern"
            placeholder="Fin pattern"
            value={pattern}
            onChange={(event) => setPattern(event.currentTarget.value)}
            style={{ flex: 1 }}
          />
          {!isTouchScreen && (
            <Switch
              label={KEYPAD_LABEL}
              checked={keypadChosen}
              onChange={(event) => setKeypadChosen(event.currentTarget.checked)}
              mb={8}
            />
          )}
        </Group>

        {showKeypad && (
          <MoveKeypad
            key={pattern}
            options={moveOptions}
            onChoose={setPattern}
            onUndo={() => setPattern(dropLastMove(pattern))}
            onClear={() => setPattern('')}
            canUndo={pattern.trim() !== ''}
          />
        )}

        <Group justify="space-between" align="flex-end">
          <Stack gap={2}>
            <Text size="xs" c="dimmed">
              <b className="kai-atb">Orange</b> is starting ATB. <b className="kai-alt">Purple</b>{' '}
              is an alternate manip.
            </Text>
            <Text size="xs" c="dimmed">
              <b className="kai-important">WAIT</b> means wait until Squall&apos;s thunder animation
              starts.
            </Text>
          </Stack>
          <Group gap="md">
            <Switch
              size="xs"
              label={NERD_STATS_LABEL}
              checked={showNerdStats}
              onChange={(event) => setShowNerdStats(event.currentTarget.checked)}
            />
            <SegmentedControl size="xs" data={MODES} value={mode} onChange={setMode} />
          </Group>
        </Group>

        <Box className="ff8-vtable" role="table" aria-label="Fish fin patterns">
          <div
            ref={scrollRef}
            className="ff8-vtable-scroll"
            style={{ maxHeight: MAX_TABLE_HEIGHT }}
          >
            <div role="rowgroup" className="kai-table-head">
              <div className="ff8-vtable-head kai-grid" role="row">
                {COLUMN_GROUPS.map((group) => (
                  <div
                    key={group.key}
                    role="columnheader"
                    className={cellClass(group)}
                    style={{ gridColumn: `span ${group.span}` }}
                  >
                    {group.label}
                  </div>
                ))}
              </div>
              <div className="ff8-vtable-head kai-grid" role="row">
                {COLUMNS.map((column) => (
                  <div key={column.key} role="columnheader" className={cellClass(column)}>
                    {column.label}
                  </div>
                ))}
              </div>
            </div>

            <div
              role="rowgroup"
              className="ff8-vtable-body kai-table-body"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const row = results[virtualRow.index];
                return (
                  <ResultRow
                    key={virtualRow.key}
                    virtualIndex={virtualRow.index}
                    start={virtualRow.start}
                    measureElement={virtualizer.measureElement}
                    index={row.index}
                    pattern={row.pattern}
                    reset={row.reset}
                    fish1Sequence={row.fish1Sequence}
                    fish1Refreshes={row.fish1Refreshes}
                    fish1limits={row.fish1limits}
                    fish1refreshesToLastLimit={row.fish1refreshesToLastLimit}
                    fish2Sequence={row.fish2Sequence}
                    fish2Refreshes={row.fish2Refreshes}
                    totalDrop={row.totalDrop}
                    fish2limits={row.fish2limits}
                    fish2refreshesToLastLimit={row.fish2refreshesToLastLimit}
                    mode={mode}
                    nerdData={showNerdStats ? row.data : null}
                  />
                );
              })}
            </div>
          </div>
        </Box>

        {results.length === 0 && (
          <Text c="dimmed" ta="center" py="lg">
            No pattern matches “{pattern}”.
          </Text>
        )}

        {showNerdStats && <NerdReference />}

        <MoveLegend />
      </Stack>
    </ToolShell>
  );
}
