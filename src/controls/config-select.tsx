import {
  ActionIcon,
  Button,
  Card,
  Checkbox,
  Group,
  Menu,
  Modal,
  NativeSelect,
  Badge,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  IconPlus,
  IconCopy,
  IconDeviceFloppy,
  IconFileImport,
  IconTrash,
  IconDots,
  IconPlayCardStar,
  IconEye,
  IconEyeOff,
} from "@tabler/icons-react";
import { useState } from "react";
import { IItemProps, List } from "react-movable";
import {
  ActionMenu,
  MenuActions,
  type MenuAction,
} from "../common-components/action-menu";
import { DragHandle } from "../common-components/drag-handle";
import { useIntl } from "../hooks/useIntl";
import { useAppDispatch, useAppState, useAppStore } from "../state/store";
import styles from "./config-select.css";
import { createNewConfig } from "../state/thunks";
import { useRoomName } from "../hooks/useRoomName";
import { useSetLastConfigSelected } from "../state/config.atoms";
import { configSlice, isConfigHidden } from "../state/config.slice";
import { loadConfigs, saveConfig, saveConfigs } from "../config-persistence";
import { useCopyConfigsToLocal } from "../classic-mode/use-copy-configs";
import { useAppMode } from "../common-components/app-mode";
import { useGameDataForKey } from "../state/game-data.atoms";
import { notify } from "../notify";

function getEmptyItemLabel(empty: boolean, onlyVisible: boolean) {
  if (!empty) return "select a config";
  return onlyVisible ? "no configs shown" : "no configs created";
}

function pluralizeConfigs(count: number) {
  return `${count} config${count === 1 ? "" : "s"}`;
}

/**
 * @param total configs in the imported file
 * @param updated how many of them replaced an existing config
 **/
function importToastMessage(total: number, updated: number) {
  if (updated === total) {
    return `Updated ${pluralizeConfigs(updated)}`;
  }
  if (updated > 0) {
    return `Imported ${pluralizeConfigs(total)} (updated ${updated} existing)`;
  }
  return `Imported ${pluralizeConfigs(total)}`;
}

export function ConfigSelect(props: {
  selectedId: string | null;
  onChange(nextId: string): void;
  /** leave out the configs set to "hide" */
  onlyVisible?: boolean;
  /** names it where there's no visible label */
  "aria-label"?: string;
}) {
  const configIds = useAppState((s) =>
    props.onlyVisible
      ? configSlice.selectors.selectVisibleIds(s)
      : configSlice.selectors.selectIds(s),
  );
  const isEmpty = !configIds.length;

  return (
    <NativeSelect
      aria-label={props["aria-label"]}
      disabled={isEmpty}
      value={props.selectedId || ""}
      onChange={(e) => props.onChange(e.currentTarget.value)}
    >
      <option disabled value="">
        {getEmptyItemLabel(isEmpty, !!props.onlyVisible)}
      </option>
      {configIds.map((configId) => (
        <ConfigSelectEntry key={configId} configId={configId} />
      ))}
    </NativeSelect>
  );
}

function ConfigSelectEntry(props: { configId: string }) {
  const config = useAppState((s) =>
    configSlice.selectors.selectById(s, props.configId),
  );
  const gameData = useGameDataForKey(config.gameKey);
  const gameName = (gameData?.i18n.en.name as string) || config.gameKey;
  return (
    <option value={config.id}>
      {config.name} ({gameName}, {config.lowerBound}-{config.upperBound})
    </option>
  );
}

