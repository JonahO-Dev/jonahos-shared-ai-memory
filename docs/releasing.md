# Release process

[Contributing](../CONTRIBUTING.md) · [Changelog](../CHANGELOG.md) · [Testing](testing.md)

## Version numbers

Releases follow [Semantic Versioning](https://semver.org/). Before 1.0.0, a minor version may change behavior, and the changelog says so. Suffixes such as `-rc.1` mark a candidate that still has open checks.

| Change | Example |
| --- | --- |
| Fix that keeps tools, data and settings compatible | 0.6.0 → 0.6.1 |
| New tool, new field, or changed default | 0.6.0 → 0.7.0 |
| Candidate for wider testing | 0.7.0-rc.1 |

A version already published is never reused or moved. If a release is wrong, publish a new one.

## Prepare

1. Start from an up-to-date `main` with no local changes.
2. Set the version. The first command updates `package.json` and the lockfile. Then change the matching value in `src/memory.js`. `npm run check` fails if they differ.

   ```sh
   npm version 0.6.0 --no-git-tag-version
   ```

3. Update the badge in `README.md` and the [changelog](../CHANGELOG.md), and add a page under `docs/releases/`.
4. Run the full set.

   ```sh
   npm ci
   npm audit
   npm run verify
   npm run test:browser
   ```

5. If the interface changed, run `npm run screenshots` and look at every image at full size.

## Check for private data

- `git status --ignored` lists `wrangler.local.jsonc`, `backups/` and local state as ignored, if they exist.
- `git diff --cached` contains no account IDs, Worker addresses, keys, email addresses or real records.
- Screenshots show only fictional data.
- `npm run check` passes. It catches common patterns and cannot replace a careful read.

## Test the package from scratch

Build the archive from the commit, extract it somewhere new and test that copy. This catches files that exist only on your machine.

```sh
git archive --format=zip --prefix=jonahos-shared-ai-memory/ -o ../jonahos-shared-ai-memory.zip HEAD
```

## Publish

1. Merge to `main` and wait for the **Verify** workflow to pass.
2. Create an annotated tag on that commit and push only the tag.

   ```sh
   git tag -a v0.6.0 -m "JonahOS Memory 0.6.0"
   git push origin v0.6.0
   ```

3. On GitHub choose **Releases → Draft a new release**, select the tag, paste the release notes and mark candidates as a **pre-release**.
4. Install the published archive on a hosted test account and complete the [handoff test](clients.md#verify-a-real-handoff).

## Before a candidate becomes final

- A hosted installation on a separate test account
- A handoff between real provider accounts
- A backup restored on hosted D1
- The dependency audit repeated on the release date
