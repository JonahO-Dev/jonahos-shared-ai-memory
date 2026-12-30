# Operate your installation

[Install](install.md) · [Security](../SECURITY.md) · [Testing](testing.md)

Run every command from the project folder that holds your private `wrangler.local.jsonc`. In Windows PowerShell, use `npm.cmd` and `npx.cmd` if scripts are blocked. Commands marked **remote** act on your live service.

| Task | When |
| --- | --- |
| [Back up](#back-up) | Before every update, and after important work |
| [Update](#update) | When a release has something you need |
| [Roll back the code](#roll-back-the-code) | When an update misbehaves and the data is fine |
| [Recover data](#recover-data) | When the data is damaged or lost |
| [Replace the owner key](#replace-the-owner-key) | When the key may be exposed, or on your own schedule |
| [Remove content permanently](#remove-content-permanently) | When something should never have been saved |
| [Uninstall](#uninstall) | When you no longer need the service |

## Back up

```sh
npm run backup
```

This **remote** export writes a timestamped SQL file to `backups/`. It holds every project, version and archived note in plain text, so keep it in encrypted private storage. Git ignores the folder. The export leaves out OAuth grants, because clients can simply reconnect. D1 pauses other requests to the database while an export runs.

Open the file and check that it contains `CREATE TABLE events` and `INSERT INTO "events"` lines before you rely on it.

Cloudflare also keeps point-in-time history for D1 through [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), currently 7 days on the free Workers plan and 30 days on the paid plan. It protects against recent mistakes. It does not replace a copy you hold yourself.

## Update

1. Read the [changelog](../CHANGELOG.md) and the release notes, including any migration.
2. Run `npm run backup` in your current folder.
3. Note the version that is live now.

   ```sh
   npx wrangler deployments list --config wrangler.local.jsonc
   ```

4. Extract the new release into a **new** folder. Copy your `wrangler.local.jsonc` into it. If the new `wrangler.example.jsonc` has settings yours lacks, add them.
5. Check the release before you deploy it.

   ```sh
   npm ci
   npm run verify
   npx wrangler d1 migrations list DB --remote --config wrangler.local.jsonc
   ```

6. Apply migrations only if the list shows one, then deploy.

   ```sh
   npm run migrate
   npm run deploy
   ```

7. Open the console, read a known note, save a test note in `demo` and check its history. Then ask one connected assistant to read it.

**Success looks like:** the deployment output shows the same Worker name and the same two bindings, `DB` and `OAUTH_KV`. Existing clients keep working. If a client shows an old tool list, refresh or reconnect it.

> [!IMPORTANT]
> Never deploy from an older folder. It would replace the newer code, although it would not delete your notes.

## Roll back the code

```sh
npx wrangler rollback --config wrangler.local.jsonc
```

Wrangler offers the previous version and asks for confirmation. You can also choose a version in the Cloudflare dashboard under **Workers & Pages → your Worker → Deployments**. A [rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) changes code only. Notes saved since the update stay in D1. Check the release notes first if the update included a migration.

## Recover data

Start with the smallest fix that solves the problem.

**One note is wrong.** Open its **History** in the console and restore an earlier version.

**Many notes are wrong, and it happened recently.** Use Time Travel. It overwrites the whole database in place, so every later save is lost. Run a backup first. Keep the previous bookmark that the restore command prints, because it lets you undo the restore.

```sh
npx wrangler d1 time-travel info DB --config wrangler.local.jsonc
npx wrangler d1 time-travel restore DB --timestamp=2030-01-31T09:00:00Z --config wrangler.local.jsonc
```

**The database is gone, or you want to inspect a backup.** Load the export into a new, empty database. The live one stays untouched.

1. Create the database. Do not run migrations on it, because the export already contains the tables and the migration record.

   ```sh
   npx wrangler d1 create field-notes-recovered
   ```

2. Copy `wrangler.local.jsonc` to `wrangler.recovery.local.jsonc`. In the copy, change `database_name` and `database_id` to the new values.
3. Import the backup, then compare the counts with the original if it is still available.

   ```sh
   npx wrangler d1 execute DB --remote --config wrangler.recovery.local.jsonc --file backups/YOUR-BACKUP.sql
   npx wrangler d1 execute DB --remote --config wrangler.recovery.local.jsonc --command "SELECT count(*) AS versions, count(DISTINCT project||'/'||key) AS notes, max(seq) AS newest FROM events"
   ```

4. When the content looks right, point `wrangler.local.jsonc` at the recovered database and run `npm run deploy`. Keep the old database until you have checked several notes.

The export and import steps are rehearsed locally by [tests/recovery.mjs](../tests/recovery.mjs), which compares every column of every version. Practice once on a hosted test database before you depend on it.

## Replace the owner key

```sh
npm run key
npm run secret
```

Save the new key in a password manager, then paste it into the second command's prompt. The change ends every existing client grant and keeps all notes. Unlock the console with the new key, then reconnect each assistant.

**Success looks like:** the old key is refused, and a client that has not reconnected gets an authorization error.

## Remove content permanently

Archiving hides a note but keeps its history. To delete a key and all of its versions, run a direct database command. There is no undo in the console.

```sh
npm run backup
npx wrangler d1 execute DB --remote --config wrangler.local.jsonc --command "DELETE FROM events WHERE project='demo' AND key='example-key'"
```

Confirm in the console with **Key history**. Copies can still exist in your backups, in Time Travel until its window passes, and in any assistant that already read the note. Delete the affected backup files too. If the content was a credential, revoke it at its source first.

## Uninstall

1. Make a final backup if you want to keep the notes.
2. Remove the connector in each assistant.
3. Delete the resources. Check every name against your configuration before confirming. Deletion of the database and namespace is permanent.

   ```sh
   npx wrangler delete --config wrangler.local.jsonc
   npx wrangler d1 delete DB --config wrangler.local.jsonc
   npx wrangler kv namespace delete --binding OAUTH_KV --config wrangler.local.jsonc
   ```

4. Delete `wrangler.local.jsonc`, the `backups` folder and the stored owner key.

## Troubleshooting

| What you see | Likely cause | What to do |
| --- | --- | --- |
| `503` on every page | The owner key is missing or is not 64 lowercase hexadecimal characters | Repeat [Set the owner key](install.md#5-set-the-owner-key) |
| `401` from `/mcp` in a browser | Normal. The route needs a signed-in client | Use the root address for the console |
| `403` in the console | Wrong key, or the page was opened from a different address | Check the address, then paste the key again |
| Search fails right after installation | The migration has not run on the live database | Run `npm run migrate` and check the database name |
| The client cannot register | The provider changed its callback, or it needs CIMD | Compare the callback with [src/index.js](../src/index.js), then check the provider's documentation |
| Only three tools appear | The grant is read-only | Reconnect and select the save option |
| Saves return `conflict` | Another client saved first | Read the history, compare, then save against the current version |
| Saves return `rejected` | The key holds another type of record, the checkpoint is full, or a link or credential was refused | Read the message. It names the cause |
| The assistant never calls the tools | The connector is off in that chat, or the client did not select it | Enable it, name it directly, then try the [sample instructions](../examples/assistant-instructions.txt) |
| Clients stopped working after about 30 days | The grant expired | Reconnect the client |
| `413` | The request is over the size limit | Shorten the note or split it |

Worker logging is off by default, so that request details are not retained. For live diagnosis run `npx wrangler tail --config wrangler.local.jsonc`, and avoid sharing the output.