/** the configs, under a heading that holds everything there is to do with them */
export function ConfigList(props: {
  selectedId: string | null;
  onChange(nextId: string | null): void;
}) {
  const configIds = useAppState((s) => s.config.ids);
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const roomName = useRoomName();
  const setLastConfigSelected = useSetLastConfigSelected();
  const { t } = useIntl();
  const [exportOpen, setExportOpen] = useState(false);
  // where the card being dragged is drawn: inside this list rather than at the
  // end of <body>, so the list's styles still apply to it mid-drag
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null);

  const isEmpty = !configIds.length;

  function changeConfig(key: string | null) {
    props.onChange(key);
    setLastConfigSelected(key || undefined);
  }
  function nextConfigId(idx: number) {
    const nextIdx = idx < configIds.length - 1 ? idx + 1 : idx - 1;
    return nextIdx > -1 ? configIds[nextIdx] : null;
  }
  function importConfigs() {
    void loadConfigs().then((configs) => {
      const existingIds = configSlice.selectors.selectIds(store.getState());
      const updated = configs.filter((c) => existingIds.includes(c.id)).length;
      dispatch(configSlice.actions.setMany(configs));
      const last = configs[configs.length - 1];
      if (last) {
        changeConfig(last.id);
      }
      if (configs.length > 1 || updated) {
        notify.show({
          message: importToastMessage(configs.length, updated),
          icon: <IconFileImport />,
          intent: "success",
        });
      }
    });
  }
  function addConfig() {
    void dispatch(createNewConfig(roomName)).then((c) => changeConfig(c.id));
  }

  const importAction: MenuAction = {
    key: "import",
    label: t("configList.import"),
    icon: <IconFileImport size={16} />,
    onClick: importConfigs,
  };

  return (
    <div className={styles.listContainer} ref={setListEl}>
      <Group gap="xs" wrap="nowrap" my="xs">
        <Title order={2} flex={1}>
          {t("settings.configs")}
        </Title>
        {/* with nothing in the list, these are offered in its place instead */}
        {!isEmpty && (
          <>
            <Button leftSection={<IconPlus size={16} />} onClick={addConfig}>
              {t("configList.new")}
            </Button>
            <ActionMenu
              title={t("settings.configs")}
              position="bottom-end"
              dropdown={
                <MenuActions
                  actions={[
                    importAction,
                    {
                      key: "export",
                      label: t("configList.export"),
                      icon: <IconDeviceFloppy size={16} />,
                      onClick: () => setExportOpen(true),
                    },
                  ]}
                />
              }
            >
              <ActionIcon
                variant="default"
                size="input-sm"
                aria-label={t("configList.more")}
              >
                <IconDots size={16} />
              </ActionIcon>
            </ActionMenu>
          </>
        )}
      </Group>
      {isEmpty && (
        <Stack align="center" gap="xs" py="lg">
          <Text fw={600}>{t("configList.emptyTitle")}</Text>
          <Text c="dimmed" ta="center" maw="22em">
            {t("configList.emptyHint")}
          </Text>
          <Group gap="xs" justify="center" mt="xs">
            <Button leftSection={<IconPlus size={16} />} onClick={addConfig}>
              {t("configList.newConfig")}
            </Button>
            <Button
              variant="default"
              leftSection={importAction.icon}
              onClick={importAction.onClick}
            >
              {importAction.label}
            </Button>
          </Group>
        </Stack>
      )}
      <List
        lockVertically
        container={listEl}
        values={configIds}
        onChange={({ oldIndex, newIndex }) =>
          dispatch(
            configSlice.actions.moveOne({
              id: configIds[oldIndex],
              toIndex: newIndex,
            }),
          )
        }
        renderList={({ children, props: listProps }) => (
          <div {...listProps} className={styles.configs}>
            {children}
          </div>
        )}
        renderItem={({ value: cid, props: itemProps, index, isDragged }) => {
          const { key: _key, ...rest } = itemProps;
          return (
            <ConfigListEntry
              key={cid}
              {...rest}
              configId={cid}
              selectConfig={changeConfig}
              nextConfigId={nextConfigId(index!)}
              selected={props.selectedId === cid}
              isDragged={isDragged}
            />
          );
        }}
      />
      <BatchExportDialog
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

function BatchExportDialog(props: { isOpen: boolean; onClose: () => void }) {
  return (
    <Modal opened={props.isOpen} title="Export configs" onClose={props.onClose}>
      {props.isOpen && <BatchExportForm onClose={props.onClose} />}
    </Modal>
  );
}

function BatchExportForm(props: { onClose: () => void }) {
  const configIds = useAppState((s) => s.config.ids);
  const store = useAppStore();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(configIds as string[]),
  );

  function toggle(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const allSelected = selectedIds.size === configIds.length;
  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(configIds as string[]));
  }

  function handleExport() {
    const configs = configSlice.selectors
      .selectAll(store.getState())
      .filter((c) => selectedIds.has(c.id));
    void saveConfigs(configs);
    props.onClose();
  }

  return (
    <>
      <Checkbox
        checked={allSelected}
        indeterminate={!allSelected && selectedIds.size > 0}
        onChange={toggleAll}
        my={4}
        label="Select all"
      />
      {(configIds as string[]).map((cid) => (
        <BatchExportRow
          key={cid}
          configId={cid}
          checked={selectedIds.has(cid)}
          onToggle={toggle}
        />
      ))}
      <Group justify="flex-end" mt="md">
        <Button
          leftSection={<IconDeviceFloppy size={16} />}
          disabled={!selectedIds.size}
          onClick={handleExport}
        >
          Export {selectedIds.size}
        </Button>
      </Group>
    </>
  );
}

function BatchExportRow(props: {
  configId: string;
  checked: boolean;
  onToggle(id: string): void;
}) {
  const config = useAppState((s) =>
    configSlice.selectors.selectById(s, props.configId),
  );
  const gameData = useGameDataForKey(config.gameKey);
  const gameName = (gameData?.i18n.en.name as string) || config.gameKey;
  return (
    <Checkbox
      checked={props.checked}
      onChange={() => props.onToggle(props.configId)}
      my={4}
      label={`${config.name} (${gameName}, ${config.lowerBound}-${config.upperBound})`}
    />
  );
}

