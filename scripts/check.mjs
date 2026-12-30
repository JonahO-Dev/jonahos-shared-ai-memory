// Release checks that need no network: versions, example settings, private data
// patterns, local links and image metadata.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import assert from "node:assert/strict";
const read = (p) => readFileSync(p, "utf8");
const pkg = JSON.parse(read("package.json")),
  lock = JSON.parse(read("package-lock.json"));
assert.equal(pkg.version, lock.version);
assert.equal(pkg.version, lock.packages[""].version);
assert.ok(read("src/memory.js").includes('version: "' + pkg.version + '"'));
assert.ok(read("CHANGELOG.md").includes("\n## " + pkg.version));
assert.ok(existsSync("docs/releases/" + pkg.version + ".md"));
const cfg = JSON.parse(read("wrangler.example.jsonc"));
assert.equal(cfg.kv_namespaces[0].id, "0".repeat(32));
assert.equal(
  cfg.d1_databases[0].database_id,
  "00000000-0000-0000-0000-000000000000",
);
assert.ok(!cfg.services && !cfg.account_id && !cfg.vars);
const walk = (folder) =>
  readdirSync(folder, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(folder, e.name)) : [join(folder, e.name)],
  );
const files = [
  ...readdirSync(".", { withFileTypes: true })
    .filter((e) => e.isFile() && !/\.local\.|^\.(dev\.vars|env)$/.test(e.name))
    .map((e) => e.name),
  ...[
    "src",
    "docs",
    "scripts",
    "examples",
    "tests",
    "migrations",
    ".github",
  ].flatMap(walk),
].filter((f) => f !== "package-lock.json");
const sensitive =
  /(?:BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|gh[pousr]_[\w]{24,}|sk-[\w-]{30,}|OWNER_KEY\s*=\s*[a-f\d]{64}|[\w.-]+@(?!example\.(?:com|org)\b)[\w.-]+\.[a-z]{2,}|[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev)/i;
// GitHub builds heading links by lowercasing, dropping punctuation and joining with hyphens.
const anchors = (md) =>
  new Set(
    [...md.replace(/^```.*?^```/gms, "").matchAll(/^#{1,6} (.+)$/gm)].map(
      ([, h]) =>
        h
          .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s_-]/gu, "")
          .trim()
          .replace(/\s/g, "-"),
    ),
  );
let links = 0;
for (const f of files) {
  if (f.endsWith(".png")) {
    // Text and EXIF chunks can carry names, paths or tool details.
    const image = readFileSync(f);
    for (let at = 8; at < image.length; at += image.readUInt32BE(at) + 12) {
      const type = image.toString("latin1", at + 4, at + 8);
      assert.ok(!/^([tiz]TXt|tEXt|eXIf)$/.test(type), type + " in " + f);
    }
    continue;
  }
  const s = read(f);
  assert.ok(!sensitive.test(s), "Inspect sensitive material in " + f);
  if (!f.endsWith(".md")) continue;
  for (const [, a, b] of s.matchAll(
    /\]\(([^ )]+)\)|<img[^>]* src="([^"]+)"/g,
  )) {
    const url = a ?? b;
    if (/^https?:/.test(url)) continue;
    const [path, anchor] = url.split("#");
    const target = path ? join(dirname(f), path) : f;
    assert.ok(existsSync(target), "Missing target " + url + " in " + f);
    if (anchor)
      assert.ok(
        anchors(read(target)).has(anchor),
        "Missing heading " + url + " in " + f,
      );
    links++;
  }
}
console.log(
  "PASS  Versions, example configuration, " +
    links +
    " local links, image metadata and common private data patterns",
);
