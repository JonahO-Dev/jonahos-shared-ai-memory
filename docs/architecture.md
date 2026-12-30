# Architecture

[Overview](../README.md) · [Walkthrough](workflows.md) · [Security](../SECURITY.md)

This guide follows a request from sign-in to storage, then lists the tools, their limits and the design trade-offs.

## Request path

The Worker in [src/index.js](../src/index.js) owns the HTTPS routes, consent page and browser API. The MCP SDK provides a stateless, Streamable HTTP transport. [src/memory.js](../src/memory.js) supplies the schemas, tool handlers, D1 statements, ranking and presentation. The [owner console](../src/desk.html) uses the same memory operations. It has its own authentication path.

| Route | Purpose |
| --- | --- |
| `GET /` and `GET /logo.png` | Owner interface and local brand asset |
| `POST /desk` | Same-origin calls authenticated with `X-Owner-Key`. The owner can choose any valid project. |
| `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource/mcp` | OAuth discovery |
| `POST /register`, `GET /authorize`, `POST /authorize`, `POST /token` | Registration, owner consent and token exchange through the Cloudflare OAuth provider |
| `POST /mcp` | Authorized JSON-RPC. Send `Accept: application/json, text/event-stream`. This implementation returns JSON. |

The [runtime for tests](../tests/runtime.mjs) uses a temporary D1 and KV. The loopback demo forwards only its own browser UI requests to that runtime. `/inspect` and `/consent` are local development routes and stay outside the deployed bundle.

## Persistence

[The migration](../migrations/0001_memory.sql) creates an append-only application log called `events`. Each entry stores a sequence number, project, key, version, kind, body, source, client, UTC timestamp and archive marker. `latest` is a view over the highest version of each project/key. Active search filters that view to exclude archives. Direct database administrators can still alter data.

```mermaid
sequenceDiagram
    participant A as Client A
    participant B as Client B
    participant W as Worker
    participant D as D1
    A->>W: Read checkpoint
    W->>D: Read latest
    D-->>W: v1
    W-->>A: v1
    B->>W: Read same checkpoint
    W-->>B: v1
    A->>W: Add decision against v1
    W->>D: Insert only if latest is v1
    D-->>W: Saved v2
    B->>W: Submit a change against v1
    W-->>B: Conflict with current version
    B->>W: Read v2 and reconcile
    B->>W: Submit accepted changes against v2
    W->>D: Conditional insert
    D-->>W: Saved v3
```

Writes read the old value for validation. A single `INSERT … SELECT` checks the current maximum version again, backed by `UNIQUE(project,key,version)`. A conflict returns a tool error with the current version. A stale checkpoint may include a rendered copy of the current state. A racing insert can return just the version. Always reread, compare and reconcile before retrying. Distinct keys do not share a transaction.

## Field guide to the tools

Use one stable key per topic. Project names and keys are 1–64 characters, start with a lowercase ASCII letter or digit, and otherwise accept lowercase ASCII, digits, underscores and hyphens. Example inputs are in [examples](../examples). Inspect `tools/list` for the complete schema of the current connection.

| Tool | Required arguments | Details |
| --- | --- | --- |
| `find_work` | None | Optional `project` and `words` up to 200 characters. With no significant words, returns up to five recent handoffs or checkpoints and five files. |
| `search_memory` | `project` | Optional `query`, `kind` and `offset`. Literal substring of key or stored body after SQLite lowercasing. Ten current records per page. |
| `memory_history` | `project`, `key` | Optional `offset` or `version`. Up to ten newest-first results. Older checkpoints can show a changed-field summary. Ask for an exact version for its full text. |
| `save_memory` | `project`, `key`, `expected_version`, `kind`, `body`, `source` | Replaces an entire note. Kinds are decision, handoff, priority, preference, status and workflow. Source limit 200 characters. |
| `save_checkpoint` | `project`, `key`, `expected_version`, `source` | Creation additionally needs `title`, `objective`, `current_state` and `next_action`. Subsequent calls supply changes. |
| `save_file` | `project`, `key`, `expected_version`, `source`, `title`, `purpose`, `url`, `file_version` | Optional `workstream` attaches a checkpoint key, `modified` records a UTC date or timestamp. No upload, fetch or permission changes. |
| `archive_memory` | `project`, `key`, `expected_version` | Records an archive event. A normal save cannot reopen it. |
| `restore_memory` | Archive arguments plus `revision` | Appends a copy of an earlier active revision. Version numbers keep increasing. |

A new key uses expected version zero only after history is empty. Allow for `unchanged` on duplicates, `conflict` on stale edits and `rejected` on invalid transitions. A validation or authorization error may arrive as an MCP tool error instead of a structured status. Inspect `isError` before using any content. Verify a successful write through history.

### Checkpoint merge rules

- Single fields replace only when supplied. Limits are title 80, objective 600, architecture 1,200, current state 800 and next action 500. An optional `folder` holds a clean HTTPS link. Supplying `related` replaces the list of up to ten project/key references.
- `add_completed`, `add_decisions`, `add_problems`, `add_failed` and `add_artifacts` accept up to ten strings of 400 characters each per call. IDs begin with C, D, P, F and A. Normalized duplicates within a list are skipped.
- `remove_items` accepts up to 40 existing IDs. Unknown IDs reject the update. To resolve P1, remove it and append the fix to completed work in the same request.
- The 8,000 limit counts the joined text fields and item text in JavaScript string units. IDs, rendered labels, file links and metadata can make the rendered result longer. The oldest completed items move out of the current view while at least five remain. If still too long, the save is rejected. Split a large workstream into related checkpoints.
- Item IDs belong to one line of history. After a restore, new items continue from the restored revision, so an ID can later describe a different item. Quote the version with the ID when it matters.
- Historical checkpoint reads by revision exclude live attached file listings. Read the corresponding file key's own history to reconstruct past references. File updates preserve a previous workstream if omitted. Common Google tracking parameters are removed, and sequential duplicate links in a project are rejected. Simultaneous edits to different file keys can still race.

### Drive folder hints

When a checkpoint has no `folder`, the save result includes a short `folder_hint`. It asks the assistant to look for a matching folder in your own storage once there is a file to keep, and to record the link. The Worker cannot create or open folders. If a grant includes a project named `jonahos` that holds a file record with the key `shared-projects-folder`, the hint adds that link as the starting place. Without that record the hint stays general.

### Request limits

The Worker counts request bytes as they arrive and refuses anything over 64 KB with status 413, on every route. The MCP transport applies a lower limit of 32 KB. The largest checkpoint update in plain English text is about 26 KB. Accented and non-Latin text uses more bytes per character, so split a very large update.

### Retrieval trade-offs

`find_work` considers up to 1,000 newest active rows across the grant or an authorized project. It normalizes accents, tokenizes ASCII terms, drops common English words and applies simple suffix matching. It weights rare terms and titles more heavily, favors checkpoints and handoffs, and breaks ties by recency. It considers at most 12 distinct terms and returns up to four matching notes plus up to five matched or related files. Review the matched words. Relevance depends on the text. Use exact keys for critical decisions and paginated searches for older records.

For a source-first tour, follow [grant checks](../src/index.js), [the conditional insert](../src/memory.js), [the SQL schema](../migrations/0001_memory.sql) and [the race tests](../tests/verify.mjs).
