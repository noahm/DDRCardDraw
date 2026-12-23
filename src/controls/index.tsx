import { Button, Tooltip } from "@mantine/core";
import { IconStack2, IconSettings } from "@tabler/icons-react";
import { useState } from "react";
import { FormattedMessage } from "react-intl";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { useAppState } from "../state/store";
import { DrawDialog } from "./draw-dialog";

import { ConfigSelect } from "./config-select";
import { Link, useNavigate } from "react-router-dom";
import { useSetAtom } from "jotai";
import { FormModal } from "../common-components/form-modal";
import { revealDrawAtom } from "../state/reveal-draw.atoms";
export { ConfigSelect };

export function HeaderControls() {
  const [lastDrawFailed, setLastDrawFailed] = useState(false);
  const [matchPickerOpen, setMatchPickerOpen] = useState(false);
  const basePath = useAppBasePath();
  const navigate = useNavigate();
  const revealDraw = useSetAtom(revealDrawAtom);
  const hasAnyConfig = useAppState((s) => !!s.config.ids.length);

  function handleDrawAttempt(matchId: string | undefined) {
    setLastDrawFailed(!matchId);
    if (!matchId) return;
    // draws can be made from any page, but the result only shows on this one
    if (window.location.pathname !== basePath) {
      navigate(basePath);
    }
    revealDraw({ matchId });
  }

  return (
    <>
      <FormModal
        opened={matchPickerOpen}
        title="New Draw"
        onClose={() => setMatchPickerOpen(false)}
      >
        <DrawDialog
          onClose={() => setMatchPickerOpen(false)}
          onDrawAttempt={handleDrawAttempt}
        />
      </FormModal>
      {/* joined as one control, the way the app has always shown them. The
          group only styles buttons that are its direct children, hence the
          settings link rendering as a Button itself */}
      <Button.Group>
        <Tooltip
          label={
            lastDrawFailed ? (
              <FormattedMessage id="controls.invalid" />
            ) : (
              "Create a config before drawing"
            )
          }
          color={lastDrawFailed ? "red" : undefined}
          opened={lastDrawFailed || undefined}
          disabled={!lastDrawFailed && hasAnyConfig}
          position="bottom-end"
        >
          <Button
            onClick={() => setMatchPickerOpen(true)}
            leftSection={<IconStack2 size={18} />}
            disabled={!hasAnyConfig}
          >
            <FormattedMessage id="draw" />
          </Button>
        </Tooltip>
        <Button
          component={Link}
          to={`${basePath}/settings`}
          data-umami-event="settings-open"
          variant="default"
          aria-label="Settings"
          // square, to match the button height
          w="var(--button-height)"
          px={0}
        >
          <IconSettings size={18} />
        </Button>
      </Button.Group>
    </>
  );
}
