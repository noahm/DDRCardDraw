import { Badge, Button, Group, Table } from "@mantine/core";
import { IconCopy } from "@tabler/icons-react";
import { useDrawing } from "../drawing-context";
import { type GauntletScoredMeta } from "../models/Drawing";
import {
  computeGauntletStandings,
  playableCharts,
  standingsToTsv,
} from "../models/gauntlet-standings";
import { formatScore, scoreTypeOf } from "../models/score-entry";
import { useEventSettings } from "../state/hooks";
import { copyTextToClipboard } from "../utils/share";
import styles from "./standings-table.css";

/**
 * The gauntlet standings for the draw in context, for reading in the app
 * itself. The OBS source in `../obs-sources/standings` shows the same numbers
 * styled for an overlay; this one is a plain table meant to sit in a dialog
 * next to the grid the scores were typed into.
 */
export function StandingsTable({ meta }: { meta: GauntletScoredMeta }) {
  // standings cover the whole round, not just the sub-draw this dialog was
  // opened from, so they agree with the match labels and the OBS overlay
  const subDrawings = useDrawing((d) => d.subDrawings);
  const bans = useDrawing((d) => d.bans);
  const pocketPicks = useDrawing((d) => d.pocketPicks);
  const eventScheme = useEventSettings((s) => s.gauntletPayout);
  const showAverage = useEventSettings((s) => s.showAverageScore);

  const standings = computeGauntletStandings(
    meta,
    playableCharts({ subDrawings, bans, pocketPicks }),
    eventScheme,
  );
  const { playedCharts, pointsPerPlace, rows } = standings;
  const nameOf = new Map(rows.map((row) => [row.player.id, row.name]));

  if (!playedCharts.length) {
    return (
      <p className={styles.empty}>
        No scores yet. Standings appear as soon as a song has one.
      </p>
    );
  }

  return (
    <div>
      <Table striped verticalSpacing={6} horizontalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>#</Table.Th>
            <Table.Th className={styles.player}>Player</Table.Th>
            {playedCharts.map(({ id, chart, pickedBy }) => (
              <Table.Th
                key={id}
                className={styles.songHeading}
                title={chart.nameTranslation || chart.name}
              >
                {chart.nameTranslation || chart.name}
                {pickedBy && nameOf.has(pickedBy) && (
                  <span className={styles.picker}>
                    {nameOf.get(pickedBy)}'s pick
                  </span>
                )}
              </Table.Th>
            ))}
            {showAverage && (
              <Table.Th className={styles.numeric}>Average</Table.Th>
            )}
            <Table.Th className={styles.numeric}>Points</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.player.id}>
              <Table.Td className={styles.rank}>{row.place}</Table.Td>
              <Table.Td>{row.name}</Table.Td>
              {playedCharts.map(({ id, chart }) => {
                const result = row.results[id];
                return (
                  <Table.Td key={id} className={styles.numeric}>
                    {result ? (
                      <>
                        <span className={styles.score}>
                          {formatScore(result.score, scoreTypeOf(chart))}
                        </span>
                        <Badge
                          variant="light"
                          color={result.points ? "green" : "gray"}
                          radius="sm"
                          size="sm"
                          className={styles.points}
                        >
                          {result.points}
                        </Badge>
                      </>
                    ) : (
                      <span className={styles.unplayed}>—</span>
                    )}
                  </Table.Td>
                );
              })}
              {showAverage && (
                <Table.Td className={`${styles.numeric} ${styles.average}`}>
                  {row.average ? (
                    formatScore(row.average.score, row.average.type)
                  ) : (
                    <span className={styles.unplayed}>—</span>
                  )}
                </Table.Td>
              )}
              <Table.Td className={`${styles.numeric} ${styles.total}`}>
                {row.totalPoints}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Group justify="space-between" mt="xs">
        <p className={styles.payout}>
          paying {pointsPerPlace.join(", ")} by place
        </p>
        <Button
          size="compact-sm"
          variant="light"
          leftSection={<IconCopy size={16} />}
          onClick={() =>
            void copyTextToClipboard(
              standingsToTsv(standings),
              "Copied points to clipboard",
            )
          }
        >
          Copy points
        </Button>
      </Group>
    </div>
  );
}
