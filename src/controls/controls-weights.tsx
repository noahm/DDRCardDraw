import { shallow } from "zustand/shallow";
import styles from "./controls-weights.css";
import { zeroPad } from "../utils";
import { useCallback, useMemo } from "react";
import type { ConfigState } from "../state/config.slice";
import { useConfigState, useGameData, useUpdateConfig } from "../state/hooks";
import { useBufferedEdit } from "../hooks/useBufferedEdit";
import { useIntl } from "../hooks/useIntl";
import { NumericInput, Checkbox, Classes } from "@blueprintjs/core";
import { getAvailableLevels } from "../game-data-utils";
import { LevelRangeBucket, getBuckets } from "../card-draw";

/** weights changed but not yet committed, keyed by their index in the config */
type WeightEdits = Record<number, number | undefined>;

function applyWeightEdits(
  weights: ConfigState["weights"],
  edits: WeightEdits | undefined,
) {
  return edits ? Object.assign(weights.slice(), edits) : weights;
}

interface Props {
  usesTiers: boolean;
  high: number;
  low: number;
}
const pctFmt = new Intl.NumberFormat(undefined, { style: "percent" });

/** number of digits after the decimal point in a number's string form */
function decimalDigits(n: number) {
  const decimalIndex = n.toString().indexOf(".");
  return decimalIndex === -1 ? 0 : n.toString().length - decimalIndex - 1;
}

function printGroup(
  group: LevelRangeBucket | number,
  precisionRange: number | undefined,
) {
  if (typeof group === "number") {
    return group.toString();
  } else {
    // games with a configured granular tier resolution use that to determine
    // display precision, but some games (eg SDVX) have inherently fractional
    // levels with no granular toggle, so fall back to the precision actually
    // present in the bucket bounds
    const digits = precisionRange
      ? (1 / precisionRange).toString().length - 2
      : Math.max(decimalDigits(group[0]), decimalDigits(group[1]));
    if (group[0] === group[1]) {
      return group[0].toFixed(digits);
    }
    return `${group[0].toFixed(digits)}-${group[1].toFixed(digits)}`;
  }
}

export function WeightsControls({ usesTiers, high, low }: Props) {
  const { t } = useIntl();
  const updateConfig = useUpdateConfig();
  const {
    weights: savedWeights,
    useWeights,
    forceDistribution,
    bucketCount,
    totalToDraw,
    useGranularLevels,
  } = useConfigState(
    (cfg) => ({
      useWeights: cfg.useWeights,
      weights: cfg.weights,
      forceDistribution: cfg.forceDistribution,
      bucketCount: cfg.probabilityBucketCount,
      totalToDraw: cfg.chartCount,
      useGranularLevels: cfg.useGranularLevels,
    }),
    shallow,
  );
  const {
    edit: weightEdits,
    setEdit,
    flush,
  } = useBufferedEdit(
    // merged into the config as it is on commit, so that weights somebody else
    // changed in the meantime are kept
    useCallback(
      (edits: WeightEdits) =>
        updateConfig((state) => ({
          weights: applyWeightEdits(state.weights, edits),
        })),
      [updateConfig],
    ),
  );
  const weights = applyWeightEdits(savedWeights, weightEdits);
  const gameData = useGameData();
  const groups = useMemo(() => {
    const availableLevels = getAvailableLevels(gameData, useGranularLevels);
    return Array.from(
      getBuckets(
        {
          lowerBound: low,
          upperBound: high,
          useWeights,
          probabilityBucketCount: bucketCount,
          useGranularLevels,
        },
        availableLevels,
        gameData?.meta.granularTierResolution,
      ),
    );
  }, [gameData, useGranularLevels, low, high, useWeights, bucketCount]);

  function toggleForceDistribution() {
    updateConfig((state) => ({
      forceDistribution: !state.forceDistribution,
    }));
  }

  function toggleBucketCount() {
    updateConfig((state) => {
      if (state.probabilityBucketCount) {
        return { probabilityBucketCount: null };
      }

      return {
        probabilityBucketCount: Math.floor(
          state.upperBound - state.lowerBound + 1,
        ),
      };
    });
  }

  function handleBucketCountChange(next: number) {
    if (isNaN(next)) {
      return;
    }
    if (!bucketCount) {
      return;
    }
    updateConfig({ probabilityBucketCount: next });
  }

  function setWeight(groupIndex: number, value: number) {
    setEdit((prev) => ({
      ...prev,
      [groupIndex]: Number.isInteger(value) ? value : undefined,
    }));
  }

  const totalWeight = groups.reduce<number>(
    (total, group, idx) => total + (weights[idx] || 0),
    0,
  );
  const percentages = groups.map((_group, idx) => {
    const value = weights[idx] || 0;
    const pct = value / totalWeight;
    if (forceDistribution) {
      if (pct === 1) {
        return totalToDraw;
      }
      const max = Math.ceil(totalToDraw * pct);
      if (!max) {
        return 0;
      }
      return `${max - 1}-${max}`;
    } else {
      return pctFmt.format(isNaN(pct) ? 0 : pct);
    }
  });

  return (
    <section className={styles.weights}>
      <p className={Classes.TEXT_MUTED}>
        {forceDistribution
          ? t("weights.forcedExplanation")
          : t("weights.explanation")}
      </p>
      <Checkbox
        label={t("weights.check.label")}
        title={t("weights.check.title")}
        checked={forceDistribution}
        onChange={toggleForceDistribution}
      />
      <Checkbox
        label={t("weights.group.label")}
        title={t("weights.group.title")}
        checked={!!bucketCount}
        onChange={toggleBucketCount}
      />
      <NumericInput
        className={styles.narrow}
        type="number"
        inputMode="numeric"
        width={2}
        disabled={!bucketCount}
        value={bucketCount || Math.floor(high - low + 1)}
        min={2}
        onValueChange={handleBucketCountChange}
      />
      {groups.map((group, idx) => (
        <div
          className={styles.level}
          key={printGroup(
            group,
            useGranularLevels
              ? gameData?.meta.granularTierResolution
              : undefined,
          )}
        >
          <NumericInput
            type="number"
            inputMode="numeric"
            width={2}
            name={`weight-${printGroup(group, useGranularLevels ? gameData?.meta.granularTierResolution : undefined)}`}
            value={weights[idx] || ""}
            min={0}
            onValueChange={(v) => setWeight(idx, v)}
            onBlur={flush}
            placeholder="0"
            fill
          />
          {/* {groupSongsAt === group && ">="} */}
          {usesTiers && typeof group === "number"
            ? `T${zeroPad(group, 2)}`
            : printGroup(
                group,
                useGranularLevels
                  ? gameData?.meta.granularTierResolution
                  : undefined,
              )}{" "}
          <sub>{percentages[idx]}</sub>
        </div>
      ))}
    </section>
  );
}
