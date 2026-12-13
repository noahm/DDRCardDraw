import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "oxfmt";

import { downloadJacket, exists, requestQueue } from "../utils.mts";
import type { Chart, Song } from "../../src/models/SongData.ts";
import type { DDRSongImporter } from "./ddr-sources.mts";

const _currentDate = new Date();

type SanbaiSong = {
  song_id: string;
  song_name: string;
  searchable_name?: string;
  romanized_name?: string;
  alternate_name?: string;
  version_num: number;
  lock_types?: number[];
  deleted?: 1;
  ratings: number[];
  tiers: number[];
};

/**
 * Mapping from 3icecream's `lock_types` to DDRCardDraw's `flags`
 * @description
 * Hidden songs/charts that were already locked as of 2025-10-21 also require the `euLocked` flag.
 */
const lockFlags: Map<number, Song["flags"]> = new Map([
  [1000, ["euLocked"]], // For unlocked songs/charts
  [190, ["grandPrixPack"]], // DDR GRAND PRIX packs
  [250, ["flareRank"]], // FLARE SKILL unlock
  [270, ["worldLeague"]], // WORLD LEAGUE
  [280, ["unlock"]], // EXTRA SAVIOR WORLD
  [290, ["unlock"]], // GALAXY BRAVE
  [300, ["platinumMembers"]], // DDR PLATINUM MEMBERS
  [310, ["tempUnlock"]], // BEMANI PRO LEAGUE -SEASON 5- Triple Tribe (2026-01-29 10:00~2026-03-22 23:59)
  [320, ["tempUnlock"]], // pop'n & BEMANI Cheers × Cheers!! (2026-02-26 10:00~2026-03-22 23:59)
  [330, ["tempUnlock"]], // BEMANI PRO LEAGUE -SEASON 5- Triple Tribe Append (2026-03-26 10:00~2026-04-26 23:59)
  [350, ["unlock"]], // 段位認定(DAN RANK)
  [360, ["tempUnlock"]], // BEMANI納涼祭2026 (2026-06-18 10:00~2026-08-17 09:59)
]);

/** Mapping from 3icecream's `version_num` to DDR folder name */
const titleList: Map<SanbaiSong["version_num"], Song["folder"]> = new Map([
  [1, "DanceDanceRevolution 1st Mix"],
  [2, "DanceDanceRevolution 2nd Mix"],
  [3, "DanceDanceRevolution 3rd Mix"],
  [4, "DanceDanceRevolution 4th Mix"],
  [5, "DanceDanceRevolution 5th Mix"],
  [6, "DDRMAX -DanceDanceRevolution 6thMIX-"],
  [7, "DDRMAX2 -DanceDanceRevolution 7thMIX-"],
  [8, "DanceDanceRevolution EXTREME"],
  [9, "DanceDanceRevolution SuperNOVA"],
  [10, "DanceDanceRevolution SuperNOVA2"],
  [11, "DanceDanceRevolution X"],
  [12, "DanceDanceRevolution X2"],
  [13, "DanceDanceRevolution X3 vs 2nd MIX"],
  [14, "DanceDanceRevolution (2013)"],
  [15, "DanceDanceRevolution (2014)"],
  [16, "DanceDanceRevolution A"],
  [17, "DanceDanceRevolution A20"],
  [18, "DanceDanceRevolution A20 PLUS"],
  [19, "DanceDanceRevolution A3"],
  [20, "DanceDanceRevolution World"],
]);

/**
 * Correction data with effective time for future corrections (e.g. unlocks)
 * - [0] Effective time
 * - [1] Song ID
 * - [2] Partial song data to apply after effective time
 */