function ConfigListEntry(
  props: Omit<IItemProps, "key"> & {
    configId: string;
    selected: boolean;
    /** config to select when deleting this one */
    nextConfigId: string | null;
    selectConfig(this: void, configId: string | null): void;
    /** true for the copy of the card that follows the pointer mid-drag */
    isDragged: boolean;
  },
) {
  // everything else is react-movable's, for the card itself
  const {
    configId: _configId,
    selected: _selected,
    nextConfigId: _nextConfigId,
    selectConfig: _selectConfig,
    isDragged,
    ...itemProps
  } = props;
  const roomName = useRoomName();
  const dispatch = useAppDispatch();
  const config = useAppState((s) =>
    configSlice.selectors.selectById(s, props.configId),
  );
  const store = useAppStore();
  const isEvent = useAppMode() === "event";
  const copyToLocal = useCopyConfigsToLocal();
  const gameData = useGameDataForKey(config.gameKey);
  const multiDraws = config.multiDraws?.configs.length
    ? `${config.multiDraws.configs.length} ${config.multiDraws.merge ? "draws" : "sets"}`
    : null;
  return (
    <Card
      {...itemProps}
      onKeyDown={(e) => {
        // The actions menu is portaled out of the card, but React still
        // bubbles its key presses up to here. react-movable assumes any key
        // press it sees came from inside the card, and crashes looking for
        // the card above a menu item that isn't in it; keyboard reordering
        // only ever starts from the card itself anyway.
        if (e.currentTarget.contains(e.target as Node)) {
          itemProps.onKeyDown?.(e);
        }
      }}
      withBorder
      padding="sm"
      onClick={(e) => e.defaultPrevented || props.selectConfig(props.configId)}
      className={styles.configEntry}
      style={{
        ...itemProps.style,
        // Card is a column by default; the drag handle sits beside the body
        flexDirection: "row",
        cursor: "pointer",
        borderColor: props.selected
          ? "var(--mantine-primary-color-filled)"
          : undefined,
      }}
    >
      <DragHandle isDragged={isDragged} />
      <div className={styles.configEntryBody}>
        {/* the menu is portaled, but its clicks still bubble here through React,
            where they'd read as selecting the card */}
        <div onClick={(e) => e.stopPropagation()}>
          <ConfigActionsMenu
            onTry={
              isEvent
                ? () => copyToLocal(store.getState(), { only: props.configId })
                : undefined
            }
            onExport={() => {
              void saveConfig(
                dispatch((_, gs) =>
                  configSlice.selectors.selectById(gs(), props.configId),
                ),
              );
            }}
            hidden={isConfigHidden(config)}
            onToggleVisibility={() => {
              dispatch(
                configSlice.actions.updateOne({
                  id: config.id,
                  changes: {
                    visibility: isConfigHidden(config) ? "show" : "hide",
                  },
                }),
              );
            }}
            onDuplicate={() => {
              void dispatch(createNewConfig(roomName, props.configId)).then(
                (c) => props.selectConfig(c.id),
              );
            }}
            onDelete={() => {
              if (!confirm(`Are you sure you want to delete "${config.name}"?`))
                return;
              if (props.selected) props.selectConfig(props.nextConfigId);
              dispatch(configSlice.actions.removeOne(config.id));
            }}
          />
        </div>
        <h2>{config.name}</h2>
        <p>
          {(gameData?.i18n.en.name as string) || config.gameKey}, draw{" "}
          {config.chartCount}, {gameData?.meta.usesDrawGroups ? "tier" : "lvl"}{" "}
          {config.lowerBound}
          &ndash;{config.upperBound}
          <br />
          {multiDraws && ` (+${multiDraws})`}
        </p>
        {isConfigHidden(config) && (
          <Badge
            variant="light"
            color="gray"
            tt="none"
            leftSection={<IconEyeOff size={12} />}
            className={styles.hiddenTag}
            title="Not offered when creating draws"
          >
            Hidden
          </Badge>
        )}
      </div>
    </Card>
  );
}

function ConfigActionsMenu(props: {
  onExport(this: void): void;
  /** left out where the config is already on this device */
  onTry?: (this: void) => void;
  /** whether the config is left out when creating a draw */
  hidden: boolean;
  onToggleVisibility(this: void): void;
  onDuplicate(): void;
  onDelete(): void;
}) {
  const { t } = useIntl();
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <ActionIcon
          variant="default"
          className={styles.actionButtons}
          onClick={(e) => e.preventDefault()}
          aria-label="Config actions"
        >
          <IconDots size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          leftSection={<IconDeviceFloppy size={16} />}
          onClick={props.onExport}
        >
          Export to JSON
        </Menu.Item>
        {props.onTry && (
          <Menu.Item
            leftSection={<IconPlayCardStar size={16} />}
            onClick={props.onTry}
          >
            {t("tryConfigs.one")}
          </Menu.Item>
        )}
        <Menu.Item
          leftSection={
            props.hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />
          }
          title={
            props.hidden
              ? "Offer this config when creating draws"
              : "Leave this config out when creating draws"
          }
          onClick={(e) => {
            e.preventDefault();
            props.onToggleVisibility();
          }}
        >
          {props.hidden ? "Show" : "Hide"}
        </Menu.Item>
        <Menu.Item
          leftSection={<IconCopy size={16} />}
          onClick={(e) => {
            e.preventDefault();
            props.onDuplicate();
          }}
        >
          Duplicate
        </Menu.Item>
        <Menu.Item
          color="red"
          leftSection={<IconTrash size={16} />}
          onClick={(e) => {
            e.preventDefault();
            props.onDelete();
          }}
        >
          Delete
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
