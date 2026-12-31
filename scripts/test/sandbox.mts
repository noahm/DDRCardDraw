import { execFile } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { validate } from "jsonschema";

import type { GameData } from "../../src/models/SongData.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "../..");

/** any real image will do as a jacket: this one is 256px wide */
export const JACKET = join(REPO, "src/assets/ddr-tools-256.png");

/**
 * A throwaway copy of the parts of this repo an import script touches. Scripts
 * write to paths relative to themselves, so run from here they can't change
 * the real song data or jackets.
 */
export function createSandbox(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "import-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, "repo");

  cpSync(join(REPO, "scripts"), join(repo, "scripts"), {
    recursive: true,
    // scrapers leave downloads from past runs in here
    filter: (path) => !/scraping[\\/](sanbai|textage)$/.test(path),
  });
  for (const file of ["package.json", ".oxfmtrc.json"]) {
    cpSync(join(REPO, file), join(repo, file));
  }
  symlinkSync(join(REPO, "node_modules"), join(repo, "node_modules"), "dir");
  mkdirSync(join(repo, "src/songs"), { recursive: true });
  mkdirSync(join(repo, "src/assets/jackets"), { recursive: true });

  const routesFile = join(root, "routes.json");
  const unexpectedFile = join(root, "unexpected.txt");
  const routes: Record<string, string> = {};
  let bodies = 0;

  return {
    /** outside the repo, where some scripts look for source data */
    root,
    repo,
    writeSongs(name: string, data: GameData) {
      writeFileSync(join(repo, "src/songs", name), JSON.stringify(data));
    },
    /** the written song data, once it's been checked against the schema */
    readSongs(name: string): GameData {
      const data = JSON.parse(
        readFileSync(join(repo, "src/songs", name), "utf-8"),
      );
      const schema = JSON.parse(
        readFileSync(join(REPO, "songs.schema.json"), "utf-8"),
      );
      validate(data, schema, { throwAll: true });
      return data;
    },
    jacketWidth(jacket: string) {
      return jpegWidth(readFileSync(join(repo, "src/assets/jackets", jacket)));
    },
    /** answer requests for `url` with a string, or with a file by its path */
    route(url: string, body: string | { file: string }) {
      if (typeof body !== "string") {
        routes[url] = body.file;
        return;
      }
      const file = join(root, `body-${bodies++}`);
      writeFileSync(file, body);
      routes[url] = file;
    },
    /** @returns the urls it asked for that had no route */
    async run(script: string, args: string[] = []) {
      writeFileSync(routesFile, JSON.stringify(routes));
      const output = await new Promise<string>((done, fail) => {
        execFile(
          process.execPath,
          [
            "--import",
            join(HERE, "mock-fetch.mjs"),
            `scripts/${script}`,
            ...args,
          ],
          {
            cwd: repo,
            timeout: 60_000,
            env: {
              ...process.env,
              ROUTES_FILE: routesFile,
              UNEXPECTED_FILE: unexpectedFile,
            },
          },
          (error, stdout, stderr) => {
            const all = `${stdout}\n${stderr}`;
            if (error) fail(new Error(`${script} failed\n${all}`));
            else done(all);
          },
        );
      });
      const unexpected = existsSync(unexpectedFile)
        ? readFileSync(unexpectedFile, "utf-8").trim().split("\n")
        : [];
      return { output, unexpected };
    },
  };
}

/** read from the image's frame header, to not rely on what's being tested */
function jpegWidth(jpeg: Buffer) {
  if (jpeg.readUInt16BE(0) !== 0xffd8) throw new Error("not a jpeg");
  let offset = 2;
  while (offset < jpeg.length) {
    const marker = jpeg.readUInt16BE(offset);
    if (marker >= 0xffc0 && marker <= 0xffc2) {
      return jpeg.readUInt16BE(offset + 7);
    }
    offset += 2 + jpeg.readUInt16BE(offset + 2);
  }
  throw new Error("no frame header");
}
