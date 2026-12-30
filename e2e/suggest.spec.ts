import { expect, test } from "@playwright/test";

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

// Needs a server started with GEMINI_API_KEY (and AI_BASE_URL, to use a stand-in for the model).
test("a suggested script: ask, undo one line, use it, then lose time on the day", async ({ browser }) => {
  test.setTimeout(120_000);
  const mina = await (await browser.newContext(phone)).newPage();
  await mina.goto("/");
  await mina.getByRole("button", { name: "Try it with a sample team" }).click();
  await expect(mina.getByRole("heading", { name: "You ran 1:24 over" })).toBeVisible();
  const tomas = await (await browser.newContext(phone)).newPage();
  await tomas.goto(mina.url());
  for (const [page, name] of [[mina, "Mina"], [tomas, "Tomas"]] as const) {
    await page.getByText(name, { exact: true }).and(page.locator(".who label")).click();
    const ask = page.getByRole("button", { name: "Suggest what to cut" });
    test.skip(!(await ask.isVisible()), "this server has no model");
    // A sentence crossed out by hand stays crossed out.
    const mine = page.locator(".line").first();
    await mine.click();
    await expect(mine).toHaveAttribute("aria-pressed", "true");
    await ask.click();
    await expect(page.getByRole("heading", { name: /That's enough/ })).toBeVisible({ timeout: 40_000 });
    await page.screenshot({ path: `shots/15-suggest-${name}.png`, fullPage: true });
    await expect(mine).toHaveAttribute("aria-pressed", "true");
  }
  // One tap brings a sentence back, and it stays back after a reload and a new suggestion.
  const cuts = mina.locator('.line[aria-pressed="true"]');
  const count = await cuts.count();
  expect(count).toBeGreaterThan(0);
  await cuts.first().click();
  await expect(cuts).toHaveCount(count - 1);
  await mina.waitForTimeout(800);
  await mina.reload();
  await expect(cuts).toHaveCount(count - 1);
  await mina.getByRole("button", { name: "Suggest what to cut" }).click();
  await expect(mina.getByRole("heading", { name: /That's enough/ })).toBeVisible();
  await expect(mina.locator(".line").first()).toHaveAttribute("aria-pressed", "false");
  await expect(mina.getByRole("button", { name: "Use these times" })).toBeEnabled();

  await mina.getByRole("button", { name: "Use these times" }).click();
  await mina.getByRole("button", { name: /10 times speed/ }).click();
  await mina.getByRole("button", { name: "Following a recorded talk. Stop" }).click();
  await expect(tomas.getByRole("heading", { name: "Tomas, you'll have" })).toBeVisible({ timeout: 8000 });
  await expect(tomas.getByRole("heading", { name: /^Leave out to fit/ })).toBeVisible({ timeout: 30_000 });
  await tomas.screenshot({ path: "shots/16-skip-now.png", fullPage: true });
  expect(await tomas.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
