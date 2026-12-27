import type { EligibleChart } from "./Drawing";

/**
 * How a chart's scores are typed, stored and shown. Which one applies is a
 * matter of what game the chart is from. Either way a score is kept as a whole
 * number:
 *
 * - `points`: the score itself, shown with digit grouping (987,650).
 * - `percentage`: hundredths of a percent, so 9876 is 98.76%. Typing the
 *   digits alone implies the two decimal places, the same way a points score
 *   is typed without its commas. Digits up to 100 are whole percents instead,
 *   so that a perfect score can be typed as 100.
 */
export type ScoreType = "points" | "percentage";

/** ITG is always scored in percentages, and nothing else is */
export function scoreTypeOf(
  chart: Pick<EligibleChart, "cardVariant">,
): ScoreType {
  return chart.cardVariant === "itg" ? "percentage" : "points";
}

/** what `toLocaleString` puts between groups of digits, a comma in English */
const groupSeparator =
  new Intl.NumberFormat()
    .formatToParts(1_000_000)
    .find((part) => part.type === "group")?.value ?? "";

/** a stored score as it should read on screen */
export function formatScore(score: number, type: ScoreType) {
  if (type === "percentage") {
    // always a dot, whatever the locale, so the text parses back unchanged
    return `${(score / 100).toFixed(2)}%`;
  }
  return score.toLocaleString();
}

/**
 * What a typed score means: a number to store, `undefined` to clear the score
 * (nothing was typed), or `null` when it can't be read as a score at all, in
 * which case it should be ignored rather than wipe what's there.
 */
export function parseScoreInput(
  rawInput: string,
  type: ScoreType,
): number | undefined | null {
  if (!rawInput.trim()) {
    return undefined;
  }
  if (type === "percentage") {
    return parsePercentage(rawInput);
  }
  // Whole numbers only, so a decimal is a mistake, or a percentage typed on a
  // chart that isn't marked as ITG (one drawn before they were, say). Dropping
  // the point would rank 99.5, as 995, below 98.76, as 9876.
  // The locale's own separator isn't one: it lands anywhere while editing the
  // score shown, as when deleting the last digit of 987,650.
  if (/[.,]\d{1,2}\D*$/.test(rawInput.replaceAll(groupSeparator, ""))) {
    return null;
  }
  // the cell shows scores with locale digit grouping, so drop separators
  const digits = rawInput.replace(/[^\d-]/g, "");
  if (!digits) {
    return null;
  }
  const score = Number.parseInt(digits, 10);
  return Number.isSafeInteger(score) ? score : null;
}

function parsePercentage(rawInput: string) {
  // like a points score, a percentage has no bounds and can be negative
  // and many phone keypads only offer a comma for the decimal point
  const cleaned = rawInput.replace(/,/g, ".").replace(/[^\d.-]/g, "");
  if (!/\d/.test(cleaned)) {
    return null;
  }
  // a decimal point typed (or left in from the score shown) says where the
  // whole percent ends; without one, the last two digits are the decimals.
  // Except that 100 is how a perfect score gets typed, and reading it as 1.00%
  // would put first place last, so up to there digits are whole percents.
  // Scores that low are rare enough to be typed with their decimal point.
  const digits = Number.parseInt(cleaned, 10);
  const isWholePercent = digits >= 0 && digits <= 100;
  const score =
    cleaned.includes(".") || isWholePercent
      ? Math.round(Number(cleaned) * 100)
      : digits;
  if (!Number.isSafeInteger(score)) {
    return null;
  }
  return score;
}
