// Checks that back the statements in SECURITY.md. Local runtime, fictional data.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { request as open } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start } from "./runtime.mjs";
import { clients } from "./client.mjs";

const callback = "https://claude.ai/api/mcp/auth_callback";
const data = mkdtempSync(join(tmpdir(), "memory-security-"));
const secret = randomBytes(32).toString("hex");
let mf = await start(secret, { data });
try {
  const local = clients(mf, secret);
  const { root, resource, request, post, getJSON, authorize, call, ok } = local;
  const grant = await authorize("claude", true);

  // A chunked request declares no Content-Length, so this needs a raw socket.
  const { hostname, port } = await mf.ready;
  const upload = (path, size, chunked, headers) =>
    new Promise((resolve, reject) => {
      const req = open(
        {
          hostname,
          port,
          path,
          method: "POST",
          headers: {
            Host: new URL(root).host,
            "X-Forwarded-Proto": "https",
            "Content-Type": "application/json",
            ...(chunked
              ? { "Transfer-Encoding": "chunked" }
              : { "Content-Length": size }),
            ...headers,
          },
        },
        (res) => {
          res.resume();
          res.on("end", () => resolve(res.statusCode));
        },
      );
      req.on("error", reject);
      req.end(Buffer.alloc(size, 97));
    });
  for (const [path, headers] of [
    ["/token", {}],
    ["/register", {}],
    ["/authorize", { Origin: root }],
    ["/desk", { Origin: root, "X-Owner-Key": secret }],
    ["/mcp", { Authorization: "Bearer " + grant.access_token }],
  ])
    for (const chunked of [false, true]) {
      assert.equal(await upload(path, 70000, chunked, headers), 413, path);
      if (path !== "/mcp")
        assert.notEqual(await upload(path, 60000, chunked, headers), 413, path);
    }
  console.log("PASS  Oversized requests refused with and without a length");

  const authorizeUrl = (client_id, extra) =>
    "/authorize?" +
    new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri: callback,
      state: "testing",
      scope: "memory",
      resource,
      ...extra,
    });
  const client = await getJSON(await local.register(callback));
  for (const extra of [
    {},
    { code_challenge: "a".repeat(43), code_challenge_method: "plain" },
  ])
    assert.ok(
      (await request(authorizeUrl(client.client_id, extra))).status >= 400,
    );
  const hostile = await getJSON(
    await post("/register", {
      client_name: `<img src=x onerror=alert(1)>"'`,
      redirect_uris: [callback],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code"],
      response_types: ["code"],
    }),
  );
  const consent = await request(
    authorizeUrl(hostile.client_id, {
      code_challenge: "a".repeat(43),
      code_challenge_method: "S256",
    }),
  );
  assert.equal(consent.status, 200);
  assert.equal(consent.headers.get("X-Frame-Options"), "DENY");
  assert.match(
    consent.headers.get("Content-Security-Policy"),
    /default-src 'none'/,
  );
  assert.match(consent.headers.get("Set-Cookie"), /Secure; HttpOnly; SameSite/);
  const page = await consent.text();
  assert.ok(!page.includes("<img") && page.includes("&#60;img"));
  console.log("PASS  PKCE S256 required, client names escaped at consent");

  await ok(
    call(grant, "save_memory", {
      key: "survey",
      kind: "status",
      body: "Rotation test",
      source: "Fictional survey",
      expected_version: 0,
    }),
  );
  await mf.dispose();
  const replacement = randomBytes(32).toString("hex");
  mf = await start(replacement, { data });
  const rotated = clients(mf, replacement);
  const use = (access) =>
    rotated.post(
      "/mcp",
      { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
      {
        Accept: "application/json, text/event-stream",
        Authorization: "Bearer " + access,
      },
    );
  assert.equal((await use(grant.access_token)).status, 401);
  const renewed = await rotated.token({
    grant_type: "refresh_token",
    client_id: grant.client_id,
    refresh_token: grant.refresh_token,
    resource,
  });
  if (renewed.ok)
    assert.equal((await use((await renewed.json()).access_token)).status, 401);
  const desk = (key) =>
    rotated.post(
      "/desk",
      { tool: "search_memory", args: { project: "demo" } },
      { Origin: root, "X-Owner-Key": key },
    );
  assert.equal((await desk(secret)).status, 403);
  assert.equal(
    (await rotated.getJSON(await desk(replacement))).items[0].key,
    "survey",
  );
  const fresh = await rotated.authorize("claude", false);
  assert.equal(
    (await rotated.ok(rotated.call(fresh, "search_memory", {}))).items.length,
    1,
  );
  console.log("PASS  A new owner key ends existing grants and keeps the notes");
} finally {
  await mf.dispose();
  rmSync(data, { recursive: true, force: true });
}
