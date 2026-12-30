# Install a private instance

[Overview](../README.md) · [Connect clients](clients.md) · [Operations](operations.md)

Use a new Cloudflare Worker, D1 database and KV namespace for each independent installation. The project serves a single owner. A staging installation should have no real data or connections. The first section runs locally. Sections 2–5 create or change cloud resources in **your** account.

## 1. Check the repository

Install [Node 24](https://nodejs.org/en/download) and npm. Clone the repository, or choose **Code → Download ZIP** on GitHub and extract it. Then open the folder that contains `package.json`. In Windows Explorer, type `powershell` in the address bar and press Enter. On macOS or Linux, open a terminal in that folder. Use `npm.cmd` and `npx.cmd` in PowerShell if script execution is restricted.

```sh
node --version
npm ci
npm run verify
npm run handoff
```

Expect v24.x, passing checks and a Wrangler message that dry run exited. A single OAuth 400 for a disallowed callback is an intentional test. The handoff should finish with a keyboard navigation task. To try the browser before installing, run `npm run demo` and follow the [local walkthrough](../README.md#try-it-locally).

## 2. Prepare the account

1. Create or sign in to a [Cloudflare account](https://dash.cloudflare.com/). Verify your email and enable multifactor authentication. Check the current [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/) and [KV](https://developers.cloudflare.com/kv/platform/pricing/) limits. No model API key is involved.
2. In **Workers & Pages**, check that your account has a workers.dev subdomain or set one up when prompted. A custom domain is optional.
3. Use the pinned Wrangler installed by `npm ci`. Run these commands from the project root and approve the browser login only for the intended account.

```sh
npm run login
npx wrangler whoami
```

If more than one account is listed, select the intended account at each prompt and confirm it in the dashboard. If a command cannot disambiguate accounts, follow [Wrangler authentication](https://developers.cloudflare.com/workers/wrangler/system-environment-variables/) for a session-only account selection. Never commit identifiers.

## 3. Create storage and private configuration

Choose unused lowercase names. Replace `field-notes-lab`, `field-notes-db` and `field-notes-oauth` consistently. Check **Workers & Pages**, **D1** and **Workers KV** for name collisions first. The following commands create remote resources.

```sh
npx wrangler d1 create field-notes-db
npx wrangler kv namespace create field-notes-oauth
```

Record the database UUID and KV namespace ID privately. Decline any offer to modify the example configuration. If the CLI cannot create a namespace, open the Cloudflare dashboard, search for **Workers KV**, choose **Create namespace** and copy its ID. [D1 setup](https://developers.cloudflare.com/d1/get-started/) · [KV setup](https://developers.cloudflare.com/kv/get-started/)

Replace the two uppercase placeholders below with the IDs. They are resource identifiers. The owner key is created later.

```sh
npm run configure -- field-notes-lab field-notes-db D1_UUID KV_ID
```

The helper writes `wrangler.local.jsonc` once, with bindings `DB` and `OAUTH_KV`. It never contacts Cloudflare. It rejects placeholder IDs and refuses to overwrite an existing file. Review the names and IDs against the dashboard. Keep the file in private storage. A Git checkout should show it as ignored with `git check-ignore wrangler.local.jsonc`.

The [example](../wrangler.example.jsonc) contains only zero IDs for build validation. The optional [CRM connection](capital.md) is absent. No other JonahOS repository is required.

## 4. Initialize and deploy

The migration script targets the remote D1 database selected in the local configuration. Check it one more time before confirming. A new installation needs `0001_memory.sql`.

```sh
npm run migrate
npx wrangler d1 migrations list DB --remote --config wrangler.local.jsonc
npm run deploy
```

Expect the migration to succeed and the list to show no pending migrations. Verify the Worker name and both bindings in the deployment output. Record its HTTPS origin. Stop if it proposes unexpected resources or a replacement of an unrelated Worker. Cloudflare now serves the Worker, which returns 503 while its owner credential is absent.

## 5. Set the owner key

Use a private terminal. This first command prints a new 32-byte random key as 64 lowercase hexadecimal characters. Store it in a password manager. Run the second command separately and paste only the key into Wrangler's secret prompt. Do not put it on a command line or in a configuration file.

```sh
npm run key
npm run secret
```

Wrangler stores `OWNER_KEY` as a Worker secret. Protect the terminal scrollback and clipboard. [Cloudflare secret management](https://developers.cloudflare.com/workers/configuration/secrets/)

## 6. Verify in the browser

1. Open the exact HTTPS origin from deployment. Confirm the hostname before typing the owner key. The root page should show **JonahOS Memory**. An unauthenticated request to `/mcp` should be denied.
2. Open memory and select `demo`. Click **+ Checkpoint** and create a fictional entry using [the example fields](../examples/handoff.json). The console sets the expected version for you.
3. Choose **Update**, change the next action, save and inspect **History**. Expect v2 and v1. Open v1, then choose **Restore v1** and confirm. The restored record must be v3 and all three versions must remain.
4. Lock the console. Connect a [read-only assistant](clients.md) and verify the exact revision from a new conversation. Grant write access only where needed.
5. Before storing real work, practice [backup and recovery](operations.md). An account administrator can read the data. Review [security boundaries](../SECURITY.md).

If installation fails, preserve the original command, its sanitized error and the step number. Never post the contents of the local configuration, printed key, tokens or consent page URL.
