import assert from "node:assert/strict";
import { cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";

import { createSandbox, JACKET } from "./sandbox.mts";

/** the version import-pump.mjs asks for, and one it doesn't build on */
const PHOENIX = 187;
const UNRELATED = 999;

/** just the tables and columns of a pumpout dump that the import reads */
function writePumpoutDb(path: string) {
  const db = new Database(path);
  db.exec(`
    CREATE TABLE cut (cutId INTEGER, internalTitle TEXT, sortOrder INTEGER);
    CREATE TABLE version (versionId INTEGER, sortOrder INTEGER);
    CREATE TABLE _derived_versionAncestor (versionId INTEGER, ancestorId INTEGER);
    CREATE TABLE mode (modeId INTEGER, internalTitle TEXT, internalAbbreviation TEXT,
      internalHexColor TEXT, routine INTEGER, coOp INTEGER, performance INTEGER, sortOrder INTEGER);
    CREATE TABLE song (songId INTEGER, internalTitle TEXT, cutId INTEGER);
    CREATE TABLE songVersion (songId INTEGER, versionId INTEGER, operationId INTEGER);
    CREATE TABLE songCard (songCardId INTEGER, songId INTEGER, path TEXT);
    CREATE TABLE songCardVersion (songCardId INTEGER, versionId INTEGER, operationId INTEGER);
    CREATE TABLE artist (artistId INTEGER, internalTitle TEXT);
    CREATE TABLE songArtist (songId INTEGER, artistId INTEGER, prefix TEXT, sortOrder INTEGER);
    CREATE TABLE songBpm (songBpmId INTEGER, bpmMin REAL, bpmMax REAL);
    CREATE TABLE songBpmVersion (songId INTEGER, songBpmId INTEGER, versionId INTEGER);
    CREATE TABLE chart (chartId INTEGER, songId INTEGER);
    CREATE TABLE chartVersion (chartId INTEGER, versionId INTEGER, operationId INTEGER);
    CREATE TABLE chartRating (chartRatingId INTEGER, difficultyId INTEGER, modeId INTEGER);
    CREATE TABLE chartRatingVersion (chartId INTEGER, chartRatingId INTEGER, versionId INTEGER);
    CREATE TABLE label (labelId INTEGER, internalTitle TEXT, sortOrder INTEGER);
    CREATE TABLE chartLabel (chartId INTEGER, labelId INTEGER);

    INSERT INTO cut VALUES (2, 'Normal', 1), (3, 'Remix', 2);
    INSERT INTO version VALUES (${PHOENIX}, 10), (${UNRELATED}, 11);
    INSERT INTO _derived_versionAncestor VALUES (${PHOENIX}, ${PHOENIX});
    INSERT INTO mode VALUES
      (1, 'Single', 'S', '#ff0000', 0, 0, 0, 1),
      (2, 'Co-Op', 'C', '#ffff00', 0, 1, 0, 2);

    -- operation 2 is a removal
    INSERT INTO song VALUES (10, 'Two Artists', 2), (11, 'Removed', 2), (12, 'Elsewhere', 2);
    INSERT INTO songVersion VALUES (10, ${PHOENIX}, 1), (11, ${PHOENIX}, 2), (12, ${UNRELATED}, 1);
    INSERT INTO songCard VALUES (100, 10, '/img/card/Phoenix_10.png');
    INSERT INTO songCardVersion VALUES (100, ${PHOENIX}, 1);
    INSERT INTO artist VALUES (1, 'First'), (2, 'Second');
    INSERT INTO songArtist VALUES (10, 1, NULL, 1), (10, 2, 'feat.', 2);
    INSERT INTO songBpm VALUES (1, 90, 180);
    INSERT INTO songBpmVersion VALUES (10, 1, ${PHOENIX});

    INSERT INTO chart VALUES (1000, 10), (1001, 10), (1002, 10);
    INSERT INTO chartVersion VALUES (1000, ${PHOENIX}, 1), (1001, ${PHOENIX}, 1), (1002, ${PHOENIX}, 2);
    INSERT INTO chartRating VALUES (1, 17, 1), (2, 3, 2);
    INSERT INTO chartRatingVersion VALUES (1000, 1, ${PHOENIX}), (1001, 2, ${PHOENIX}), (1002, 1, ${PHOENIX});
    INSERT INTO label VALUES (1, 'UNLOCK REQUIRED', 1), (2, 'SOMETHING ELSE', 2);
    INSERT INTO chartLabel VALUES (1000, 1), (1000, 2);
  `);
  db.close();
}

test("import-pump reads the current version's songs from pumpout", async (t) => {
  const sandbox = createSandbox(t);
  const updates = join(sandbox.root, "pumpout-db-updates");
  mkdirSync(join(updates, "db"), { recursive: true });
  mkdirSync(join(updates, "img_big"));
  writePumpoutDb(join(updates, "db/pumpout-phoenix-2.01.db"));
  cpSync(JACKET, join(updates, "img_big/Phoenix_10.png"));

  const { output, unexpected } = await sandbox.run("import-pump.mjs");

  assert.deepEqual(unexpected, []);
  // it exits cleanly without the database, which would leave nothing to read
  assert.doesNotMatch(output, /No local data found/);
  const { meta, songs, i18n } = sandbox.readSongs("pump-phoenix.json");
  assert.deepEqual(songs, [
    {
      id: "10",
      name: "Two Artists",
      artist: "First feat. Second",
      bpm: "90-180",
      jacket: "pump/10.jpg",
      flags: ["cut:2"],
      charts: [
        { lvl: 17, diffClass: "S", style: "solo", flags: ["unlock"] },
        { lvl: 1, diffClass: "C3", style: "coop" },
      ],
    },
  ]);
  assert.deepEqual(
    meta.difficulties.map((d) => d.key),
    ["S", "C2", "C3", "C4", "C5"],
  );
  assert.equal(i18n.en["cut:2"], "Arcade Cut");
  assert.equal(sandbox.jacketWidth("pump/10.jpg"), 128);
});
