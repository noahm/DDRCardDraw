import { Popover } from "@mantine/core";
import classNames from "classnames";
import {
  type JSX,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDrawing } from "../drawing-context";
import {
  CHART_PLACEHOLDER,
  DrawnChart,
  EligibleChart,
  PlayerPickPlaceholder,
} from "../models/Drawing";
import { CardLabel, LabelType } from "./card-label";
import { ActionMenu } from "../common-components/action-menu";
import { CardActions, FillPlaceholderActions } from "./card-actions";
import styles from "./song-card.css";
import { useAppDispatch } from "../state/store";
import { createPickBanPocket, createRedrawChart } from "../state/thunks";
import { getJacketUrl } from "../utils/jackets";
import { drawingsSlice } from "../state/drawings.slice";
import { copyTextToClipboard } from "../utils/share";
import { useChartRandomSelected } from "../tournament-mode/highlight-random";

import { baseChartValues, CardContentsProps } from "./variants";

/**
 * The song search omnibar is only reachable through a card's action menu, so it
 * loads on demand. It gets mounted (closed) as soon as that menu opens rather
 * than when a pocket pick starts, so that its own `isOpen` prop still drives
 * the overlay's enter and exit transitions -- conditionally rendering it on
 * `pocketPickPendingForPlayer` would tear the overlay out of the tree before it
 * could animate closed.
 */
const SongSearch = lazy(() =>
  import("../song-search").then((m) => ({ default: m.SongSearch })),
);

type PlayerId = string;

interface IconCallbacks {
  onVeto: (p: PlayerId) => void;
  onProtect: (p: PlayerId) => void;
  onReplace: (p: PlayerId, chart: EligibleChart) => void;
  onRedraw: () => void;
  onReset: () => void;
  onSetWinner: (p: PlayerId | null) => void;
}

export interface SongCardProps {
  onClick?: () => void;
  chart: DrawnChart | EligibleChart | PlayerPickPlaceholder;
  vetoedBy?: PlayerId;
  protectedBy?: PlayerId;
  replacedBy?: PlayerId;
  winner?: PlayerId | null;
  replacedWith?: EligibleChart;
  actionsEnabled?: boolean;
}

type Props = SongCardProps & CardContentsProps;

export { Props as SongCardBaseProps };

function useIconCallbacksForChart(chartId: string): IconCallbacks {
  const dispatch = useAppDispatch();
  const drawingId = useDrawing((s) => s.compoundId);

  const handleBanPickPocket = useCallback(
    (
      type: "ban" | "protect" | "pocket",
      player: string,
      pick?: EligibleChart,
    ) => dispatch(createPickBanPocket(drawingId, chartId, type, player, pick)),
    [drawingId, chartId, dispatch],
  );

  return useMemo(
    () => ({
      onVeto: handleBanPickPocket.bind(undefined, "ban"),
      onProtect: handleBanPickPocket.bind(undefined, "protect"),
      onReplace: handleBanPickPocket.bind(undefined, "pocket"),
      onRedraw: () => {
        dispatch(createRedrawChart(drawingId, chartId));
      },
      onReset: () =>
        dispatch(drawingsSlice.actions.resetChart({ drawingId, chartId })),
      onSetWinner: (player) =>
        dispatch(
          drawingsSlice.actions.setWinner({ drawingId, chartId, player }),
        ),
    }),
    [handleBanPickPocket, drawingId, chartId, dispatch],
  );
}

