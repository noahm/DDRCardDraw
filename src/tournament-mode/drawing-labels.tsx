import { useCallback, useMemo, Fragment } from "react";
import { useDrawing } from "../drawing-context";
import styles from "./drawing-labels.css";
import { IconCaretLeft, IconCaretRight } from "@tabler/icons-react";
import { useEventSettings } from "../state/hooks";
import { useAppDispatch, useAppState } from "../state/store";
import { drawingsSlice } from "../state/drawings.slice";
import { useCanEdit } from "../party/access";
import { playerDisplayName } from "../models/Drawing";
import { playerScores } from "../models/gauntlet-standings";

export function MatchLabels() {
  const showLabels = useEventSettings((s) => s.showPlayerAndRoundLabels);
  const eventScheme = useEventSettings((s) => s.gauntletPayout);
  // the labels head the whole match rather than the sub-draw they render
  // inside, and a gauntlet's points are earned across all of its sub-draws
  const matchId = useDrawing((d) => d.id);
  const drawing = useAppState((s) => s.drawings.entities[matchId]);
  const scores = useMemo(
    () => playerScores(drawing, eventScheme),
    [drawing, eventScheme],
  );
  if (!showLabels) {
    // the match's actions sit here, and would otherwise land on the first set's
    return <div className={styles.actionsRow} />;
  }
  const meta = drawing.meta;

  return (
    <div className={styles.headers}>
      <div className={styles.title}>{meta.title}</div>
      <div className={styles.players}>
        {meta.players.map((player, idx) => {
          const score = scores?.get(player.id);
          const ret = (
            <span key={idx}>
              {playerDisplayName(player, idx)}
              {score === undefined ? null : <> ({score})</>}
            </span>
          );
          if (meta.players.length === 2 && idx === 0) {
            return (
              <Fragment key={idx}>
                {ret}
                <Versus />
              </Fragment>
            );
          }
          return ret;
        })}
      </div>
    </div>
  );
}

function Versus() {
  const canEdit = useCanEdit();
  const dispatch = useAppDispatch();
  const parentId = useDrawing((s) => s.id);
  const ipp = useCallback(
    () => dispatch(drawingsSlice.actions.incrementPriorityPlayer(parentId)),
    [dispatch, parentId],
  );
  const priorityPlayer = useDrawing((s) => s.priorityPlayer);
  const players = useDrawing((s) => s.meta.players);
  return (
    <div
      className={styles.versus}
      onClick={canEdit ? ipp : undefined}
      style={canEdit ? undefined : { cursor: "default" }}
    >
      <IconCaretLeft
        size={16}
        style={{
          visibility: priorityPlayer === players[0]?.id ? "visible" : "hidden",
          verticalAlign: "middle",
        }}
      />
      {" vs "}
      <IconCaretRight
        size={16}
        style={{
          visibility: priorityPlayer === players[1]?.id ? "visible" : "hidden",
          verticalAlign: "middle",
        }}
      />
    </div>
  );
}
