import { useIntl } from "../hooks/useIntl";
import {
  IconArrowsSplit,
  IconBan,
  IconLock,
  IconCrown,
  IconUser,
  IconRefresh,
  IconClipboard,
  IconScribble,
} from "@tabler/icons-react";
import { useDrawing } from "../drawing-context";
import { JSX } from "react";
import { useGetMetaString } from "../game-data-utils";
import { MenuActions, type MenuAction } from "../common-components/action-menu";

/** A game-specific info action contributed by a card variant. */
export interface MenuInfoAction {
  key: string;
  /** a bare game-data i18n key, resolved against the active game's strings */
  labelKey: string;
  icon?: JSX.Element;
  onClick: () => void;
}

interface Props {
  onStartPocketPick?: (p: string) => void;
  onVeto?: (p: string) => void;
  onProtect?: (p: string) => void;
  onRedraw?: () => void;
  onSetWinner?: (p: string | null) => void;
  onCopy?: () => void;
  infoActions?: MenuInfoAction[];
}

/** rendered inside an ActionMenu */
export function CardActions(props: Props) {
  const { t } = useIntl();
  const getMetaString = useGetMetaString();
  // a card outside of any draw has no players, nor any action that needs one
  const players = useDrawing((d) => d.meta?.players);

  const actions: MenuAction[] = [];
  function addPlayerAction(
    key: string,
    labelKey: string,
    icon: JSX.Element,
    onClick: undefined | ((playerId: string) => void),
  ) {
    if (!onClick) return;
    actions.push({
      key,
      label: t(labelKey),
      icon,
      children: (players || []).map((player) => ({
        key: player.id,
        label: player.name,
        icon: <IconUser size={16} />,
        onClick: () => onClick(player.id),
      })),
    });
  }

  addPlayerAction(
    "protect",
    "songAction.lock",
    <IconLock size={16} />,
    props.onProtect,
  );
  addPlayerAction(
    "pocketPick",
    "songAction.pocketPick",
    <IconArrowsSplit size={16} />,
    props.onStartPocketPick,
  );
  addPlayerAction(
    "veto",
    "songAction.ban",
    <IconBan size={16} />,
    props.onVeto,
  );
  addPlayerAction(
    "winner",
    "songAction.winner",
    <IconCrown size={16} />,
    props.onSetWinner,
  );
  if (props.onCopy) {
    actions.push({
      key: "copy",
      label: t("songAction.copy"),
      icon: <IconClipboard size={16} />,
      onClick: props.onCopy,
    });
  }
  for (const info of props.infoActions || []) {
    actions.push({
      key: `info-${info.key}`,
      label: getMetaString(info.labelKey),
      icon: info.icon,
      onClick: info.onClick,
      // stays up so it can swap to the action's content in place
      keepOpen: true,
    });
  }
  if (props.onRedraw) {
    actions.push({
      key: "redraw",
      label: t("songAction.redraw"),
      icon: <IconRefresh size={16} />,
      onClick: props.onRedraw,
      divided: true,
    });
  }

  return <MenuActions actions={actions} />;
}

/** rendered inside an ActionMenu */
export function FillPlaceholderActions(props: {
  onFillPlaceholder(p: string): void;
}) {
  const players = useDrawing((d) => d.meta.players);
  return (
    <MenuActions
      actions={players.map((player) => ({
        key: player.id,
        label: `Pick as ${player.name}`,
        icon: <IconScribble size={16} />,
        onClick: () => props.onFillPlaceholder(player.id),
      }))}
    />
  );
}
