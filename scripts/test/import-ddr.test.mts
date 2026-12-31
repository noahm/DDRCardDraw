import assert from "node:assert/strict";
import { test } from "node:test";

import type { GameData, Song } from "../../src/models/SongData.ts";
import { createSandbox, JACKET } from "./sandbox.mts";

const KNOWN_ID = "0".repeat(32);
const NEW_ID = "1".repeat(32);
const REMOVED_ID = "6".repeat(32);

const DIFFICULTIES = ["beginner", "basic", "difficult", "expert", "challenge"];

function gameData(name: string, songs: Song[]): GameData {
  return {
    meta: {
      styles: ["single", "double"],
      difficulties: DIFFICULTIES.map((key) => ({ key, color: "#ffffff" })),
      flags: ["unlock", "shock"],
      folders: ["Newest Mix", "Older Mix"],
      lastUpdated: 0,
    },
    defaults: {
      style: "single",
      difficulties: ["expert"],
      flags: [],
      lowerLvlBound: 1,
      upperLvlBound: 19,
    },
    i18n: { en: { name, $abbr: {} } },
    songs,
  };
}

const known: Song = {
  id: KNOWN_ID,
  name: "Known Song",
  artist: "Somebody",
  bpm: "140",
  folder: "Older Mix",
  jacket: "ddr_world/Known Song.jpg",
  remyLink: "https://remywiki.com/Known_Song",
  charts: [
    { style: "single", diffClass: "basic", lvl: 5, flags: ["shock"] },
    { style: "single", diffClass: "expert", lvl: 14, flags: ["unlock"] },
  ],
};

const removed: Song = {
  ...known,
  id: REMOVED_ID,
  name: "Removed Song",
  charts: [{ style: "single", diffClass: "basic", lvl: 3 }],
};

/** one song in the list on e-amusement GATE, by difficulty in SP order */
function eagateSong(id: string, name: string, artist: string, sp: number[]) {
  const levels = sp.map(
    (lvl, i) =>
      `<div class="diff ${DIFFICULTIES[i].toUpperCase()}"><span class="level">${lvl || "-"}</span></div>`,
  );
  return `<tr class="data"><td class="chart"><div class="music-container">
    <img class="left-image" src="/game/ddr/ddrworld/images/binary_jk.html?img=${id}&kind=2">
    <div class="music-title">${name}</div><div class="artist">${artist}</div>
    <div class="diff-style-container"><div class="label">SP</div>${levels.join("")}</div>
  </div></td></tr>`;
}

/** one song in the zenius-i-vanisher list, which has a column per difficulty */
function zivSong(name: string, translation: string, bpm: string) {
  return `<tr>
    <td><a href="songdb.php?songid=1"><span onmouseover="this.innerHTML='${translation}';">${name}</span></a><br>Somebody</td>
    <td>${bpm}</td>${"<td>-</td>".repeat(9)}
  </tr>`;
}

