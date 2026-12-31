import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import {
  cardAction,
  cards,
  drawnCharts,
  expect,
  getLocalState,
  makeConfig,
  openLocalSession,
  takeDraw,
  test,
} from "./helpers";

const GAMES = [
  makeConfig(),
  makeConfig({
    gameKey: "smx",
    style: "solo",
    difficulties: ["wild", "hard"],
    lowerBound: 18,
    upperBound: 22,
  }),
  makeConfig({
    gameKey: "pump-phoenix",
    style: "solo",
    difficulties: ["S", "D"],
    flags: ["cut:2"],
    lowerBound: 14,
    upperBound: 20,
  }),
  makeConfig({
    gameKey: "iidx",
    difficulties: ["another"],
    lowerBound: 10,
    upperBound: 12,
  }),
  makeConfig({
    gameKey: "sdvx_nabla",
    difficulties: ["exhaust", "maximum"],
    flags: ["radar-peak:peak", "radar-peak:notes"],
    lowerBound: 16,
    upperBound: 19,
  }),
];

for (const config of GAMES) {
  test(`draws ${config.gameKey} charts that match the config`, async ({
    page,
  }) => {
    await openLocalSession(page, config);
    await takeDraw(page);

    await expect
      .poll(async () => drawnCharts(await getLocalState(page)).length)
      .toBe(5);
    const charts = drawnCharts(await getLocalState(page));
    expect(new Set(charts.map((c) => c.id)).size).toBe(5);
    for (const [i, chart] of charts.entries()) {
      expect(chart.level).toBeGreaterThanOrEqual(config.lowerBound);
      expect(chart.level).toBeLessThanOrEqual(config.upperBound);
      await expect(cards(page).nth(i)).toContainText(chart.name);
    }

    // jackets are css backgrounds, so nothing else would notice them missing
    const urls = await cards(page).evaluateAll((els) =>
      els
        .map((el) => getComputedStyle(el).backgroundImage)
        .map((bg) => /url\("(.+?)"\)/.exec(bg)?.[1])
        .filter((url) => url !== undefined),
    );
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect((await page.request.get(url)).status(), url).toBe(200);
    }
  });
}

test("weights decide which levels are drawn", async ({ page }) => {
  await openLocalSession(
    page,
    makeConfig({
      useWeights: true,
      weights: weightsFor({ 14: 0, 15: 1, 16: 0 }),
    }),
  );
  await takeDraw(page);
  await expect
    .poll(async () =>
      drawnCharts(await getLocalState(page)).map((c) => c.level),
    )
    .toEqual([15, 15, 15, 15, 15]);
});

/** saved weights are positional, starting from the config's lowest level */
function weightsFor(byLevel: Record<number, number>) {
  return Object.keys(byLevel)
    .map(Number)
    .sort((a, b) => a - b)
    .map((level) => byLevel[level]);
}

test("cards can be protected, vetoed, replaced, won and redrawn", async ({
  page,
}) => {
  await openLocalSession(page, makeConfig({ orderByAction: false }));
  await takeDraw(page);
  const names = (await savedCharts(page)).map((c) => c.name);

  await cardAction(cards(page).nth(0), ["Protect", "P1"]);
  await cardAction(cards(page).nth(1), ["Veto", "P2"]);
  await cardAction(cards(page).nth(2), ["Pick Winner", "P1"]);

  await cardAction(cards(page).nth(3), ["Pocket Pick", "P2"]);
  const search = page.getByPlaceholder("Find a song...");
  await search.fill("MAX 300");
  const result = page.getByRole("dialog").getByText("MAX 300", { exact: true });
  await expect(result.first()).toBeVisible();
  await search.press("Enter");
  await expect(cards(page).nth(3)).toContainText("MAX 300");

  await cardAction(cards(page).nth(4), ["Redraw this chart"]);
  await expect
    .poll(async () => (await savedCharts(page))[4].name)
    .not.toBe(names[4]);

  const drawing = await onlyDrawing(page);
  const [p1, p2] = drawing.meta.players.map((p) => p.id);
  const ids = (await savedCharts(page)).map((c) => c.id);
  const set = Object.values(drawing.subDrawings)[0];
  expect(set).toBeDefined();
  expect(drawing.protects[ids[0]]?.player).toBe(p1);
  expect(drawing.bans[ids[1]]?.player).toBe(p2);
  expect(drawing.winners[ids[2]]).toBe(p1);
  expect(drawing.pocketPicks[ids[3]]?.player).toBe(p2);

  // all of it survives a reload
  const before = await cards(page).allInnerTexts();
  await page.reload();
  await expect(cards(page)).toHaveCount(5);
  expect(await cards(page).allInnerTexts()).toEqual(before);
});

async function savedCharts(page: Page) {
  return drawnCharts(await getLocalState(page));
}

async function onlyDrawing(page: Page) {
  const { entities } = (await getLocalState(page)).drawings;
  const all = Object.values(entities);
  expect(all).toHaveLength(1);
  return all[0];
}

test("a draw can be saved as an image", async ({ page }) => {
  await page.addInitScript(() => {
    // copying is tried first, and whether it's allowed varies by environment
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await openLocalSession(page);
  await takeDraw(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save Image" }).click();
  const file = await (await download).path();

  const png = await readFile(file);
  // decoded in the page, to look at what was actually painted
  const image = await page.evaluate(async (base64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${base64}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    }
    return { width: img.width, height: img.height, colors: colors.size };
  }, png.toString("base64"));
  expect(image.width).toBeGreaterThan(1000);
  expect(image.height).toBeGreaterThan(200);
  // jackets and all, rather than a blank or flat-colored card
  expect(image.colors).toBeGreaterThan(500);
});

test("a draw can be saved as csv", async ({ page }) => {
  await openLocalSession(page);
  await takeDraw(page);
  const charts = await savedCharts(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf-8");
  const [header, ...rows] = csv.split("\r\n");
  expect(header).toBe("name,diff,lvl,sanbaiLvl,bpm,artist,sanbai_url");
  expect(rows).toHaveLength(5);
  for (const [i, row] of rows.entries()) {
    const name = charts[i].name;
    const quoted = /[",]/.test(name) ? `"${name.replaceAll('"', '""')}"` : name;
    expect(row.startsWith(`${quoted},`), row).toBe(true);
  }
});

test.describe("in Japanese", () => {
  test.use({ locale: "ja" });
  test("the interface is translated", async ({ page }) => {
    await openLocalSession(page);
    await expect(page.getByRole("button", { name: "ドロー！" })).toBeVisible();
  });
});
