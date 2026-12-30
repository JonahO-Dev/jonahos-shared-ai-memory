# Optional Capital adapter

[JonahOS Memory](../README.md) installs without Capital. The default Wrangler template contains only D1 and KV. The consent UI hides CRM access, the server ignores CRM grant values without a binding and no CRM tools appear. There is no automatic discovery of another account or fallback HTTP target.

## Opt in on a separate test deployment

1. Deploy your own compatible service in the same Cloudflare account. It must expose a [Workers RPC](https://developers.cloudflare.com/workers/runtime-apis/rpc/) entrypoint called `CrmService` with `call(method, args, client)`. This repository only contains the [adapter](../src/crm.js).
2. Add the top-level `services` array in [this fragment](../examples/capital-binding.json) to the private `wrangler.local.jsonc`. Replace the service name with your own. Keep the binding name `CRM`. Preserve D1, KV and all unrelated configuration.
3. Inspect the staging bindings, deploy that Worker and reconnect a test client. Existing grants without CRM access remain restricted. Use **No access** first, then a separate read grant.
4. Check `tools/list`. Only enable **Can read and save** after confirming the target is safe for fictional writes.

| Independent CRM grant | Extra tools |
| --- | --- |
| None | 0 |
| Read | `crm_today`, `crm_questions`, `crm_person`, `crm_find`, `crm_applied` |
| Read and save | Those five plus `crm_log` and `crm_answer` |

The adapter strips the `crm_` prefix, passes validated arguments and a callback-derived client label, and expects `{ok:true,data}` or `{ok:false,error}`. The external service owns its records, validation and any business rules. Tool results pass through the Worker to the calling app. The adapter never inserts those results into the memory log. Users and clients must still keep confidential CRM content out of notes.

A read-only **memory** grant can coexist with CRM writes. Check both permissions. If an RPC call fails, verify its outcome in the CRM before retrying a write. To disable the adapter, remove the service binding and redeploy the staging Worker. Revoke prior grants before reusing that binding with a different service.

[The local service test](../tests/optional.mjs) checks permission counts, independent grants, argument forwarding and absence of CRM rows in memory. It uses a minimal in-process service fixture with fictional inputs. End-to-end Capital business logic is outside this package.
