import { Classes, HotkeysProvider } from "@blueprintjs/core";
import {
  Column,
  Table2,
  EditableCell2,
  ColumnProps,
  Cell,
  FocusMode,
  type Region,
  Regions,
  type Table2Props,
} from "@blueprintjs/table";
import { useDrawing } from "../drawing-context";
import { type Drawing, scoreableCharts } from "../models/Drawing";
import {
  type KeyboardEvent,
  ReactElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { inferShortname } from "../controls/player-names";
import { useDispatch } from "react-redux";
import { drawingsSlice } from "../state/drawings.slice";
import { ScoreSortableColumn } from "./sortable-columns";
import { formatScore, parseScoreInput } from "../models/score-entry";
import { useEventSettings } from "../state/hooks";

type FocusedRegion = NonNullable<Table2Props["focusedRegion"]>;

const MIN_COLUMN_WIDTH = 80;
/** the player name column, which holds nothing to type into */
const FIRST_SCORE_COLUMN = 1;
/** a little slack so rounding never tips the table into a horizontal scroll */
const WIDTH_SLACK = 2;

/**
 * how much width the table has for its own columns: the container's width
 * less the row number header, kept up to date as either resizes
 */
function useColumnSpace<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [space, setSpace] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rowHeaders = el.querySelector<HTMLElement>(
      `.${Classes.getClassNamespace()}-table-row-headers`,
    );
    const measure = () =>
      setSpace(el.clientWidth - (rowHeaders?.offsetWidth ?? 0));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (rowHeaders) observer.observe(rowHeaders);
    return () => observer.disconnect();
  }, []);
  return [ref, space] as const;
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
  const [playerOrderMap, setPlayerOrderMap] = useState(
    meta.players.map((_, idx) => idx),
  );

  const players = meta.players;
  const scoreEntryType = useEventSettings((s) => s.scoreEntryType);
  const [containerRef, columnSpace] = useColumnSpace<HTMLDivElement>();

  // share the table's width between the player column and one column per
  // chart, never going narrower than the default
  const columnCount = charts.length + 1;
  const columnWidth = Math.max(
    MIN_COLUMN_WIDTH,
    Math.floor((columnSpace - WIDTH_SLACK) / columnCount),
  );
  const columnWidths = Array.from({ length: columnCount }, () => columnWidth);

  // the table's focus and selection are held here so that tab can walk down
  // each chart's column of scores before moving on to the next chart
  const [focusedRegion, setFocusedRegion] = useState<FocusedRegion>();
  const [selectedRegions, setSelectedRegions] = useState<Region[]>([]);

  /**
   * the score cell after (or before, going back) the given one, reading down
   * each chart's column and then on to the top of the next; undefined when
   * there are no more scores that way
   */
  function adjacentScoreCell(row: number, col: number, step: 1 | -1) {
    if (col < FIRST_SCORE_COLUMN) {
      // from a player's name, start at the top of the first chart
      return step > 0 ? { row: 0, col: FIRST_SCORE_COLUMN } : undefined;
    }
    row += step;
    if (row < 0 || row >= players.length) {
      row = step > 0 ? 0 : players.length - 1;
      col += step;
    }
    if (col < FIRST_SCORE_COLUMN || col > charts.length) {
      return undefined;
    }
    return { row, col };
  }

  function focusCell({ row, col }: { row: number; col: number }) {
    setFocusedRegion({
      type: FocusMode.CELL,
      row,
      col,
      focusSelectionIndex: 0,
    });
    setSelectedRegions([Regions.cell(row, col)]);
  }

  /**
   * open the editor on a score cell, holding its current score (the same as
   * F2) rather than the blank one a keypress would open, with that score
   * selected so typing replaces it
   */
  function openEditor(cell: HTMLElement) {
    cell.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "F2",
        code: "F2",
        bubbles: true,
      }),
    );
    // the editor appears once react has handled that key, which is before
    // the next one can arrive; select its score then so typing replaces it
    const selectScore = () => {
      const input = cell.querySelector("input");
      input?.select();
      return !!input;
    };
    queueMicrotask(() => {
      if (!selectScore()) {
        requestAnimationFrame(selectScore);
      }
    });
  }

  // set when enter moves on from a cell being edited, so the cell it lands on
  // opens for editing too
  const editOnFocusRef = useRef<{ row: number; col: number }>(undefined);
  useEffect(() => {
    const target = editOnFocusRef.current;
    if (!target) {
      return;
    }
    editOnFocusRef.current = undefined;
    // wait for the table to finish moving focus to the cell
    const frame = requestAnimationFrame(() => {
      const ns = Classes.getClassNamespace();
      const cell = containerRef.current?.querySelector<HTMLElement>(
        `.${ns}-table-quadrant-main .${ns}-table-cell-row-${target.row}.${ns}-table-cell-col-${target.col}`,
      );
      if (cell) {
        openEditor(cell);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focusedRegion, containerRef]);

  // Scores are entered one at a time as each player finishes, so the keyboard
  // walks down a chart's column before moving on to the next chart. Moving
  // focus off a cell being edited confirms the edit, so both keys save as
  // they go. The table's own handling of these keys (across a row for tab,
  // down and stopping at the bottom for enter) is kept from running too.
  function handleKeyDownCapture(e: KeyboardEvent) {
    if (focusedRegion?.type !== FocusMode.CELL) {
      return;
    }
    const { row, col } = focusedRegion;

    if (e.key === "Backspace" || e.key === "Delete") {
      // clears the focused score; while editing, the keys edit the text
      if (e.target instanceof HTMLInputElement || col < FIRST_SCORE_COLUMN) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      updateScore(playerOrderMap[row], charts[col - FIRST_SCORE_COLUMN].id, "");
      return;
    }

    if (e.key !== "Tab" && e.key !== "Enter") {
      return;
    }
    const step = e.shiftKey ? -1 : 1;
    const next = adjacentScoreCell(row, col, step);

    if (e.key === "Tab") {
      if (!next) {
        // past the last score (or before the first): leave tab to the browser
        // so focus can move on out of the table
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      focusCell(next);
      return;
    }

    // enter: the player name column has nothing to edit, so leave it be
    if (col < FIRST_SCORE_COLUMN) {
      return;
    }
    // also keeps the keypress that follows from opening a blank editor
    e.preventDefault();
    e.stopPropagation();
    const target = e.target as HTMLElement;
    const isEditing = target instanceof HTMLInputElement;
    if (!isEditing) {
      openEditor(target);
    } else if (next) {
      // the next cell opens for editing once focus has moved to it
      editOnFocusRef.current = next;
      focusCell(next);
    } else {
      // the last score: save it and stay on the cell
      const cell = target.closest<HTMLElement>(
        `.${Classes.getClassNamespace()}-table-cell`,
      );
      target.blur();
      cell?.focus();
    }
  }

  // how many times each cell has had an entry confirmed; see
  // playerScoreRenderer
  const [revisions, setRevisions] = useState<Record<string, number>>({});
  const revisionKey = (playerId: string, chartId: string) =>
    `${playerId}:${chartId}`;

  function updateScore(playerIdx: number, chartId: string, rawInput: string) {
    const playerId = players[playerIdx].id;
    // whatever happens to the entry, the cell goes back to showing the
    // stored score, formatted
    const key = revisionKey(playerId, chartId);
    setRevisions((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    const score = parseScoreInput(rawInput, scoreEntryType);
    if (score === null) {
      // can't be read as a score: ignore it rather than wipe what's there
      return;
    }
    dispatch(
      drawingsSlice.actions.addPlayerScores({
        drawingId,
        scores: [{ chartId, playerId, score }],
      }),
    );
  }

  function playerCellRenderer(displayIdx: number) {
    const playerIdx = playerOrderMap[displayIdx];
    return <Cell>{inferShortname(players[playerIdx].name)}</Cell>;
  }
  function getPlayerScore(displayIdx: number, chartId: string) {
    const playerIdx = playerOrderMap[displayIdx];
    const playerId = players[playerIdx].id;
    // a player added after scores were first entered has no bucket yet
    const scoreNum = meta.scoresByEntrant?.[playerId]?.[chartId];
    if (typeof scoreNum === "number") {
      return scoreNum;
    }
  }

  function playerScoreRenderer(displayIdx: number, chartId: string) {
    const playerIdx = playerOrderMap[displayIdx];
    const scoreNum = getPlayerScore(displayIdx, chartId);
    const score =
      scoreNum === undefined
        ? undefined
        : formatScore(scoreNum, scoreEntryType);
    return (
      <EditableCell2
        style={{ textAlign: "right" }}
        // an empty string rather than undefined: the cell ignores a value
        // going missing, so a cleared score would otherwise linger on screen
        value={score ?? ""}
        // the cell keeps showing exactly what was typed until one of its
        // props changes, which a rejected entry or the same score typed again
        // wouldn't do; this changes every time instead
        data-revision={
          revisions[revisionKey(players[playerIdx].id, chartId)] ?? 0
        }
        onConfirm={(value) => updateScore(playerIdx, chartId, value)}
      />
    );
  }

  const chartCols = charts.map<ReactElement<ColumnProps>>(({ id, chart }) => {
    const songName = chart.nameTranslation || chart.name;
    const sortableColumn = new ScoreSortableColumn(songName, id);
    return sortableColumn.getColumn(
      (rowIdx) => playerScoreRenderer(rowIdx, id),
      (chartId, comparator) => {
        setPlayerOrderMap((prev) => {
          const next = prev.slice();
          next.sort((aIdx, bIdx) => {
            const aScore = getPlayerScore(aIdx, chartId);
            const bScore = getPlayerScore(bIdx, chartId);
            return comparator(aScore, bScore);
          });
          return next;
        });
      },
    );
  });

  chartCols.unshift(
    <Column key="players" name="Player" cellRenderer={playerCellRenderer} />,
  );

  return (
    <HotkeysProvider>
      <div ref={containerRef} onKeyDownCapture={handleKeyDownCapture}>
        <Table2
          numRows={players.length}
          enableFocusedCell
          focusedRegion={focusedRegion}
          onFocusedRegion={setFocusedRegion}
          selectedRegions={selectedRegions}
          onSelection={setSelectedRegions}
          columnWidths={columnWidths}
          cellRendererDependencies={[
            playerOrderMap,
            players,
            charts,
            bans,
            pocketPicks,
            meta.scoresByEntrant,
            scoreEntryType,
            revisions,
          ]}
        >
          {chartCols}
        </Table2>
      </div>
    </HotkeysProvider>
  );
}
