import assert from "node:assert/strict";
import { test } from "node:test";

import type { GameData } from "../../src/models/SongData.ts";
import { createSandbox, JACKET } from "./sandbox.mts";

const existing: GameData = {
  meta: {
    styles: ["solo", "team"],
    difficulties: [
      { key: "easy", color: "#d3b211" },
      { key: "wild", color: "#3406bc" },
      { key: "team", color: "#c216ce" },
    ],
    flags: [],
    lastUpdated: 0,
  },
  defaults: {
    style: "solo",
    difficulties: ["wild"],
    flags: ["plus"],
    lowerLvlBound: 18,
    upperLvlBound: 22,
  },
  i18n: {
    en: {
      name: "StepManiaX",
      solo: "Solo",
      team: "Team",
      easy: "Easy",
      wild: "Wild",
      plus: "Plus Charts",
      $abbr: { easy: "Easy", wild: "Wild", team: "Team" },
    },
  },
  songs: [
    {
      id: "1",
      name: "Known Song",
      artist: "Somebody",
      genre: "Pop",
      bpm: "140",
      jacket: "smx/Known.jpg",
      charts: [{ style: "solo", lvl: 18, diffClass: "wild" }],
    },
  ],
};

test("import-smx updates known songs and adds new ones", async (t) => {
  const sandbox = createSandbox(t);
  sandbox.writeSongs("smx.json", existing);
  sandbox.route(
    "https://statmaniax.com/api/get_song_data",
    JSON.stringify({
      1: {
        title: "Known Song",
        artist: "Somebody",
        bpm: "140",
        genre: "Pop",
        cover_path: "uploads/songs/Known",
        created_at: "2026-01-01 00:00:00",
        difficulties: { 1: { difficulty: "19", name: "wild" } },
      },
      2: {
        title: "New Song",
        artist: "Newcomer",
        bpm: "100-200",
        genre: "Dance",
        cover_path: "uploads/songs/NewSong",
        created_at: "2026-02-03 04:05:06",
        difficulties: {
          1: { difficulty: "7", name: "easy" },
          2: { difficulty: "9", name: "easy+" },
          3: { difficulty: "15", name: "team" },
          4: { difficulty: "0", name: "" },
        },
      },
    }),
  );
  sandbox.route("https://data.stepmaniax.com/uploads/songs/NewSong/cover.png", {
    file: JACKET,
  });

  const { unexpected } = await sandbox.run("import-smx.mts");

  assert.deepEqual(unexpected, []);
  const { meta, songs } = sandbox.readSongs("smx.json");
  assert.equal(meta.lastUpdated, Date.UTC(2026, 1, 3, 4, 5, 6));
  assert.deepEqual(songs, [
    {
      ...existing.songs[0],
      charts: [{ style: "solo", lvl: 19, diffClass: "wild" }],
    },
    {
      id: "2",
      name: "New Song",
      artist: "Newcomer",
      bpm: "100-200",
      genre: "Dance",
      jacket: "smx/NewSong.jpg",
      charts: [
        { style: "solo", diffClass: "easy", lvl: 7 },
        { style: "solo", diffClass: "easy", lvl: 9, flags: ["plus"] },
        { style: "team", diffClass: "team", lvl: 15 },
      ],
    },
  ]);
  assert.equal(sandbox.jacketWidth("smx/NewSong.jpg"), 128);
});
