// Loopback only. This harness is not imported by the Worker. No account, live
// bindings or vendor requests. Never enter a hosted key in the local demo.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { start } from "../tests/runtime.mjs";
import { clients } from "../tests/client.mjs";
export async function demo() {
  const secret = randomBytes(32).toString("hex");
  const mf = await start(secret);
  const { root, request, consentPage, authorize, call, ok } = clients(
    mf,
    secret,
  );
  const inspector = readFileSync(new URL("./inspector.html", import.meta.url));
  let reader, origin;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    const fail = (status) => {
      res.writeHead(status);
      res.end("Demo request unavailable.");
    };
    try {
      if (req.headers.host !== new URL(origin).host) return fail(403);
      const url = new URL(req.url, origin);
      if (url.origin !== origin) return fail(403);
      const send = async (r) => {
        for (const h of [
          "content-type",
          "content-security-policy",
          "referrer-policy",
          "x-content-type-options",
        ])
          if (r.headers.has(h)) res.setHeader(h, r.headers.get(h));
        res.writeHead(r.status);
        res.end(Buffer.from(await r.arrayBuffer()));
      };
      if (req.method === "GET") {
        if (["/", "/logo.png"].includes(url.pathname))
          return await send(await request(url.pathname));
        if (url.pathname === "/inspect") {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader(
            "Content-Security-Policy",
            "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'",
          );
          res.end(inspector);
          return;
        }
        if (url.pathname === "/consent") {
          const { auth } = await consentPage("claude");
          // Show the actual Worker response. Never submit the demo form or follow a redirect.
          return await send(
            new Response(await auth.text(), {
              status: auth.status,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "content-security-policy":
                  auth.headers.get("content-security-policy") +
                  "; form-action 'none'",
              },
            }),
          );
        }
        return fail(404);
      }
      if (req.method !== "POST" || req.headers.origin !== origin)
        return fail(403);
      const key = req.headers["x-owner-key"] ?? "";
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 65536) return fail(413);
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (url.pathname === "/desk")
        return await send(
          await request("/desk", {
            method: "POST",
            body,
            headers: {
              Origin: root,
              "X-Owner-Key": key,
              "Content-Type": "application/json",
            },
          }),
        );
      if (url.pathname === "/inspect") {
        if (key !== secret) return fail(403);
        const { words } = JSON.parse(body);
        reader ??= await authorize("claude", false, "demo");
        const result = await ok(
          call(reader, "find_work", { words, project: "demo" }),
        );
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result));
        return;
      }
      return fail(404);
    } catch {
      return fail(400);
    }
  });
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  origin = "http://127.0.0.1:" + server.address().port;
  return {
    origin,
    secret,
    async close() {
      server.closeAllConnections();
      server.close();
      await mf.dispose();
    },
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const d = await demo();
  console.log(
    "Temporary local demo · fictional data only\nConsole    " +
      d.origin +
      "\nMCP reader " +
      d.origin +
      "/inspect\nConsent    " +
      d.origin +
      "/consent (view only)\nDisposable demo key (never reuse)\n" +
      d.secret +
      "\nCtrl+C discards this session.",
  );
  for (const event of ["SIGINT", "SIGTERM"])
    process.once(event, async () => {
      await d.close();
      process.exit(0);
    });
}
