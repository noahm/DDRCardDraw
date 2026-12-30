import { DrawingProvider } from "./drawing-context";
import DrawnSet, { ChartList } from "./drawn-set";
import { useRotatingGradientStyles } from "./hooks/useRotatingGradient";
import { useAppState } from "./state/store";
import { MatchLabels } from "./tournament-mode/drawing-labels";
import styles from "./drawn-set-group.css";
import { useAtom } from "jotai";
import { useEffect, useRef } from "react";
import { revealDrawAtom } from "./state/reveal-draw.atoms";
import { MatchActions } from "./tournament-mode/drawing-actions";
import { CARD_NAV_ATTR } from "./utils/card-nav";

/** scrolls to a draw and flashes its outline when something asks to see it */
function useRevealOnRequest(matchId: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [request, setRequest] = useAtom(revealDrawAtom);
  useEffect(() => {
    if (request?.matchId !== matchId || !ref.current) return;
    const set =
      request.setId && document.getElementById(`drawing:${request.setId}`);
    const target = set || ref.current;
    target.scrollIntoView({ behavior: "smooth" });
    if (request.focus) {
      target
        .querySelector<HTMLElement>(`[${CARD_NAV_ATTR}]`)
        ?.focus({ preventScroll: true });
    }
    target.animate(
      [
        { outline: "3px solid #2d72d2", outlineOffset: "-3px" },
        { outline: "3px solid transparent", outlineOffset: "-3px" },
      ],
      { duration: 2000, easing: "ease-in" },
    );
    setRequest(null);
  }, [request, setRequest, matchId]);
  return ref;
}

export default function DrawnSetGroup({ drawingId }: { drawingId: string }) {
  const ref = useRevealOnRequest(drawingId);
  const gradient = useRotatingGradientStyles();
  const drawing = useAppState((s) => s.drawings.entities[drawingId]);
  if (!drawing) return null;
  return (
    <div ref={ref} style={{ ...gradient }} className={styles.drawnSetGroup}>
      {drawing.subDrawings &&
        Object.values(drawing.subDrawings).map((subDraw, idx) => (
          <DrawingProvider
            key={subDraw.compoundId[1]}
            drawingId={subDraw.compoundId}
          >
            {idx === 0 && <MatchLabels />}
            <DrawnSet />
          </DrawingProvider>
        ))}
      <MatchActions drawingId={drawingId} />
    </div>
  );
}

export function PlainDrawnSetGroup({ drawingId }: { drawingId: string }) {
  const drawing = useAppState((s) => s.drawings.entities[drawingId]);
  if (!drawing) return null;
  return (
    <div>
      {drawing.subDrawings &&
        Object.values(drawing.subDrawings).map((subDraw) => (
          <DrawingProvider
            key={subDraw.compoundId[1]}
            drawingId={subDraw.compoundId}
          >
            <ChartList />
          </DrawingProvider>
        ))}
    </div>
  );
}
