import { Button, Tooltip } from "@mantine/core";
import { IconStack2, IconSettings } from "@tabler/icons-react";
import { type Ref, useRef, useState } from "react";
import { useHotkeys } from "@mantine/hooks";
import { FormattedMessage } from "react-intl";
import { useAppMode } from "../common-components/app-mode";
import { useAppBasePath, useAppHomePath } from "../hooks/useAppBasePath";
import { useCanEdit } from "../party/access";
import { ShareEventButton } from "../tournament-mode/share-event-dialog";
import { newPlayer } from "../models/Drawing";
import {
  useLastConfigSelected,
  useSetLastConfigSelected,
} from "../state/config.atoms";
import { configSlice } from "../state/config.slice";
import { useAppDispatch, useAppState } from "../state/store";
import { createDraw } from "../state/thunks";
import { DrawDialog } from "./draw-dialog";

import { ConfigSelect } from "./config-select";
import { Link, useNavigate } from "react-router-dom";
import { useSetAtom } from "jotai";
import { FormModal } from "../common-components/form-modal";
import { revealDrawAtom } from "../state/reveal-draw.atoms";
import { NAV_HOME_ATTR } from "../utils/card-nav";
export { ConfigSelect };

export function HeaderControls() {
  return useAppMode() === "classic" ? (
    <LocalHeaderControls />
  ) : (
    <EventHeaderControls />
  );
}

/** on your own there's no match to describe first, so Draw just draws */
function LocalHeaderControls() {
  const dispatch = useAppDispatch();
  const result = useDrawResult();
  const visibleIds = useAppState(configSlice.selectors.selectVisibleIds);
  const lastSelected = useLastConfigSelected();
  const setLastSelected = useSetLastConfigSelected();
  const drawing = useRef(false);
  const configId =
    lastSelected && visibleIds.includes(lastSelected)
      ? lastSelected
      : visibleIds[0];

  async function handleDraw() {
    // a second press while the first is still working would draw twice
    if (drawing.current) return;
    drawing.current = true;
    try {
      const players = [newPlayer("P1"), newPlayer("P2")];
      result.onDrawAttempt(
        await dispatch(
          createDraw(
            { meta: { type: "simple", title: "", players } },
            configId,
          ),
        ),
      );
    } finally {
      drawing.current = false;
    }
  }

  return (
    <>
      <div style={{ maxWidth: "35vw" }}>
        <ConfigSelect
          onlyVisible
          aria-label="Config"
          selectedId={configId ?? null}
          onChange={setLastSelected}
        />
      </div>
      <DrawButtons
        buttonRef={result.drawButtonRef}
        failed={result.lastDrawFailed}
        canDraw={!!configId}
        onDraw={handleDraw}
      />
    </>
  );
}

function EventHeaderControls() {
  return (
    <>
      {useCanEdit() ? (
        <EventDrawControls />
      ) : (
        // stands in for the draw button as the way up here from the cards
        <SettingsButton {...{ [NAV_HOME_ATTR]: "" }} />
      )}
      <ShareEventButton />
    </>
  );
}

function EventDrawControls() {
  const { drawButtonRef, lastDrawFailed, onDrawAttempt } = useDrawResult();
  const [matchPickerOpen, setMatchPickerOpen] = useState(false);
  const hasAnyConfig = useAppState((s) => !!s.config.ids.length);

  return (
    <>
      <FormModal
        opened={matchPickerOpen}
        title="New Draw"
        // focus goes to the new draw's first card instead, once it shows up
        returnFocus={false}
        onClose={() => {
          setMatchPickerOpen(false);
          drawButtonRef.current?.focus();
        }}
      >
        <DrawDialog
          isOpen={matchPickerOpen}
          onClose={() => setMatchPickerOpen(false)}
          onDrawAttempt={onDrawAttempt}
        />
      </FormModal>
      <DrawButtons
        buttonRef={drawButtonRef}
        failed={lastDrawFailed}
        canDraw={hasAnyConfig}
        onDraw={() => setMatchPickerOpen(true)}
      />
    </>
  );
}

/** what happens once a draw is made, or fails to be */
function useDrawResult() {
  const [lastDrawFailed, setLastDrawFailed] = useState(false);
  const homePath = useAppHomePath();
  const navigate = useNavigate();
  const revealDraw = useSetAtom(revealDrawAtom);
  const drawButtonRef = useRef<HTMLButtonElement>(null);

  function onDrawAttempt(matchId: string | undefined) {
    setLastDrawFailed(!matchId);
    if (!matchId) {
      drawButtonRef.current?.focus();
      return;
    }
    // draws can be made from any page, but the result only shows on this one
    if (window.location.pathname !== homePath) {
      navigate(homePath);
    }
    revealDraw({ matchId, focus: true });
  }

  return { drawButtonRef, lastDrawFailed, onDrawAttempt };
}

function DrawButtons({
  buttonRef,
  failed,
  canDraw,
  onDraw,
}: {
  buttonRef: Ref<HTMLButtonElement>;
  /** whether the last draw came to nothing */
  failed: boolean;
  canDraw: boolean;
  onDraw: () => void;
}) {
  useHotkeys([
    [
      "n",
      (e) => {
        // not over another dialog, or from inside a card's menu, and only once
        // however long it's held
        const target = e.target as HTMLElement | null;
        if (
          !canDraw ||
          e.repeat ||
          target?.closest("[role=dialog], [role=menu]")
        ) {
          return;
        }
        onDraw();
      },
    ],
  ]);

  return (
    <>
      {/* joined as one control, the way the app has always shown them. The
          group only styles buttons that are its direct children, hence the
          settings link rendering as a Button itself */}
      <Button.Group>
        <Tooltip
          label={
            failed ? (
              <FormattedMessage id="controls.invalid" />
            ) : (
              "Create a config before drawing"
            )
          }
          color={failed ? "red" : undefined}
          opened={failed || undefined}
          disabled={!failed && canDraw}
          position="bottom-end"
        >
          <Button
            ref={buttonRef}
            onClick={onDraw}
            title="New draw (N)"
            {...{ [NAV_HOME_ATTR]: "" }}
            leftSection={<IconStack2 size={18} />}
            disabled={!canDraw}
          >
            <FormattedMessage id="draw" />
          </Button>
        </Tooltip>
        <SettingsButton />
      </Button.Group>
    </>
  );
}

/** any other props go to the button itself */
function SettingsButton(props: Record<string, string>) {
  const basePath = useAppBasePath();
  return (
    <Button
      component={Link}
      to={`${basePath}/settings`}
      data-umami-event="settings-open"
      variant="default"
      aria-label="Settings"
      // square, to match the button height
      w="var(--button-height)"
      px={0}
      {...props}
    >
      <IconSettings size={18} />
    </Button>
  );
}
