import { Button, NavLink, Title } from "@mantine/core";
import { IconPlayCardStar } from "@tabler/icons-react";
import { useEffect } from "react";
import { Link, Outlet, useNavigate, useParams } from "react-router-dom";
import { ConfigList } from "../controls/config-select";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { useIntl } from "../hooks/useIntl";
import { useCanEdit } from "../party/access";
import { useLastConfigSelected } from "../state/config.atoms";
import { configSlice } from "../state/config.slice";
import { useAppState, useAppStore } from "../state/store";
import { useCopyConfigsToLocal } from "../classic-mode/use-copy-configs";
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
  const canEdit = useCanEdit();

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
      {canEdit ? (
        <ConfigList selectedId={configId || null} onChange={selectConfig} />
      ) : (
        <ConfigLinks selectedId={configId} root={configsRoot} />
      )}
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

/** the list for observers, who can only look at what each config would draw */
function ConfigLinks(props: { selectedId: string | undefined; root: string }) {
  const { t } = useIntl();
  const store = useAppStore();
  const copyToLocal = useCopyConfigsToLocal();
  const configs = useAppState(configSlice.selectors.selectAll);
  return (
    <nav>
      <Title order={2} my="xs">
        {t("settings.configs")}
      </Title>
      {!!configs.length && (
        <>
          <p className={styles.hint}>{t("tryConfigs.hint")}</p>
          <Button
            mb="sm"
            leftSection={<IconPlayCardStar size={16} />}
            onClick={() =>
              copyToLocal(store.getState(), { select: props.selectedId })
            }
          >
            {t("tryConfigs.all")}
          </Button>
        </>
      )}
      {configs.map((config) => (
        <NavLink
          key={config.id}
          component={Link}
          to={`${props.root}/${config.id}/charts`}
          active={config.id === props.selectedId}
          label={config.name}
          className={styles.sectionLink}
        />
      ))}
    </nav>
  );
}
