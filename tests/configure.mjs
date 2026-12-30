import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { configure } from "../scripts/configure.mjs";
const dir = mkdtempSync(join(tmpdir(), "memory-test-"));
try {
  const path = join(dir, "local.jsonc");
  const args = [
    "demo-worker",
    "demo-db",
    randomUUID(),
    randomBytes(16).toString("hex"),
  ];
  assert.throws(() => configure([], path));
  assert.throws(() => configure([...args.slice(0, 3), "0".repeat(32)], path));
  configure(args, path);
  assert.throws(() => configure(args, path), { code: "EEXIST" });
  const cfg = JSON.parse(readFileSync(path));
  assert.deepEqual(
    [
      cfg.name,
      cfg.d1_databases[0].database_name,
      cfg.d1_databases[0].database_id,
      cfg.kv_namespaces[0].id,
    ],
    args,
  );
  assert.ok(!cfg.services && !cfg.vars && !cfg.account_id);
  console.log(
    "PASS  Local configuration rejects placeholders and preserves an existing installation",
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
