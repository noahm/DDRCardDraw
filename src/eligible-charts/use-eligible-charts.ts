import { useDeferredValue, useMemo } from "react";
import { eligibleCharts } from "../card-draw";
import { useConfigState, useGameData } from "../state/hooks";

/**
 * Every chart the config in context could draw, or undefined while its game
 * data is loading. Lags a config that's being edited rather than holding up
 * the input doing the editing.
 */
export function useEligibleCharts() {
  const gameData = useGameData();
  const configState = useDeferredValue(useConfigState());
  return useMemo(
    () =>
      gameData
        ? {
            gameData,
            configState,
            charts: Array.from(eligibleCharts(configState, gameData)),
          }
        : undefined,
    [gameData, configState],
  );
}
