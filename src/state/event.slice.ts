import { PayloadAction, createSelector, createSlice } from "@reduxjs/toolkit";
import { nanoid } from "nanoid";
import { CompoundSetId } from "../models/Drawing";
import { DEFAULT_PAYOUT_SCHEME } from "../models/payout-scheme";
import { mergeDraws } from "./central";
import { drawingsSlice } from "./drawings.slice";

export interface CabInfo {
  /** drawing id if active */
  activeMatch: CompoundSetId | string | null;
  name: string;
  id: string;
}

/**
 * Settings that belong to the event as a whole rather than to any one draw
 * config: either because they state a rule the whole event plays by, or
 * because letting two configs disagree about them just produces an
 * inconsistent screen. Unlike configs, there is exactly one of these per room,
 * and it is shared with everyone connected to it.
 */
export interface EventSettings {
  /**
   * A chart drawn anywhere in this event's history can never be drawn again.
   * Enforced twice over: draws exclude used charts up front, and the reducer
   * refuses a draw that would reuse one — which is what stops two cabs drawing
   * the same chart before either has seen the other's draw.
   */
  preventChartReuse: boolean;
  showMaxScore: boolean;
  showPlayerAndRoundLabels: boolean;
  /**
   * Gauntlet standings get a column averaging each player's chart scores. Off
   * unless asked for, since scores with a different maximum on every song (DDR
   * EX) don't average into anything. Absent on rooms saved before it existed.
   */
  showAverageScore?: boolean;
  /**
   * What every gauntlet scored draw in this room pays out, in the notation
   * `src/models/payout-scheme.ts` describes. A single draw can say otherwise,
   * and a round drawn from a bracket that carries its own table keeps that.
   */
  gauntletPayout: string;
}

export const defaultEventSettings: EventSettings = {
  preventChartReuse: false,
  showMaxScore: false,
  showPlayerAndRoundLabels: true,
  showAverageScore: false,
  gauntletPayout: DEFAULT_PAYOUT_SCHEME,
};

interface EventState {
  eventName: string;
  settings: EventSettings;
  cabs: Record<string, CabInfo>;
  obsLabels: Record<string, { label: string; value: string }>;
  obsCss: string;
}

const initialState: EventState = {
  eventName: "",
  settings: defaultEventSettings,
  cabs: {
    default: {
      id: "default",
      name: "Primary Cab",
      activeMatch: null,
    },
  },
  obsLabels: {},
  obsCss: `h1 {
  /* add text styles here */
}`,
};

export const eventSlice = createSlice({
  name: "event",
  initialState,
  reducers: {
    /** add a cab with its name */
    addCab: {
      // the id must be minted here rather than in the reducer: actions
      // replay on the party server and other clients, and every replica
      // has to produce an identical cab
      prepare(name: string) {
        return { payload: { name, id: nanoid(5) } };
      },
      reducer(state, action: PayloadAction<{ name: string; id: string }>) {
        state.cabs[action.payload.id] = {
          id: action.payload.id,
          name: action.payload.name,
          activeMatch: null,
        };
      },
    },
    removeCab(state, action: PayloadAction<string>) {
      delete state.cabs[action.payload];
    },
    clearCabAssignment(state, action: PayloadAction<string>) {
      const cab = state.cabs[action.payload];
      if (!cab) return;
      cab.activeMatch = null;
    },
    assignMatchToCab(
      state,
      action: PayloadAction<{ cabId: string; matchId: string }>,
    ) {
      const cab = state.cabs[action.payload.cabId];
      if (!cab) return;
      cab.activeMatch = action.payload.matchId;
    },
    assignSetToCab(
      state,
      action: PayloadAction<{ cabId: string; matchId: CompoundSetId }>,
    ) {
      const cab = state.cabs[action.payload.cabId];
      if (!cab) return;
      cab.activeMatch = action.payload.matchId;
    },
    updateLabel(
      state,
      action: PayloadAction<{ id: string; value: string; label: string }>,
    ) {
      state.obsLabels[action.payload.id] = {
        label: action.payload.label,
        value: action.payload.value,
      };
    },
    removeLabel(state, action: PayloadAction<{ id: string }>) {
      delete state.obsLabels[action.payload.id];
    },
    updateObsCss(state, action: PayloadAction<string>) {
      state.obsCss = action.payload;
    },
    updateSettings(state, action: PayloadAction<Partial<EventSettings>>) {
      Object.assign(state.settings, action.payload);
    },
  },
  extraReducers(builder) {
    builder.addCase(
      drawingsSlice.actions.addDrawing,
      (state, { payload: { id, assignToCabId } }) => {
        // the cab may have been removed while the draw was being made
        const cab = assignToCabId && state.cabs[assignToCabId];
        if (!cab) return;
        // the whole match rather than the set it starts with, so the cab keeps
        // following it through an extra draw or a merge
        cab.activeMatch = id;
      },
    );
    builder.addCase(mergeDraws, (state, { payload }) => {
      for (const cab of Object.values(state.cabs)) {
        if (
          Array.isArray(cab.activeMatch) &&
          cab.activeMatch[0] === payload.drawingId
        ) {
          cab.activeMatch[1] = payload.newSubdrawId;
        }
      }
    });
  },
  selectors: {
    allCabs: createSelector([(state: EventState) => state.cabs], (cabs) => {
      return Object.values(cabs);
    }),
  },
});

export function addObsLabels(state: EventState) {
  if (!state.obsLabels) {
    state.obsLabels = {};
  }
}
