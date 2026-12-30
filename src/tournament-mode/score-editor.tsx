import { ActionIcon, Group, Menu, Table, TextInput } from "@mantine/core";
import {
  IconSortAscending,
  IconSortDescending,
  IconCaretDown,
} from "@tabler/icons-react";
import { useDrawing } from "../drawing-context";
import { type Drawing, type Player, scoreableCharts } from "../models/Drawing";
import { useRef, useState } from "react";
import { inferShortname } from "../controls/player-names";
import { useDispatch } from "react-redux";
import { drawingsSlice } from "../state/drawings.slice";
import styles from "./score-editor.css";
import {
  formatScore,
  parseScoreInput,
  scoreTypeOf,
  type ScoreType,
} from "../models/score-entry";

type Comparator = (a: number | undefined, b: number | undefined) => number;

function compareScores(a: number | undefined, b: number | undefined) {
  return (a ?? -1) < (b ?? -1) ? 1 : -1;
}

function SortableColumnHeader(props: {
  name: string;
  onSort(comparator: Comparator): void;
}) {
  return (
    <Group gap={4} wrap="nowrap" justify="space-between">
      <span className={styles.songName} title={props.name}>
        {props.name}
      </span>
      <Menu position="bottom-end">
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="xs"
            className={styles.sortButton}
            aria-label={`Sort by ${props.name}`}
          >
            <IconCaretDown size={14} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconSortAscending size={16} />}
            onClick={() => props.onSort((a, b) => compareScores(a, b))}
          >
            Sort Asc
          </Menu.Item>
          <Menu.Item
            leftSection={<IconSortDescending size={16} />}
            onClick={() => props.onSort((a, b) => compareScores(b, a))}
          >
            Sort Desc
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}

/**
 * The cell `step` places from `from` in entry order: down a chart's column,
 * then on to the top of the next chart's, which is the order scores come in
 * as each player finishes a song. Null past either end of the grid.
 */
function cellAfter(from: HTMLInputElement, step: 1 | -1) {
  const table = from.closest("table");
  if (!table) return null;
  const rows = Number(table.dataset.rows);
  const cols = Number(table.dataset.cols);
  const idx = Number(from.dataset.col) * rows + Number(from.dataset.row) + step;
  if (idx < 0 || idx >= rows * cols) return null;
  return table.querySelector<HTMLInputElement>(
    `input[data-row="${idx % rows}"][data-col="${Math.floor(idx / rows)}"]`,
  );
}

