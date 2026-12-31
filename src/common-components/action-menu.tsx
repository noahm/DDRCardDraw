import { Drawer, Menu, NavLink, Text, type MenuProps } from "@mantine/core";
import { IconArrowLeft, IconChevronRight } from "@tabler/icons-react";
import classNames from "classnames";
import {
  cloneElement,
  createContext,
  JSX,
  type KeyboardEvent,
  ReactNode,
  useContext,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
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
const sheetContext = createContext<{
  close: () => void;
  focusFirstItem?: boolean;
} | null>(null);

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

/**
 * Holding down the key that opened a menu, or chose one of its actions,
 * shouldn't go on to choose whatever gets focus next.
 */
function ignoreHeldKey(e: KeyboardEvent) {
  if (e.repeat && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    e.stopPropagation();
  }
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
            {/* the dropdown has a capture handler of its own that would win */}
            <div className={styles.boundary} onKeyDownCapture={ignoreHeldKey}>
              {props.dropdown}
            </div>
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
        <div className={styles.boundary} onClick={(e) => e.stopPropagation()}>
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
            <div
              className={styles.sheetContent}
              onKeyDownCapture={ignoreHeldKey}
            >
              <sheetContext.Provider
                value={{ close, focusFirstItem: props.focusFirstItem }}
              >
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
  const sheet = useContext(sheetContext);
  return (
    <>
      {heading &&
        (sheet ? (
          <Text size="sm" c="dimmed" px="sm">
            {heading}
          </Text>
        ) : (
          <Menu.Label>{heading}</Menu.Label>
        ))}
      {sheet ? (
        <SheetRows actions={actions} {...sheet} />
      ) : (
        <MenuItems actions={actions} />
      )}
    </>
  );
}

/** Mantine only opens a submenu on the right arrow, so these stand in for it */
function openSubMenuOnEnter(e: KeyboardEvent<HTMLButtonElement>) {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  e.currentTarget.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
  );
}

function MenuItems({ actions }: { actions: MenuAction[] }) {
  return actions.map((action) => [
    action.divided && <Menu.Divider key={`${action.key}-divider`} />,
    action.children ? (
      <Menu.Sub key={action.key}>
        <Menu.Sub.Target>
          <Menu.Sub.Item
            leftSection={action.icon}
            disabled={action.disabled}
            onKeyDown={openSubMenuOnEnter}
          >
            {action.label}
          </Menu.Sub.Item>
        </Menu.Sub.Target>
        <Menu.Sub.Dropdown>
          <MenuItems actions={action.children} />
        </Menu.Sub.Dropdown>
      </Menu.Sub>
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

function SheetRows(props: {
  actions: MenuAction[];
  close: () => void;
  focusFirstItem?: boolean;
}) {
  const [parentKey, setParentKey] = useState<string | null>(null);
  const parent = props.actions.find((a) => a.key === parentKey);
  const rows = parent?.children || props.actions;

  // changing levels takes the row that was chosen, and focus with it
  const firstRow = useRef<HTMLButtonElement>(null);
  function changeLevel(key: string | null) {
    flushSync(() => setParentKey(key));
    firstRow.current?.focus();
  }

  return (
    <>
      {parent && (
        <NavLink
          component="button"
          className={styles.row}
          leftSection={<IconArrowLeft size={18} />}
          label={<strong>{parent.label}</strong>}
          onClick={() => changeLevel(null)}
        />
      )}
      {rows.map((action, idx) => (
        <NavLink
          key={action.key}
          ref={idx === 0 ? firstRow : undefined}
          data-autofocus={
            (props.focusFirstItem && idx === 0 && !parent) || undefined
          }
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
              changeLevel(action.key);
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
