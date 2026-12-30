import { Button, Input, NativeSelect, TextInput } from "@mantine/core";
import { ConfigSelect } from ".";
import { PlayerListInput } from "./player-list-input";
import { MatchPicker, GauntletPicker, PickedMatch } from "../matches";
import { StartggApiKeyGated } from "../startgg-gql/components";
import { blameThePadsEnabled } from "../blame-the-pads/config";
import { createDraw } from "../state/thunks";
import { useAppDispatch, useAppState } from "../state/store";
import { eventSlice } from "../state/event.slice";
import { configSlice } from "../state/config.slice";
import { ExternalMeta, Player, SimpleMeta, newPlayer } from "../models/Drawing";
import { PayoutSchemeInput } from "./payout-scheme-input";
import { useEventSettings } from "../state/hooks";
import { lazy, Suspense, useState } from "react";
import { useIntl } from "../hooks/useIntl";
import { useIsNarrow } from "../hooks/useMediaQuery";
import styles from "./controls.css";
import { useAppMode } from "../common-components/app-mode";
import { DrawingMeta } from "../card-draw";
import { useLastConfigSelected } from "../state/config.atoms";
import { useLastCabSelected, useSetLastCabSelected } from "../state/cab.atoms";
import { DelayedSpinner } from "../common-components/delayed-spinner";

// keeps @supabase/supabase-js and the Blame the Pads UI out of the main bundle;
// the chunk is fetched the first time this source is chosen
const BlameThePadsTab = lazy(() => import("../blame-the-pads/tab"));

/** where a draw's title and players come from */
type DrawSource =
  | "custom"
  | "startgg-versus"
  | "startgg-group"
  | "blame-the-pads";

const classicSources: DrawSource[] = ["custom"];
const eventSources: DrawSource[] = [
  "custom",
  "startgg-versus",
  "startgg-group",
  ...(blameThePadsEnabled ? (["blame-the-pads"] as const) : []),
];

interface Props {
  /** false while the dialog is on its way closed but still on screen */
  isOpen: boolean;
  onClose(): void;
  /** given the new match's id, or undefined if nothing could be drawn */
  onDrawAttempt(this: void, matchId: string | undefined): void;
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
  const { t } = useIntl();
  const appMode = useAppMode();
  const sources = appMode === "event" ? eventSources : classicSources;
  const [source, setSource] = useState<DrawSource>("custom");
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
    // a second press as the dialog closes would make a second draw
    if (!configId || !props.isOpen) {
      return;
    }
    props.onClose();
    void dispatch(createDraw({ meta }, configId, cabId)).then(
      props.onDrawAttempt,
    );
  }

  return (
    <div className={styles.fillDialog}>
      <Input.Wrapper label="Config" mb="sm">
        <ConfigSelect
          onlyVisible
          selectedId={configId}
          onChange={setConfigId}
        />
      </Input.Wrapper>
      {showCabPicker && (
        <NativeSelect
          label="Assign to cab"
          mb="sm"
          value={cabId || ""}
          onChange={(e) => setRememberedCab(e.currentTarget.value || undefined)}
        >
          <option value="">don't assign</option>
          {cabs.map((cab) => (
            <option key={cab.id} value={cab.id}>
              {cab.name}
            </option>
          ))}
        </NativeSelect>
      )}
      {sources.length > 1 && (
        <NativeSelect
          label={t("drawDialog.source")}
          mb="sm"
          value={source}
          onChange={(e) => setSource(e.currentTarget.value as DrawSource)}
          data={sources.map((value) => ({
            value,
            label: t(`drawDialog.sources.${value}`),
          }))}
        />
      )}
      {/* hidden rather than unmounted, so a look at another source doesn't
          lose the title and players typed here */}
      <div
        hidden={source !== "custom"}
        className={source === "custom" ? styles.fillDialog : undefined}
      >
        <CustomDrawForm disableCreate={!configId} onSubmit={handleDraw} />
      </div>
      {source === "startgg-versus" && (
        <StartggApiKeyGated>
          <MatchPicker onPickMatch={handleExternalDraw} />
        </StartggApiKeyGated>
      )}
      {source === "startgg-group" && (
        <StartggApiKeyGated>
          <GauntletPicker onPickMatch={handleExternalDraw} />
        </StartggApiKeyGated>
      )}
      {source === "blame-the-pads" && (
        <Suspense fallback={<DelayedSpinner />}>
          <BlameThePadsTab onPickMatch={handleExternalDraw} />
        </Suspense>
      )}
    </div>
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
  const isNarrow = useIsNarrow();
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
    // a form, so Enter in the title field creates the draw
    <form
      className={styles.fillDialog}
      onSubmit={(e) => {
        e.preventDefault();
        if (!props.disableCreate) {
          handleSubmit();
        }
      }}
      onKeyDown={(e) => {
        // still held from opening the dialog, rather than meant for the form
        if (e.key === "Enter" && e.repeat) e.preventDefault();
      }}
    >
      <TextInput
        label="title"
        mb="sm"
        // first stop in the dialog, ahead of its close button, except on phones
        // where it would bring the on-screen keyboard up over the form
        data-autofocus={isNarrow ? undefined : true}
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
      />
      <Input.Wrapper label="players" mb="sm">
        <PlayerListInput value={players} onChange={setPlayers} />
      </Input.Wrapper>
      {editingExistingDraw && scoresOnPoints && (
        <Input.Wrapper
          label="payout"
          description="points each place earns per chart, this draw only"
          mb="sm"
        >
          <PayoutSchemeInput
            value={payoutScheme}
            commit="with-form"
            onCommit={setPayoutScheme}
            playerCount={players.length}
            inheritedScheme={eventScheme}
          />
        </Input.Wrapper>
      )}
      <div className={styles.dialogFooter}>
        <Button
          fullWidth={isNarrow}
          type="submit"
          disabled={props.disableCreate}
        >
          {props.submitText || "Create"}
        </Button>
      </div>
    </form>
  );
}
