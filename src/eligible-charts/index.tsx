import { chartIsUsed } from "../chart-id";
import { useEventSettings } from "../state/hooks";
import { selectChartUsage } from "../state/drawings.slice";
import { useAppState } from "../state/store";
import { SongCard } from "../song-card";
import styles from "../drawing-list.css";
import { EligibleChart } from "../models/Drawing";
import { Button, Group, Loader } from "@mantine/core";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { useAtom } from "jotai";
import { useCallback, useDeferredValue, useMemo } from "react";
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
      <div className={styles.chartList}>
        {filteredCharts.map((chart, idx) => {
          // a chart key is unique per chart, but two configs' pools can be
          // rendered from the same data, so fall back to the index
          const key = chart.chartKey || idx;
          if (isDegrs(chart)) {
            return <TesterCard chart={chart} key={key} />;
          }
          // dimmed, not dropped: an organizer needs to see what the event has
          // already spent, not just what's left
          const used = enforcingReuse && chartIsUsed(chart, usedKeys);
          return (
            <div
              key={key}
              className={used ? styles.usedChart : undefined}
              title={used ? "Already drawn in this event" : undefined}
            >
              <SongCard chart={chart} />
            </div>
          );
        })}
      </div>
    </>
  );
}
