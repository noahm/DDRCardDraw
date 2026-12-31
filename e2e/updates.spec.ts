import { cards, expect, openLocalSession, takeDraw, test } from "./helpers";

test("the app still opens and draws offline", async ({ page, context }) => {
  await openLocalSession(page);
  // the worker saves its copy of the app while it installs
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const worker = registration.active!;
    if (worker.state === "activated") return;
    await new Promise<void>((resolve) =>
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated") resolve();
      }),
    );
  });
  await context.setOffline(true);
  // the only page it keeps; anywhere else has to be reached from there
  await page.goto("/");
  const toLocalSession = page.getByRole("link", { name: "Classic Mode" });
  const draw = page.getByRole("button", { name: "Draw!" });
  await expect(toLocalSession.or(draw).first()).toBeVisible();
  if (await toLocalSession.isVisible()) await toLocalSession.click();
  await takeDraw(page);
  await expect(cards(page)).toHaveCount(5);
});

test.describe("without a service worker", () => {
  // so the page's request for the latest build can be answered by the test
  test.use({ serviceWorkers: "block" });

  test("offers a reload once a newer build is out", async ({ page }) => {
    await page.clock.install();
    await openLocalSession(page);
    await expect(page.getByRole("button", { name: "Draw!" })).toBeVisible();
    const toast = page.getByText("Update ready");

    await page.clock.fastForward("16:00");
    await expect(toast).toBeHidden();

    await page.route("**/index.html", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<script src="/main.fffff.js"></script>`,
      }),
    );
    await page.clock.fastForward("16:00");
    await expect(toast).toBeVisible();
  });
});
