// Runs every request printed in docs/workflows.md, in order, on a local Worker.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { start } from "./runtime.mjs";
import { clients } from "./client.mjs";

const page = readFileSync("docs/workflows.md", "utf8");
const steps = [
  ...page.matchAll(/^\*\*`(\w+)`\*\*( \(refused\))?\n\n```json\n(.*?)\n```/gms),
].map(([, tool, refused, json]) => ({
  tool,
  refused: !!refused,
  args: JSON.parse(json),
}));
assert.equal(steps.length, page.match(/^```json$/gm).length);

const secret = randomBytes(32).toString("hex");
const mf = await start(secret);
try {
  const { authorize, call, ok } = clients(mf, secret);
  const [writer, reader] = await Promise.all([
    authorize("chatgpt", true),
    authorize("claude", false),
  ]);
  const results = [];
  for (const { tool, refused, args } of steps) {
    const res = await call(writer, tool, args);
    assert.equal(!!res.isError, refused, tool + " " + res.content[0].text);
    results.push(JSON.parse(res.content[0].text));
  }
  const history = async (key, version) =>
    (await ok(call(reader, "memory_history", { key, version }))).items;
  assert.equal(results[1].notes[0].key, "tidepool");
  const [handoff] = await history("tidepool", 2);
  for (const text of ["mobile signal", "until the visitor exports", "[C1]"])
    assert.ok(handoff.body.includes(text), text);
  assert.ok(!handoff.body.includes("KNOWN PROBLEMS"));
  assert.equal(results.filter((r) => r.status === "conflict").length, 1);
  const current = (await history("tidepool"))[0];
  assert.equal(current.version, 4);
  assert.match(current.body, /Species sheet \(v2\)/);
  assert.equal((await history("species-sheet")).length, 2);
  assert.equal((await history("photo-policy"))[0].archived, 1);
  assert.equal(
    (await ok(call(reader, "search_memory", { query: "photo" }))).items.length,
    1,
  );
  console.log(
    "PASS  Every documented workflow request runs as described · " +
      steps.length +
      " requests",
  );
} finally {
  await mf.dispose();
}
