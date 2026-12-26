import { Alert, Checkbox, Input, Radio, Stack } from "@mantine/core";
import { useIntl } from "../hooks/useIntl";
import { drawingSelectors, selectChartUsage } from "../state/drawings.slice";
import { useEventSettings, useUpdateEventSettings } from "../state/hooks";
import { useAppState } from "../state/store";
import {
  DEFAULT_SCORE_ENTRY_TYPE,
  SCORE_ENTRY_TYPES,
  type ScoreEntryType,
} from "../models/score-entry";
import { isGauntletScored } from "../models/Drawing";
import { DEFAULT_PAYOUT_SCHEME } from "../models/payout-scheme";
import { blameThePadsEnabled } from "../blame-the-pads/config";
import { PayoutSchemeInput } from "./payout-scheme-input";
import styles from "./controls.css";

/**
 * The event's global settings: one set per room, shared with everyone in it,
 * and deliberately outside the config system. Configs describe *how to build a
 * deck*; these describe rules and display choices that apply to the whole event
 * no matter which config a given draw used. They are also excluded from config
 * sharing for that reason — importing someone's config should not silently
 * change how your event is run.
 */
export function EventSettings() {
  const { t } = useIntl();
  const settings = useEventSettings();
  const updateSettings = useUpdateEventSettings();
  const usedChartCount = useAppState((s) => selectChartUsage(s).count);
  // preview the payout against the biggest heat this room has actually drawn,
  // so an organizer sees the table their own event pays rather than an example
  const largestHeat = useAppState((s) =>
    drawingSelectors
      .selectAll(s)
      .reduce(
        (largest, drawing) =>
          isGauntletScored(drawing.meta)
            ? Math.max(largest, drawing.meta.players.length)
            : largest,
        0,
      ),
  );

  return (
    <div className={styles.eventSettings}>
      <Checkbox
        id="preventChartReuse"
        my={4}
        checked={settings.preventChartReuse}
        onChange={(e) =>
          updateSettings({ preventChartReuse: !!e.currentTarget.checked })
        }
        label={t("controls.preventChartReuse")}
      />
      {settings.preventChartReuse && (
        <Alert color="blue" p="xs" className={styles.usedCount}>
          {t("controls.chartsUsedSoFar", { count: usedChartCount })}
        </Alert>
      )}
      <Checkbox
        id="showMaxScore"
        my={4}
        checked={settings.showMaxScore}
        onChange={(e) =>
          updateSettings({ showMaxScore: !!e.currentTarget.checked })
        }
        label={t("controls.showMaxScore")}
      />
      <Checkbox
        id="showPlayerAndRoundLabels"
        my={4}
        checked={settings.showPlayerAndRoundLabels}
        onChange={(e) =>
          updateSettings({
            showPlayerAndRoundLabels: !!e.currentTarget.checked,
          })
        }
        label={t("controls.playerLabels")}
      />
      <Radio.Group
        mt="md"
        label={t("controls.scoreEntryType")}
        value={settings.scoreEntryType ?? DEFAULT_SCORE_ENTRY_TYPE}
        onChange={(next) =>
          updateSettings({ scoreEntryType: next as ScoreEntryType })
        }
      >
        <Stack gap={4}>
          {SCORE_ENTRY_TYPES.map((type) => (
            <Radio
              key={type}
              value={type}
              label={t(`controls.scoreEntryTypes.${type}`)}
            />
          ))}
        </Stack>
      </Radio.Group>
      <Input.Wrapper
        mt="md"
        label={t("controls.gauntletPayout")}
        description={
          <>
            {t("controls.gauntletPayoutHint")}
            {/* a Blame the Pads round brings its own payout, so saying so here
                saves an organizer wondering why theirs didn't take */}
            {blameThePadsEnabled && (
              <span className={styles.settingNote}>
                {t("controls.gauntletPayoutBlameThePadsNote")}
              </span>
            )}
          </>
        }
      >
        <PayoutSchemeInput
          value={settings.gauntletPayout ?? DEFAULT_PAYOUT_SCHEME}
          // everyone in the room sees this one, so it waits to be applied
          commit="on-confirm"
          onCommit={(gauntletPayout) => updateSettings({ gauntletPayout })}
          playerCount={largestHeat > 2 ? largestHeat : undefined}
        />
      </Input.Wrapper>
    </div>
  );
}
