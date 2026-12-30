import { Drawer, Menu, NavLink, Text, type MenuProps } from "@mantine/core";
import { IconArrowLeft, IconChevronRight } from "@tabler/icons-react";
import classNames from "classnames";
import {
  cloneElement,
  createContext,
  JSX,
  ReactNode,
  useContext,
  useRef,
  useState,
} from "react";
import { useIsNarrow } from "../hooks/useMediaQuery";
import styles from "./action-menu.css";

export interface MenuAction {
  key: string;
  label: string;
  icon?: ReactNode;
  color?: string;
  disabled?: boolean;
  onClick?: () => void;
  /** choices this action needs made first, shown as a submenu */
  children?: MenuAction[];
  /** leave the menu up afterward, for an action that swaps its content */
  keepOpen?: boolean;
  /** set apart from the actions before it */
  divided?: boolean;
}

/** how rows inside a sheet close it; null when showing as a regular menu */
const sheetContext = createContext<(() => void) | null>(null);

interface Props {
  /** heads the sheet on phones, where the target may be out of sight */
  title: string;
  /** usually `MenuActions`, mounted only while the menu is open */
  dropdown: ReactNode;
  /** the element that opens the menu */
  children: JSX.Element;
  /** leave out to have the menu open itself when the target is clicked */
  opened?: boolean;
  onChange?: (opened: boolean) => void;
  position?: MenuProps["position"];
  withArrow?: boolean;
  /** start with the first action focused, for a menu opened by keyboard */
  focusFirstItem?: boolean;
}

/** marks an open menu's element, in either form */
export const ACTION_MENU_ATTR = "data-action-menu";

/**
 * A menu anchored to its target where there's room, and a sheet across the
 * bottom of the screen on phones, where a submenu has no space to open into.
 */
export function ActionMenu(props: Props) {
  const isNarrow = useIsNarrow();
  const [selfOpened, setSelfOpened] = useState(false);
  const controlled = props.opened !== undefined;
  const opened = props.opened ?? selfOpened;
  // most menus are never opened, and a page can hold hundreds of them
  const [sheetMounted, setSheetMounted] = useState(false);
  if (opened && !sheetMounted) {
    setSheetMounted(true);
  }

  function handleChange(next: boolean) {
    setSelfOpened(next);
    props.onChange?.(next);
  }

  if (!isNarrow) {
    return (
      <Menu
        opened={opened}
        onChange={handleChange}
        position={props.position}
        withArrow={props.withArrow}
        withInitialFocusPlaceholder={!props.focusFirstItem}
      >
        <Menu.Target>{props.children}</Menu.Target>
        {props.dropdown && (
          <Menu.Dropdown {...{ [ACTION_MENU_ATTR]: "" }}>
            {props.dropdown}
          </Menu.Dropdown>
        )}
      </Menu>
    );
  }

  const close = () => handleChange(false);
  return (
    <>
      {controlled
        ? props.children
        : cloneElement(props.children, {
            onClick: () => handleChange(true),
            "aria-haspopup": "menu",
            "aria-expanded": opened,
          })}
      {sheetMounted && (
        <div
          className={styles.portalBoundary}
          onClick={(e) => e.stopPropagation()}
        >
          <Drawer
            {...{ [ACTION_MENU_ATTR]: "" }}
            opened={opened && !!props.dropdown}
            onClose={close}
            position="bottom"
            size="auto"
            title={props.title}
            classNames={{ inner: styles.sheetInner, content: styles.sheet }}
            // an action may open a dialog, whose own focus this would steal
            returnFocus={false}
          >
            <div className={styles.sheetContent}>
              <sheetContext.Provider value={close}>
                {props.dropdown}
              </sheetContext.Provider>
            </div>
          </Drawer>
        </div>
      )}
    </>
  );
}

/** the actions of an `ActionMenu`, in whichever form it's taking */
export function MenuActions(props: {
  actions: MenuAction[];
  /** a line above the actions, for what applies to all of them */
  heading?: string;
}) {
  const { actions, heading } = props;
  const closeSheet = useContext(sheetContext);
  return (
    <>
      {heading &&
        (closeSheet ? (
          <Text size="sm" c="dimmed" px="sm">
            {heading}
          </Text>
        ) : (
          <Menu.Label>{heading}</Menu.Label>
        ))}
      {closeSheet ? (
        <SheetRows actions={actions} close={closeSheet} />
      ) : (
        <MenuItems actions={actions} />
      )}
    </>
  );
}

function MenuItems({ actions }: { actions: MenuAction[] }) {
  return actions.map((action) => [
    action.divided && <Menu.Divider key={`${action.key}-divider`} />,
    action.children ? (
      <SubMenu key={action.key} action={action} />
    ) : (
      <Menu.Item
        key={action.key}
        leftSection={action.icon}
        color={action.color}
        disabled={action.disabled}
        closeMenuOnClick={!action.keepOpen}
        onClick={action.onClick}
      >
        {action.label}
      </Menu.Item>
    ),
  ]);
}

/** an item with a submenu, filling in where Mantine's falls short on keyboards */
function SubMenu({ action }: { action: MenuAction }) {
  const itemRef = useRef<HTMLButtonElement>(null);
  return (
    <Menu.Sub>
      <Menu.Sub.Target>
        <Menu.Sub.Item
          ref={itemRef}
          leftSection={action.icon}
          disabled={action.disabled}
          onKeyDown={(e) => {
            // only the right arrow opens a submenu by itself, so have these
            // stand in for it
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            e.currentTarget.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "ArrowRight",
                bubbles: true,
              }),
            );
          }}
        >
          {action.label}
        </Menu.Sub.Item>
      </Menu.Sub.Target>
      <Menu.Sub.Dropdown
        onKeyDown={(e) => {
          // this closes the submenu, but Mantine 9.5 looks for the item to
          // return focus to by the wrong id and loses it instead
          if (e.key === "ArrowLeft") itemRef.current?.focus();
        }}
      >
        <MenuItems actions={action.children!} />
      </Menu.Sub.Dropdown>
    </Menu.Sub>
  );
}

function SheetRows(props: { actions: MenuAction[]; close: () => void }) {
  const [parentKey, setParentKey] = useState<string | null>(null);
  const parent = props.actions.find((a) => a.key === parentKey);
  const rows = parent?.children || props.actions;

  return (
    <>
      {parent && (
        <NavLink
          component="button"
          className={styles.row}
          leftSection={<IconArrowLeft size={18} />}
          label={<strong>{parent.label}</strong>}
          onClick={() => setParentKey(null)}
        />
      )}
      {rows.map((action) => (
        <NavLink
          key={action.key}
          component="button"
          className={classNames(styles.row, {
            [styles.divided]: action.divided,
          })}
          leftSection={action.icon}
          rightSection={action.children && <IconChevronRight size={16} />}
          label={action.label}
          c={action.color}
          disabled={action.disabled}
          onClick={() => {
            if (action.children) {
              setParentKey(action.key);
              return;
            }
            if (!action.keepOpen) props.close();
            action.onClick?.();
          }}
        />
      ))}
    </>
  );
}