function EditableScoreCell(props: {
  value: string | undefined;
  /** display position, for keyboard navigation between cells */
  row: number;
  col: number;
  inputMode: "numeric" | "decimal";
  onConfirm(value: string): void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  // a click focuses the cell and then places the caret on mouseup, which
  // would undo the select-all from focusing; skip that one mouseup
  const keepSelection = useRef(false);

  function confirm() {
    if (draft !== null) {
      props.onConfirm(draft);
      setDraft(null);
    }
  }

  return (
    <TextInput
      variant="unstyled"
      size="xs"
      classNames={{
        root: styles.scoreRoot,
        wrapper: styles.scoreWrapper,
        input: styles.scoreInput,
      }}
      data-row={props.row}
      data-col={props.col}
      // the dialog closes on Escape from a window listener that runs before
      // anything here can stop it, unless the key comes from an element marked
      // like this; marked only mid-edit, so Escape from a saved cell still
      // closes the dialog
      data-mantine-stop-propagation={draft !== null ? "true" : undefined}
      value={draft ?? props.value ?? ""}
      inputMode={props.inputMode}
      onChange={(e) => setDraft(e.currentTarget.value)}
      // the whole score is selected on the way in, so typing replaces it
      // rather than adding digits to it
      onFocus={(e) => {
        e.currentTarget.select();
        keepSelection.current = true;
      }}
      onMouseUp={(e) => {
        if (keepSelection.current) {
          e.preventDefault();
          keepSelection.current = false;
        }
      }}
      // moving to another cell blurs this one, which saves it
      onBlur={confirm}
      onKeyDown={(e) => {
        keepSelection.current = false;
        const input = e.currentTarget;
        if (e.key === "Enter") {
          e.preventDefault();
          const next = cellAfter(input, e.shiftKey ? -1 : 1);
          if (next) {
            next.focus();
          } else {
            // the last cell (or first, going back) saves and stays put
            confirm();
            requestAnimationFrame(() => input.select());
          }
        } else if (e.key === "Tab") {
          // past either end, Tab leaves the table as it normally would
          const next = cellAfter(input, e.shiftKey ? -1 : 1);
          if (next) {
            e.preventDefault();
            next.focus();
          }
        } else if (e.key === "Escape" && draft !== null) {
          // cancels the edit, rather than closing the dialog around it
          e.preventDefault();
          setDraft(null);
          requestAnimationFrame(() => input.select());
        }
      }}
    />
  );
}

/** one chart's column of scores */
interface ScoreColumn {
  chartId: string;
  songName: string;
  scoreType: ScoreType;
}

export default function ScoreEditor({ meta }: { meta: Drawing["meta"] }) {
  const drawingId = useDrawing((d) => d.compoundId);
  const bans = useDrawing((d) => d.bans);
  const pocketPicks = useDrawing((d) => d.pocketPicks);
  const drawnCards = useDrawing((d) => d.charts);
  // free picks get a column of their own once filled, the same as any other
  // card — scores on them key off the placeholder that was drawn
  const charts = scoreableCharts(drawnCards, { bans, pocketPicks });
  const dispatch = useDispatch();
  // Player ids as last sorted, or empty for the order of the draw. By id, since
  // anyone in the room can add or remove players while this is open.
  const [sortedIds, setSortedIds] = useState<string[]>([]);
  const rank = (player: Player) => {
    const idx = sortedIds.indexOf(player.id);
    // players added since the last sort go at the end
    return idx < 0 ? sortedIds.length : idx;
  };
  const players = meta.players.slice().sort((a, b) => rank(a) - rank(b));

  function updateScore(
    playerId: string,
    { chartId, scoreType }: ScoreColumn,
    rawInput: string,
  ) {
    const score = parseScoreInput(rawInput, scoreType);
    // null can't be read as a score, so what's there stays; undefined clears it
    if (score === null || score === getPlayerScore(playerId, chartId)) {
      return;
    }
    dispatch(
      drawingsSlice.actions.addPlayerScores({
        drawingId,
        scores: [{ chartId, playerId, score }],
      }),
    );
  }

  function getPlayerScore(playerId: string, chartId: string) {
    // a player added after scores were first entered has no bucket yet
    const scoreNum = meta.scoresByEntrant?.[playerId]?.[chartId];
    if (typeof scoreNum === "number") {
      return scoreNum;
    }
  }

  function displayScore(playerId: string, { chartId, scoreType }: ScoreColumn) {
    const score = getPlayerScore(playerId, chartId);
    return score === undefined ? undefined : formatScore(score, scoreType);
  }

  function sortPlayers(chartId: string, comparator: Comparator) {
    setSortedIds(
      players
        .map((player) => player.id)
        .sort((a, b) =>
          comparator(getPlayerScore(a, chartId), getPlayerScore(b, chartId)),
        ),
    );
  }

  const chartColumns = charts.map<ScoreColumn>(({ id, chart }) => {
    const songName = chart.nameTranslation || chart.name;
    return { chartId: id, songName, scoreType: scoreTypeOf(chart) };
  });

  return (
    <Table
      withTableBorder
      withColumnBorders
      verticalSpacing={4}
      horizontalSpacing="xs"
      className={styles.grid}
      data-rows={players.length}
      data-cols={chartColumns.length}
    >
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Player</Table.Th>
          {chartColumns.map((col) => (
            <Table.Th key={col.chartId} miw={110}>
              <SortableColumnHeader
                name={col.songName}
                onSort={(comparator) => sortPlayers(col.chartId, comparator)}
              />
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {players.map((player, rowIdx) => (
          <Table.Tr key={player.id}>
            <Table.Td className={styles.player}>
              {inferShortname(player.name)}
            </Table.Td>
            {chartColumns.map((col, colIdx) => (
              <Table.Td key={col.chartId} className={styles.cell}>
                <EditableScoreCell
                  row={rowIdx}
                  col={colIdx}
                  // phones only offer a decimal point when asked for one
                  inputMode={
                    col.scoreType === "percentage" ? "decimal" : "numeric"
                  }
                  value={displayScore(player.id, col)}
                  onConfirm={(value) => updateScore(player.id, col, value)}
                />
              </Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
