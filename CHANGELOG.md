# Changelog

Notable changes to JonahOS Memory. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## 0.6.0-rc.1

First public release candidate. [Release notes](docs/releases/0.6.0-rc.1.md)

### Added

- Checkpoint editing, version history, confirmed restore and conflict review in the owner console
- A local demo with a separate read-only client, using a temporary database and a disposable key
- A configuration helper that writes private settings without contacting Cloudflare
- Tests for sign-in limits, owner key replacement, backup recovery, the optional CRM adapter, the browser interface and every request in the workflow guide
- Installation, client, architecture, operations, workflow, testing and release guides

### Changed

- The CRM adapter is optional. Without its binding, the consent page and tool list do not mention it.
- Automatic checkpoints are described as something the user opts in to.
- Short checkpoint summaries say when architecture notes exist and leave out empty lists.
- Zod is updated from version 3 to 4.6.7.

### Fixed

- The 64 KB request limit now applies to requests that do not declare their length.

### Security

- The Zod update resolves [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

Versions before 0.6.0 were private development builds and are not published here.
