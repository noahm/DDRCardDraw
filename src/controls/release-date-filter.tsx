import { DateInput } from "@mantine/dates";
import parse from "date-fns/parse";
import { useIntl } from "../hooks/useIntl";
import { useConfigState, useUpdateConfig } from "../state/hooks";

const dateFormat = "yyyy-MM-dd";
export default function ReleaseDateFilterControl(props: {
  mostRecentRelease: string;
}) {
  const { t } = useIntl();
  const cutoffDate = useConfigState((s) => s.cutoffDate);
  const updateState = useUpdateConfig();

  const reference = new Date();
  const maxDate = parse(props.mostRecentRelease, dateFormat, reference);
  const minDate = parse("2000-01-01", dateFormat, reference);

  return (
    <DateInput
      label={t("controls.releaseHeader")}
      mb="md"
      valueFormat="YYYY-MM-DD"
      // empty means no cutoff. Standing in the latest release date for that
      // would refill the field as soon as it's emptied to type a new date
      value={cutoffDate || null}
      defaultDate={props.mostRecentRelease}
      clearable
      // already a plain yyyy-MM-dd string. Going through a Date would read it
      // as midnight UTC, which is the day before anywhere to the west
      onChange={(newDate) => updateState({ cutoffDate: newDate || "" })}
      placeholder="YYYY-MM-DD"
      maxDate={maxDate}
      minDate={minDate}
    />
  );
}
