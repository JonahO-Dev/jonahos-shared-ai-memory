// Single process, serial, through the actual authenticated MCP route.
import { start } from "./runtime.mjs";
import { clients } from "./client.mjs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const secret = randomBytes(32).toString("hex");
const mf = await start(secret);
try {
  const { authorize, call, ok } = clients(mf, secret);
  const client = await authorize("chatgpt", true);
  const execute = (tool, params) => ok(call(client, tool, params));
  for (let i = 0; i < 100; i++) {
    await execute("save_memory", {
      key: "sample-" + i,
      expected_version: 0,
      kind: "status",
      body:
        "Station " +
        i +
        " recorded " +
        (i === 45 ? "seagrass" : "sandstone") +
        " at low tide.",
      source: "Synthetic field study",
    });
  }
  for (const [tool, params] of [
    ["find_work", { words: "seagrass" }],
    ["search_memory", { query: "seagrass" }],
    ["memory_history", { key: "sample-45" }],
  ]) {
    const times = [];
    for (let i = 0; i < 110; i++) {
      const before = performance.now();
      const result = await execute(tool, params);
      const elapsed = performance.now() - before;
      assert.equal((result.notes ?? result.items)[0].key, "sample-45");
      if (i >= 10) times.push(elapsed);
    }
    times.sort((a, b) => a - b);
    console.log(
      tool +
        " · 100 serial reads · median " +
        ((times[49] + times[50]) / 2).toFixed(2) +
        " ms · p95 " +
        times[94].toFixed(2) +
        " ms",
    );
  }
} finally {
  await mf.dispose();
}
