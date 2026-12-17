import { expect, test } from "@playwright/test";

test("TC-I18N-001 FR-SET-02#1 NFR-I18N-01 Hebrew RTL baseline of the login screen", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(page).toHaveScreenshot(`login-rtl-${width}x${height}.png`);
  }
});

test("TC-E2E-015 FR-SET-02#1 Hebrew RTL and English LTR switch mirrors the shell", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/login");
  const html = page.locator("html");
  const card = page.locator("main, [class*=Paper]").first();
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveAttribute("lang", "he");

  await page.getByTestId("language-switch").click();
  await expect(html).toHaveAttribute("dir", "ltr");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(card).toBeVisible();
  // Text alignment follows the reading direction (logical start).
  const align = await page.locator("h1").evaluate((element) => getComputedStyle(element).direction);
  expect(align).toBe("ltr");
  await expect(page).toHaveScreenshot("login-ltr-1280x800.png");

  await page.getByTestId("language-switch").click();
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveAttribute("lang", "he");
  expect(await page.locator("h1").evaluate((element) => getComputedStyle(element).direction)).toBe(
    "rtl",
  );
});
