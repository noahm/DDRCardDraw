import { Checkbox } from "@mantine/core";
import { useIntl } from "../hooks/useIntl";
import {
  useLocalSettings,
  useUpdateLocalSettings,
} from "../state/local-settings.atoms";
import styles from "./controls.css";

/**
 * The settings this browser answers for itself. They get a page apart from the
 * event's because the difference that matters is who a change reaches: the
 * whole room sees those, and nothing here leaves this browser.
 *
 * `src/state/local-settings.atoms.ts` holds the settings themselves, and is
 * where another one goes.
 */
export function LocalSettings() {
  const { t } = useIntl();
  const settings = useLocalSettings();
  const updateSettings = useUpdateLocalSettings();

  return (
    <div className={styles.localSettings}>
      <Checkbox
        id="hideVetos"
        my={4}
        checked={settings.hideVetos}
        onChange={(e) =>
          updateSettings({ hideVetos: !!e.currentTarget.checked })
        }
        label={t("controls.hideVetos")}
      />
    </div>
  );
}
