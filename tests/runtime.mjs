import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { readFileSync } from "node:fs";
// Pass a folder as data to keep D1 and KV between two runs of the Worker.
export async function start(secret, { crm = false, data } = {}) {
  const js = await build({
    entryPoints: ["src/index.js"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    conditions: ["workerd", "worker"],
    external: ["node:*", "cloudflare:*"],
    loader: { ".html": "text", ".png": "binary" },
  });
  const mf = new Miniflare({
    ...convertV4MiniflareOptions({
      workers: [
        {
          name: "test",
          modules: [
            {
              type: "ESModule",
              path: "index.js",
              contents: js.outputFiles[0].text,
            },
          ],
          compatibilityDate: "2026-12-01",
          compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
          d1Databases: ["DB"],
          kvNamespaces: ["OAUTH_KV"],
          bindings: { OWNER_KEY: secret },
          ...(crm
            ? {
                serviceBindings: {
                  CRM: { name: "fixture", entrypoint: "CrmService" },
                },
              }
            : {}),
        },
        ...(crm
          ? [
              {
                name: "fixture",
                compatibilityDate: "2026-12-01",
                modules: [
                  {
                    type: "ESModule",
                    path: "fixture.js",
                    contents: `
            import { WorkerEntrypoint } from "cloudflare:workers";
            export class CrmService extends WorkerEntrypoint {
              async call(method, args, client) {
                return {ok: true, data: {method, args, client}};
              }
            }
            export default {fetch() {return new Response(null,{status:404})}};
          `,
                  },
                ],
              },
            ]
          : []),
      ],
    }),
    ...(data && { resourcePersistencePath: data }),
  });
  const db = await mf.getD1Database("DB", "test");
  for (const sql of readFileSync("migrations/0001_memory.sql", "utf8").split(
    ";",
  ))
    if (sql.trim()) await db.prepare(sql).run();
  return mf;
}
