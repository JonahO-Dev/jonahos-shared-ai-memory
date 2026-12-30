import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { demo } from "../scripts/demo.mjs";
import sample from "../examples/handoff.json" with { type: "json" };
const run = await demo();
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ["--disable-gpu"],
  });
  const errors = [];
  const context = await browser.newContext({
    viewport: { width: 1280, height: 810 },
    timezoneId: "UTC",
  });
  const page = async (url = "/") => {
    const p = await context.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.goto(run.origin + url);
    return p;
  };
  const click = (p, text) =>
    p.getByRole("button", { name: text, exact: true }).click();
  const capture = async (p, id) => {
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
      id,
    );
    if (process.argv.includes("--capture")) {
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({
        path: "docs/images/" + id + ".png",
        fullPage: id !== "09-confirm",
        animations: "disabled",
        caret: "hide",
      });
    }
  };
  const open = async (p) => {
    await p.fill("#secret", run.secret);
    await click(p, "Open memory");
    await p.waitForSelector("#filter");
  };
  const wait = async (p, sel, t) =>
    p.locator(sel).filter({ hasText: t }).first().waitFor();
  const p = await page();
  await capture(p, "01-login");
  const consent = await page("/consent");
  await wait(consent, "h1", "Connect Local MCP client");
  assert.equal(await consent.locator("select").count(), 0);
  await capture(consent, "02-consent");
  await open(p);
  await click(p, "+ Checkpoint");
  for (const k of [
    "key",
    "title",
    "objective",
    "current_state",
    "next_action",
    "source",
  ])
    await p.fill("#cp" + k, sample[k]);
  await p.fill("#decision", sample.add_decisions[0]);
  await capture(p, "03-checkpoint");
  await click(p, "Save checkpoint");
  await wait(p, "#msg", "Checkpoint saved · tidepool · v1");
  await capture(p, "04-saved");
  const reader = await page("/inspect");
  await reader.fill("#secret", run.secret);
  await reader.fill("#words", "offline field guide");
  await click(reader, "Run find_work");
  await wait(reader, "section", sample.add_decisions[0]);
  assert.equal(await reader.inputValue("#secret"), "");
  await capture(reader, "05-reader");
  console.log(
    "PASS  Browser consent, checkpoint save and independent MCP read",
  );
  for (const [key, kind, body] of [
    [
      "offline-cache",
      "decision",
      "Cache the field guide by edition. Keep offline downloads under 12 MB.",
    ],
    ["tidal-window", "status", "The tide table needs a daylight indicator."],
  ]) {
    await click(p, "New note");
    await p.fill("#key", key);
    await p.selectOption("#kind", kind);
    await p.fill("#body", body);
    await p.fill("#source", "Fictional design review");
    await click(p, "Save note");
    await wait(p, "#results", key);
  }
  await p.fill("#query", "offline");
  await click(p, "Search");
  await p.waitForFunction(
    () => document.querySelectorAll("article").length === 2,
  );
  assert.ok(!(await p.innerText("#results")).includes("tidal-window"));
  await capture(p, "06-search");
  const stale = await page();
  await open(stale);
  await click(stale, "Update");
  await stale.fill(
    "#cpnext_action",
    "Check the search layout on a narrow screen.",
  );
  await click(p, "Update");
  await p.fill(
    "#cpcurrent_state",
    "Offline search passed the ferry test in airplane mode.",
  );
  await p.fill(
    "#cpnext_action",
    "Check keyboard navigation on the species cards.",
  );
  await p.fill("#cpsource", "Fictional ferry test");
  await click(p, "Save checkpoint");
  await wait(p, "#msg", "tidepool · v2");
  await click(stale, "Save checkpoint");
  await wait(stale, "#msg", "Update conflict");
  assert.ok(
    (await stale.inputValue("#cpnext_action")).includes("narrow screen"),
  );
  await capture(stale, "07-conflict");
  await p
    .locator("article")
    .filter({ hasText: "tidepool" })
    .getByText("History", { exact: true })
    .click();
  await click(p, "View v1");
  await wait(p, "#results", sample.next_action);
  await capture(p, "08-history");
  await click(p, "Restore v1");
  await capture(p, "09-confirm");
  await click(p, "Restore");
  await wait(p, "#msg", "Restored v1 as v3");
  await wait(p, "article", sample.next_action);
  await capture(p, "10-restored");
  await p.fill("#query", "tidepool");
  await click(p, "Key history");
  await wait(p, "#trail", "current v3");
  assert.equal(await p.locator("article").count(), 3);
  console.log(
    "PASS  Search, two-tab conflict, version history, confirmed restore and preserved draft",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, "Back to search");
  await wait(p, "article", sample.next_action);
  await capture(p, "11-mobile");
  await click(p, "Lock");
  await p.waitForSelector("#login");
  assert.equal(await p.locator("article").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS  Mobile layout, console lock and no page errors · Chromium " +
      browser.version(),
  );
} finally {
  await browser?.close();
  await run.close();
}
