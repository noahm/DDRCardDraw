import { ActionIcon, Modal, Tabs, Tooltip } from "@mantine/core";
import {
  IconCamera,
  IconDots,
  IconSitemap,
  IconShare2,
  IconArrowsShuffle,
  IconEdit,
  IconExclamationCircle,
  IconArrowsExchange,
  IconTag,
  IconStack,
  IconStack2,
  IconRefresh,
  IconSend,
  IconTableExport,
  IconTable,
  IconTableOptions,
  IconTrash,
  IconScribble,
  IconCloudDownload,
} from "@tabler/icons-react";
import { domToPng } from "modern-screenshot";
import { useState, lazy, Suspense } from "react";
import { useErrorBoundary } from "react-error-boundary";
import { useDrawing } from "../drawing-context";
import { playableCharts } from "../models/gauntlet-standings";
import {
  CHART_DRAWN,
  CHART_PLACEHOLDER,
  playerById,
  isGauntletScored,
} from "../models/Drawing";
import {
  BracketSetGameDataInput as GDI,
  ReportSetMutationVariables as MutationVariables,
  useReportSetMutation,
} from "../startgg-gql";
import {
  drawingsSlice,
  getDrawingFromCompoundId,
} from "../state/drawings.slice";
import { eventSlice } from "../state/event.slice";
import {
  AppThunk,
  useAppDispatch,
  useAppState,
  useAppStore,
} from "../state/store";
import {
  createPlusOneChart,
  createRedrawAll,
  createSubdraw,
  mergeSubdraws,
} from "../state/thunks";
import { CountingSet } from "../utils/counting-set";
import { shareCharts, shareImage } from "../utils/share";
import styles from "./drawing-actions.css";
import {
  ActionMenu,
  MenuActions,
  type MenuAction,
} from "../common-components/action-menu";
import { EventModeGated, useAppMode } from "../common-components/app-mode";
import { EditorGated, useCanEdit } from "../party/access";
import { FormModal } from "../common-components/form-modal";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { notify } from "../notify";
import { configSlice } from "../state/config.slice";
import { DelayedSpinner } from "../common-components/delayed-spinner";
import { isSmxGameData } from "../utils/smx-scores";
import { useIntl } from "../hooks/useIntl";
import { useConfigState, useEventSettings, useGameData } from "../state/hooks";
import { CustomDrawForm } from "../controls/draw-dialog";
import { useHighlightRandom } from "./highlight-random";

const ScoreEditor = lazy(() => import("./score-editor"));
const StandingsTable = lazy(() =>
  import("./standings-table").then((m) => ({ default: m.StandingsTable })),
);
const SmxScoreImport = lazy(() => import("./smx-score-import"));

/** thunk that dispatches nothing, but calculates the result to be sent to startgg */
function getMatchResult(
  drawingId: string,
): AppThunk<MutationVariables | undefined> {
  return (_, getState): MutationVariables | undefined => {
    const s = getState();
    const gameData: Array<GDI> = [];
    const parent = s.drawings.entities[drawingId];
    if (parent.meta.type !== "startgg") {
      return;
    }
    const winsPerPlayer = new CountingSet<string>();
    for (const [songId, playerId] of Object.entries(parent.winners)) {
      if (playerId === null) {
        continue;
      }
      const entrant = playerById(parent.meta, playerId);
      if (!entrant) {
        console.warn(`failed to add game data for song ${songId}`);
        continue;
      }
      gameData.push({ gameNum: gameData.length + 1, winnerId: entrant.id });
      winsPerPlayer.add(entrant.id);
    }
    let winnerId: string | undefined;
    const orderedByWins = Array.from(winsPerPlayer.valuesWithCount()).sort(
      (a, b) => b[1] - a[1],
    );
    if (
      orderedByWins.length === 1 ||
      (orderedByWins.length > 1 && orderedByWins[0][1] > orderedByWins[1][1])
    ) {
      // confirmed no tie for first place
      winnerId = orderedByWins[0][0];
    }
    const ret: MutationVariables = { setId: parent.meta.id, winnerId };
    if (gameData.length) {
      ret.gameData = gameData;
    }
    return ret;
  };
}

const DEFAULT_FILENAME = "card-draw.png";

/**
 * Actions for one match or set: a row of icons where there's room, and a single
 * button opening all of them by name on phones.
 */
