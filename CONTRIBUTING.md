# Contributing

Thanks for taking the time to improve JonahOS Memory. Bug reports, documentation fixes and focused changes are all useful.

## Before you start

- **Bug:** open an issue with steps that use fictional data.
- **Feature or behavior change:** open an issue first, so the scope is agreed before you write code.
- **Security problem:** follow [SECURITY.md](SECURITY.md). Do not open a public issue.

By contributing, you agree that your work is released under the [MIT License](LICENSE).

## Set up

You need [Node.js 24](https://nodejs.org/en/download) and npm. No Cloudflare account is needed for local work.

```sh
npm ci
npm run verify
npm run demo
```

For the browser tests, install Chromium once or set `CHROME_PATH` to an existing Chrome or Chromium.

```sh
npx playwright-core install chromium
npm run test:browser
```

## Where things are

| Path | Purpose |
| --- | --- |
| [src/index.js](src/index.js) | Routes, sign-in, consent and browser API |
| [src/memory.js](src/memory.js) | Tools, validation, search and storage |
| [src/desk.html](src/desk.html) | Owner console |
| [src/crm.js](src/crm.js) | Optional [Capital adapter](docs/capital.md) |
| [migrations](migrations) | Database schema |
| [tests](tests) | Local checks, described in [testing](docs/testing.md) |
| [scripts](scripts) | Demo, configuration and release checks |

## Ground rules for changes

- Keep it small. One topic per pull request.
- Add or update a test for any change in behavior.
- Keep existing data readable. A schema change needs a new migration file and a note on rollback.
- Tool names, arguments and descriptions are part of the interface. Clients depend on them, so call out any change.
- Check that read-only grants, project limits and version conflicts still behave the same.
- Use fictional names and records everywhere, including screenshots.
- Never commit keys, account IDs, Worker addresses, database exports or local configuration.
- Run `npm run format` before you commit.

## Pull requests

Describe the problem, the change and how you checked it. The template lists the essentials. The same checks run on GitHub for every pull request.
