import { ActionIcon, Divider, Menu, Modal, Text } from "@mantine/core";
import {
  IconTrash,
  IconInfoCircle,
  IconMenu2,
  IconHelp,
  IconActivityHeartbeat,
} from "@tabler/icons-react";
import { JSX, useCallback, useState } from "react";
import { useAtom } from "jotai";
import { About } from "./about";
import { HeaderControls } from "./controls";
import { useAppBasePath } from "./hooks/useAppBasePath";
import { useIntl } from "./hooks/useIntl";
import { LastUpdate } from "./last-update";
import { ThemeToggle, useInObs } from "./theme-toggle";
import { useAppDispatch, useAppState } from "./state/store";
import { drawingsSlice } from "./state/drawings.slice";
import { EventModeGated } from "./common-components/app-mode";
import { HeaderBar } from "./common-components/header-bar";
import { Link } from "react-router-dom";
import { DiagnosticsDialog } from "./party/diagnostics-dialog";
import { diagnosticsDialogOpen } from "./party/diagnostics.atoms";
import { useRoomName } from "./hooks/useRoomName";

export function Header({
  heading,
  controls,
}: {
  heading?: JSX.Element;
  controls?: JSX.Element;
}) {
  const inObs = useInObs();

  if (inObs) return null;

  return (
    <HeaderBar
      style={{
        position: "sticky",
        top: 0,
      }}
      left={
        <>
          <HamburgerMenu />
          <Divider orientation="vertical" />
          {heading || <HomeLink />}
        </>
      }
      right={controls || <HeaderControls />}
    />
  );
}

/** the app's name, which leads back to the draws from anywhere */
function HomeLink() {
  return (
    <Text
      component={Link}
      to={useAppBasePath()}
      fw={600}
      c="inherit"
      style={{ whiteSpace: "nowrap" }}
    >
      <EventModeGated fallback="Classic">Event Mode</EventModeGated>
      <Text span inherit fz="smaller" fs="italic" visibleFrom="xs">
        {" "}
        <EventModeGated fallback="Variant Alpha">Alpha Preview</EventModeGated>
      </Text>
    </Text>
  );
}

export function HamburgerMenu() {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useAtom(diagnosticsDialogOpen);
  const roomName = useRoomName();
  const dispatch = useAppDispatch();
  const clearDrawings = useCallback(
    () => dispatch(drawingsSlice.actions.clearDrawings()),
    [dispatch],
  );
  const haveDrawings = useAppState(drawingsSlice.selectors.haveDrawings);
  const { t } = useIntl();

  return (
    <>
      <Modal
        opened={aboutOpen}
        onClose={() => setAboutOpen(false)}
        title={t("credits")}
      >
        <About />
      </Modal>
      <DiagnosticsDialog
        isOpen={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        roomName={roomName}
      />
      <Menu position="bottom-start">
        <Menu.Target>
          <ActionIcon
            variant="default"
            size="lg"
            aria-label="Menu"
            data-umami-event="hamburger-menu-open"
          >
            <IconMenu2 size={20} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconTrash size={16} />}
            onClick={clearDrawings}
            disabled={!haveDrawings}
          >
            {t("clearDrawings")}
          </Menu.Item>
          <EventModeGated>
            <Menu.Item
              leftSection={<IconActivityHeartbeat size={16} />}
              onClick={() => setDiagnosticsOpen(true)}
              data-umami-event="party-diagnostics-open"
            >
              {t("party.diagnostics.menuItem")}
            </Menu.Item>
          </EventModeGated>
          <Menu.Item
            leftSection={<IconInfoCircle size={16} />}
            onClick={() => setAboutOpen(true)}
            data-umami-event="about-open"
          >
            {t("credits")}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconHelp size={16} />}
            component="a"
            target="_blank"
            href="https://github.com/noahm/DDRCardDraw/blob/main/docs/readme.md"
          >
            {t("help")}
          </Menu.Item>
          <ThemeToggle />
          <LastUpdate />
        </Menu.Dropdown>
      </Menu>
    </>
  );
}
