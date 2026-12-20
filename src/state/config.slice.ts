import {
  createSlice,
  createEntityAdapter,
  createSelector,
  EntityState,
  PayloadAction,
} from "@reduxjs/toolkit";
import { ChartSort, DEFAULT_CHART_SORT } from "../chart-sort";

export type ConfigVisibility = "hide" | "show";

export interface ConfigState {
  id: string;
  name: string;
  gameKey: string;
  /**
   * Whether the config is offered when creating a draw. Configs made before
   * this existed, and files exported from them, have none: read it through
   * `isConfigHidden`, which treats that as "show".
   */
  visibility?: ConfigVisibility;
  chartCount: number;
  playerPicks: number;
  upperBound: number;
  lowerBound: number;
  useWeights: boolean;
  orderByAction: boolean;
  weights: Array<number | undefined>;
  probabilityBucketCount: number | null;
  forceDistribution: boolean;
  constrainPocketPicks: boolean;
  style: string;
  folders: Array<string>;
  difficulties: Array<string>;
  flags: Array<string>;
  cutoffDate: string;
  defaultPlayersPerDraw: number;
  /** how a finished draw arranges its cards */
  chartSort: ChartSort;
  useGranularLevels: boolean;
  /** if present, will draw an additional set of cards for each string id in `configs` */
  multiDraws?: {
    /** if true, auto-merge the resulting draws */
    merge: boolean;
    /** ids of other configs to use for the subsequent draws */
    configs: Array<string>;
  };
}

export const defaultConfig: Omit<ConfigState, "id" | "name" | "gameKey"> = {
  chartCount: 5,
  playerPicks: 0,
  upperBound: 0,
  lowerBound: 0,
  useWeights: false,
  orderByAction: true,
  weights: [],
  probabilityBucketCount: null,
  forceDistribution: true,
  constrainPocketPicks: true,
  style: "",
  cutoffDate: "",
  folders: [],
  difficulties: [],
  flags: [],
  chartSort: DEFAULT_CHART_SORT,
  defaultPlayersPerDraw: 2,
  useGranularLevels: false,
};

/** a missing `visibility`, or a missing config, means nothing is hidden */
export function isConfigHidden(
  config: Pick<ConfigState, "visibility"> | undefined,
) {
  return config?.visibility === "hide";
}

const adapter = createEntityAdapter<ConfigState>({});
const adapterSelectors = adapter.getSelectors();

export const configSlice = createSlice({
  name: "config",
  initialState: adapter.getInitialState(),
  reducers: {
    // oxlint-disable typescript/unbound-method
    addOne: adapter.addOne,
    updateOne: adapter.updateOne,
    removeOne: adapter.removeOne,
    /** insert or fully replace configs, keyed by id */
    setMany: adapter.setMany,
    // oxlint-enable typescript/unbound-method
    /**
     * Move one config to a new position in the list. `toIndex` is where it
     * ends up once moved, clamped to the list; an unknown id changes nothing.
     */
    moveOne(state, action: PayloadAction<{ id: string; toIndex: number }>) {
      const { id, toIndex } = action.payload;
      const from = state.ids.indexOf(id);
      if (from === -1) return;
      const to = Math.max(0, Math.min(state.ids.length - 1, toIndex));
      if (from === to) return;
      state.ids.splice(from, 1);
      state.ids.splice(to, 0, id);
    },
  },
  selectors: {
    ...adapterSelectors,
    /** ids of the configs offered when creating a draw, in list order */
    selectVisibleIds: createSelector(
      [
        (state: EntityState<ConfigState, string>) => state.ids,
        (state: EntityState<ConfigState, string>) => state.entities,
      ],
      (ids, entities) => ids.filter((id) => !isConfigHidden(entities[id])),
    ),
  },
});
