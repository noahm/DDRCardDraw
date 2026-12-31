import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, ScrollArea, TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { chartIsValid, getDrawnChart, songIsValid } from "../card-draw";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { useConfigState, useGameData } from "../state/hooks";
import { EligibleChart } from "../models/Drawing";
import { Song } from "../models/SongData";
import { SearchResult, SearchResultData } from "./search-result";
import fuzzysort from "fuzzysort";
import { getSongSearchIndex, scoreSongMatch } from "./search-index";
import { chartIdentity } from "../chart-id";

interface Props {
  isOpen: boolean;
  onSongSelect(this: void, song: Song, chart?: EligibleChart): void;
  onCancel(this: void): void;
}

export function SongSearch(props: Props) {
  const { isOpen, onSongSelect, onCancel } = props;
  const [searchTerm, updateSearchTerm] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const isNarrow = useIsNarrow();
  const config = useConfigState();
  const gameData = useGameData();
  const songSearchIndex = useMemo(
    () => (gameData ? getSongSearchIndex(gameData) : null),
    [gameData],
  );
  function resetSearch() {
    updateSearchTerm("");
    setActiveIndex(0);
  }

  let items: SearchResultData[] = [];
  // An empty query matches every song, so skip it entirely rather than ranking
  // and filtering the whole list for a result set we wouldn't want to show.
  if (songSearchIndex && isOpen && searchTerm) {
    const songs = fuzzysort
      // threshold 0 keeps every subsequence match, ranked best-first
      .go(searchTerm, songSearchIndex, {
        limit: 0,
        threshold: 0,
        scoreFn: scoreSongMatch,
      })
      .map((result) => result.obj)
      .filter((song) => songIsValid(config, song, true))
      .slice(0, 30);
    for (const song of songs) {
      const seen = new Set<string>();
      const validCharts = song.charts.filter((chart) => {
        if (!chartIsValid(config, chart, true)) return false;
        const identity = chartIdentity(chart);
        if (seen.has(identity)) return false;
        seen.add(identity);
        return true;
      });
      for (const chart of validCharts) {
        items.push({ song, chart });
      }
      if (!validCharts.length) {
        items.push({ song, chart: "none" });
      }
    }
    items = items.slice(0, config.constrainPocketPicks ? 30 : 15);
  }

  function selectItem(item: SearchResultData) {
    resetSearch();
    onSongSelect(
      item.song,
      item.chart === "none" || !item.chart
        ? undefined
        : getDrawnChart(gameData!, item.song, item.chart),
    );
  }

  /**
   * The row the keyboard acts on. A song whose charts are all filtered out
   * still shows (greyed, as an explanation), and the top-ranked match is often
   * one of those, so fall forward to the first row Enter can actually pick.
   */
  const effectiveIndex =
    items[activeIndex] && items[activeIndex].chart === "none"
      ? nextEnabledIndex(activeIndex, 1)
      : activeIndex;

  /** step from `start` in `direction` to the next selectable result */
  function nextEnabledIndex(start: number, direction: 1 | -1) {
    for (let i = start; i >= 0 && i < items.length; i += direction) {
      if (items[i].chart !== "none") {
        return i;
      }
    }
    return start - direction;
  }

  // keep the highlighted row in view as the keyboard moves through the list
  const selectedRow = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selectedRow.current?.scrollIntoView({ block: "nearest" });
  }, [effectiveIndex, searchTerm]);

  return (
    <Modal
      opened={isOpen}
      // the card that opened the search puts focus back on itself once a pick
      // lands; the element focused when this opened is the card's menu item,
      // which is gone by then
      returnFocus={false}
      onClose={() => {
        resetSearch();
        onCancel();
      }}
      // full screen leaves no backdrop to tap, so it needs a way out
      withCloseButton={isNarrow}
      fullScreen={isNarrow}
      padding="xs"
    >
      <TextInput
        placeholder="Find a song..."
        leftSection={<IconSearch size={16} />}
        value={searchTerm}
        data-autofocus
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          updateSearchTerm(e.currentTarget.value);
          setActiveIndex(0);
        }}
        onKeyDown={(e) => {
          // keys belong to the IME while it's converting text, enter most of
          // all. Safari reports the enter that ends a conversion as no longer
          // composing, but still with the key code reserved for IME input.
          if (e.nativeEvent.isComposing || e.keyCode === 229) {
            return;
          }
          switch (e.key) {
            case "ArrowDown":
              e.preventDefault();
              setActiveIndex(
                Math.min(
                  nextEnabledIndex(effectiveIndex + 1, 1),
                  items.length - 1,
                ),
              );
              break;
            case "ArrowUp":
              e.preventDefault();
              setActiveIndex(
                Math.max(nextEnabledIndex(effectiveIndex - 1, -1), 0),
              );
              break;
            case "Enter":
              if (
                items[effectiveIndex] &&
                items[effectiveIndex].chart !== "none"
              ) {
                selectItem(items[effectiveIndex]);
              }
              break;
          }
        }}
      />
      <ScrollArea.Autosize
        scrollbars="y"
        mah={isNarrow ? "calc(100dvh - 8rem)" : "60vh"}
        mt="xs"
        // as wide as the dialog rather than the longest title, so that a title
        // is what gets cut short and not the difficulty after it
        styles={{ content: { minWidth: "100%", width: "100%" } }}
      >
        {items.map((data, idx) => (
          <SearchResult
            key={`${data.song.id}-${
              typeof data.chart === "string"
                ? data.chart
                : chartIdentity(data.chart)
            }`}
            data={data}
            selected={idx === effectiveIndex}
            ref={idx === effectiveIndex ? selectedRow : undefined}
            handleClick={(e) => {
              e.stopPropagation();
              selectItem(data);
            }}
          />
        ))}
      </ScrollArea.Autosize>
    </Modal>
  );
}
