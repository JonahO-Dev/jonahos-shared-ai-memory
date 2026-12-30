import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { start } from "./runtime.mjs";
import { clients } from "./client.mjs";
import data from "../examples/handoff.json" with { type: "json" };
const secret = randomBytes(32).toString("hex");
const mf = await start(secret);
try {
  const { authorize, call, ok } = clients(mf, secret);
  const [writer, editor, reader] = await Promise.all([
    authorize("chatgpt", true),
    authorize("claude", true),
    authorize("gemini", false),
  ]);
  const first = await ok(call(writer, "save_checkpoint", data));
  assert.equal(first.version, 1);
  const initial = (
    await ok(call(editor, "find_work", { words: "offline field guide" }))
  ).notes[0];
  assert.equal(initial.key, data.key);
  assert.equal(initial.client, "chatgpt");
  const update = {
    key: data.key,
    expected_version: initial.version,
    add_completed: ["Ferry test passed in airplane mode."],
    current_state: "Offline search verified.",
    next_action: "Check keyboard navigation.",
    source: "Fictional ferry test",
  };
  assert.equal((await ok(call(editor, "save_checkpoint", update))).version, 2);
  const history = (await ok(call(reader, "memory_history", { key: data.key })))
    .items;
  assert.deepEqual(
    history.map((r) => r.client),
    ["claude", "chatgpt"],
  );
  const latest = history[0];
  assert.equal(latest.version, 2);
  for (const phrase of [
    data.objective,
    ...data.add_decisions,
    ...update.add_completed,
    update.current_state,
    update.next_action,
  ])
    assert.ok(latest.body.includes(phrase));
  assert.ok(
    (await call(reader, "save_checkpoint", { ...update, expected_version: 2 }))
      .isError,
  );
  console.log(
    "PASS  Three local OAuth clients · ChatGPT → Claude → Gemini callback profiles (no vendor sessions)",
  );
  console.log(latest.body);
} finally {
  await mf.dispose();
}
