import { ActionIcon, NavLink, Title } from "@mantine/core";
import {
  IconAdjustments,
  IconBroadcast,
  IconCards,
  IconChevronRight,
  IconCopy,
  IconDeviceDesktop,
  IconPlugConnected,
} from "@tabler/icons-react";
import { JSX, useLayoutEffect } from "react";
import { ErrorBoundary } from "react-error-boundary";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigationType,
  useParams,
} from "react-router-dom";
import { EventModeGated, useAppMode } from "../common-components/app-mode";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { useIntl } from "../hooks/useIntl";
import { copyObsSource } from "../tournament-mode/copy-obs-source";
import { ErrorFallback } from "../utils/error-fallback";
import { BackLink } from "./back-link";
import styles from "./settings.css";
import { useSettingsPanes } from "./use-settings-panes";

/**
 * Frame for everything behind the settings gear. Each section is a route of
 * its own; see `useSettingsPanes` for how they're laid out as space runs out.
 */
export function SettingsLayout() {
  const panes = useSettingsPanes();
  const { pathname } = useLocation();
  const root = `${useAppBasePath()}/settings`;
  const atRoot = pathname.replace(/\/$/, "") === root;
  useScrollToTop(panes);

  if (panes === 1) {
    return (
      <div className={styles.single}>
        {atRoot ? <SectionList root={root} /> : <Section />}
      </div>
    );
  }
  // the section list is always in view here, so its own page would be blank
  if (atRoot) {
    return <Navigate to={`${root}/configs`} replace />;
  }
  return (
    <div className={styles.layout}>
      <div className={styles.sections}>
        <SectionList root={root} />
      </div>
      <div className={styles.section}>
        <Section />
      </div>
    </div>
  );
}

function Section() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary fallback={<ErrorFallback />} resetKeys={[pathname]}>
      <Outlet />
    </ErrorBoundary>
  );
}

/**
 * A new page starts at its top; going back is left for the browser to restore.
 * With the config list on screen, picking another config isn't a new page, and
 * jumping would pull the list out from under the cursor.
 */
function useScrollToTop(panes: number) {
  const { pathname } = useLocation();
  const { configId } = useParams<"configId">();
  const navigationType = useNavigationType();
  const page =
    panes === 3 && configId ? pathname.replace(`/${configId}`, "") : pathname;
  useLayoutEffect(() => {
    if (navigationType !== "POP") {
      window.scrollTo(0, 0);
    }
    // only a change of page should scroll, not a change in how we got here
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
}

function SectionList({ root }: { root: string }) {
  const { t } = useIntl();
  const base = useAppBasePath();
  const isClassic = useAppMode() === "classic";
  return (
    <nav aria-label={t("controls.drawerTitle")}>
      <BackLink to={base}>{t("nav.draws")}</BackLink>
      <Title order={2} my="xs">
        {t("controls.drawerTitle")}
      </Title>
      <SectionLink
        to={`${root}/configs`}
        icon={<IconCards size={18} />}
        label={t("settings.configs")}
      />
      <SectionLink
        to={`${root}/event`}
        icon={<IconAdjustments size={18} />}
        label={t(isClassic ? "controls.eventSettings" : "settings.eventRules")}
      />
      <EventModeGated>
        <SectionLink
          to={`${root}/integrations`}
          icon={<IconPlugConnected size={18} />}
          label={t("settings.integrations")}
        />
      </EventModeGated>
      <SectionLink
        to={`${root}/browser`}
        icon={<IconDeviceDesktop size={18} />}
        label={t("controls.localSettings")}
      />
      <EventModeGated>
        <StreamDashboardLink to={`${base}/dash`} />
      </EventModeGated>
    </nav>
  );
}

function SectionLink(props: { to: string; icon: JSX.Element; label: string }) {
  const { pathname } = useLocation();
  const active = pathname === props.to || pathname.startsWith(`${props.to}/`);
  const onlyPane = useSettingsPanes() === 1;
  return (
    <NavLink
      component={Link}
      to={props.to}
      active={active}
      aria-current={active ? "page" : undefined}
      label={props.label}
      leftSection={props.icon}
      rightSection={onlyPane ? <IconChevronRight size={16} /> : undefined}
      className={styles.sectionLink}
    />
  );
}

/**
 * Whoever runs the stream is usually not whoever runs draws, and works from an
 * OBS dock, so the dashboard's address is offered alongside the link to it.
 */
function StreamDashboardLink({ to }: { to: string }) {
  const { t } = useIntl();
  return (
    <div className={styles.streamLink}>
      <NavLink
        component={Link}
        to={to}
        label={t("settings.streamDashboard")}
        leftSection={<IconBroadcast size={18} />}
        className={styles.sectionLink}
      />
      <ActionIcon
        variant="subtle"
        color="gray"
        size="lg"
        aria-label={t("settings.copyDockUrl")}
        title={t("settings.copyDockUrl")}
        onClick={() =>
          copyObsSource(
            new URL(to, document.location.href).href,
            t("settings.dockUrlCopied"),
          )
        }
      >
        <IconCopy size={16} />
      </ActionIcon>
    </div>
  );
}
