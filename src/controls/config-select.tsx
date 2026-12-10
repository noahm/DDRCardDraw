import {
  Button,
  ButtonGroup,
  Card,
  Checkbox,
  Dialog,
  DialogBody,
  DialogFooter,
  HTMLSelect,
  Menu,
  MenuItem,
  Popover,
  Tag,
} from "@blueprintjs/core";
import {
  ThAdd,
  Duplicate,
  FloppyDisk,
  Import,
  Trash,
  More,
  DocumentShare,
  EyeOff,
  EyeOpen,
} from "@blueprintjs/icons";
import { useState } from "react";
import { IItemProps, List } from "react-movable";
import { DragHandle } from "../common-components/drag-handle";
import { useIntl } from "../hooks/useIntl";
import { useAppDispatch, useAppState, useAppStore } from "../state/store";
import styles from "./config-select.css";
import { createNewConfig } from "../state/thunks";
import { useRoomName } from "../hooks/useRoomName";
import { useSetLastConfigSelected } from "../state/config.atoms";
import { configSlice, isConfigHidden } from "../state/config.slice";
import { loadConfigs, saveConfig, saveConfigs } from "../config-persistence";
import { copyTextToClipboard } from "../utils/share";
import { useGameDataForKey } from "../state/game-data.atoms";
import { toaster } from "../toaster";

/**
 * Stands in for a config id in the `config/:configId` route while the event's
 * global settings are showing. They aren't a config, but they are a pane of
 * this page like any other, and putting them in the path keeps them linkable
 * and lets them survive a remount the same way a config selection does.
 *
 * Nothing in the config store answers to it: a config id is a 10-character
 * nanoid, and readers check for this before they look a config up regardless.
 */
export const GLOBAL_SETTINGS_ID = "global";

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
}) {
  const configIds = useAppState((s) =>
    props.onlyVisible
      ? configSlice.selectors.selectVisibleIds(s)
      : configSlice.selectors.selectIds(s),
  );
  const isEmpty = !configIds.length;

  return (
    <HTMLSelect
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
    </HTMLSelect>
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

export function ConfigList(props: {
  selectedId: string | null;
  onChange(nextId: string | null): void;
}) {
  const configIds = useAppState((s) => s.config.ids);
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const roomName = useRoomName();
  const setLastConfigSelected = useSetLastConfigSelected();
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
        toaster.show({
          message: importToastMessage(configs.length, updated),
          icon: "import",
          intent: "success",
        });
      }
    });
  }
  return (
    <div className={styles.listContainer} ref={setListEl}>
      <GlobalSettingsEntry
        selected={props.selectedId === GLOBAL_SETTINGS_ID}
        // deliberately not routed through `changeConfig`: these aren't a
        // config, so remembering them as the last one selected would mean
        // coming back to this page never returns you to the config you were
        // actually working on
        onSelect={() => props.onChange(GLOBAL_SETTINGS_ID)}
      />
      {!isEmpty && (
        <Button
          variant="minimal"
          icon={<FloppyDisk />}
          text="Export configs…"
          onClick={() => setExportOpen(true)}
        />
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
      <Card compact style={{ opacity: 0.6 }}>
        <h2>Create config…</h2>
        <ButtonGroup fill>
          <Button
            icon={<Import />}
            text="From JSON"
            title="Import one or more configs from a file"
            onClick={importConfigs}
          />
          <Button
            icon={<ThAdd />}
            text="From scratch"
            onClick={() =>
              dispatch(createNewConfig(roomName)).then((c) =>
                changeConfig(c.id),
              )
            }
          />
        </ButtonGroup>
      </Card>
      <BatchExportDialog
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

function BatchExportDialog(props: { isOpen: boolean; onClose: () => void }) {
  return (
    <Dialog
      isOpen={props.isOpen}
      title="Export configs"
      onClose={props.onClose}
    >
      {props.isOpen && <BatchExportForm onClose={props.onClose} />}
    </Dialog>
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
      <DialogBody>
        <Checkbox
          checked={allSelected}
          indeterminate={!allSelected && selectedIds.size > 0}
          onChange={toggleAll}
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
      </DialogBody>
      <DialogFooter
        actions={
          <Button
            intent="primary"
            icon={<FloppyDisk />}
            disabled={!selectedIds.size}
            onClick={handleExport}
          >
            Export {selectedIds.size}
          </Button>
        }
      />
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
      label={`${config.name} (${gameName}, ${config.lowerBound}-${config.upperBound})`}
    />
  );
}

/** the one entry in this list that selects something other than a config */
function GlobalSettingsEntry(props: {
  selected: boolean;
  onSelect(this: void): void;
}) {
  const { t } = useIntl();
  return (
    <Card
      interactive
      compact
      selected={props.selected}
      className={styles.globalEntry}
      onClick={(e) => e.defaultPrevented || props.onSelect()}
    >
      <h2>{t("controls.eventSettings")}</h2>
      <p>{t("controls.eventSettingsSummary")}</p>
    </Card>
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
      interactive
      onClick={(e) => e.defaultPrevented || props.selectConfig(props.configId)}
      selected={props.selected}
      compact
      className={styles.configEntry}
    >
      <DragHandle isDragged={isDragged} />
      <div className={styles.configEntryBody}>
        {props.selected && (
          <ConfigActionsMenu
            onShareLink={() => {
              const url = new URL(document.location.href);
              url.pathname = `/preview/${roomName}`;
              url.search = "?configId=" + props.configId;
              void copyTextToClipboard(
                url.href,
                "Preview URL copied to clipboard",
              );
            }}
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
              props.selectConfig(props.nextConfigId);
              dispatch(configSlice.actions.removeOne(config.id));
            }}
          />
        )}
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
          <Tag
            minimal
            icon={<EyeOff />}
            className={styles.hiddenTag}
            title="Not offered when creating draws"
          >
            Hidden
          </Tag>
        )}
      </div>
    </Card>
  );
}

function ConfigActionsMenu(props: {
  onExport(this: void): void;
  onShareLink(this: void): void;
  /** whether the config is left out when creating a draw */
  hidden: boolean;
  onToggleVisibility(this: void): void;
  onDuplicate(): void;
  onDelete(): void;
}) {
  const menu = (
    <Menu>
      <MenuItem
        icon={<FloppyDisk />}
        text="Export to JSON"
        onClick={props.onExport}
      />
      <MenuItem
        icon={<DocumentShare />}
        text="Share preview link"
        onClick={props.onShareLink}
      />
      <MenuItem
        icon={props.hidden ? <EyeOpen /> : <EyeOff />}
        text={props.hidden ? "Show" : "Hide"}
        title={
          props.hidden
            ? "Offer this config when creating draws"
            : "Leave this config out when creating draws"
        }
        onClick={(e) => {
          e.preventDefault();
          props.onToggleVisibility();
        }}
      />
      <MenuItem
        icon={<Duplicate />}
        text="Duplicate"
        onClick={(e) => {
          e.preventDefault();
          props.onDuplicate();
        }}
      />
      <MenuItem
        icon={<Trash />}
        text="Delete"
        intent="danger"
        onClick={(e) => {
          e.preventDefault();
          props.onDelete();
        }}
      />
    </Menu>
  );
  return (
    <Popover className={styles.actionButtons} content={menu}>
      <Button icon={<More />} />
    </Popover>
  );
}
