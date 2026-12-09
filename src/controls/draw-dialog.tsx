import {
  DialogBody,
  FormGroup,
  HTMLSelect,
  Tabs,
  Tab,
  InputGroup,
  Button,
} from "@blueprintjs/core";
import { ConfigSelect } from ".";
import { PlayerListInput } from "./player-list-input";
import { MatchPicker, GauntletPicker, PickedMatch } from "../matches";
import { StartggApiKeyGated } from "../startgg-gql/components";
import { piuTourneyEnabled } from "../piu-tourney/config";
import { createDraw } from "../state/thunks";
import { useAppDispatch, useAppState } from "../state/store";
import { eventSlice } from "../state/event.slice";
import { configSlice } from "../state/config.slice";
import { ExternalMeta, Player, SimpleMeta, newPlayer } from "../models/Drawing";
import { PayoutSchemeInput } from "./payout-scheme-input";
import { useEventSettings } from "../state/hooks";
import { lazy, Suspense, useState } from "react";
import { useAppMode } from "../common-components/app-mode";
import { DrawingMeta } from "../card-draw";
import { useLastConfigSelected } from "../state/config.atoms";
import { useLastCabSelected, useSetLastCabSelected } from "../state/cab.atoms";
import { DelayedSpinner } from "../common-components/delayed-spinner";

// keeps @supabase/supabase-js and the tourney maker UI out of the main bundle;
// the chunk is fetched the first time this tab is opened
const PiuTourneyTab = lazy(() => import("../piu-tourney/tab"));

interface Props {
  onClose(): void;
  onDrawAttempt(wasSuccess: boolean): void;
}

export function DrawDialog(props: Props) {
  const [pickedConfigId, setConfigId] = useState<string | null>(
    useLastConfigSelected() || null,
  );
  // Only a config the dropdown lists can be drawn from. The one remembered from
  // last time, or the one picked here, may have been hidden or deleted since
  // (by anyone in the room); drawing from it then would use a config nobody
  // can see is chosen, so it counts as no choice at all.
  const configId = useAppState((s) =>
    pickedConfigId &&
    configSlice.selectors.selectVisibleIds(s).includes(pickedConfigId)
      ? pickedConfigId
      : null,
  );
  const dispatch = useAppDispatch();
  const appMode = useAppMode();
  const [selectedTab, setSelectedTab] = useState<string | number>("custom");
  const cabs = useAppState(eventSlice.selectors.allCabs);
  const rememberedCab = useLastCabSelected();
  const setRememberedCab = useSetLastCabSelected();
  const showCabPicker = appMode === "event" && !!cabs.length;
  // any client in the room can remove a cab, so a remembered id that no
  // longer resolves falls back to not assigning rather than to a dead select
  const cabId =
    showCabPicker && cabs.some((cab) => cab.id === rememberedCab)
      ? rememberedCab
      : undefined;

  function handleExternalDraw(match: PickedMatch) {
    if (match.provider === "piu") {
      if (match.subtype === "gauntlet") {
        return handleDraw({
          type: "piu",
          subtype: "gauntlet",
          players: match.players,
          title: match.title,
          id: match.id,
          phaseName: match.phaseName,
          tourneyId: match.tourneyId!,
          pointsPerPlace: match.pointsPerPlace,
        });
      }
      return handleDraw({
        type: "piu",
        subtype: "versus",
        players: match.players,
        title: match.title,
        id: match.id,
        phaseName: match.phaseName,
        tourneyId: match.tourneyId!,
      });
    }
    return handleDraw({
      type: "startgg",
      subtype: match.subtype,
      players: match.players,
      title: match.title,
      id: match.id,
      phaseName: match.phaseName,
    });
  }

  function handleDraw(meta: DrawingMeta["meta"]) {
    if (!configId) {
      return;
    }
    props.onClose();
    void dispatch(createDraw({ meta }, configId, cabId)).then((result) => {
      props.onDrawAttempt(result === "ok");
    });
  }

  return (
    <DialogBody>
      <FormGroup label="Config">
        <ConfigSelect
          onlyVisible
          selectedId={configId}
          onChange={setConfigId}
        />
      </FormGroup>
      {showCabPicker && (
        <FormGroup label="Assign to cab">
          <HTMLSelect
            value={cabId || ""}
            onChange={(e) =>
              setRememberedCab(e.currentTarget.value || undefined)
            }
          >
            <option value="">don't assign</option>
            {cabs.map((cab) => (
              <option key={cab.id} value={cab.id}>
                {cab.name}
              </option>
            ))}
          </HTMLSelect>
        </FormGroup>
      )}
      <Tabs
        id="new-draw"
        selectedTabId={selectedTab}
        onChange={(next) => setSelectedTab(next)}
      >
        <Tab
          id="custom"
          panel={
            <CustomDrawForm disableCreate={!configId} onSubmit={handleDraw} />
          }
        >
          custom draw
        </Tab>
        {appMode === "event" && (
          <Tab
            id="startgg-versus"
            panel={
              <StartggApiKeyGated>
                <MatchPicker onPickMatch={handleExternalDraw} />
              </StartggApiKeyGated>
            }
          >
            start.gg (h2h)
          </Tab>
        )}
        {appMode === "event" && (
          <Tab
            id="startgg-group"
            panel={
              <StartggApiKeyGated>
                <GauntletPicker onPickMatch={handleExternalDraw} />
              </StartggApiKeyGated>
            }
          >
            start.gg (gauntlet)
          </Tab>
        )}
        {appMode === "event" && piuTourneyEnabled && (
          <Tab
            id="piu-tourney"
            panel={
              // only reached once the tab is opened, so the chunk isn't
              // fetched just for having the dialog on screen
              selectedTab === "piu-tourney" ? (
                <Suspense fallback={<DelayedSpinner />}>
                  <PiuTourneyTab onPickMatch={handleExternalDraw} />
                </Suspense>
              ) : undefined
            }
          >
            tourney maker
          </Tab>
        )}
      </Tabs>
    </DialogBody>
  );
}

