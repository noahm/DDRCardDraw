import {
  drawnCharts,
  expect,
  getLocalState,
  makeConfig,
  openLocalSession,
  takeDraw,
  test,
} from "./helpers";

test("a config made in the settings is used for the draw", async ({ page }) => {
  await openLocalSession(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("made by hand");
  await page.getByLabel("Number to draw").fill("3");
  await page.getByLabel("Number to draw").blur();
  await expect
    .poll(async () =>
      Object.values((await getLocalState(page)).config.entities).map((c) => [
        c.name,
        c.chartCount,
      ]),
    )
    .toEqual([
      ["e2e config", 5],
      ["made by hand", 3],
    ]);

  // picked for the next draw, as the last one worked on
  await page.goto("/classic");
  await takeDraw(page, 3);
});

test("eligible charts are listed, charted and filtered by level", async ({
  page,
}) => {
  await openLocalSession(page, makeConfig({ lowerBound: 17, upperBound: 18 }));
  await page.goto("/classic/settings/configs/e2e-config/charts");
  const summary = page.getByText(/^\d+ eligible charts from \d+ songs/);
  await expect(summary).toBeVisible();
  const count = parseInt(await summary.innerText());
  expect(count).toBeGreaterThan(10);

  const listed = page.locator("[data-card-group] [data-card-nav]");
  await expect(listed).toHaveCount(count);
  // one bar per difficulty at each level
  await expect(
    page.locator(".recharts-bar-rectangle path").first(),
  ).toBeVisible();

  await page.getByRole("tab", { name: "Settings" }).click();
  // its label isn't tied to the input, so go by what's next to it
  const minLevel = page
    .locator(".mantine-InputWrapper-root")
    .filter({ hasText: /^Lvl Min/ })
    .getByRole("textbox");
  await minLevel.fill("18");
  await minLevel.blur();
  await page.getByRole("tab", { name: /Eligible charts/ }).click();
  await expect
    .poll(async () => parseInt(await summary.innerText()))
    .toBeLessThan(count);

  await page.goto("/classic");
  await takeDraw(page);
  await expect
    .poll(async () =>
      drawnCharts(await getLocalState(page)).every((c) => c.level === 18),
    )
    .toBe(true);
});
