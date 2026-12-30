// This only creates a local file. Provision new resources separately.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export function configure(args, destination = "wrangler.local.jsonc") {
  const [worker, database, dbId, kvId] = args;
  const name = /^[a-z][a-z0-9-]{0,50}$/;
  if (
    args.length !== 4 ||
    ![worker, database].every((n) => name.test(n)) ||
    worker === "memory-example" ||
    database === "memory-example-db"
  )
    throw Error(
      "Usage: npm run configure -- WORKER DATABASE D1_UUID KV_ID (choose new lowercase names)",
    );
  const cfg = JSON.parse(
    readFileSync(new URL("../wrangler.example.jsonc", import.meta.url)),
  );
  const db = cfg.d1_databases[0],
    kv = cfg.kv_namespaces[0];
  if (
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(dbId) ||
    dbId === db.database_id
  )
    throw Error("Use the UUID of your new D1 database.");
  if (!/^[a-f0-9]{32}$/i.test(kvId) || kvId === kv.id)
    throw Error("Use the 32-character ID of your new KV namespace.");
  cfg.name = worker;
  db.database_name = database;
  db.database_id = dbId;
  kv.id = kvId;
  writeFileSync(destination, JSON.stringify(cfg, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    configure(process.argv.slice(2));
    console.log(
      "Created wrangler.local.jsonc. No cloud changes. Check bindings before running migrate or deploy.",
    );
  } catch (err) {
    console.error(
      err.code === "EEXIST"
        ? "Existing wrangler.local.jsonc preserved. Review it manually."
        : err.message,
    );
    process.exitCode = 1;
  }
}
