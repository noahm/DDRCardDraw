import { Title } from "@mantine/core";
import { useEffect } from "react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import { ConfigList } from "../controls/config-select";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { useIntl } from "../hooks/useIntl";
import { useLastConfigSelected } from "../state/config.atoms";
import { configSlice } from "../state/config.slice";
import { useAppState } from "../state/store";
import { BackLink } from "./back-link";
import styles from "./settings.css";
import { useSettingsPanes } from "./use-settings-panes";

/**
 * The list of configs, and the selected one beside it where there's room. The
 * selection lives in the path so it's linkable and survives remounts.
 */
export function ConfigsPage() {
  const { t } = useIntl();
  const navigate = useNavigate();
  const panes = useSettingsPanes();
  const { configId } = useParams<"configId">();
  const settingsRoot = `${useAppBasePath()}/settings`;
  const configsRoot = `${settingsRoot}/configs`;
  const besideList = panes === 3;

  const lastSelected = useLastConfigSelected();
  const defaultConfigId = useAppState((s) =>
    lastSelected && configSlice.selectors.selectById(s, lastSelected)
      ? lastSelected
      : configSlice.selectors.selectIds(s)[0],
  );
  // Beside the list there's a pane to fill, so open the config last worked on.
  // Anywhere narrower the list is the whole page, and doing this would make it
  // impossible to get back to.
  useEffect(() => {
    if (besideList && !configId && defaultConfigId) {
      navigate(`${configsRoot}/${defaultConfigId}`, { replace: true });
    }
  }, [besideList, configId, defaultConfigId, configsRoot, navigate]);

  function selectConfig(id: string | null) {
    // beside the list, flipping between configs shouldn't pile up history;
    // otherwise it's a new page that back should return from
    navigate(id ? `${configsRoot}/${id}` : configsRoot, {
      replace: besideList,
      // nor should they pull the list out from under the cursor
      preventScrollReset: besideList,
    });
  }

  const list = (
    <div className={styles.configList}>
      {panes === 1 && (
        <BackLink to={settingsRoot}>{t("controls.drawerTitle")}</BackLink>
      )}
      <Title order={2} my="xs">
        {t("settings.configs")}
      </Title>
      <ConfigList selectedId={configId || null} onChange={selectConfig} />
    </div>
  );

  if (besideList) {
    return (
      <div className={styles.configs}>
        {list}
        <Outlet />
      </div>
    );
  }
  return configId ? <Outlet /> : list;
}
