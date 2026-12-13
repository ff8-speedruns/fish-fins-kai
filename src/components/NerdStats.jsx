import PropTypes from 'prop-types';
import { Group, Stack, Table, Text } from '@mantine/core';
import { REFERENCE_TITLES, atbSpeeds, finDropRngs, nerdSections } from '../lib/nerdStats';
import { renderManip } from '../lib/markup';

// Spans the whole row under the runner-facing cells.
export default function NerdStats({ data }) {
  return (
    <div role="cell" className="ff8-vtable-cell kai-nerd-cell">
      {nerdSections(data).map((section) => (
        <section key={section.title}>
          <Text size="xs" fw={700}>
            {section.title}
          </Text>
          <dl className="kai-nerd-list">
            {section.items.map(({ label, value, isManip }) => (
              <div key={label} className="kai-nerd-item">
                <dt>{label}</dt>
                <dd>{isManip ? renderManip(value) : value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

NerdStats.propTypes = {
  data: PropTypes.object.isRequired,
};

export function NerdReference() {
  return (
    <Group align="flex-start" gap="xl">
      <Stack gap={4}>
        <Text size="sm" fw={700}>
          {REFERENCE_TITLES.dropRngs}
        </Text>
        <Table withRowBorders={false} verticalSpacing={2} fz="xs" w="auto">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{REFERENCE_TITLES.rng}</Table.Th>
              <Table.Th>{REFERENCE_TITLES.maxQuistisHp}</Table.Th>
              <Table.Th>{REFERENCE_TITLES.fins}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {finDropRngs.map(({ rng, max_quistis_hp, fins }) => (
              <Table.Tr key={rng}>
                <Table.Td>{rng}</Table.Td>
                <Table.Td>{max_quistis_hp}</Table.Td>
                <Table.Td>{fins}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Stack>
      <Stack gap={4}>
        <Text size="sm" fw={700}>
          {REFERENCE_TITLES.atbPerFrame}
        </Text>
        <Table withRowBorders={false} verticalSpacing={2} fz="xs" w="auto">
          <Table.Tbody>
            {atbSpeeds.map(({ label, perFrame }) => (
              <Table.Tr key={label}>
                <Table.Td>{label}</Table.Td>
                <Table.Td>+{perFrame}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Stack>
    </Group>
  );
}
