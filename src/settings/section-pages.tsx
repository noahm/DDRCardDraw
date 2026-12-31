import { Title } from "@mantine/core";
import type { ReactNode } from "react";
import { useAppMode } from "../common-components/app-mode";
import { EventSettings } from "../controls/event-settings";
import { LocalSettings } from "../controls/local-settings";
import { PlayerNamesControls } from "../controls/player-names";
import { useAppBasePath } from "../hooks/useAppBasePath";
import { useIntl } from "../hooks/useIntl";
import { EditorGated } from "../party/access";
import { ViewOnlyNotice } from "./view-only-notice";
import { KeyMapSettings } from "../keymap/keymap-settings";
import { BackLink } from "./back-link";
import styles from "./settings.css";
import { useSettingsPanes } from "./use-settings-panes";

function SectionPage(props: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const { t } = useIntl();
  const base = useAppBasePath();
  const onlyPane = useSettingsPanes() === 1;
  return (
    <div className={styles.sectionPage}>
      {onlyPane && (
        <BackLink to={`${base}/settings`}>{t("controls.drawerTitle")}</BackLink>
      )}
      <Title order={2} my="xs">
        {props.title}
      </Title>
      {props.hint && <p className={styles.hint}>{props.hint}</p>}
      {props.children}
    </div>
  );
}

export function EventSettingsPage() {
  const { t } = useIntl();
  const isClassic = useAppMode() === "classic";
  return (
    <SectionPage
      title={t(isClassic ? "controls.eventSettings" : "settings.eventRules")}
      hint={t("controls.eventSettingsHint")}
    >
      <EditorGated fallback={<ViewOnlyNotice />}>
        <EventSettings />
      </EditorGated>
    </SectionPage>
  );
}

export function IntegrationsPage() {
  const { t } = useIntl();
  return (
    <SectionPage
      title={t("settings.integrations")}
      hint={t("settings.integrationsHint")}
    >
      <EditorGated fallback={<ViewOnlyNotice />}>
        <PlayerNamesControls />
      </EditorGated>
    </SectionPage>
  );
}

export function LocalSettingsPage() {
  const { t } = useIntl();
  return (
    <SectionPage
      title={t("controls.localSettings")}
      hint={t("controls.localSettingsHint")}
    >
      <LocalSettings />
      <KeyMapSettings />
    </SectionPage>
  );
}
