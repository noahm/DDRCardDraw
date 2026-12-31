import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import type { AppState } from "../src/state/root-reducer";
import {
  blockExternalRequests,
  cardAction,
  cards,
  drawnCharts,
  expect,
  takeDraw,
  test,
  watchForErrors,
} from "./helpers";

async function getRoomState(page: Page, room: string): Promise<AppState> {
  const res = await page.request.get(
    `http://localhost:1999/parties/main/${room}`,
  );
  return res.json();
}

/** a room starts out empty, and a config is needed to draw from */
async function addConfig(page: Page, room: string) {
  await page.goto(`/e/${room}/settings/configs`);
  await page.getByRole("button", { name: "New config" }).click();
  await expect
    .poll(async () => (await getRoomState(page, room)).config?.ids.length)
    .toBe(1);
  await page.goto(`/e/${room}`);
}

test("everyone in an event sees the same draw", async ({ page, browser }) => {
  const room = `e2e-${randomUUID()}`;
  await addConfig(page, room);

  const context = await browser.newContext();
  await blockExternalRequests(context);
  const other = await context.newPage();
  const otherErrors = watchForErrors(other);
  await other.goto(`/e/${room}`);

  await takeDraw(page);
  await expect(cards(other)).toHaveCount(5);
  expect(await cards(other).allInnerTexts()).toEqual(
    await cards(page).allInnerTexts(),
  );

  // and changes come back the other way
  const charts = drawnCharts(await getRoomState(page, room));
  await cardAction(cards(other).first(), ["Veto", "P1"]);
  await expect(page.locator("[class*=vetoed]")).toHaveCount(1);
  const [drawing] = Object.values(
    (await getRoomState(page, room)).drawings.entities,
  );
  expect(Object.keys(drawing.bans)).toEqual([charts[0].id]);

  // the server is what remembers it, not the browser
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(cards(page)).toHaveCount(5);
  await expect(page.locator("[class*=vetoed]")).toHaveCount(1);

  expect(otherErrors).toEqual([]);
  await context.close();
});

test("stream sources show an event's draws", async ({ page }) => {
  const room = `e2e-${randomUUID()}`;
  await addConfig(page, room);
  await takeDraw(page);
  const charts = drawnCharts(await getRoomState(page, room));

  await page.goto(`/e/${room}/source/drawn-charts/list?all`);
  for (const chart of charts) {
    await expect(page.getByText(chart.name, { exact: true })).toBeVisible();
  }
});