export function SongCardBase(props: Props) {
  const {
    chart,
    vetoedBy,
    protectedBy,
    replacedBy,
    replacedWith,
    winner,
    actionsEnabled,
    CenterContent,
    FooterContent,
    getActions,
  } = props;
  const [wasRandomlySelected, clearRandomSelection] =
    useChartRandomSelected(chart);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (wasRandomlySelected && rootRef.current) {
      rootRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [wasRandomlySelected]);

  const [showingContextMenu, setContextMenuOpen] = useState(false);
  // A draw list can hold hundreds of cards, most of which never get clicked, so
  // the menu and what it leads to are only set up once they're first needed.
  const [menuMounted, setMenuMounted] = useState(false);
  const showMenu = () => {
    setMenuMounted(true);
    setContextMenuOpen(true);
  };
  const hideMenu = () => setContextMenuOpen(false);

  // key of the variant-supplied action whose popover is currently shown, if any
  const [openActionKey, setOpenActionKey] = useState<string | null>(null);

  const [pocketPickPendingForPlayer, setPocketPickPendingForPlayer] =
    useState<PlayerId | null>(null);

  const baseChartIsPlaceholder =
    "type" in chart && chart.type === CHART_PLACEHOLDER;

  const { name, diffAbbr, jacket } = replacedWith || baseChartValues(chart);

  const hasLabel = !!(
    vetoedBy !== undefined ||
    protectedBy !== undefined ||
    replacedBy !== undefined
  );
  const hasWinner = typeof winner === "number";

  let jacketBg = {};
  if (jacket) {
    jacketBg = { backgroundImage: `url("${getJacketUrl(jacket)}")` };
  }

  const iconCallbacks = useIconCallbacksForChart((chart as DrawnChart).id);
  const handleCopy = useCallback(async () => {
    if (!diffAbbr) {
      return;
    }
    await copyTextToClipboard(
      `${name} [${diffAbbr.toUpperCase()}]`,
      "Copied name & difficulty",
    );
  }, [name, diffAbbr]);
  const canCopy = !!name && !!diffAbbr;

  // extra, game-specific info popovers contributed by the active card variant
  const variantActions = getActions?.(replacedWith || chart) ?? [];
  const openAction = variantActions.find((a) => a.key === openActionKey);
  const infoActions = variantActions.length
    ? variantActions.map((a) => ({
        key: a.key,
        labelKey: a.labelKey,
        icon: a.icon,
        // hand off from the action menu to this action's popover on the same card
        onClick: () => {
          setContextMenuOpen(false);
          setOpenActionKey(a.key);
        },
      }))
    : undefined;

  let menuContent: undefined | JSX.Element;
  if (actionsEnabled && !hasWinner) {
    if (replacedWith === undefined && baseChartIsPlaceholder) {
      menuContent = (
        <FillPlaceholderActions
          onFillPlaceholder={setPocketPickPendingForPlayer}
        />
      );
    } else if (!hasLabel) {
      menuContent = (
        <CardActions
          onProtect={iconCallbacks.onProtect}
          onStartPocketPick={setPocketPickPendingForPlayer}
          onVeto={iconCallbacks.onVeto}
          onRedraw={iconCallbacks.onRedraw}
          onSetWinner={iconCallbacks.onSetWinner}
          onCopy={handleCopy}
          infoActions={infoActions}
        />
      );
    } else if (vetoedBy === undefined) {
      menuContent = (
        <CardActions
          onSetWinner={iconCallbacks.onSetWinner}
          onCopy={handleCopy}
          infoActions={infoActions}
        />
      );
    }
  }
  // even without other actions, variant info actions are still worth offering
  if (!menuContent && infoActions) {
    menuContent = (
      <CardActions
        infoActions={infoActions}
        onCopy={canCopy ? handleCopy : undefined}
      />
    );
  }

  const rootClassname = classNames(styles.chart, {
    [styles.vetoed]: vetoedBy !== undefined,
    [styles.protected]: protectedBy !== undefined,
    [styles.replaced]: replacedBy !== undefined && !baseChartIsPlaceholder,
    [styles.picked]: replacedBy !== undefined && baseChartIsPlaceholder,
    [styles.clickable]: !!menuContent || !!props.onClick || canCopy,
    [styles.randomSelected]: wasRandomlySelected,
  });

  const handleCardClick = menuContent ? showMenu : props.onClick || handleCopy;

  const actionLabels = (
    <>
      {vetoedBy !== undefined && (
        <CardLabel
          playerId={vetoedBy}
          type={LabelType.Ban}
          onRemove={iconCallbacks?.onReset}
        />
      )}
      {protectedBy !== undefined && (
        <CardLabel
          playerId={protectedBy}
          type={LabelType.Protect}
          onRemove={iconCallbacks?.onReset}
        />
      )}
      {replacedBy !== undefined && (
        <CardLabel
          playerId={replacedBy}
          type={baseChartIsPlaceholder ? LabelType.FreePick : LabelType.Pocket}
          onRemove={iconCallbacks?.onReset}
        />
      )}
      {winner !== undefined && winner !== null && (
        <CardLabel
          playerId={winner}
          type={LabelType.Winner}
          onRemove={() => iconCallbacks?.onSetWinner(null)}
        />
      )}
    </>
  );

  const footer = (
    <div>
      <FooterContent chart={replacedWith || chart} />
    </div>
  );
  return (
    <div
      ref={rootRef}
      className={rootClassname}
      onClick={
        showingContextMenu || openAction || pocketPickPendingForPlayer !== null
          ? undefined
          : handleCardClick
      }
      style={jacketBg}
    >
      {menuMounted && (
        <Suspense fallback={null}>
          <SongSearch
            isOpen={pocketPickPendingForPlayer !== null}
            onSongSelect={(song, chart) => {
              if (actionsEnabled && chart) {
                iconCallbacks.onReplace(pocketPickPendingForPlayer!, chart);
              }
              setPocketPickPendingForPlayer(null);
            }}
            onCancel={() => setPocketPickPendingForPlayer(null)}
          />
        </Suspense>
      )}
      <div className={styles.cardCenter}>
        {actionLabels}
        <CenterContent chart={replacedWith || chart} />
      </div>

      {menuMounted ? (
        <ActionMenu
          title={name || ""}
          opened={showingContextMenu || !!openAction}
          onChange={(opened) => {
            if (!opened) {
              hideMenu();
              setOpenActionKey(null);
            }
          }}
          position="top"
          withArrow
          dropdown={openAction ? openAction.content : menuContent}
        >
          {footer}
        </ActionMenu>
      ) : (
        footer
      )}
      {wasRandomlySelected && (
        <Popover
          opened
          onDismiss={clearRandomSelection}
          position="bottom"
          withArrow
        >
          <Popover.Target>
            <div className={styles.popoverAnchor} />
          </Popover.Target>
          <Popover.Dropdown
            style={{ padding: "0.5em" }}
            // portaled out of the card, but its clicks still bubble to it
            onClick={(e) => e.stopPropagation()}
          >
            This one!
          </Popover.Dropdown>
        </Popover>
      )}
    </div>
  );
}
