# Security

JonahOS Memory is a self-hosted service for one owner. This page explains what it protects, what it leaves to you and how to report a problem.

## Report a vulnerability

Use **Security and quality → Report a vulnerability** on the [repository page](https://github.com/JonahO-Dev/jonahos-shared-ai-memory/security). That opens a private report. If the button is missing, open an issue that asks for a private contact and says nothing about the problem itself.

Include the version, the affected route or tool, steps that use fictional data and the impact you expect. Leave out keys, tokens, database exports, consent page addresses and network traces. This is a personal project without a guaranteed response time. Fixes go to the latest release only.

## Who can do what

| Credential | Access | Lifetime |
| --- | --- | --- |
| Owner key | Every project in the console, and approval of new clients | Until you replace it |
| Client grant | One to ten named projects, either read-only or read and save | Up to 30 days, with access tokens that last one hour |
| Cloudflare account | The Worker, its secret, the whole database and every backup | Managed by Cloudflare |

Anyone who holds the owner key controls the memory. Anyone who controls the Cloudflare account controls everything. Protect both with a password manager and multifactor authentication.

## What the Worker enforces

| Control | Detail | Local test |
| --- | --- | --- |
| Client sign-in | OAuth authorization code flow with PKCE S256. Plain or missing challenges are refused. | [security](tests/security.mjs) |
| Known destinations | Only the exact callback formats listed in [src/index.js](src/index.js) can register. | [verify](tests/verify.mjs), [boundaries](tests/boundaries.mjs) |
| Owner approval | Every connection needs the owner key on the consent page. The page shows the real destination and escapes the client's chosen name. | [security](tests/security.mjs) |
| Project scope | Each call is checked against the projects in the grant. | [verify](tests/verify.mjs) |
| Read-only grants | Saving tools are hidden from the client and also refused on the server. | [verify](tests/verify.mjs) |
| Key replacement | A new owner key ends every earlier grant at once and keeps the notes. | [security](tests/security.mjs) |
| Lost updates | A save against an old version is refused, including simultaneous saves. | [verify](tests/verify.mjs) |
| Request size | Bodies over 64 KB are refused on every route, with or without a declared length. MCP requests stop at 32 KB. | [security](tests/security.mjs) |
| Browser pages | Strict content security policy, no framing, no caching and same-origin requests only. | [boundaries](tests/boundaries.mjs) |
| Links | File and folder links must use HTTPS and carry no sign-in details or common access-token parameters. | [verify](tests/verify.mjs) |

## What it does not do

- **It does not encrypt notes from the operator.** Cloudflare stores the data, and account administrators can read it. There is no end-to-end encryption.
- **It does not control what an assistant does with a note.** Anything a client reads reaches that provider and falls under its terms.
- **It cannot make stored text safe to obey.** The server tells clients to treat notes as reference data. A client could still follow instructions hidden in a note. Give write access only where you need it, and review what gets saved.
- **It screens for credentials only in checkpoints.** Checkpoint saves refuse several common key and token formats. Plain notes and file descriptions are not screened, and no pattern list is complete.
- **It does not erase history.** Archiving hides a note from search, but clients with project access can still read earlier versions. See [permanent removal](docs/operations.md#remove-content-permanently).
- **It has no built-in rate limit or access log.** Client registration is a public route, as the protocol requires. Registering grants nothing without the owner key, but repeated requests can use up plan limits. Add Cloudflare rate limiting rules if you see abuse.

## Data to keep out

Do not store passwords, keys, tokens, account or government numbers, private correspondence, health details, or other people's personal information. Use short summaries that you would be comfortable sending to every connected provider.

## If a key or note is exposed

1. [Replace the owner key](docs/operations.md#replace-the-owner-key). This ends all client access.
2. Remove the connection inside each assistant, then reconnect only the ones you trust.
3. Review recent versions in the console for changes you did not make.
4. If a credential was stored in a note, revoke it at its source first. Then [remove the content](docs/operations.md#remove-content-permanently).
5. If the Cloudflare account itself may be compromised, change its password, review its members and API tokens, and rotate the key again afterward.
