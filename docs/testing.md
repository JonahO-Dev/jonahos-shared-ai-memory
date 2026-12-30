# Test report

[Overview](../README.md) · [Gallery](gallery.md) · [Release process](releasing.md)

This page lists what was tested for **0.6.0-rc.1**, how to repeat it and what is still unverified. The checks run the real Worker code in Cloudflare's local runtime with temporary databases. Every record is fictional.

## Results

Recorded on December 30, 2026, on Ubuntu 24.04 with Node.js 24.24.0 and Chromium 159.

| Check | Command | Result |
| --- | --- | --- |
| Integration and configuration | `npm test` | 27 of 27 groups passed |
| Browser | `npm run test:browser` | 3 of 3 groups passed |
| Dependency audit | `npm audit` | No known vulnerabilities on that date |
| Versions, links and private data patterns | `npm run check` | Passed |
| Formatting | `npm run format:check` | Passed |
| Deployment bundle | `npm run build` | Dry run passed with two bindings, `DB` and `OAUTH_KV` |
| Clean installation | Extracted release archive, new npm cache | All of the above passed again |

`npm run verify` runs everything except the audit and the browser tests. The [Verify workflow](../.github/workflows/verify.yml) runs all of it on GitHub.

During the tests, lines that start with `OAuth error response` are expected. They come from requests the tests make in order to be refused.

## Coverage

| File | What it proves |
| --- | --- |
| [verify.mjs](../tests/verify.mjs) | Sign-in, discovery, project limits, read-only grants, simultaneous saves, archive, restore, file records, checkpoint merging and size limits |
| [handoff.mjs](../tests/handoff.mjs) | Three separate clients pass one project along, and the last one cannot save |
| [workflows.mjs](../tests/workflows.mjs) | Every request printed in the [workflow guide](workflows.md) behaves as described |
| [security.mjs](../tests/security.mjs) | Request size limits on five routes, required PKCE S256, escaped client names, and owner key replacement against stored data |
| [boundaries.mjs](../tests/boundaries.mjs) | Callback formats, HTTPS only, browser headers, paging past ten records and short summaries |
| [optional.mjs](../tests/optional.mjs) | The CRM adapter is hidden without its binding and keeps separate permissions with it |
| [configure.mjs](../tests/configure.mjs) | The setup helper rejects placeholders and never overwrites private settings |
| [recovery.mjs](../tests/recovery.mjs) | A D1 export loads into an empty database with every version and archive intact |
| [browser.mjs](../tests/browser.mjs) | Consent, saving, search, a conflict between two tabs, history, restore, phone layout and locking |

The browser tests need Chromium. Install it once, or point `CHROME_PATH` at an existing Chrome or Chromium.

```sh
npx playwright-core install chromium
npm run test:browser
```

## Local timing

`npm run bench` saves 100 fictional notes, then makes 100 reads per tool, one after another, through the signed-in MCP route. Ten warm-up reads per tool are left out. These are the middle values of three runs on two virtual CPUs.

| Tool | Median | 95th percentile |
| --- | --- | --- |
| `find_work` | 3.8 ms | 5.9 ms |
| `search_memory` | 3.4 ms | 6.3 ms |
| `memory_history` | 3.3 ms | 5.7 ms |

These figures leave out the network, hosted D1, simultaneous users and larger datasets. Use them to spot a regression on one machine, not to predict hosted speed.

## Not verified for this candidate

| Gap | Why it matters | How to close it |
| --- | --- | --- |
| Hosted installation | Local storage and secrets behave differently from the live service | Follow the [install guide](install.md) on a separate test account |
| Real ChatGPT, Claude and Gemini connections | The local clients use the same callback formats but never contact a provider | Run the [handoff test](clients.md#verify-a-real-handoff) |
| Windows and macOS | The recorded run used Linux | Run `npm run verify` and the browser tests there |
| Recovery on hosted D1 | The rehearsal was local | Follow [Recover data](operations.md#recover-data) with a test database |
| Load and long-term use | Only small, serial tests were run | Test with your own expected volume |

There has been no independent security review.
