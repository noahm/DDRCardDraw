import {
  Button,
  ButtonGroup,
  Dialog,
  Intent,
  Position,
  Tooltip,
} from "@blueprintjs/core";
import { NewLayers, Cog } from "@blueprintjs/icons";
import { useState } from "react";
import { FormattedMessage } from "react-intl";
import { useAppState } from "../state/store";
import { DrawDialog } from "./draw-dialog";

import { ConfigSelect } from "./config-select";
import { Link, useNavigate } from "react-router-dom";
import { useAppMode } from "../common-components/app-mode";
import { useAppDispatch } from "../state/store";
import { configSlice } from "../state/config.slice";
import {
  useLastConfigSelected,
  useSetLastConfigSelected,
} from "../state/config.atoms";
import { createDraw } from "../state/thunks";
import { ShareEventButton } from "../tournament-mode/share-event-dialog";
import { EditorGated } from "../party/access";
import { newPlayer } from "../models/Drawing";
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
  const navigate = useNavigate();
  const [lastDrawFailed, setLastDrawFailed] = useState(false);
  const visibleIds = useAppState(configSlice.selectors.selectVisibleIds);
  const lastSelected = useLastConfigSelected();
  const setLastSelected = useSetLastConfigSelected();
  const configId =
    lastSelected && visibleIds.includes(lastSelected)
      ? lastSelected
      : visibleIds[0];

  async function handleDraw() {
    const result = await dispatch(
      createDraw(
        {
          meta: {
            type: "simple",
            title: "",
            players: [newPlayer("P1"), newPlayer("P2")],
          },
        },
        configId,
      ),
    );
    setLastDrawFailed(result !== "ok");
    // the new cards are on the main view, which might not be the one showing
    if (result === "ok") navigate("/");
  }

  return (
    <>
      <div style={{ maxWidth: "40vw", overflow: "hidden", marginRight: 10 }}>
        <ConfigSelect
          onlyVisible
          selectedId={configId ?? null}
          onChange={setLastSelected}
        />
      </div>
      <ButtonGroup>
        <Tooltip
          isOpen={lastDrawFailed}
          content={<FormattedMessage id="controls.invalid" />}
          intent={Intent.DANGER}
          usePortal={false}
          position={Position.BOTTOM_RIGHT}
        >
          <Button
            onClick={handleDraw}
            icon={<NewLayers />}
            intent={Intent.PRIMARY}
            disabled={!configId}
          >
            <FormattedMessage id="draw" />
          </Button>
        </Tooltip>
        <Link to="config" data-umami-event="settings-open">
          <Button icon={<Cog />} />
        </Link>
      </ButtonGroup>
    </>
  );
}

function EventHeaderControls() {
  return (
    <>
      <EditorGated>
        <DrawAndConfigButtons />
      </EditorGated>
      <ShareEventButton />
    </>
  );
}

function DrawAndConfigButtons() {
  const [lastDrawFailed, setLastDrawFailed] = useState(false);
  const [matchPickerOpen, setMatchPickerOpen] = useState(false);
  const hasAnyConfig = useAppState((s) => !!s.config.ids.length);

  return (
    <>
      <Dialog
        isOpen={matchPickerOpen}
        title="New Draw"
        onClose={() => setMatchPickerOpen(false)}
      >
        <DrawDialog
          onClose={() => setMatchPickerOpen(false)}
          onDrawAttempt={(success) => setLastDrawFailed(!success)}
        />
      </Dialog>
      <ButtonGroup>
        <Tooltip
          isOpen={lastDrawFailed}
          content={<FormattedMessage id="controls.invalid" />}
          intent={Intent.DANGER}
          usePortal={false}
          position={Position.BOTTOM_RIGHT}
        >
          <Tooltip
            content="Create a config before drawing"
            disabled={hasAnyConfig}
          >
            <Button
              onClick={() => setMatchPickerOpen(true)}
              icon={<NewLayers />}
              intent={Intent.PRIMARY}
              disabled={!hasAnyConfig}
            >
              <FormattedMessage id="draw" />
            </Button>
          </Tooltip>
        </Tooltip>
        <Link to="config" data-umami-event="settings-open">
          <Button icon={<Cog />} />
        </Link>
      </ButtonGroup>
    </>
  );
}