/**
 * Simple form to edit some basic info about a draw including its players
 */
export function CustomDrawForm<
  T extends SimpleMeta | ExternalMeta = SimpleMeta,
>(props: {
  initialMeta?: T;
  disableCreate?: boolean;
  submitText?: string;
  onSubmit(meta: T): void;
}) {
  // meta.players is already in display order
  const [players, setPlayers] = useState<Player[]>(
    () => props.initialMeta?.players ?? [newPlayer("P1"), newPlayer("P2")],
  );
  const [title, setTitle] = useState<string>(props.initialMeta?.title || "");
  const [payoutScheme, setPayoutScheme] = useState<string>(
    props.initialMeta?.payoutScheme || "",
  );
  const eventScheme = useEventSettings((s) => s.gauntletPayout);
  /*
   * A draw takes its payout from the event as it's drawn, so there's nothing
   * to choose on the way in -- but afterwards this is the only place to put
   * right a heat that was drawn under the wrong one. Past a head to head pair,
   * where the draw is ranked on points at all.
   */
  const editingExistingDraw = !!props.initialMeta;
  const scoresOnPoints = players.length > 2;

  function handleSubmit() {
    props.onSubmit({
      ...((props.initialMeta || { type: "simple" }) as T),
      players,
      title,
      // carried through untouched where the field wasn't offered
      payoutScheme: payoutScheme.trim() || undefined,
    });
  }
  return (
    <>
      <FormGroup label="title">
        <InputGroup
          value={title}
          onChange={(e) => setTitle(e.currentTarget.value)}
        />
      </FormGroup>
      <FormGroup label="players">
        <PlayerListInput value={players} onChange={setPlayers} />
      </FormGroup>
      {editingExistingDraw && scoresOnPoints && (
        <FormGroup
          label="payout"
          helperText="points each place earns per chart, this draw only"
        >
          <PayoutSchemeInput
            value={payoutScheme}
            commit="with-form"
            onCommit={setPayoutScheme}
            playerCount={players.length}
            inheritedScheme={eventScheme}
          />
        </FormGroup>
      )}
      <Button
        intent="primary"
        onClick={handleSubmit}
        disabled={props.disableCreate}
      >
        {props.submitText || "Create"}
      </Button>
    </>
  );
}
