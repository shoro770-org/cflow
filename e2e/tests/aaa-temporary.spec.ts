import { expect, test } from "@playwright/test";
import { chooseFile, fixture } from "../support/import.js";
import { signInAs } from "../support/sign-in.js";

// TEMPORARY: finds what loses the chosen file; removed before merge.
test.use({ baseURL: "http://localhost:4185", extraHTTPHeaders: { "x-forwarded-for": "10.1.0.99" } });
test("TC-E2E-003 temporary", async ({ page }) => {
  test.setTimeout(240_000);
  let log: string[] = [];
  page.on("console", (m) => log.push(m.text()));
  page.on("framenavigated", (f) => log.push(`navigated ${f.url()}`));
  page.on("pageerror", (e) => log.push(`error ${e.message}`));
  await page.addInitScript(() => {
    const say = (text: string) => console.log(`${Math.floor(performance.now())} ${text}`);
    const real = window.fetch;
    window.fetch = async (...args) => {
      say(`ask ${String(args[0])}`);
      const response = await real(...args);
      say(`got ${String(args[0])} ${response.status}`);
      return response;
    };
    for (const name of ["pageshow", "pagehide", "change"])
      window.addEventListener(name, (e) => say(`${name} ${(e.target as HTMLInputElement | null)?.files?.length}`), true);
    let last: Element | null = null;
    let shown = "";
    new MutationObserver(() => {
      const now = document.querySelector('[data-testid="import-page"]');
      if (now !== last) say(`import page ${last === null ? "none" : "old"} to ${now === null ? "none" : "new"}`);
      last = now;
      const text = `${document.documentElement.dir} ${document.documentElement.lang} ${document.querySelector('[data-testid="import-file-name"]')?.textContent}`;
      if (text !== shown) say(text);
      shown = text;
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await signInAs(page, "owner");
  await expect(page.getByTestId("overview-title")).toBeVisible();
  let lost = 0;
  let round = 0;
  await page.route("**/api/**", async (route) => {
    // From the 40th round on, answers come in any order.
    if (round >= 40) await new Promise((resolve) => setTimeout(resolve, Math.random() * 400));
    await route.continue().catch(() => undefined);
  });
  for (let n = 0; n < 100; n += 1) {
    round = n;
    await page.goto("/");
    await expect(page.getByTestId("overview-title")).toBeVisible();
    log = [];
    await page.goto("/import?lng=en");
    await chooseFile(page, "a.csv", fixture("imp-ovl-2.csv"));
    await page.getByRole("radio", { name: /^Cal\b/ }).check();
    await page.waitForTimeout(150);
    if ((await page.getByTestId("import-file-name").count()) === 0) {
      lost += 1;
      if (lost <= 3) console.log(`LOST ${n}\n${log.join("\n")}`);
    }
  }
  expect(lost).toBe(0);
});
