/**
 * How scores are typed into the score editor, and so how they're stored and
 * shown everywhere else. Either way a score is kept as a whole number:
 *
 * - `smx`: the score itself, shown with digit grouping (987,650).
 * - `percentage`: hundredths of a percent, so 9876 is 98.76%. Typing the
 *   digits alone implies the two decimal places, the same way an SMX score is
 *   typed without its commas. Digits up to 100 are whole percents instead, so
 *   that a perfect score can be typed as 100.
 */
export const SCORE_ENTRY_TYPES = ["smx", "percentage"] as const;
export type ScoreEntryType = (typeof SCORE_ENTRY_TYPES)[number];
export const DEFAULT_SCORE_ENTRY_TYPE: ScoreEntryType = "smx";

/** a stored score as it should read on screen */
export function formatScore(score: number, type?: ScoreEntryType) {
  if ((type ?? DEFAULT_SCORE_ENTRY_TYPE) === "percentage") {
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
  type?: ScoreEntryType,
): number | undefined | null {
  if (!rawInput.trim()) {
    return undefined;
  }
  if ((type ?? DEFAULT_SCORE_ENTRY_TYPE) === "percentage") {
    return parsePercentage(rawInput);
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
  // like an SMX score, a percentage has no bounds and can be negative
  const cleaned = rawInput.replace(/[^\d.-]/g, "");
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
