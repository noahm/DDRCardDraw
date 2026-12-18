import {
  Alignment,
  Button,
  Dialog,
  Menu,
  MenuItem,
  Navbar,
  Popover,
} from "@blueprintjs/core";
import {
  Trash,
  InfoSign,
  Menu as MenuIcon,
  Help,
  Control,
  Import,
  Pulse,
  Layers,
} from "@blueprintjs/icons";
import { JSX, useCallback, useState } from "react";
import { useAtom, useSetAtom } from "jotai";
import { About } from "./about";
import { customDataDialogOpen } from "./state/game-data.atoms";
import { HeaderControls } from "./controls";
import { useIntl } from "./hooks/useIntl";
import { LastUpdate } from "./last-update";
import { ThemeToggle, useInObs } from "./theme-toggle";
import { useAppDispatch, useAppState } from "./state/store";
import { drawingsSlice } from "./state/drawings.slice";
import { EventModeGated } from "./common-components/app-mode";
import { useNavigate, useHref } from "react-router-dom";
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
    <Navbar
      style={{
        position: "sticky",
        top: 0,
      }}
    >
      <Navbar.Group align={Alignment.LEFT}>
        <HamburgerMenu />
        <Navbar.Divider />
        {heading || (
          <Navbar.Heading>
            Event Mode{" "}
            <small>
              <em>
                <EventModeGated fallback="Classic Variant Alpha">
                  Alpha Preview
                </EventModeGated>
              </em>
            </small>
          </Navbar.Heading>
        )}
      </Navbar.Group>
      <Navbar.Group align={Alignment.RIGHT}>
        {controls || <HeaderControls />}
      </Navbar.Group>
    </Navbar>
  );
}

export function HamburgerMenu() {
  const [aboutOpen, setAboutOpen] = useState(false);
  const openCustomDataDialog = useSetAtom(customDataDialogOpen);
  const [diagnosticsOpen, setDiagnosticsOpen] = useAtom(diagnosticsDialogOpen);
  const roomName = useRoomName();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const dashHref = useHref("dash", { relative: "route" });
  const drawingsPath = `/e/${roomName}`;
  const drawingsHref = useHref(drawingsPath);
  const clearDrawings = useCallback(
    () => dispatch(drawingsSlice.actions.clearDrawings()),
    [dispatch],
  );
  const haveDrawings = useAppState(drawingsSlice.selectors.haveDrawings);
  const { t } = useIntl();

  const menu = (
    <Menu>
      <EventModeGated>
        <MenuItem
          icon={<Layers />}
          text="Drawings"
          href={drawingsHref}
          onClick={(e) => {
            e.preventDefault();
            navigate(drawingsPath);
          }}
        />
      </EventModeGated>
      <MenuItem
        icon={<Control />}
        text="Stream Dashboard"
        href={dashHref}
        onClick={(e) => {
          e.preventDefault();
          navigate("dash");
        }}
      />
      <MenuItem
        icon={<Trash />}
        onClick={clearDrawings}
        text={t("clearDrawings")}
        disabled={!haveDrawings}
      />
      <EventModeGated>
        <MenuItem
          icon={<Pulse />}
          onClick={() => setDiagnosticsOpen(true)}
          text={t("party.diagnostics.menuItem")}
          data-umami-event="party-diagnostics-open"
        />
      </EventModeGated>
      <MenuItem
        icon={<Import />}
        onClick={() => openCustomDataDialog(true)}
        text={t("createCustomData")}
      />
      <MenuItem
        icon={<InfoSign />}
        onClick={() => setAboutOpen(true)}
        text={t("credits")}
        data-umami-event="about-open"
      />
      <MenuItem
        icon={<Help />}
        target="_blank"
        href="https://github.com/noahm/DDRCardDraw/blob/main/docs/readme.md"
        text={t("help")}
      />
      <ThemeToggle />
      <LastUpdate />
    </Menu>
  );
  return (
    <>
      <Dialog isOpen={aboutOpen} onClose={() => setAboutOpen(false)}>
        <About />
      </Dialog>
      <DiagnosticsDialog
        isOpen={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        roomName={roomName}
      />
      <Popover content={menu} placement="bottom-start">
        <Button icon={<MenuIcon />} data-umami-event="hamburger-menu-open" />
      </Popover>
    </>
  );
}
