import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import { timingSafeEqual, createHash } from "node:crypto";
import { mcp, run, slug } from "./memory.js";
import logo from "../docs/images/jos.png";
import desk from "./desk.html";

const BODY_LIMIT = 65536;
const hash = (s) => createHash("sha256").update(s).digest("hex");
const epoch = (env) => hash("grant:" + env.OWNER_KEY);
const owner = (key, env) =>
  typeof key === "string" &&
  key.length === 64 &&
  timingSafeEqual(Buffer.from(hash(key)), Buffer.from(hash(env.OWNER_KEY)));
const fail = (status = 403) =>
  new Response(
    "Access unavailable. Check your key and settings, then restart the request.",
    { status },
  );
const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
// A chunked request declares no length, so count the bytes as they arrive.
async function bounded(req) {
  if (Number(req.headers.get("Content-Length")) > BODY_LIMIT) return null;
  if (!req.body) return req;
  const chunks = [];
  let size = 0;
  for await (const chunk of req.body) {
    size += chunk.byteLength;
    if (size > BODY_LIMIT) return null;
    chunks.push(chunk);
  }
  return new Request(req, { body: await new Blob(chunks).arrayBuffer() });
}
function client(url) {
  if (url === "https://claude.ai/api/mcp/auth_callback") return "claude";
  if (
    /^https:\/\/chatgpt\.com\/(connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]+)$/.test(
      url,
    )
  )
    return "chatgpt";
  if (
    /^https:\/\/oauth-redirect\.googleusercontent\.com\/[ra]\/[A-Za-z0-9._~-]+$/.test(
      url,
    )
  )
    return "gemini";
  return null;
}
async function consent(req, env) {
  const api = env.OAUTH_PROVIDER;
  if (req.method === "GET") {
    const request = await api.parseAuthRequest(req);
    if (
      !client(request.redirectUri) ||
      !request.codeChallenge ||
      request.codeChallengeMethod !== "S256"
    )
      return fail();
    const d = await api.describeConsent(request);
    const { headers, handle } = await api.beginConsent(request);
    headers.set("Content-Type", "text/html; charset=utf-8");
    headers.set(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    return new Response(
      `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Connect to JonahOS Memory</title><style>
    *{box-sizing:border-box}body{font:15px/1.5 system-ui;color:#292339;background:#f5f4f0;margin:0;padding:4vh 14px}
    main{max-width:560px;margin:auto;background:white;border:1px solid #dcd9df;border-radius:16px;overflow:hidden;box-shadow:0 10px 40px #2516350a}
    header{background:#24112e;color:#fff3dc;padding:20px 30px;font-weight:750;font-size:18px}header span{color:#ffa870;float:right;font:13px monospace;line-height:27px}
    section{padding:22px 30px 28px}h1{font-size:26px;margin:0;letter-spacing:-1px;overflow-wrap:anywhere}
    p{color:#625d6d;overflow-wrap:anywhere}b{color:#342541}label{display:block;margin:16px 0;font-size:14px;font-weight:600}
    input,select,button{font:inherit;padding:10px;border:1px solid #cbc6d1;border-radius:7px}input:not([type=checkbox]),select{display:block;width:100%;margin-top:5px}
    input{accent-color:#773754}button{background:#352044;color:white;padding:10px 20px;font-weight:650;cursor:pointer}button+button{color:#352044;background:white}
    </style><main><header>JonahOS Memory<span>OAuth · PKCE</span></header><section><h1>Connect ${escape(d.clientName)}?</h1>
    <p>The app supplied its display name. Confirm the destination is <b>${escape(d.redirectHost)}</b> before approving.</p>
    <p>Only continue if you started this connection. The app can read all saved versions, including archives, in the projects below and reconnect for up to 30 days.</p>
    <form method="post" action="/authorize">
    <input type="hidden" name="handle" value="${escape(handle)}">
    <label>Projects, separated by commas<input required name="projects" value="demo" maxlength="700"></label>
    <label><input type="checkbox" name="write" value="yes"> Also allow saves, archives and restores</label>
    ${env.CRM ? '<label>Recruiting CRM<select name="crm"><option value="none">No access</option><option value="read">Can read</option><option value="save">Can read and save</option></select></label>' : ""}
    <label>Owner key<input name="key" required type="password" autocomplete="current-password"></label>
    <button name="decision" value="approve">Connect</button> <button name="decision" value="deny" formnovalidate>Decline</button>
    </form></section></main></html>`,
      { headers },
    );
  }
  if (
    req.method !== "POST" ||
    req.headers.get("Origin") !== new URL(req.url).origin
  )
    return fail();
  const f = await req.formData(),
    handle = String(f.get("handle"));
  if (f.get("decision") !== "approve") {
    const denied = await api.denyConsent(req, handle);
    return new Response(null, { status: 303, headers: denied.headers });
  }
  if (!owner(f.get("key"), env)) return fail();
  const projects = [
    ...new Set(
      String(f.get("projects") ?? "")
        .split(",")
        .map((x) => slug.parse(x.trim())),
    ),
  ];
  if (!projects.length || projects.length > 10) return fail(400);
  const { request, headers } = await api.approveConsent(req, handle, {
    scope: ["memory", "offline_access"],
  });
  const id = client(request.redirectUri);
  if (!id) return fail();
  const props = {
    client: id,
    projects,
    write: f.get("write") === "yes",
    crm:
      env.CRM && ["read", "save"].includes(f.get("crm"))
        ? f.get("crm")
        : "none",
    epoch: epoch(env),
    until: Date.now() + 30 * 86400000,
  };
  const { redirectTo } = await api.completeAuthorization({
    request,
    userId: "owner",
    scope: request.scope,
    metadata: { client: id },
    props,
    revokeExistingGrants: true,
  });
  headers.set("Location", redirectTo);
  return new Response(null, { status: 303, headers });
}

const handler = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/authorize") return consent(req, env);
    if (url.pathname === "/logo.png" && req.method === "GET") {
      return new Response(logo, { headers: { "Content-Type": "image/png" } });
    }
    if (url.pathname === "/" && req.method === "GET") {
      const nonce = crypto.randomUUID();
      return new Response(desk.replace("NONCE_VALUE", nonce), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy":
            "default-src 'none'; img-src 'self'; connect-src 'self'; script-src 'nonce-" +
            nonce +
            "'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        },
      });
    }
    if (url.pathname === "/desk" && req.method === "POST") {
      if (
        req.headers.get("Origin") !== url.origin ||
        !owner(req.headers.get("X-Owner-Key"), env)
      )
        return fail();
      const { tool, args } = await req.json();
      const project = slug.parse(args.project);
      return Response.json(
        await run(
          env.DB,
          { client: "browser", projects: [project], write: true },
          tool,
          args,
        ),
      );
    }
    return fail(404);
  },
};
const api = {
  async fetch(req, env, ctx) {
    const grant = ctx.props;
    if (
      !grant ||
      grant.epoch !== epoch(env) ||
      !(Date.now() < grant.until) ||
      !ctx.auth.scope.includes("memory")
    )
      return fail(401);
    const origin = req.headers.get("Origin");
    if (
      origin &&
      origin !== new URL(req.url).origin &&
      ![
        "https://claude.ai",
        "https://chatgpt.com",
        "https://gemini.google.com",
      ].includes(origin)
    )
      return fail();
    return mcp(req, env, grant);
  },
};
export default {
  async fetch(req, env, ctx) {
    const { origin, protocol, pathname } = new URL(req.url);
    if (protocol !== "https:" || !/^[a-f0-9]{64}$/.test(env.OWNER_KEY ?? ""))
      return fail(503);
    try {
      req = await bounded(req);
      if (!req) return fail(413);
      const provider = new OAuthProvider({
        apiRoute: "/mcp",
        apiHandler: api,
        defaultHandler: handler,
        authorizeEndpoint: "/authorize",
        tokenEndpoint: "/token",
        clientRegistrationEndpoint: "/register",
        clientRegistrationCallback: ({ clientMetadata: m }) => {
          if (
            !Array.isArray(m.redirect_uris) ||
            !m.redirect_uris.length ||
            !m.redirect_uris.every((u) => typeof u === "string" && client(u))
          )
            return { description: "Use a supported production callback." };
        },
        clientIdMetadataDocumentEnabled: false,
        accessTokenTTL: 3600,
        refreshTokenTTL: 2592000,
        clientRegistrationTTL: 2678400,
        scopesSupported: ["memory", "offline_access"],
        requiredScopes: ["memory"],
        resourceMetadata: {
          resource: origin + "/mcp",
          authorization_servers: [origin],
          resource_name: "JonahOS",
        },
      });
      const res = await provider.fetch(req, env, ctx);
      const out = new Response(res.body, res);
      out.headers.set("Cache-Control", "no-store");
      // Keep the form POST's Origin while omitting the OAuth query string.
      out.headers.set(
        "Referrer-Policy",
        pathname === "/authorize" && req.method === "GET"
          ? "strict-origin"
          : "no-referrer",
      );
      out.headers.set("X-Content-Type-Options", "nosniff");
      if (
        pathname === "/" ||
        pathname === "/authorize" ||
        pathname === "/desk"
      ) {
        out.headers.delete("Access-Control-Allow-Origin");
        out.headers.set("X-Frame-Options", "DENY");
      }
      return out;
    } catch {
      return fail(400);
    }
  },
};
