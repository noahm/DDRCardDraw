import { chartIsUsed } from "../chart-id";
import { useEventSettings } from "../state/hooks";
import { selectChartUsage } from "../state/drawings.slice";
import { useAppState } from "../state/store";
import { SongCard } from "../song-card";
import styles from "./eligible-charts.css";
import { EligibleChart } from "../models/Drawing";
import { Button, Group, Loader } from "@mantine/core";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { useAtom } from "jotai";
import { memo, useCallback, useDeferredValue, useMemo } from "react";
import classNames from "classnames";
import { currentTabAtom, EligibleChartsListFilter } from "./filter";
import { DiffHistogram } from "./histogram";
import { isDegrs, TesterCard } from "../controls/degrs-tester";
import { IconFileExport } from "@tabler/icons-react";
import { shareCharts } from "../utils/share";
import { useEligibleCharts } from "./use-eligible-charts";

function songKeyFromChart(chart: EligibleChart) {
  return `${chart.name}:${chart.artist}`;
}

const noCharts: EligibleChart[] = [];

/** every chart the config in context could draw, with a summary of the pool */
export default function EligibleChartsList() {
  const eligible = useEligibleCharts();
  const [currentTab] = useDeferredValue(useAtom(currentTabAtom));
  const isNarrow = useIsNarrow();
  // the filter outlives a change of config, but the flag it names may not be
  // one the new config includes
  const isDisplayFiltered =
    !!eligible && eligible.configState.flags.includes(currentTab);
  const enforcingReuse = useEventSettings((s) => s.preventChartReuse);
  const usedKeys = useAppState((s) => selectChartUsage(s).keys);

  const charts = eligible?.charts || noCharts;
  const [songs, filteredCharts, remainingCount] = useMemo(() => {
    const songs = new Set<string>();
    let remaining = 0;
    const filtered = charts.filter((chart) => {
      songs.add(songKeyFromChart(chart));
      if (!enforcingReuse || !chartIsUsed(chart, usedKeys)) remaining++;
      if (isDisplayFiltered && chart.flags.every((f) => f !== currentTab)) {
        return false;
      }
      return true;
    });
    return [songs, filtered, remaining];
  }, [charts, isDisplayFiltered, currentTab, enforcingReuse, usedKeys]);

  // starts out empty, so the tab leading here can respond before the cards,
  // which can number in the hundreds, get rendered
  const displayedCharts = useDeferredValue(filteredCharts, noCharts);

  const exportData = useCallback(async () => {
    await shareCharts(filteredCharts, "eligible");
  }, [filteredCharts]);

  if (!eligible) {
    return <Loader />;
  }
  const { gameData, configState } = eligible;

  return (
    <>
      <Group justify="space-between" gap="xs">
        <span>
          {enforcingReuse ? (
            <>
              {remainingCount} of {charts.length} eligible charts still undrawn,
              from {songs.size} songs
            </>
          ) : (
            <>
              {charts.length} eligible charts from {songs.size} songs (of{" "}
              {gameData.songs.length} total)
            </>
          )}
        </span>
        <Group gap="xs">
          {configState.flags.length > 0 && <EligibleChartsListFilter />}
          <Button
            variant="default"
            aria-label={isNarrow ? "Export Chart Data" : undefined}
            title="Export current chart data as a CSV file"
            leftSection={<IconFileExport size={16} />}
            onClick={exportData}
          >
            {isNarrow ? "" : "Export Chart Data"}
          </Button>
        </Group>
      </Group>
      <DiffHistogram charts={filteredCharts} />
      <div className={styles.chartGrid} data-card-group>
        {displayedCharts.map((chart, idx) => (
          <ChartCell
            // a chart key is unique per chart, but two configs' pools can be
            // rendered from the same data, so fall back to the index
            key={chart.chartKey || idx}
            chart={chart}
            // dimmed, not dropped: an organizer needs to see what the event has
            // already spent, not just what's left
            used={enforcingReuse && chartIsUsed(chart, usedKeys)}
          />
        ))}
      </div>
    </>
  );
}

/** memoized so that a change to the list only touches the cards it affects */
const ChartCell = memo(function ChartCell(props: {
  chart: EligibleChart;
  used: boolean;
}) {
  return (
    <div
      className={classNames(styles.chartCell, {
        [styles.usedChart]: props.used,
      })}
      title={props.used ? "Already drawn in this event" : undefined}
    >
      {isDegrs(props.chart) ? (
        <TesterCard chart={props.chart} />
      ) : (
        <SongCard chart={props.chart} />
      )}
    </div>
  );
});
