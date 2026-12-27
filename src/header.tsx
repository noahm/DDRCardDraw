import {
  Alignment,
  Button,
  Dialog,
  Menu,
  MenuItem,
  Navbar,
  Popover,
  Tag,
} from "@blueprintjs/core";
import {
  Trash,
  InfoSign,
  Menu as MenuIcon,
  Help,
  Control,
  Import,
  Pulse,
  GlobeNetwork,
  EyeOpen,
  History,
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
import { EventModeGated, useAppMode } from "./common-components/app-mode";
import { CreateEventRoomDialog } from "./classic-mode/create-event-room-dialog";
import { SavedEventsDialog } from "./classic-mode/saved-events";
import { useSavedEvents } from "./state/saved-events.atoms";
import { useCanEdit } from "./party/access";
import { useNavigate, useHref } from "react-router-dom";
import { DiagnosticsDialog } from "./party/diagnostics-dialog";
import { diagnosticsDialogOpen } from "./party/diagnostics.atoms";
import { LOCAL_ROOM_NAME, useRoomName } from "./hooks/useRoomName";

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
            <EventModeGated fallback="DDR Tools">
              <EventName />{" "}
              <small>
                <em>Alpha Preview</em>
              </small>
              <ViewOnlyTag />
            </EventModeGated>
          </Navbar.Heading>
        )}
      </Navbar.Group>
      <Navbar.Group align={Alignment.RIGHT}>
        {controls || <HeaderControls />}
      </Navbar.Group>
    </Navbar>
  );
}

function ViewOnlyTag() {
  const { t } = useIntl();
  if (useCanEdit()) return null;
  return (
    <Tag
      minimal
      icon={<EyeOpen />}
      style={{ marginLeft: 10, verticalAlign: "middle" }}
    >
      {t("access.viewOnly")}
    </Tag>
  );
}

function EventName() {
  return useAppState((s) => s.event.eventName) || "Event Mode";
}

export function HamburgerMenu() {
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [savedEventsOpen, setSavedEventsOpen] = useState(false);
  const hasSavedEvents = !!useSavedEvents().length;
  const canEdit = useCanEdit();
  const [aboutOpen, setAboutOpen] = useState(false);
  const openCustomDataDialog = useSetAtom(customDataDialogOpen);
  const [diagnosticsOpen, setDiagnosticsOpen] = useAtom(diagnosticsDialogOpen);
  const roomName = useRoomName();
  // a preview also runs in classic mode, but it's of a room that exists already
  const inLocalSession =
    useAppMode() === "classic" && roomName === LOCAL_ROOM_NAME;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const dashHref = useHref("dash", { relative: "route" });
  const clearDrawings = useCallback(
    () => dispatch(drawingsSlice.actions.clearDrawings()),
    [dispatch],
  );
  const haveDrawings = useAppState(drawingsSlice.selectors.haveDrawings);
  const { t } = useIntl();

  const menu = (
    <Menu>
      {inLocalSession && (
        <MenuItem
          icon={<GlobeNetwork />}
          onClick={() => setCreateRoomOpen(true)}
          text={t("createRoom.menuItem")}
          data-umami-event="create-room-open"
        />
      )}
      {hasSavedEvents && (
        <MenuItem
          icon={<History />}
          onClick={() => setSavedEventsOpen(true)}
          text={t("savedEvents.menuItem")}
        />
      )}
      <EventModeGated>
        <MenuItem
          icon={<Control />}
          text="Stream Dashboard"
          href={dashHref}
          onClick={(e) => {
            e.preventDefault();
            navigate("dash");
          }}
        />
      </EventModeGated>
      {canEdit && (
        <MenuItem
          icon={<Trash />}
          onClick={clearDrawings}
          text={t("clearDrawings")}
          disabled={!haveDrawings}
        />
      )}
      <EventModeGated>
        <MenuItem
          icon={<Pulse />}
          onClick={() => setDiagnosticsOpen(true)}
          text={t("party.diagnostics.menuItem")}
          data-umami-event="party-diagnostics-open"
        />
      </EventModeGated>
      {canEdit && (
        <MenuItem
          icon={<Import />}
          onClick={() => openCustomDataDialog(true)}
          text={t("createCustomData")}
        />
      )}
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
      {inLocalSession && (
        <CreateEventRoomDialog
          isOpen={createRoomOpen}
          onClose={() => setCreateRoomOpen(false)}
        />
      )}
      <SavedEventsDialog
        isOpen={savedEventsOpen}
        onClose={() => setSavedEventsOpen(false)}
      />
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