const timedCorrections: [Date, string, Partial<SanbaiSong>][] = [
  // EXTRA SAVIOR WORLD (The 1st CLASSIC CHALLENGE)
  ...[
    "P0O81Dl9Oiiid8bdOi0oqbD8DqolObbP", // BE LOVIN
    "ODq019O9o1OPdq9PiPl0o8D8DQ8bid88", // Holic
    "DPQo8Q0l9D8IPiDiq11l8OI6i11OOb6O", // PARANOIA EVOLUTION
    "1oIo1DliQqPol00Q1l1bPODbdOilodod", // Übertreffen
    "6iq1dqQ1PDQlDO0bio0l89oDDDi6b0oD", // 華爛漫 -Flowers-
  ].map<(typeof timedCorrections)[number]>((id) => [
    new Date("2026-12-24T15:00:00+09:00"),
    id,
    { lock_types: [0, 0, 0, 0, 1000, 0, 0, 0, 1000] },
  ]),
  ...[
    // グランプリ譜面パック vol.6
    "Pd99DQo0bD9D9oIbPIId18P6l8qlDQO6", // AFRONOVA
    "i86qD6Pl61dPI0Q9db1P8bl1ii99q1lD", // BURNING HEAT！（3 Option MIX）
    "68dqbIdOiiiiddlbb1OD66qq6d80I6D8", // Can Be Real
    "bPD6ObloQPOOiQb1DbQDdilodiddlIlb", // ECSTASY
    "O1blDPOQ8IQb00o0D89QIDIlo8b06liD", // HIGHER
    "O8qii6oiooPd8lbPqDo9QQioIoQQOoq0", // INSIDE YOUR HEART
    "8O86IP9dqQ8818ld9od8Q0PiDId6666P", // LOGICAL DASH
    "0OQdlbo111ib1i88IdIPIbollD68Dii1", // rainbow rainbow
    "81QD89Q6Ob911oOoobO0D98IQ1D1q60d", // RED ZONE
    "olQl6Qoi0IbobI980q9Q0QIo9qlbq1PO", // Unreal
    // BEMANI SELECTION楽曲パック vol.4
    "iq6b9lP6qQQIOIPQDdPD8ld1o9891Pq9", // SURVIVAL AT THE END OF THE UNIVERSE
    "boDqoIDqDlP1io6bQ0O10diDbbqOD96I", // Unreality
    "dIiD86llO8biiDollQ1ioIoQl6iQ8dbQ", // 輪廻の鴉
  ].map<(typeof timedCorrections)[number]>((id) => [
    new Date("2026-12-28T15:00:00+09:00"),
    id,
    { lock_types: [0, 0, 0, 0, 1000, 0, 0, 0, 1000] },
  ]),
  // BPL S5楽曲パック
  ...[
    "b9Qbd61bPOPiDIPdIO9oqqo9D1Q6qdoQ", // Astra Blaze
    "P600DiDIlPQ1Ql9DI8QlI6P8il1oOQd6", // COLOR BURST
    "Pdl6bi6dOb1O6bo9Qibb018odPQ8D11q", // GO!
    "bOOIQqdDllioii8Ill98dIQbbloQ8Do1", // HORIZON BEATZ
    "O00OboQl9oOIodo69iiIq1o8bPoDdq9Q", // King of Tribe
    "IObOi8dQo68Q19DI9oD8DI9O81IPqOlQ", // Meteor☆Shower
    "8Pl66oObI8diD6b9li0o8bPlIO0iO6ib", // RIZING-GAMERS.
    "0iO086qDbPOd8DlPPqP8q0DDi6O8iP9I", // SILKY BRAVE
    "ibDqd11d81i8ll91bib9I6IoDqdl6D8O", // Superior MAXXX
  ].map<(typeof timedCorrections)[number]>((id) => [
    new Date("2027-02-26T15:00:00+09:00"),
    id,
    { lock_types: [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000] },
  ]),
];
/** Correction map for invalid data on 3icecream site */
const invalidDataOnSanbai = new Map<string, Partial<SanbaiSong>>([
  [
    "9OP0iqDD8PDIb8lblD0ol09oP1I1d9PO", // Happy
    { ratings: [3, 5, 8, 12, 0, 6, 8, 13, 0] },
  ],
  [
    "dbod1o098DoibO0PoiPIiQ11Pdlqdoo9", // テレキャスタービーボーイ
    { deleted: 1 },
  ],
  // #region EXTRA SAVIOR WORLD (BEMANI SELECTION vol.5)
  [
    "oQqbD9qd89ob11qiD0Pl1oD1DdID1bid", // Black or Red?
    {
      ratings: [2, 6, 10, 14, 16, 6, 11, 14, 16],
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
    },
  ],
  [
    "IqOb1b8P8o1qOq6ilQ1l1o8P6OOO161b", // Butterfly Twist
    {
      ratings: [2, 7, 9, 14, 17, 7, 10, 14, 17],
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
    },
  ],
  [
    "bOoqllIdOP9QOIo99olO6P89iPOdQ8Ol", // CARNIVOROUS
    {
      ratings: [2, 6, 11, 15, 0, 6, 11, 15, 0],
      lock_types: [280, 280, 280, 280, 0, 280, 280, 280, 0],
    },
  ],
  [
    "illibQiIld8i6Ii0DI9dDd18oblliPPQ", // Damage Per Second
    {
      ratings: [4, 8, 11, 15, 16, 8, 11, 15, 16],
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
    },
  ],
  [
    "lO1IdOi66o6Q988d8PI1I9lP06dob68q", // Dear Deer
    {
      ratings: [3, 7, 10, 14, 17, 7, 10, 14, 17],
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
    },
  ],
  [
    "0oqoDqDI0900QoQ9Q888Q1D19qiii898", // JOK3R
    {
      ratings: [3, 6, 12, 15, 0, 6, 12, 15, 0],
      lock_types: [280, 280, 280, 280, 0, 280, 280, 280, 0],
    },
  ],
  [
    "8QPQdIIo8qdd96l9dbo6iob06b008D6o", // Lo-Fi-M
    {
      ratings: [2, 6, 10, 14, 0, 7, 10, 14, 0],
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
    },
  ],
  [
    "qdloI806690I8IbD6qIdiD96PO9O8q1b", // Midnight City Warfare
    {
      ratings: [4, 8, 12, 16, 17, 8, 12, 16, 18],
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
    },
  ],
  [
    "PP1O1PDboi1lq9Plo0DI6Q1boIIDDbb0", // Paradission
    {
      ratings: [3, 8, 12, 16, 0, 8, 12, 16, 0],
      lock_types: [280, 280, 280, 280, 0, 280, 280, 280, 0],
    },
  ],
  [
    "ldDiI6dOPDId0l0DiQq1OoObdi6ld1b0", // Sulk
    {
      ratings: [3, 5, 10, 14, 0, 5, 9, 14, 0],
      lock_types: [280, 280, 280, 280, 0, 280, 280, 280, 0],
    },
  ],
  // #endregion EXTRA SAVIOR WORLD (BEMANI SELECTION vol.5)
  // WORLD LEAGUE #15
  [
    "Io911qQd6QO1O018P1POl9d0bbP1lo0l", // クラクる♥
    {
      ratings: [2, 4, 9, 13, 0, 4, 9, 13, 0],
      lock_types: [270, 270, 270, 270, 0, 270, 270, 270, 0],
    },
  ],
  ...timedCorrections
    .filter(([time]) => _currentDate >= time)
    .map(([, id, data]) => [id, data] as const),
]);

