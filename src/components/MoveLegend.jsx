import { Accordion, Table, Text } from '@mantine/core';

const HEADING = 'Legend';

const ENTRIES = [
  { moves: 'S', meaning: 'Struck first (opener).' },
  { moves: 'B', meaning: 'Back attack (opener).' },
  { moves: 'sa / qa', meaning: "Squall's / Quistis's ATB bar fills." },
  {
    moves: 'SS / SQ / QS / QQ',
    meaning:
      'First letter: whose side the fish is on. Second letter: who got hit. Number: damage amount.',
  },
];

export default function MoveLegend() {
  return (
    <Accordion variant="contained">
      <Accordion.Item value="legend">
        <Accordion.Control>{HEADING}</Accordion.Control>
        <Accordion.Panel>
          <Table withRowBorders={false} verticalSpacing={4}>
            <Table.Tbody>
              {ENTRIES.map(({ moves, meaning }) => (
                <Table.Tr key={moves}>
                  <Table.Td style={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                    <Text size="sm" fw={700}>
                      {moves}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{meaning}</Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
