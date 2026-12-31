import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import type { ConfigState } from "../src/state/config.slice";
import type { AppState } from "../src/state/root-reducer";
import type { DrawnChart } from "../src/models/Drawing";

export { expect };

const LOCAL_STATE_KEY = "ddrtools.classic.state";

/** Keep analytics, fonts and data APIs out of it: only our own servers count. */
export async function blockExternalRequests(context: BrowserContext) {
  await context.route(
    (url) => url.hostname !== "localhost" && url.protocol.startsWith("http"),
    (route) => route.abort(),
  );
}

/** Collects anything that went wrong in a page, to be asserted on at the end. */
export function watchForErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`uncaught: ${e.message}`));
  page.on("console", (m) => {
    // blocked external requests are logged as failed resources
    if (m.type() === "error" && !m.text().startsWith("Failed to load")) {
      errors.push(`console: ${m.text()}`);
    }
  });
  return errors;
}

/** every test fails if the page logs an error, even if it otherwise works */
export const test = base.extend<{ pageErrors: string[] }>({
  context: async ({ context }, provide) => {
    await blockExternalRequests(context);
    await provide(context);
  },
  pageErrors: [
    async ({ page }, provide) => {
      const errors = watchForErrors(page);
      await provide(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * A config to draw from. Spelled out here instead of imported from the app, so
 * that these stand in for what's already saved in people's browsers.
 */
export function makeConfig(overrides: Partial<ConfigState> = {}): ConfigState {
  return {
    id: "e2e-config",
    name: "e2e config",
    gameKey: "ddr_world",
    chartCount: 5,
    playerPicks: 0,
    lowerBound: 14,
    upperBound: 16,
    useWeights: false,
    orderByAction: true,
    weights: [],
    probabilityBucketCount: null,
    forceDistribution: true,
    constrainPocketPicks: true,
    style: "single",
    folders: [],
    difficulties: ["difficult", "expert", "challenge"],
    flags: [],
    cutoffDate: "",
    chartSort: "drawn",
    defaultPlayersPerDraw: 2,
    useGranularLevels: false,
    ...overrides,
  };
}

/** Opens the local session with a config already saved in it. */
export async function openLocalSession(page: Page, config = makeConfig()) {
  await page.addInitScript(
    ([key, value]) => {
      // only the first load, so that reloads show what the app itself saved
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    },
    [
      LOCAL_STATE_KEY,
      JSON.stringify({
        config: { ids: [config.id], entities: { [config.id]: config } },
      }),
    ],
  );
  await page.goto("/classic");
}

export async function getLocalState(page: Page): Promise<AppState> {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    LOCAL_STATE_KEY,
  );
}

/** every drawn card on the page */
export function cards(page: Page): Locator {
  return page.locator("[data-card-group] [data-card-nav]");
}

/**
 * Takes a draw. Drawing may ask for details in a dialog first or happen right
 * away, depending on the mode, so go along with whichever it is.
 */
export async function takeDraw(page: Page, expectedCards = 5) {
  const before = await cards(page).count();
  await page.getByRole("button", { name: "Draw!" }).click();
  const create = page.getByRole("button", { name: "Create", exact: true });
  const nextCard = cards(page).nth(before);
  await expect(create.or(nextCard).first()).toBeVisible();
  if (await create.isVisible()) {
    // nothing is chosen until a config has been used or edited once
    const config = page.getByRole("dialog").getByRole("combobox").first();
    if (!(await config.inputValue())) await config.selectOption({ index: 1 });
    await create.click();
  }
  await expect(cards(page)).toHaveCount(before + expectedCards);
}

/** charts in the newest draw, with real charts only */
export function drawnCharts(state: AppState): DrawnChart[] {
  const drawings = Object.values(state.drawings.entities);
  return drawings
    .flatMap((d) => Object.values(d.subDrawings))
    .flatMap((set) => set.charts)
    .filter((c) => c.type === "DRAWN");
}

/** Clicks through a card's menu, e.g. `["Veto", "P1"]`. */
export async function cardAction(card: Locator, path: string[]) {
  const page = card.page();
  // the title takes up the middle, and may hold labels with their own buttons
  await card.click({ position: { x: 8, y: 8 } });
  for (const [i, label] of path.entries()) {
    const item = page.getByRole("menuitem", { name: label, exact: true });
    // submenus open on hover
    if (i < path.length - 1) await item.hover();
    else await item.click();
  }
}