type SanbaiSongData = Pick<
  Song,
  | "name"
  | "name_translation"
  | "folder"
  | "charts"
  | "flags"
  | "id"
  | "search_hint"
> & { deleted: boolean; getJacketUrl: () => string };

export class SanbaiSongImporter implements DDRSongImporter<SanbaiSongData> {
  /** Flags to preserve */
  readonly #unmanagedFlags: string[];
  /**
   * @param unmanagedFlags Flags to preserve
   */
  constructor(unmanagedFlags: string[] = []) {
    this.#unmanagedFlags = unmanagedFlags;
  }

  /**
   * Fetches and converts song data from 3icecream (ALL_SONG_DATA)
   * Applies corrections and returns array for merging
   */
  async fetchSongs(): Promise<SanbaiSongData[]> {
    await this.updateSongDataFile();
    // @ts-ignore: This file is dynamic import
    const { ALL_SONG_DATA } = (await import("./sanbai/songdata.mjs")) as {
      ALL_SONG_DATA: SanbaiSong[];
    };

    const songs: SanbaiSongData[] = [];
    for (const song of ALL_SONG_DATA) {
      // Fix invalid data
      const actual = invalidDataOnSanbai.get(song.song_id);
      if (actual) {
        for (const [key, value] of Object.entries(actual)) {
          const typedKey = key as keyof SanbaiSong;
          const currentValue = song[typedKey];

          if (!Array.isArray(value) && value !== currentValue) {
            console.log(
              `Fixing invalid ${key} for ${song.song_name} on 3ice : ${currentValue} -> ${value}`,
            );
            (song as Record<string, unknown>)[typedKey] = value;
          } else if (
            (Array.isArray(value) &&
              Array.isArray(currentValue) &&
              (value.length !== currentValue.length ||
                value.some((v, i) => v !== currentValue[i]))) ||
            (!Array.isArray(currentValue) && value !== currentValue)
          ) {
            console.log(
              `Fixing invalid ${key} for ${song.song_name} on 3ice : ${currentValue} -> ${value}`,
            );
            (song as Record<string, unknown>)[typedKey] = value;
            if (key === "ratings" && Array.isArray(song.tiers)) {
              song.tiers = song.tiers.map(() => 1); // reset tiers
            }
          } else {
            console.warn(
              `No changes needed for ${key} on ${song.song_name}. Consider remove on invalidDataOnSanbai map.`,
            );
          }
        }
      }

      const songLock =
        song.lock_types?.reduce((prev, curr, i) =>
          prev === curr || !song.ratings[i] ? prev : -1,
        ) ?? 0;

      // Build charts array from ratings and lock_types
      const ratingsToStyleAndDiff = [
        { style: "single", diffClass: "beginner" },
        { style: "single", diffClass: "basic" },
        { style: "single", diffClass: "difficult" },
        { style: "single", diffClass: "expert" },
        { style: "single", diffClass: "challenge" },
        { style: "double", diffClass: "basic" },
        { style: "double", diffClass: "difficult" },
        { style: "double", diffClass: "expert" },
        { style: "double", diffClass: "challenge" },
      ];
      const charts = song.ratings
        .map((lvl, i) => {
          const chart: Chart = { ...ratingsToStyleAndDiff[i], lvl };
          if (songLock < 0 && song.lock_types?.[i]) {
            chart.flags = lockFlags.get(song.lock_types[i]);
          }
          if (song.tiers[i] && song.tiers[i] !== 1) {
            chart.sanbaiTier = chart.lvl + song.tiers[i];
          }
          return chart;
        })
        .filter((c) => !!c.lvl);

      // Push converted song object (include deleted property)
      songs.push({
        name: song.song_name,
        name_translation: song.romanized_name,
        id: song.song_id,
        folder: titleList.get(song.version_num),
        charts,
        flags: lockFlags.get(songLock),
        search_hint:
          [song.searchable_name, song.alternate_name]
            .filter(Boolean)
            .join(" ") || undefined,
        deleted: !!song.deleted || false,
        getJacketUrl: () =>
          `https://3icecream.com/img/banners/${song.song_id}.jpg`,
      });
    }
    return songs;
  }

