import { JSX } from "react";
import { Group, Text, UnstyledButton } from "@mantine/core";
import { IconEdit } from "@tabler/icons-react";
import { AbbrDifficulty } from "../game-data-utils";
import { useIntl } from "../hooks/useIntl";
import { Song, Chart } from "../models/SongData";
import { SongJacket } from "../song-jacket";
import { readExtra } from "../utils/extras";
import { EDIT_AUTHOR_KEY } from "../utils/smx-edit-import";
import styles from "./song-search.css";

export interface SearchResultData {
  song: Song;
  chart: Chart | "none";
}

interface ResultsProps {
  data: SearchResultData;
  selected: boolean;
  ref?: React.Ref<HTMLButtonElement>;
  handleClick: React.MouseEventHandler<HTMLElement>;
}

export function SearchResult({
  data,
  selected,
  ref,
  handleClick,
}: ResultsProps) {
  const song = data.song;
  const { t } = useIntl();
  let label: string | JSX.Element;
  let disabled = false;
  let editAuthor: string | undefined;
  if (typeof data.chart === "object") {
    editAuthor = readExtra(data.chart.extras, EDIT_AUTHOR_KEY);
    label = (
      <>
        <AbbrDifficulty diffClass={data.chart.diffClass} /> {data.chart.lvl}
      </>
    );
  } else if (typeof data.chart === "string") {
    label = t("noMatchingCharts");
    disabled = true;
  } else {
    label = song.artist_translation || song.artist;
  }

  const title = song.name_translation || song.name;
  const text = editAuthor ? (
    <>
      {title}
      <span className={styles.editAuthor}>
        <IconEdit size={12} /> {editAuthor}
      </span>
    </>
  ) : (
    title
  );

  return (
    <UnstyledButton
      ref={ref}
      onClick={disabled ? undefined : handleClick}
      w="100%"
      px="sm"
      py={6}
      style={{
        borderRadius: "var(--mantine-radius-sm)",
        opacity: disabled ? 0.5 : undefined,
        backgroundColor: selected
          ? "var(--mantine-primary-color-light)"
          : undefined,
      }}
    >
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap" miw={0} flex={1}>
          <SongJacket song={song} height={26} className={styles.jacket} />
          <Text size="sm" truncate title={title}>
            {text}
          </Text>
        </Group>
        <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
          {label}
        </Text>
      </Group>
    </UnstyledButton>
  );
}
