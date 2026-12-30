import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { clients } from "./client.mjs";
import { start } from "./runtime.mjs";
for (const crm of [false, true]) {
  const secret = randomBytes(32).toString("hex");
  const mf = await start(secret, { crm });
  try {
    const { consentPage, authorize, call, ok, rpc } = clients(mf, secret);
    const { auth } = await consentPage("claude");
    assert.equal((await auth.text()).includes('name="crm"'), crm);
    for (const choice of ["none", "read", "save"]) {
      const t = await authorize("claude", false, "demo", "approve", choice);
      const tools = (await rpc(t.access_token, "tools/list")).tools;
      const exposed = tools.filter((x) => x.name.startsWith("crm_"));
      assert.equal(
        exposed.length,
        crm ? { none: 0, read: 5, save: 7 }[choice] : 0,
      );
      assert.equal(tools.length - exposed.length, 3);
      assert.equal(
        exposed.filter((x) => !x.annotations.readOnlyHint).length,
        crm && choice === "save" ? 2 : 0,
      );
      const task = {
        event: "task",
        text: "Make a portfolio",
        source: "Fictional demo",
      };
      const write = await call(t, "crm_log", task);
      if (crm && choice === "save")
        assert.deepEqual(await ok(write), {
          method: "log",
          args: task,
          client: "claude",
        });
      else assert.equal(write.isError, true);
      if (crm && choice !== "none")
        assert.equal((await ok(call(t, "crm_today", {}))).method, "today");
      assert.equal((await call(t, "save_memory", {})).isError, true);
      assert.deepEqual((await ok(call(t, "search_memory", {}))).items, []);
    }
    console.log(
      crm
        ? "PASS  Optional CRM service fixture, independent 0/5/7 permissions and RPC calls"
        : "PASS  Standalone mode hides CRM and ignores unbound permissions",
    );
  } finally {
    await mf.dispose();
  }
}