  /**
   * Updates the local songdata.mjs file by fetching from 3icecream
   * Formats and saves as ESM
   * @returns {Promise<string>} Path to the updated songdata.mjs file
   * @private
   */
  async updateSongDataFile(): Promise<string | null> {
    const url = "https://3icecream.com/js/songdata.js";
    const jsText = await requestQueue.add(async () => {
      const resp = await fetch(url);
      return await resp.text();
    });
    if (!jsText) return null;

    const mjsText = jsText
      .replace(/\b(const|var)\b/g, "export const")
      .replace(/\u00a0/g, " "); // Replace non-breaking spaces
    const folderPath = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "sanbai",
    );
    const filePath = path.join(folderPath, "songdata.mjs");
    const { code } = await format(filePath, mjsText);
    if (!(await exists(folderPath))) await mkdir(folderPath);
    await writeFile(filePath, code);
    return filePath;
  }

  /**
   * Compares two song objects for equality
   * @returns {boolean} True if songs are considered equal (same id)
   */
  songEquals(existingSong: Song, fetchedSong: SanbaiSongData): boolean {
    return existingSong.id === fetchedSong.id;
  }

  /**
   * Merges data from an `fetchedSong` into `existingSong` object.
   * @summary This function with side effects that change `existingSong` object
   * @param existingSong Existing song object to update
   * @param fetchedSong Song data from 3icecream
   * @returns True if the merge resulted in any updates
   */
  merge(existingSong: Song, fetchedSong: SanbaiSongData): boolean {
    let hasUpdates = false;

    // update charts
    for (const chart of fetchedSong.charts) {
      const existingChart = existingSong.charts.find(
        (c) => c.style === chart.style && c.diffClass === chart.diffClass,
      );

      if (!existingChart) {
        console.log(
          `Added "${existingSong.name}": [${chart.style}/${chart.diffClass}] (Lv.${chart.lvl})`,
        );
        existingSong.charts.push(chart);
        hasUpdates = true;
        continue;
      }

      // Update level if different
      if (existingChart.lvl !== chart.lvl) {
        console.log(
          `Updated "${existingSong.name}" [${chart.style}/${chart.diffClass}] level: ${existingChart.lvl} -> ${chart.lvl}`,
        );
        existingChart.lvl = chart.lvl;
        hasUpdates = true;
      }
      // Update sanbaiTier if different
      if (chart.sanbaiTier && chart.sanbaiTier !== existingChart.sanbaiTier) {
        console.log(
          `Updated "${existingSong.name}" [${chart.style}/${chart.diffClass}] sanbaiTier: ${existingChart.sanbaiTier} -> ${chart.sanbaiTier}`,
        );
        existingChart.sanbaiTier = chart.sanbaiTier;
        hasUpdates = true;
      }

      // Update chart flags (except unmanaged)
      const managedFlags = (existingChart.flags ?? []).filter(
        (f) => !this.#unmanagedFlags.includes(f),
      );
      const chartFlags = chart.flags ?? [];
      if (
        managedFlags.length !== chartFlags.length ||
        managedFlags.some((f, i) => f !== chartFlags[i])
      ) {
        const flags = [
          ...(existingChart.flags?.filter((f) =>
            this.#unmanagedFlags.includes(f),
          ) ?? []),
          ...(chart.flags ?? []),
        ];
        console.log(
          `Updated "${existingSong.name}" [${chart.style}/${chart.diffClass}] flags: ${existingChart.flags} -> ${flags}`,
        );
        existingChart.flags = flags;
        hasUpdates = true;
      }
      if (!existingChart.flags?.length) {
        delete existingChart.flags;
      }
    }

    // Update song flags (except unmanaged)
    const managedFlags = (existingSong.flags ?? []).filter(
      (f) => !this.#unmanagedFlags.includes(f),
    );
    const fetchedFlags = fetchedSong.flags ?? [];
    if (
      managedFlags.length !== fetchedFlags.length ||
      managedFlags.some((f, i) => f !== fetchedFlags[i])
    ) {
      console.log(
        `Updated flags [${existingSong.flags}] from ${existingSong.name}`,
      );
      const flags = [
        ...(existingSong.flags?.filter((f) =>
          this.#unmanagedFlags.includes(f),
        ) ?? []),
        ...fetchedFlags,
      ];
      console.log(
        `Updated "${existingSong.name}" flags: ${existingSong.flags} -> ${flags}`,
      );
      existingSong.flags = flags;
      hasUpdates = true;
    }
    if (!existingSong.flags?.length) {
      delete existingSong.flags;
    }

    if (!existingSong.folder && fetchedSong.folder) {
      console.log(
        `Updated "${existingSong.name}" folder: ${existingSong.folder} -> ${fetchedSong.folder}`,
      );
      existingSong.folder = fetchedSong.folder;
      hasUpdates = true;
    }

    // Try to get jacket from 3icecream
    if (!existingSong.jacket) {
      const jacket = downloadJacket(
        fetchedSong.getJacketUrl(),
        fetchedSong.name,
      );
      if (jacket) {
        existingSong.jacket = jacket;
        console.log(`Added "${existingSong.name}" jacket: ${jacket}`);
        hasUpdates = true;
      }
    }

    return hasUpdates;
  }
}
