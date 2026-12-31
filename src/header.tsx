import { ActionIcon, Badge, Divider, Menu, Modal, Text } from "@mantine/core";
import {
  IconInfoCircle,
  IconMenu2,
  IconHelp,
  IconActivityHeartbeat,
  IconWorldPlus,
  IconEye,
  IconCalendarEvent,
  IconPlayCardStar,
} from "@tabler/icons-react";
import { useState } from "react";
import { useAtom } from "jotai";
import { About } from "./about";
import { HeaderControls } from "./controls";
import { useAppHomePath } from "./hooks/useAppBasePath";
import { useIntl } from "./hooks/useIntl";
import { LastUpdate } from "./last-update";
import { ThemeToggle, useInObs } from "./theme-toggle";
import { EventModeGated, useAppMode } from "./common-components/app-mode";
import { CreateEventRoomDialog } from "./classic-mode/create-event-room-dialog";
import { SavedEventsDialog } from "./classic-mode/saved-events";
import { useSavedEvents } from "./state/saved-events.atoms";
import { EditorGated } from "./party/access";
import { useIsNarrow } from "./hooks/useMediaQuery";
import { useAppState, useAppStore } from "./state/store";
import { HeaderBar } from "./common-components/header-bar";
import { Link } from "react-router-dom";
import { DiagnosticsDialog } from "./party/diagnostics-dialog";
import { diagnosticsDialogOpen } from "./party/diagnostics.atoms";
import { useCopyConfigsToLocal } from "./classic-mode/use-copy-configs";
import { useLastConfigSelected } from "./state/config.atoms";
import { useRoomName } from "./hooks/useRoomName";
import { focusCardFromHeader } from "./utils/card-nav";

export function Header() {
  const inObs = useInObs();

  if (inObs) return null;

  return (
    <HeaderBar
      style={{
        position: "sticky",
        top: 0,
      }}
      navRegion
      onKeyDown={(e) => {
        // only from the bar's own buttons and links: a text field or select up
        // here keeps its arrow keys, and the dialogs opened from here aren't
        // in the bar even though their events bubble through it
        const target = e.target as HTMLElement;
        if (
          e.key === "ArrowDown" &&
          e.currentTarget.contains(target) &&
          target.matches("button, a[href]") &&
          focusCardFromHeader()
        ) {
          e.preventDefault();
        }
      }}
      left={
        <>
          <HamburgerMenu />
          <Divider orientation="vertical" />
          <HomeLink />
          <EditorGated fallback={<ViewOnlyBadge />}>{null}</EditorGated>
        </>
      }
      right={<HeaderControls />}
    />
  );
}

function ViewOnlyBadge() {
  const { t } = useIntl();
  // the event's name is what gives way when there isn't room for both
  if (useIsNarrow()) {
    return (
      <IconEye
        size={20}
        role="img"
        aria-label={t("access.viewOnly")}
        style={{ flex: "none", opacity: 0.7 }}
      />
    );
  }
  return (
    <Badge
      variant="light"
      color="gray"
      radius="sm"
      size="lg"
      tt="none"
      style={{ flex: "none" }}
      leftSection={<IconEye size={14} />}
    >
      {t("access.viewOnly")}
    </Badge>
  );
}

function EventName() {
  return useAppState((s) => s.event.eventName) || "Event Mode";
}

/** the name of the app or event, which leads back to the draws from anywhere */
function HomeLink() {
  return (
    <Text
      component={Link}
      to={useAppHomePath()}
      fw={600}
      c="inherit"
      td="none"
      // an event's name can be longer than there's room for
      truncate
    >
      <EventModeGated fallback="DDR Tools">
        <EventName />
        <Text span inherit fz="smaller" fs="italic" visibleFrom="xs">
          {" "}
          Beta Preview
        </Text>
      </EventModeGated>
    </Text>
  );
}

export function HamburgerMenu() {
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [savedEventsOpen, setSavedEventsOpen] = useState(false);
  const hasSavedEvents = !!useSavedEvents().length;
  const [aboutOpen, setAboutOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useAtom(diagnosticsDialogOpen);
  const roomName = useRoomName();
  const inLocalSession = useAppMode() === "classic";
  const store = useAppStore();
  const copyToLocal = useCopyConfigsToLocal();
  const hasConfigs = useAppState((s) => !!s.config.ids.length);
  const lastConfigSelected = useLastConfigSelected();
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
          {inLocalSession && (
            <Menu.Item
              leftSection={<IconWorldPlus size={16} />}
              onClick={() => setCreateRoomOpen(true)}
              data-umami-event="create-room-open"
            >
              {t("createRoom.menuItem")}
            </Menu.Item>
          )}
          {!inLocalSession && hasConfigs && (
            <Menu.Item
              leftSection={<IconPlayCardStar size={16} />}
              onClick={() =>
                copyToLocal(store.getState(), { select: lastConfigSelected })
              }
              data-umami-event="try-configs"
            >
              {t("tryConfigs.all")}
            </Menu.Item>
          )}
          {hasSavedEvents && (
            <Menu.Item
              leftSection={<IconCalendarEvent size={16} />}
              onClick={() => setSavedEventsOpen(true)}
            >
              {t("savedEvents.menuItem")}
            </Menu.Item>
          )}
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
