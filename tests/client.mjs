// Local OAuth and MCP clients. The allowlisted redirect URI selects a fixture.
// dispatchFetch returns the 303 response directly. No vendor receives a request.
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
export function clients(mf, secret) {
  const root = "https://memory.example",
    resource = root + "/mcp";

  const request = (path, options) =>
    mf.dispatchFetch(root + path, { redirect: "manual", ...options });
  const post = (path, data, h = {}) =>
    request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...h },
      body: JSON.stringify(data),
    });
  const getJSON = async (res) => {
    const txt = await res.text();
    assert.ok(res.ok, txt);
    return JSON.parse(txt);
  };
  const expected = {
    claude: "https://claude.ai/api/mcp/auth_callback",
    gemini: "https://oauth-redirect.googleusercontent.com/r/demo",
    chatgpt: "https://chatgpt.com/connector_platform_oauth_redirect",
  };
  const register = (url) =>
    post("/register", {
      redirect_uris: [url],
      token_endpoint_auth_method: "none",
      client_name: "Local MCP client",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    });
  const token = (data) =>
    request("/token", { method: "POST", body: new URLSearchParams(data) });
  async function consentPage(name) {
    const redirect_uri = expected[name];
    const { client_id } = await getJSON(await register(redirect_uri));
    const code_verifier = randomBytes(32).toString("base64url"),
      code_challenge = createHash("sha256")
        .update(code_verifier)
        .digest("base64url");
    const auth = await request(
      "/authorize?" +
        new URLSearchParams({
          response_type: "code",
          client_id,
          redirect_uri,
          state: "testing",
          scope: "memory",
          resource,
          code_challenge_method: "S256",
          code_challenge,
        }),
    );
    return { auth, redirect_uri, client_id, code_verifier };
  }
  async function authorize(
    name,
    write,
    projects = "demo",
    decision = "approve",
    crm = "none",
  ) {
    const { auth, redirect_uri, client_id, code_verifier } =
      await consentPage(name);
    const page = await auth.text();
    assert.equal(auth.status, 200, page);
    const handle = page.match(/name="handle" value="([^"]+)"/)[1];
    const opts = {
      method: "POST",
      body: new URLSearchParams({
        handle,
        decision,
        crm,
        key: secret,
        write: write ? "yes" : "no",
        projects,
      }),
      headers: {
        Origin: root,
        Cookie: auth.headers.get("set-cookie").split(";")[0],
      },
    };
    if (decision === "approve") {
      const invalid = new URLSearchParams(opts.body);
      invalid.set("key", "0".repeat(64));
      assert.equal(
        (await request("/authorize", { ...opts, body: invalid })).status,
        403,
      );
      assert.equal(
        (await request("/authorize", { ...opts, headers: { Origin: root } }))
          .status,
        400,
      );
    }
    const result = await request("/authorize", opts);
    assert.equal(result.status, 303, await result.text());
    const params = new URL(result.headers.get("location")).searchParams;
    assert.equal(params.get("state"), "testing");
    if (decision === "deny") {
      assert.equal(params.get("error"), "access_denied");
      return;
    }
    const exchange = {
      grant_type: "authorization_code",
      client_id,
      code: params.get("code"),
      redirect_uri,
      resource,
      code_verifier,
    };
    const creds = await getJSON(await token(exchange));
    assert.ok(creds.access_token);
    assert.ok(creds.refresh_token);
    return { ...creds, client_id };
  }
  let id = 0;
  async function rpc(access, method, params = {}) {
    const result = await getJSON(
      await post(
        "/mcp",
        { jsonrpc: "2.0", id: ++id, method, params },
        {
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer " + access,
        },
      ),
    );
    assert.ok(result.result, JSON.stringify(result.error));
    return result.result;
  }
  const call = (t, name, args) =>
    rpc(t.access_token, "tools/call", {
      name,
      arguments: { project: "demo", ...args },
    });
  const ok = async (p) => {
    const res = await p;
    assert.ok(!res.isError, JSON.stringify(res));
    return JSON.parse(res.content[0].text);
  };
  return {
    root,
    resource,
    request,
    post,
    getJSON,
    register,
    token,
    consentPage,
    authorize,
    rpc,
    call,
    ok,
  };
}
