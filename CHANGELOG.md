# Changelog

Notable changes to JonahOS Memory. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## Local development update

- Updated Miniflare’s development-only `ws` resolution from `8.23.2` to `8.23.4` for [GHSA-8862-65x6-997w](https://github.com/advisories/GHSA-8862-65x6-997w) and [GHSA-25qv-j4h4-x525](https://github.com/advisories/GHSA-25qv-j4h4-x525).
- Run `npm ci` from the repository root, then `npm ls ws` and `npm audit`. Application code, storage and permission scopes are unchanged.

## Setup and file handoffs

- Added a [step-by-step installation](docs/install.md) from the first local project through Cloudflare storage, the MCP endpoint and consent in each assistant.
- Added [automatic save and resume](docs/install.md#8-save-and-resume-automatically) for ChatGPT and Claude with opt-in instructions and a test for resuming in a second app. Gemini uses manual selection and write approval.
- Included a [shared-file walkthrough](README.md) and updated the development dependency lock for [Miniflare’s WebSocket library](https://github.com/JonahO-Dev/jonahos-shared-ai-memory/commit/ac769813290127ffa375f6912a07d05256ddbc73). The original release tag is unchanged.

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

## Earlier development milestones

These versions describe the private prototypes that led to the public Worker. This repository contains the public edition.

| Version | Change |
| --- | --- |
| 0.5.0 | Added optional CRM access with separate consent. |
| 0.4.0 | Introduced structured checkpoints that preserve decisions across edits. |
| 0.3.0 | Added project search and file references in a development build. |
| 0.2.2 | Introduced opt-in automatic saving. |
| 0.2.1 | Corrected consent for the Claude connection. |
| 0.2 | Moved the service to a Cloudflare Worker. |
| 0.1 | Prototyped local storage in Python. |