function ActionToolbar(props: {
  title: string;
  actions: Array<MenuAction & { tooltipColor?: string }>;
}) {
  const isNarrow = useIsNarrow();
  if (isNarrow) {
    return (
      <div className={styles.networkButtons}>
        <ActionMenu
          title={props.title}
          dropdown={
            <MenuActions
              // the "alter" group only exists to save space in the row of icons
              actions={props.actions.flatMap((a) =>
                a.key === "alter" && a.children ? a.children : [a],
              )}
            />
          }
        >
          <ActionIcon
            variant="subtle"
            color="gray"
            size="xl"
            aria-label={props.title}
          >
            <IconDots size={22} />
          </ActionIcon>
        </ActionMenu>
      </div>
    );
  }
  return (
    <div className={styles.networkButtons}>
      {props.actions.map((action) => {
        const button = (
          <ActionIcon
            key={action.key}
            variant="subtle"
            color="gray"
            aria-label={action.label}
            title={action.children && action.label}
            disabled={action.disabled}
            onClick={action.onClick}
          >
            {action.icon}
          </ActionIcon>
        );
        return action.children ? (
          <ActionMenu
            key={action.key}
            title={action.label}
            dropdown={<MenuActions actions={action.children} />}
          >
            {button}
          </ActionMenu>
        ) : (
          <Tooltip
            key={action.key}
            label={action.label}
            color={action.tooltipColor}
          >
            {button}
          </Tooltip>
        );
      })}
    </div>
  );
}

function useSaveToStartgg(drawingId: string) {
  const dispatch = useAppDispatch();
  const drawingMeta = useAppState((s) => s.drawings.entities[drawingId].meta);
  const [mutationData, reportSet] = useReportSetMutation();
  if (drawingMeta.type !== "startgg" || drawingMeta.subtype !== "versus") {
    return undefined;
  }

  let label = "Save Winner to Start.gg";
  if (mutationData.error) {
    label = `Error saving: ${mutationData.error.message}`;
  }
  if (mutationData.fetching) {
    label = "Saving...";
  }

  return {
    key: "startgg",
    label,
    tooltipColor: mutationData.error ? "red" : undefined,
    disabled: mutationData.fetching,
    icon: <IconTableExport size={18} />,
    onClick: () => {
      const results = dispatch(getMatchResult(drawingId));
      if (!results) {
        return;
      }
      void reportSet(results).then(({ error }) => {
        // on a phone the menu holding the error in its label has closed
        if (error) {
          notify.show({
            intent: "danger",
            message: `Error saving: ${error.message}`,
          });
        }
      });
    },
  };
}

function useAlterSetAction(): MenuAction {
  const dispatch = useAppDispatch();
  const { t } = useIntl();
  const drawingId = useDrawing((s) => s.compoundId);

  return {
    key: "alter",
    label: "Alter Set",
    icon: <IconEdit size={18} />,
    children: [
      {
        key: "plus-one",
        label: "Draw Another Chart",
        icon: <IconStack size={16} />,
        onClick: () => dispatch(createPlusOneChart(drawingId, CHART_DRAWN)),
      },
      {
        key: "player-pick",
        label: "Add New Player Pick",
        icon: <IconScribble size={16} />,
        onClick: () =>
          dispatch(createPlusOneChart(drawingId, CHART_PLACEHOLDER)),
      },
      {
        key: "redraw",
        label: t("drawing.redrawAll", undefined, "Redraw set"),
        icon: <IconRefresh size={16} />,
        onClick: () => {
          if (
            confirm(
              t(
                "drawing.redrawConfirm",
                undefined,
                "This will replace everything besides protects and picks!",
              ),
            )
          ) {
            dispatch(createRedrawAll(drawingId));
          }
        },
      },
      {
        key: "delete",
        label: "Delete this set",
        icon: <IconTrash size={16} />,
        onClick: () => {
          if (
            confirm(
              "This draw will be permanently removed and cannot be recovered!",
            )
          ) {
            dispatch(drawingsSlice.actions.removeOne(drawingId));
          }
        },
      },
    ],
  };
}

