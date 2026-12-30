import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync("backups", { recursive: true, mode: 0o700 });
const output =
  "backups/memory-" + new Date().toISOString().replace(/[:.]/g, "-") + ".sql";
const result = spawnSync(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "d1",
    "export",
    "DB",
    "--remote",
    "--config",
    "wrangler.local.jsonc",
    "--output",
    output,
  ],
  { stdio: "inherit" },
);
if (result.status !== 0) process.exit(1);
console.log("Private SQL export including history saved to " + output);
