// Local rehearsal of the export and import commands in docs/operations.md.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const wrangler = resolve("node_modules/wrangler/bin/wrangler.js");
const base = mkdtempSync(join(tmpdir(), "memory-recovery-"));
const site = (name) => {
  const cwd = join(base, name);
  mkdirSync(cwd);
  cpSync("migrations", join(cwd, "migrations"), { recursive: true });
  cpSync("wrangler.example.jsonc", join(cwd, "wrangler.local.jsonc"));
  return (...args) => {
    const r = spawnSync(
      process.execPath,
      [wrangler, "d1", ...args, "--local", "--config", "wrangler.local.jsonc"],
      {
        cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          CI: "1",
          WRANGLER_SEND_METRICS: "false",
          WRANGLER_HIDE_BANNER: "true",
        },
      },
    );
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return r.stdout;
  };
};
try {
  const live = site("live"),
    recovered = site("recovered");
  const rows = (d1) => {
    const out = d1(
      "execute",
      "DB",
      "--json",
      "--command",
      "SELECT * FROM events ORDER BY seq",
    );
    return JSON.parse(out.slice(out.indexOf("[")))[0].results;
  };
  live("migrations", "apply", "DB");
  const seed = join(base, "seed.sql"),
    backup = join(base, "backup.sql");
  writeFileSync(
    seed,
    `INSERT INTO events(project,key,version,kind,body,source,client,archived) VALUES
      ('demo','tidepool',1,'status','It''s low tide;\nsecond line','Fictional','browser',0),
      ('demo','tidepool',2,'status','Second revision · café','Fictional','browser',0),
      ('demo','retired',1,'decision','Paper cards','Fictional','browser',0),
      ('demo','retired',2,'decision','','Archived','browser',1);`,
  );
  live("execute", "DB", "--file", seed);
  live("export", "DB", "--output", backup);
  recovered("execute", "DB", "--file", backup);
  const before = rows(live);
  assert.equal(before.length, 4);
  assert.deepEqual(rows(recovered), before);
  assert.match(recovered("migrations", "list", "DB"), /No migrations to apply/);
  console.log(
    "PASS  Local D1 export restored into an empty database with every revision and archive",
  );
} finally {
  rmSync(base, { recursive: true, force: true });
}
