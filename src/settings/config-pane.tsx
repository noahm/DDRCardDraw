import { Checkbox, Input, Tabs, TextInput, Title } from "@mantine/core";
import { ErrorBoundary } from "react-error-boundary";
import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useNavigation,
  useParams,
} from "react-router-dom";
import ControlsDrawer from "../controls/controls-drawer";
import { useEligibleCharts } from "../eligible-charts/use-eligible-charts";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { useBufferedEdit } from "../hooks/useBufferedEdit";
import { useIntl } from "../hooks/useIntl";
import {
  configSlice,
  ConfigState,
  isConfigHidden,
} from "../state/config.slice";
import {
  ConfigContextProvider,
  useConfigId,
  useConfigState,
} from "../state/hooks";
import { useAppDispatch, useAppState } from "../state/store";
import { changeGameKeyForConfig } from "../state/thunks";
import { useCanEdit } from "../party/access";
import { ErrorFallback } from "../utils/error-fallback";
import { GameDataSelect } from "../version-select";
import { BackLink } from "./back-link";
import styles from "./settings.css";
import { useSettingsPanes } from "./use-settings-panes";

/** one config: its settings, and the charts those settings leave to draw from */
export function ConfigPane() {
  const { t } = useIntl();
  const { configId } = useParams<"configId">();
  const configExists = useAppState(
    (s) => !!configId && !!configSlice.selectors.selectById(s, configId),
  );
  const configsRoot = `${useAppBasePath()}/settings/configs`;
  const besideList = useSettingsPanes() === 3;
  const backLink = !besideList && (
    <BackLink to={configsRoot}>{t("settings.configs")}</BackLink>
  );

  if (!configId || !configExists) {
    return (
      <div className={styles.configPane}>
        {backLink}
        <p>{t("settings.configMissing")}</p>
      </div>
    );
  }
  return (
    <div className={styles.configPane}>
      <ConfigContextProvider value={configId}>
        {backLink}
        <ConfigTitle />
        <ConfigTabs root={`${configsRoot}/${configId}`} />
        <ErrorBoundary fallback={<ErrorFallback />} resetKeys={[configId]}>
          <Outlet />
        </ErrorBoundary>
      </ConfigContextProvider>
    </div>
  );
}

function ConfigTitle() {
  const name = useConfigState((c) => c.name);
  return (
    <Title order={2} my="xs" className={styles.configTitle}>
      {name}
    </Title>
  );
}

/**
 * Stays on screen while the settings scroll, so the count of charts left to
 * draw from can be watched as they change.
 */
function ConfigTabs({ root }: { root: string }) {
  const { t } = useIntl();
  const navigate = useNavigate();
  const location = useLocation();
  // the first visit to a tab waits on its code; mark it as picked meanwhile
  const pending = useNavigation().location;
  const { pathname } = pending?.pathname.startsWith(root) ? pending : location;
  const eligible = useEligibleCharts();
  const canEdit = useCanEdit();
  return (
    <Tabs
      className={styles.configTabs}
      value={pathname.endsWith("/charts") ? "charts" : "settings"}
      onChange={(tab) =>
        navigate(tab === "charts" ? `${root}/charts` : root, { replace: true })
      }
    >
      <Tabs.List>
        {canEdit && (
          <Tabs.Tab value="settings">{t("controls.drawerTitle")}</Tabs.Tab>
        )}
        <Tabs.Tab value="charts">
          {eligible
            ? t("settings.eligibleChartsCount", {
                count: eligible.charts.length,
              })
            : t("settings.eligibleCharts")}
        </Tabs.Tab>
      </Tabs.List>
    </Tabs>
  );
}

export function ConfigForm() {
  const configId = useConfigId();
  if (!useCanEdit()) return <Navigate to="charts" replace />;
  return (
    <div className={styles.configForm}>
      <ConfigCoreFields />
      <ControlsDrawer configId={configId} />
    </div>
  );
}

function ConfigNameInput({
  name,
  onCommit,
}: {
  name: string;
  onCommit: (name: string) => void;
}) {
  const { edit, setEdit, flush } = useBufferedEdit(onCommit);
  return (
    <TextInput
      label="Name"
      mb="sm"
      value={edit ?? name}
      onChange={(e) => {
        const next = e.currentTarget.value;
        setEdit(() => next);
      }}
      onBlur={flush}
    />
  );
}

function ConfigCoreFields() {
  const configId = useConfigId();
  const name = useConfigState((c) => c.name);
  const gameKey = useConfigState((c) => c.gameKey);
  const hidden = useConfigState(isConfigHidden);
  const dispatch = useAppDispatch();
  const updateConfig = (changes: Partial<ConfigState>) => {
    dispatch(configSlice.actions.updateOne({ id: configId, changes }));
  };
  return (
    <>
      <ConfigNameInput
        key={configId}
        name={name || ""}
        onCommit={(name) => updateConfig({ name })}
      />
      <Checkbox
        label="Hide in config selector when creating draws"
        mb="sm"
        checked={hidden}
        onChange={(e) =>
          updateConfig({
            visibility: e.currentTarget.checked ? "hide" : "show",
          })
        }
      />
      <Input.Wrapper label="Game Data" mb="sm">
        <GameDataSelect
          fill
          value={gameKey || undefined}
          onGameSelect={(newGame) =>
            dispatch(changeGameKeyForConfig(configId, newGame))
          }
        />
      </Input.Wrapper>
    </>
  );
}