export function DrawingActions() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const { t } = useIntl();
  const cabs = useAppState(eventSlice.selectors.allCabs);
  const drawingId = useDrawing((s) => s.compoundId);
  const drawingMeta = useDrawing((s) => s.meta);
  const highlighAtRandom = useHighlightRandom();
  const gameKey = useConfigState((c) => c.gameKey);
  const gameData = useGameData();
  const canEdit = useCanEdit();
  // any draw can hold scores — an externally sourced match, h2h or gauntlet,
  // or a custom draw — but there has to be somebody to attribute them to
  const canScore = canEdit && !!drawingMeta.players.length;
  // a gauntlet ranks on points rather than per-chart wins, so there's a table
  // to look at even for someone who can't enter scores
  const gauntletScored = isGauntletScored(drawingMeta);
  const standings =
    gauntletScored && !!drawingMeta.players.length ? (
      <StandingsTable meta={drawingMeta} />
    ) : null;
  // ...and the SMX score feed can fill them in, when that's the game in play
  const canImportSmxScores = canScore && isSmxGameData(gameKey, gameData);
  const { showBoundary } = useErrorBoundary();
  // both dialogs read the meta straight off the draw rather than a copy taken
  // when they opened, so a score typed into one shows up in the other
  const [scoringOpen, setScoringOpen] = useState(false);
  const [smxImportOpen, setSmxImportOpen] = useState(false);

  const alterSet = useAlterSetAction();
  const isEvent = useAppMode() === "event";

  const actions: MenuAction[] = [
    {
      key: "random",
      label: t("drawing.pickRandom", undefined, "Pick Random"),
      icon: <IconArrowsShuffle size={18} />,
      onClick: highlighAtRandom,
    },
    {
      key: "image",
      label: t("drawing.saveImage", undefined, "Save image"),
      icon: <IconCamera size={18} />,
      onClick: async () => {
        const drawingElement = document.querySelector(
          "#drawing-" + drawingId[1],
        );
        if (drawingElement) {
          await shareImage(
            await domToPng(drawingElement, { scale: 2 }),
            DEFAULT_FILENAME,
          );
        }
      },
    },
    {
      key: "csv",
      label: t("drawing.copyCards", undefined, "Save as CSV"),
      icon: <IconTableOptions size={18} />,
      onClick: () =>
        void shareCharts(
          getDrawingFromCompoundId(
            store.getState().drawings,
            drawingId,
          )[1].charts.filter((c) => c.type === "DRAWN"),
          "drawn",
        ),
    },
  ];
  if (process.env.NODE_ENV !== "production") {
    actions.push({
      key: "error",
      label: "Cause Error",
      icon: <IconExclamationCircle size={18} />,
      onClick: () => showBoundary(new Error("synthetic error")),
    });
  }
  if (canEdit && isEvent && cabs.length) {
    actions.push({
      key: "cab",
      label: "Assign Set to Cab",
      icon: <IconSend size={18} />,
      children: cabs.map((cab) => ({
        key: cab.id,
        label: cab.name,
        onClick: () =>
          dispatch(
            eventSlice.actions.assignSetToCab({
              cabId: cab.id,
              matchId: drawingId,
            }),
          ),
      })),
    });
  }
  if (canScore || standings) {
    actions.push({
      key: "scores",
      label: canScore ? "Edit Scores" : "View Standings",
      icon: <IconTable size={18} />,
      onClick: () => setScoringOpen(true),
    });
  }
  if (canImportSmxScores) {
    actions.push({
      key: "smx-import",
      label: "Import Scores from SMX",
      icon: <IconCloudDownload size={18} />,
      onClick: () => setSmxImportOpen(true),
    });
  }
  if (canEdit) actions.push(alterSet);

  const showAverage = useEventSettings((s) => s.showAverageScore);
  // Room for every song in the standings, which has the wider table: place,
  // player and points, then about 7.7em a song. Set from the songs drawn, not
  // the ones scored so far, so it holds still as scores come in.
  const songs = useDrawing((d) => playableCharts(d).length);
  const gauntletWidth = `${16 + songs * 7.7 + (showAverage ? 6 : 0)}em`;

  return (
    <>
      <ActionToolbar title={t("drawing.setActions")} actions={actions} />
      {(canScore || standings) && (
        <Modal
          onClose={() => setScoringOpen(false)}
          opened={scoringOpen}
          title={canScore ? "Score Editor" : "Standings"}
          // the same size on both tabs, and growing down from a fixed top edge,
          // so the tabs stay where they are
          size={gauntletScored ? gauntletWidth : "auto"}
          centered={!gauntletScored}
        >
          <Suspense fallback={<DelayedSpinner />}>
            {!canScore ? (
              <div style={{ overflowX: "auto" }}>{standings}</div>
            ) : standings ? (
              // a gauntlet ranks on points rather than per-chart wins, so
              // the table it adds up to belongs next to the grid it's typed
              // into
              <Tabs defaultValue="scores">
                <Tabs.List>
                  <Tabs.Tab value="scores">Scores</Tabs.Tab>
                  <Tabs.Tab value="standings">Standings</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel style={{ overflowX: "auto" }} value="scores">
                  <ScoreEditor meta={drawingMeta} />
                </Tabs.Panel>
                <Tabs.Panel style={{ overflowX: "auto" }} value="standings">
                  {standings}
                </Tabs.Panel>
              </Tabs>
            ) : (
              <ScoreEditor meta={drawingMeta} />
            )}
          </Suspense>
        </Modal>
      )}
      {canImportSmxScores && (
        <FormModal
          onClose={() => setSmxImportOpen(false)}
          opened={smxImportOpen}
          title="Import Scores from SMX"
          size="auto"
          styles={{ content: { minWidth: "min(40em, 100%)" } }}
        >
          <Suspense fallback={<DelayedSpinner />}>
            <SmxScoreImport
              meta={drawingMeta}
              onClose={() => setSmxImportOpen(false)}
            />
          </Suspense>
        </FormModal>
      )}
    </>
  );
}

