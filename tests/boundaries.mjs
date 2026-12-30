import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { start } from "./runtime.mjs";
import { clients } from "./client.mjs";
const key = randomBytes(32).toString("hex");
const mf = await start(key);
try {
  const { request, authorize, call, ok, post, root, getJSON } = clients(
    mf,
    key,
  );
  const registration = await getJSON(
    await post("/register", {
      client_name: "Gemini",
      redirect_uris: ["https://oauth-redirect.googleusercontent.com/a/demo"],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  );
  assert.ok(registration.client_id && registration.client_secret);
  for (const redirect of [
    "https://chatgpt.com/connector/oauth/test-client",
    "https://chatgpt.com/connector_platform_oauth_redirect",
  ]) {
    const r = await post("/register", {
      redirect_uris: [redirect],
      client_name: "Local fixture",
    });
    assert.ok(r.ok);
    await r.text();
  }
  const desk = await request("/");
  assert.match(desk.headers.get("Cache-Control"), /no-store/);
  assert.match(
    desk.headers.get("Content-Security-Policy"),
    /frame-ancestors 'none'/,
  );
  const html = await desk.text();
  assert.ok(!html.includes(key));
  assert.equal(
    (await mf.dispatchFetch(root.replace("https:", "http:") + "/")).status,
    503,
  );
  console.log(
    "PASS  Manual OAuth registration, callback variants, HTTPS gate and browser response headers",
  );
  const t = await authorize("claude", true);
  for (let i = 0; i < 12; i++) {
    await ok(
      call(t, "save_memory", {
        key: "entry-" + i,
        kind: "status",
        body: "Specimen " + i,
        expected_version: 0,
        source: "Local pagination test",
      }),
    );
  }
  const pages = await Promise.all(
    [0, 10, 20].map((offset) => ok(call(t, "search_memory", { offset }))),
  );
  assert.deepEqual(
    pages.map((p) => p.items.length),
    [10, 2, 0],
  );
  assert.equal(
    new Set(pages.flatMap((p) => p.items.map((i) => i.key))).size,
    12,
  );
  for (let i = 1; i <= 11; i++) {
    await ok(
      call(t, "save_memory", {
        key: "entry-0",
        kind: "status",
        body: "Update " + i,
        expected_version: i,
        source: "Revision test",
      }),
    );
  }
  const older = await ok(
    call(t, "memory_history", { key: "entry-0", offset: 10 }),
  );
  assert.deepEqual(
    older.items.map((x) => x.version),
    [2, 1],
  );
  console.log("PASS  Search and revision pagination beyond ten records");
  const bare = {
    key: "bare",
    title: "Bare project",
    objective: "Check a summary with no recorded items",
    current_state: "Started",
    next_action: "Add a decision",
    expected_version: 0,
    source: "Local summary test",
  };
  const summary = async () =>
    (await ok(call(t, "search_memory", { kind: "checkpoint" }))).items[0].body;
  await ok(call(t, "save_checkpoint", bare));
  assert.ok(!(await summary()).includes("ALSO RECORDED"));
  await ok(
    call(t, "save_checkpoint", {
      key: "bare",
      expected_version: 1,
      architecture: "One page",
      add_decisions: ["Keep it small"],
      source: "Local summary test",
    }),
  );
  assert.match(
    await summary(),
    /ALSO RECORDED: architecture, 1 decisions\. Read memory_history/,
  );
  console.log("PASS  Short summaries list only what was recorded");
} finally {
  await mf.dispose();
}
