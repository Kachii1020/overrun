import { type Browser, expect, type Page, test } from "@playwright/test";

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const shot = (page: Page, name: string) => page.screenshot({ path: `shots/${name}.png`, fullPage: true });

async function join(browser: Browser, url: string, name: string) {
  const page = await (await browser.newContext(phone)).newPage();
  await page.goto(url);
  await page.getByText(name, { exact: true }).and(page.locator(".who label")).click();
  return page;
}

test("the sample team: result, shared lock, apply, live on three phones", async ({ browser }) => {
  test.setTimeout(150_000);
  const lead = await (await browser.newContext(phone)).newPage();
  const problems: string[] = [];
  lead.on("pageerror", (e) => problems.push(e.message));
  lead.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await lead.goto("/");
  await shot(lead, "1-home");
  await lead.getByRole("button", { name: "Try it with a sample team" }).click();
  await expect(lead.getByRole("heading", { name: "You ran 1:24 over" })).toBeVisible();
  await shot(lead, "2-result-team");

  const mina = await join(browser, lead.url(), "Mina");
  const tomas = await join(browser, lead.url(), "Tomas");
  await expect(mina.getByRole("heading", { name: "Mina, cut 43 seconds" })).toBeVisible();
  await expect(tomas.getByRole("heading", { name: /Tomas, cut \d+ seconds/ })).toBeVisible();
  await shot(mina, "3-result-mina");

  // Mina protects her opening; everyone's numbers move without a reload.
  const before = await tomas.getByRole("heading", { level: 1 }).textContent();
  await mina.getByLabel("Don't cut this part").first().click();
  await expect(mina.getByRole("heading", { name: "Mina, you're fine as you are" })).toBeVisible();
  await expect(tomas.getByRole("heading", { level: 1 })).not.toHaveText(before!, { timeout: 8000 });
  await mina.getByLabel("Don't cut this part").first().click();
  await expect(tomas.getByRole("heading", { level: 1 })).toHaveText(before!, { timeout: 8000 });

  // Mina picks sentences to leave out; the team sees how far along she is.
  await expect(mina.getByRole("heading", { name: "Tap sentences to leave out 43 seconds" })).toBeVisible();
  await mina.getByRole("button", { name: "There was a student with a suitcase and a dead phone." }).click();
  await expect(mina.getByRole("heading", { name: /\d+ seconds found, \d+ to go/ })).toBeVisible();
  for (const start of ["In the daytime", "You wait ten", "At night the next", "It is cancelled", "The control room has", "We have seen it", "We all did the same", "We looked down"])
    await mina.getByRole("button", { name: new RegExp(`^${start}`) }).click();
  await expect(mina.getByRole("heading", { name: /That's enough/ })).toBeVisible();
  await expect(tomas.getByText("Found enough to leave out")).toBeVisible({ timeout: 8000 });
  await shot(mina, "13-trim");

  await lead.getByRole("button", { name: "Use these times" }).click();
  await expect(lead.getByRole("heading", { name: "The plan fits 10:00 exactly" })).toBeVisible();
  await shot(lead, "4-plan");

  // Live at 10 times speed. Mina's 1:52 lasts 11 real seconds; she runs past it.
  await lead.getByRole("button", { name: /10 times speed/ }).click();
  await lead.getByRole("button", { name: "Following a recorded talk. Stop" }).click();
  await expect(tomas.getByRole("heading", { name: "Tomas, you'll have" })).toBeVisible({ timeout: 8000 });
  await expect(tomas.locator(".big")).toHaveText("1:53");
  await shot(tomas, "5-live-waiting");
  await expect(mina.locator(".late")).toBeVisible({ timeout: 20_000 });
  await lead.waitForTimeout(3000);
  await Promise.all([shot(mina, "6-live-over"), shot(tomas, "7-live-recut"), shot(lead, "8-live-team")]);
  await expect(tomas.locator(".big")).not.toHaveText("1:53");
  expect(await mina.locator(".stage").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(200, 16, 46)");
  for (const page of [mina, tomas, lead])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(tomas.getByText(/less than planned/)).toBeVisible();

  // Two people tap at the same moment: the talk moves on once, to Ken, not to Sofia.
  await Promise.all([
    lead.getByRole("button", { name: "Ken starts" }).click(),
    mina.getByRole("button", { name: "Ken starts" }).click(),
  ]);
  for (const page of [lead, mina, tomas])
    await expect(page.getByText(/Ken/).first()).toBeVisible({ timeout: 5000 });
  await expect(lead.getByRole("button", { name: "Sofia starts" })).toBeVisible();
  await lead.waitForTimeout(2000);
  await expect(lead.getByRole("button", { name: "Sofia starts" })).toBeVisible();
  await lead.getByRole("button", { name: "Sofia starts" }).click();
  await lead.getByRole("button", { name: "Tomas starts" }).click();
  await expect(tomas.getByRole("heading", { name: "Tomas", exact: true })).toBeVisible({ timeout: 5000 });
  await lead.getByRole("button", { name: "Finish" }).click();
  await expect(tomas.getByRole("heading", { name: /Done in/ })).toBeVisible({ timeout: 6000 });
  await shot(lead, "9-done");
  expect(problems).toEqual([]);
});

test("a new team: create, rehearse, edit clash, discard", async ({ browser }) => {
  const a = await (await browser.newContext(phone)).newPage();
  await a.goto("/");
  await a.getByRole("button", { name: "Start your own talk" }).click();
  await a.getByRole("textbox", { name: "Talk", exact: true }).fill("Demo day");
  await a.getByLabel("Time limit").fill("1:00");
  for (const [i, name] of ["Ana", "Bo", "Cy"].entries()) {
    await a.getByLabel("Speaker").nth(i).fill(name);
    await a.getByLabel("Time", { exact: true }).nth(i).fill("0:20");
  }
  await shot(a, "10-form");
  await a.getByLabel("Time", { exact: true }).first().fill("abc");
  await a.getByRole("button", { name: "Create talk" }).click();
  await expect(a.getByRole("alert").filter({ hasText: "Ana" })).toBeVisible();
  await a.getByLabel("Time", { exact: true }).first().fill("0:20");
  await a.getByRole("button", { name: "Create talk" }).click();
  await expect(a.getByRole("heading", { name: "The plan fits 1:00 exactly" })).toBeVisible();
  await expect(a.getByText("10 times speed")).toHaveCount(0);

  await a.getByRole("button", { name: "Start a rehearsal" }).click();
  await expect(a.getByRole("heading", { name: "Ana" })).toBeVisible();
  await a.waitForTimeout(1500);
  await shot(a, "11-rehearsal");
  await a.getByRole("button", { name: "Bo starts" }).click();
  await a.getByRole("button", { name: "Cy starts" }).click();
  await a.getByRole("button", { name: "Finish" }).click();
  await expect(a.getByRole("heading", { name: /to spare/ })).toBeVisible();
  await a.getByRole("button", { name: "Keep the old plan" }).click();

  const b = await (await browser.newContext(phone)).newPage();
  await b.goto(a.url());
  for (const p of [a, b]) await p.getByRole("button", { name: "Edit the plan" }).click();
  await a.getByRole("textbox", { name: "Talk", exact: true }).fill("Demo day v2");
  await a.getByRole("button", { name: "Save plan" }).click();
  await expect(a.getByText("Demo day v2")).toBeVisible();
  await b.getByRole("button", { name: "Save plan" }).click();
  await expect(b.getByText("A teammate changed this plan first")).toBeVisible();
  await a.getByRole("button", { name: "Start a rehearsal" }).click();
  await a.getByRole("button", { name: /discard/ }).click();
  await expect(a.getByRole("button", { name: "Start a rehearsal" })).toBeVisible();
  // The home page is kept alive behind the talk; going back must not find it stuck.
  await a.goBack();
  await expect(a.getByRole("button", { name: "Create talk" })).toBeEnabled();
});

test("a new team with scripts sees who cuts what before any rehearsal", async ({ browser }) => {
  const a = await (await browser.newContext(phone)).newPage();
  await a.goto("/");
  await a.getByRole("button", { name: "Start your own talk" }).click();
  await a.getByRole("textbox", { name: "Talk", exact: true }).fill("Demo day");
  await a.getByLabel("Time limit").fill("2:00");
  for (const [i, name] of ["Ana", "Bo", "Cy"].entries()) {
    await a.getByLabel("Speaker").nth(i).fill(name);
    await a.getByLabel("Time", { exact: true }).nth(i).fill("0:40");
  }
  // 130 words take a minute: Ana needs 1:00, and Bo and Cy keep their planned 0:40.
  await a.getByLabel("Script or notes").first().fill("One two three four five. ".repeat(26));
  await a.getByRole("button", { name: "Create talk" }).click();
  await a.getByRole("button", { name: "Estimate from the scripts" }).click();
  await expect(a.getByRole("heading", { name: "You'd run 0:20 over" })).toBeVisible();
  await expect(a.getByText("Needs 20 seconds more than planned")).toBeVisible();
  await a.getByText("Ana", { exact: true }).and(a.locator(".who label")).click();
  await expect(a.getByRole("heading", { name: /^Ana, cut/ })).toBeVisible();
  await a.locator(".line").first().click();
  await expect(a.getByRole("heading", { name: /found/ })).toBeVisible();
  await shot(a, "17-estimate");
  await a.getByText("Whole team", { exact: true }).click();
  await expect(a.getByText("still to find in the script")).toHaveCount(1);
  await a.getByRole("button", { name: "Use these times" }).click();
  await expect(a.getByRole("heading", { name: /^The plan/ })).toBeVisible();
  await expect(a.getByText("Rehearsals so far")).toHaveCount(0);
});

test("a wrong link says so, and the API refuses bad input", async ({ page, request }) => {
  await page.goto("/t/aaaaaaaaaaaa");
  await expect(page.getByRole("heading", { name: "No talk at this link" })).toBeVisible();
  expect((await request.get("/api/talks/aaaaaaaaaaaa")).status()).toBe(404);
  expect((await request.post("/api/talks", { data: { title: "x", limitSec: 600, sections: [] } })).status()).toBe(400);
  expect((await request.post("/api/talks", { data: "not json" })).status()).toBe(400);
  expect((await request.post("/api/talks/aaaaaaaaaaaa/run", { data: { do: "start", kind: "live" } })).status()).toBe(404);
});

test("a listening phone moves the talk on by itself", async ({ browser }) => {
  const context = await browser.newContext(phone);
  // Stands in for the browser's speech recognition: the test decides what is "heard".
  await context.addInitScript(() => {
    class Ears {
      onresult?: (e: unknown) => void;
      start() {
        (window as any).say = (text: string) =>
          this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
      }
      abort() {}
    }
    (window as any).webkitSpeechRecognition = Ears;
    (window as any).SpeechRecognition = Ears;
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with a sample team" }).click();
  await page.getByRole("button", { name: "Use these times" }).click();
  await page.getByRole("button", { name: "Start a rehearsal" }).click();
  await page.getByRole("button", { name: "Listen and switch speakers for me" }).click();
  await shot(page, "12-listening");
  await page.evaluate(() => (window as any).say("last month i waited fifty minutes for a night bus that never came"));
  await page.waitForTimeout(1200);
  await expect(page.getByRole("heading", { name: "Mina" })).toBeVisible();
  await page.evaluate(() =>
    (window as any).say(
      "last month i waited fifty minutes for a night bus that never came we spent three weeks riding the night bus and we talked to sixty two riders almost all of them told us the same thing",
    ),
  );
  await expect(page.getByRole("heading", { name: "Ken" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sofia starts" })).toBeVisible();
});

test("the recorded sample talk runs itself, from the first speaker to the last", async ({ browser }) => {
  test.setTimeout(100_000);
  const page = await (await browser.newContext(phone)).newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with a sample team" }).click();
  await page.getByRole("button", { name: "Use these times" }).click();
  await page.getByRole("button", { name: /10 times speed/ }).click();
  await expect(page.getByText(/^Heard: /)).toBeVisible({ timeout: 8000 });
  for (const name of ["Ken", "Sofia", "Tomas"]) {
    await expect(page.locator(".now h1")).toHaveText(name, { timeout: 25_000 });
    await shot(page, `14-recorded-${name}`);
  }
  await expect(page.getByRole("heading", { name: /^Done in 9:\d\d, inside the limit$/ })).toBeVisible({ timeout: 20_000 });
});