export function MatchActions({ drawingId }: { drawingId: string }) {
  return (
    <EditorGated>
      <EventModeGated fallback={<MatchToolbar drawingId={drawingId} />}>
        <EventMatchToolbar drawingId={drawingId} />
      </EventModeGated>
    </EditorGated>
  );
}

/** adds what only an event has: cabs, and a bracket to report back to */
function EventMatchToolbar({ drawingId }: { drawingId: string }) {
  const dispatch = useAppDispatch();
  const cabs = useAppState(eventSlice.selectors.allCabs);
  const saveToStartgg = useSaveToStartgg(drawingId);

  const actions: MenuAction[] = [];
  if (cabs.length) {
    actions.push({
      key: "cab",
      label: "Assign Match to Cab",
      icon: <IconShare2 size={18} />,
      children: cabs.map((cab) => ({
        key: cab.id,
        label: cab.name,
        onClick: () =>
          dispatch(
            eventSlice.actions.assignMatchToCab({
              cabId: cab.id,
              matchId: drawingId,
            }),
          ),
      })),
    });
  }
  if (saveToStartgg) {
    actions.push(saveToStartgg);
  }
  return <MatchToolbar drawingId={drawingId} eventActions={actions} />;
}

function MatchToolbar(props: {
  drawingId: string;
  eventActions?: MenuAction[];
}) {
  const { drawingId, eventActions = [] } = props;
  const { t } = useIntl();
  const dispatch = useAppDispatch();
  const [metaEditorOpen, setMetaEditorOpen] = useState(false);
  const drawingMeta = useAppState((s) => s.drawings.entities[drawingId].meta);
  const configId = useAppState((s) => s.drawings.entities[drawingId].configId);
  const configs = useAppState(configSlice.selectors.selectAll);
  const isTwoPlayers = drawingMeta.players.length === 2;
  const showLabels = useEventSettings((s) => s.showPlayerAndRoundLabels);

  const alterActions: MenuAction[] = [
    {
      key: "edit",
      label: "Edit Title & Players",
      icon: <IconTag size={16} />,
      onClick: () => setMetaEditorOpen(true),
    },
    {
      key: "extra-set",
      label: "Draw Extra Set",
      icon: <IconStack2 size={16} />,
      children: configs.map((config) => ({
        key: config.id,
        label: `${config.name} (${config.chartCount}@${config.lowerBound}-${config.upperBound})`,
        color: config.id === configId ? "blue" : undefined,
        onClick: () => void dispatch(createSubdraw(drawingId, config.id)),
      })),
    },
    {
      key: "merge",
      label: "Merge All Sets",
      icon: <IconSitemap size={16} />,
      onClick: () => dispatch(mergeSubdraws(drawingId)),
    },
  ];
  if (showLabels && isTwoPlayers) {
    alterActions.push({
      key: "swap",
      label: "Swap Player Positions",
      icon: <IconArrowsExchange size={16} />,
      onClick: () =>
        dispatch(drawingsSlice.actions.swapPlayerPositions(drawingId)),
    });
  }
  alterActions.push({
    key: "delete",
    label: "Delete this match",
    icon: <IconTrash size={16} />,
    onClick: () => {
      if (
        confirm(
          "This match will be permanently removed and cannot be recovered!",
        )
      ) {
        dispatch(drawingsSlice.actions.removeOne([drawingId, ""]));
      }
    },
  });

  return (
    <>
      <FormModal
        opened={metaEditorOpen}
        title="Edit Match"
        onClose={() => setMetaEditorOpen(false)}
      >
        <CustomDrawForm
          initialMeta={drawingMeta}
          submitText="Save"
          onSubmit={(meta) => {
            dispatch(
              drawingsSlice.actions.updatePlayers({
                id: drawingId,
                title: meta.title,
                players: meta.players,
                payoutScheme: meta.payoutScheme,
              }),
            );
            setMetaEditorOpen(false);
          }}
        />
      </FormModal>
      <ActionToolbar
        title={t("drawing.matchActions")}
        actions={[
          ...eventActions,
          {
            key: "alter",
            label: "Alter Match",
            icon: <IconEdit size={18} />,
            children: alterActions,
          },
        ]}
      />
    </>
  );
}
