import {
  ActionIcon,
  Card,
  Drawer,
  Group,
  Menu,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import classNames from "classnames";
import { atom, useAtom, useSetAtom } from "jotai";
import styles from "./main-view.css";
import { useIntl } from "../hooks/useIntl";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { revealDrawAtom } from "../state/reveal-draw.atoms";
import { useAppDispatch, useAppState } from "../state/store";
import React, { ReactNode, useCallback, useState } from "react";
import { CabInfo, eventSlice } from "../state/event.slice";
import {
  IconPlus,
  IconCaretLeft,
  IconCaretRight,
  IconX,
  IconVideo,
  IconDots,
  IconCircleMinus,
} from "@tabler/icons-react";
import { detectedLanguage } from "../utils";
import { drawingsSlice } from "../state/drawings.slice";
import { playerDisplayName } from "../models/Drawing";
import { useHref, useNavigate } from "react-router-dom";
import { EditorGated, useCanEdit } from "../party/access";
import { routableCabDashboardPath } from "./copy-obs-source";
import { useInObs } from "../theme-toggle";

/** whether the cabs are showing on a phone, where they open over the draws */
export const cabDrawerOpenAtom = atom(false);

export function CabManagement() {
  const isNarrow = useIsNarrow();
  // the button that opens the drawer is in the toolbar, which OBS docks lack
  const inObs = useInObs();
  return isNarrow && !inObs ? <CabDrawer /> : <CabPanel />;
}

function CabDrawer() {
  const { t } = useIntl();
  const [opened, setOpened] = useAtom(cabDrawerOpenAtom);
  return (
    <Drawer
      opened={opened}
      onClose={() => setOpened(false)}
      title={t("nav.cabs")}
      size="85%"
    >
      <EditorGated>
        <AddCabControl />
      </EditorGated>
      <CabList />
    </Drawer>
  );
}

function CabList() {
  const cabs = useAppState(eventSlice.selectors.allCabs);
  return (
    <div>
      {cabs.map((cab) => (
        <CabSummary key={cab.id} cab={cab} />
      ))}
    </div>
  );
}

function CabPanel() {
  const [isCollapsed, setCollapsed] = useState(true);

  if (isCollapsed) {
    return (
      <div className={classNames(styles.cabPanel, styles.collapsed)}>
        <Tooltip label="Show cabs">
          <ActionIcon
            variant="subtle"
            color="gray"
            onClick={() => setCollapsed(false)}
            aria-label="Show cabs"
          >
            <IconCaretRight size={18} />
          </ActionIcon>
        </Tooltip>
      </div>
    );
  }

  const hideButton = (
    <Tooltip label="Hide cabs">
      <ActionIcon
        variant="subtle"
        color="gray"
        size={36}
        onClick={() => setCollapsed(true)}
        aria-label="Hide cabs"
      >
        <IconCaretLeft size={18} />
      </ActionIcon>
    </Tooltip>
  );

  return (
    <div className={styles.cabPanel}>
      <div>
        <EditorGated fallback={hideButton}>
          <AddCabControl>{hideButton}</AddCabControl>
        </EditorGated>
      </div>
      <CabList />
    </div>
  );
}

function AddCabControl(props: { children?: ReactNode }) {
  const [name, setName] = useState("");
  const dispatch = useAppDispatch();
  const addCab = useCallback(() => {
    dispatch(eventSlice.actions.addCab(name));
    setName("");
  }, [dispatch, name]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        addCab();
      }}
    >
      <Group gap={4} wrap="nowrap">
        <TextInput
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Cab name"
        />
        <ActionIcon
          variant="default"
          size={36}
          onClick={addCab}
          aria-label="Add cab"
        >
          <IconPlus size={16} />
        </ActionIcon>
        {props.children}
      </Group>
    </form>
  );
}

function CabSummary({ cab }: { cab: CabInfo }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const dashPath = routableCabDashboardPath(cab.id);
  const dashHref = useHref(dashPath, { relative: "route" });
  const removeCab = useCallback(
    () => dispatch(eventSlice.actions.removeCab(cab.id)),
    [dispatch, cab.id],
  );

  return (
    <div id={cab.id}>
      <h1>
        {cab.name}{" "}
        <Menu>
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label="Cab actions">
              <IconDots size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<IconVideo size={16} />}
              rightSection={
                <Text size="xs" c="dimmed">
                  dashboard
                </Text>
              }
              component="a"
              href={dashHref}
              onClick={(e) => {
                e.preventDefault();
                navigate(dashPath);
              }}
            >
              OBS Sources
            </Menu.Item>
            {canEdit && (
              <Menu.Item
                leftSection={<IconCircleMinus size={16} />}
                onClick={removeCab}
              >
                Remove Cab
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>{" "}
      </h1>
      <CurrentMatch cab={cab} />
    </div>
  );
}

const listFormatter = new Intl.ListFormat(detectedLanguage, {
  style: "short",
  type: "unit",
});

function CurrentMatch(props: { cab: CabInfo }) {
  const dispatch = useAppDispatch();
  const removeCab = useCallback(
    () => dispatch(eventSlice.actions.clearCabAssignment(props.cab.id)),
    [dispatch, props.cab.id],
  );
  const drawing = useAppState((s) => {
    if (!props.cab.activeMatch) return null;
    if (typeof props.cab.activeMatch === "string") {
      return s.drawings.entities[props.cab.activeMatch];
    }
    return drawingsSlice.selectors.selectMergedByCompoundId(
      s,
      props.cab.activeMatch,
    );
  });

  const revealDraw = useSetAtom(revealDrawAtom);
  const closeDrawer = useSetAtom(cabDrawerOpenAtom);

  function showDrawing() {
    const { activeMatch } = props.cab;
    if (!activeMatch) return;
    closeDrawer(false);
    revealDraw(
      typeof activeMatch === "string"
        ? { matchId: activeMatch }
        : { matchId: activeMatch[0], setId: activeMatch[1] },
    );
  }

  if (!drawing) {
    return <p>No match</p>;
  }
  const filledPlayers = drawing.meta.players.map(playerDisplayName);
  const assignmentType =
    typeof props.cab.activeMatch === "string" ? "match" : "set";
  return (
    <Card
      withBorder
      shadow="md"
      padding="sm"
      style={{ position: "relative", cursor: "pointer" }}
      onClick={showDrawing}
    >
      <EditorGated>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          style={{ position: "absolute", right: "0.5em", top: "0.5em" }}
          onClick={(e) => {
            e.stopPropagation();
            removeCab();
          }}
          aria-label="Clear assignment"
        >
          <IconX size={14} />
        </ActionIcon>
      </EditorGated>
      <h3>
        {drawing.meta.title} ({assignmentType})
      </h3>
      <p>{listFormatter.format(filledPlayers)}</p>
    </Card>
  );
}