test("import-ddr combines all of its sources", async (t) => {
  const sandbox = createSandbox(t);
  sandbox.writeSongs("ddr_world.json", gameData("World", [known, removed]));
  sandbox.writeSongs("ddr_grand_prix.json", gameData("Grand Prix", []));

  const eagate = "https://p.eagate.573.jp/game";
  sandbox.route(
    `${eagate}/ddr/ddrworld/music/index.html?filter=7&offset=0`,
    `<table>
      ${eagateSong(KNOWN_ID, "Known Song", "Somebody", [0, 5, 0, 15, 0])}
      ${eagateSong(NEW_ID, "New Song", "Newcomer", [2, 0, 0, 12, 0])}
    </table>`,
  );
  sandbox.route(
    `${eagate}/ddr/ddrworld/images/binary_jk.html?kind=1&img=${NEW_ID}`,
    { file: JACKET },
  );
  sandbox.route(
    `${eagate}/eacddr/konaddr/info/mlist.html`,
    `<table><tr><td>Known Song</td><td>Somebody</td></tr></table>`,
  );

  const sanbaiSongs = [
    {
      song_id: KNOWN_ID,
      song_name: "Known Song",
      version_num: 19,
      ratings: [0, 5, 0, 15, 0, 0, 0, 0, 0],
      tiers: [1, 1, 1, 0.25, 1, 1, 1, 1, 1],
    },
    {
      song_id: NEW_ID,
      song_name: "New Song",
      version_num: 20,
      lock_types: [280, 280, 280, 280, 280, 280, 280, 280, 280],
      ratings: [2, 0, 0, 12, 0, 0, 0, 13, 0],
      tiers: [1, 1, 1, 1, 1, 1, 1, 1, 1],
    },
    {
      song_id: REMOVED_ID,
      song_name: "Removed Song",
      version_num: 1,
      deleted: 1,
      ratings: [0, 3, 0, 0, 0, 0, 0, 0, 0],
      tiers: [1, 1, 1, 1, 1, 1, 1, 1, 1],
    },
  ];
  sandbox.route(
    "https://3icecream.com/js/songdata.js",
    `var ALL_SONG_DATA=${JSON.stringify(sanbaiSongs)};const SONG_DATA_LAST_UPDATED_unixms=1700000000000;`,
  );

  sandbox.route(
    "https://zenius-i-vanisher.com/v5.2/gamedb.php?gameid=6561&show_notecounts=1&sort=&sort_order=asc",
    `<table>
      <tr><th colspan="11"><span>1 Songs</span></th></tr>
      ${zivSong("New Song", "Shin Kyoku", "150")}
      <tr><th colspan="11"><span>1 Songs</span></th></tr>
      ${zivSong("Known Song", "Shitteru Kyoku", "140")}
    </table>`,
  );

  for (const [slug, bpm] of [
    ["Known_Song", "140"],
    ["New_Song", "150"],
  ]) {
    sandbox.route(
      `https://remywiki.com/${slug}`,
      `<head><link rel="canonical" href="https://remywiki.com/${slug}"></head>
      <div id="mw-content-text"><p>Artist: Whoever<br>BPM: ${bpm}<br></p></div>
      <a href="/Category:DanceDanceRevolution_Songs">DDR</a>`,
    );
  }

  const { unexpected } = await sandbox.run("import-ddr.mts");

  assert.deepEqual(unexpected, []);
  const world = sandbox.readSongs("ddr_world.json");
  assert.equal(world.meta.lastUpdated, 1700000000000);
  const expectedKnown = {
    ...known,
    name_translation: "Shitteru Kyoku",
    charts: [
      { style: "single", diffClass: "basic", lvl: 5, flags: ["shock"] },
      // unlocked, as e-amusement lists it, and rerated by both
      { style: "single", diffClass: "expert", lvl: 15, sanbaiTier: 15.25 },
    ],
  };
  assert.deepEqual(world.songs, [
    expectedKnown,
    {
      id: NEW_ID,
      name: "New Song",
      name_translation: "Shin Kyoku",
      artist: "Newcomer",
      bpm: "150",
      folder: "Newest Mix",
      flags: ["unlock"],
      jacket: "ddr_world/New Song.jpg",
      remyLink: "https://remywiki.com/New_Song",
      charts: [
        { style: "single", diffClass: "beginner", lvl: 2 },
        { style: "single", diffClass: "expert", lvl: 12 },
        { style: "double", diffClass: "expert", lvl: 13 },
      ],
    },
  ]);
  assert.equal(sandbox.jacketWidth("ddr_world/New Song.jpg"), 128);

  // GRAND PRIX lists only names, and takes the rest from WORLD
  const { songs: gpSongs } = sandbox.readSongs("ddr_grand_prix.json");
  assert.equal(gpSongs.length, 1);
  const { charts, ...gpSong } = gpSongs[0];
  assert.deepEqual(charts, []);
  assert.equal(gpSong.id, KNOWN_ID);
  assert.equal(gpSong.name_translation, "Shitteru Kyoku");
  assert.equal(gpSong.remyLink, known.remyLink);
});
