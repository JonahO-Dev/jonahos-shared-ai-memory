<p align="center">
  <img src="docs/images/jos.png" width="92" alt="JonahOS logo" />
</p>

<h1 align="center">JonahOS Memory</h1>

<p align="center"><strong>One memory. Every AI.</strong><br>A self-hosted AI memory layer that lets ChatGPT, Claude and Gemini share context, decisions and file references across conversations.</p>
<p align="center">
  <a href="https://github.com/JonahO-Dev/jonahos-shared-ai-memory/actions/workflows/verify.yml"><img alt="Verify workflow status" src="https://github.com/JonahO-Dev/jonahos-shared-ai-memory/actions/workflows/verify.yml/badge.svg?branch=main"></a>
  <img alt="Release candidate 0.6.0-rc.1" src="https://img.shields.io/badge/release-0.6.0--rc.1-422048?style=flat-square">
  <img alt="Model Context Protocol over Streamable HTTP" src="https://img.shields.io/badge/MCP-Streamable_HTTP-422048?style=flat-square">
  <img alt="Runs on Cloudflare Workers, D1 and KV" src="https://img.shields.io/badge/Cloudflare-Workers_%2B_D1_%2B_KV-b74312?style=flat-square">
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-19654b?style=flat-square">
</p>
<p align="center">
  <a href="#try-it-locally">Quick start</a> ·
  <a href="docs/gallery.md">Screenshots</a> ·
  <a href="docs/install.md">Step-by-step setup</a> ·
  <a href="docs/clients.md">Connect assistants</a> ·
  <a href="docs/install.md#8-save-and-resume-automatically">Automatic handoffs</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="SECURITY.md">Security</a>
</p>

JonahOS Memory is a small self-hosted [Model Context Protocol](https://modelcontextprotocol.io/) server. It keeps the goal, decisions, open problems and next action of each project, so you can stop in one assistant and continue in another without explaining everything again.

![Simulated handoff showing ChatGPT creating a hackathon budget, Claude adding a 10% buffer and Gemini calculating the number of sponsors needed](docs/images/file-handoff.gif)

<p align="center"><em>Simulated chats with shared storage. JonahOS tracks the file link and version. Each assistant needs its own access to the file.</em></p>

[Download ZIP](https://github.com/JonahO-Dev/jonahos-shared-ai-memory/archive/refs/heads/main.zip) · [Version history](CHANGELOG.md)

**[First installation →](docs/install.md)** Start with the local handoff. Then create your Cloudflare account, connect storage and add the MCP server to an assistant.

**[Resume without mentioning JonahOS →](docs/install.md#8-save-and-resume-automatically)** Set up ChatGPT and Claude once. Ask “Pick up the hackathon budget” in a new chat. The assistant can recover your decisions and continue in the same shared file. Use Gemini manually for this workflow.

<details>
<summary>View the local owner console</summary>

![A saved checkpoint for the fictional Tidepool field guide in the owner console](docs/images/04-saved.png)

<p align="center"><em>The owner console, running locally with fictional data. <a href="docs/gallery.md">See the full gallery.</a></em></p>

</details>

## Why it exists

Chat history stays inside the app where it was written. When you switch assistants, reach a usage limit or come back a week later, the reasoning behind the work is the first thing to go missing.

- **Handoffs keep their context.** A checkpoint update sends only what changed. The server carries the goal, decisions and open problems forward.
- **Nothing is silently overwritten.** Every save names the version it is based on. If someone else saved first, the older edit is refused.
- **Every version stays readable.** You can review and restore any earlier revision.
- **Access is specific.** Each assistant gets named projects and either read-only or save permission. You approve every connection with your own key.
- **You run it.** Notes live in your Cloudflare account. There is no AI API key, no model call and no analytics in the code.

## Try it locally

You need [Node.js 24](https://nodejs.org/en/download) and npm. No Cloudflare account is required. In Windows PowerShell, use `npm.cmd` if scripts are blocked.

```sh
git clone https://github.com/JonahO-Dev/jonahos-shared-ai-memory.git
cd jonahos-shared-ai-memory
npm ci
npm run handoff
npm run demo
```

`npm run handoff` connects three local test clients to the real Worker code, passes a project between them and ends with `NEXT ACTION: Check keyboard navigation.`

`npm run demo` starts a temporary server on your computer and prints its addresses and a one-time key.

1. Open the **Console** address and enter the key.
2. In project `demo`, choose **+ Checkpoint** and fill it in with [this example](examples/handoff.json). Save it and look for **v1**.
3. Open the **MCP reader** address, enter the same key and search for `offline field guide`. A separate read-only client finds your checkpoint.
4. Press Ctrl+C to stop. The demo data is discarded.

To keep real records, [install your own copy](docs/install.md).

## How a handoff works

The first assistant saves a [checkpoint](examples/handoff.json). After a test, the second one sends only the changes:

```json
{
  "project": "demo",
  "key": "tidepool",
  "expected_version": 1,
  "current_state": "Offline search verified.",
  "add_completed": ["Ferry test passed in airplane mode."],
  "next_action": "Check keyboard navigation.",
  "source": "Fictional ferry test"
}
```

The third assistant reads version 2, which still holds the original objective and decisions. Anyone still working from version 1 gets a conflict and can compare before saving.

| A separate client reads the checkpoint | A conflicting edit is refused |
| --- | --- |
| [![Local read-only client showing a saved checkpoint](docs/images/05-reader.png)](docs/images/05-reader.png) | [![Conflict notice with the draft kept for review](docs/images/07-conflict.png)](docs/images/07-conflict.png) |

[Five practical workflows](docs/workflows.md) cover handoffs, decisions, files, conflicts and recovery.

## Tools

| Need | Tools | Behavior |
| --- | --- | --- |
| Resume work | `find_work` | Searches every permitted project from ordinary words and shows which words matched |
| Look up a note | `search_memory`, `memory_history` | Lists current notes, or reads one note and its earlier versions |
| Hand off a project | `save_checkpoint` | Merges changes into the goal, state, next action, decisions, problems, fixes and artifacts |
| Record a decision | `save_memory` | Saves one sourced note and keeps the previous version |
| Track a file | `save_file` | Records a link, its purpose and version. The file stays with its storage provider |
| Retire or recover | `archive_memory`, `restore_memory` | Hides a note from search, or copies an earlier version forward |

## Architecture

```mermaid
flowchart LR
    A["Assistants"] -->|"OAuth + PKCE"| W["Cloudflare Worker"]
    C["Owner console"] -->|"Owner key"| W
    W --> K[("KV<br/>client grants")]
    W --> D[("D1<br/>versioned notes")]
    W -.->|"optional"| R["CRM service"]
```

One deployment serves one owner. The Worker checks the client's grant on every call and adds each accepted change as a new version. A conditional insert and a uniqueness rule in the database protect against simultaneous saves. [Read the design](docs/architecture.md), including the data flow, tool limits and search ranking.

## Connect your assistants

| Client | Connection | Know before you start |
| --- | --- | --- |
| ChatGPT | Custom MCP server | Availability and save permission depend on your plan and workspace |
| Claude | Custom connector | Choose automatic registration, then turn the connector on in the chat |
| Gemini | Custom connected app | Eligible personal accounts only. Google asks you to confirm each save |
| Browser | Owner console | Search, edit, compare, restore and copy a handoff by hand |

[Setup steps and a real handoff test](docs/clients.md) are included for each one.

**[Automatic saving and retrieval](docs/install.md#8-save-and-resume-automatically)** · Add the [instructions](examples/assistant-instructions.txt) in ChatGPT and Claude. Test each direction without mentioning the connector. Approvals can still appear. Only successful saves carry over. The server cannot watch a chat or detect a usage limit. For Gemini, select the custom app manually and confirm writes.

## Documentation

| Guide | Covers |
| --- | --- |
| [Install](docs/install.md) | Cloudflare setup, private configuration, deployment and first checks |
| [Connect assistants](docs/clients.md) | Provider steps, permissions and a handoff test |
| [Workflows](docs/workflows.md) | Five complete examples with requests |
| [Architecture](docs/architecture.md) | Routes, storage, tool reference and trade-offs |
| [Operations](docs/operations.md) | Backup, update, rollback, recovery, key replacement and removal |
| [Security](SECURITY.md) | Permissions, limits, private reporting and incident steps |
| [Testing](docs/testing.md) | What was tested, results and what remains unverified |
| [Capital adapter](docs/capital.md) | Optional connection to a separate CRM |

## Status and limits

This is a release candidate. It passed 27 integration and configuration groups and 3 browser groups on Linux with Node.js 24. The [test report](docs/testing.md) has the details and the gaps. A hosted installation of this version and handoffs between real provider accounts still need to be tested.

- The owner key opens every project. Connected clients can read archived and earlier versions of the projects they are allowed to use.
- Cloudflare account administrators can read the data, and anything an assistant reads reaches its provider. Keep secrets and private correspondence out.
- Search matches words, not meaning, and ranks the newest 1,000 active entries.
- A note holds 1,500 characters. A checkpoint holds about 8,000. Longer material belongs in a linked file.
- Only the callback formats of the three listed providers can connect.

**Next:** a hosted staging test, real provider handoffs, a recovery drill on hosted D1, credential screening for plain notes and better search for languages beyond English.

## Contributing and releases

Start with [CONTRIBUTING.md](CONTRIBUTING.md). See the [changelog](CHANGELOG.md), the [0.6.0-rc.1 release notes](docs/releases/0.6.0-rc.1.md) and the [release process](docs/releasing.md). Report security problems [privately](SECURITY.md#report-a-vulnerability).

## Part of JonahOS

Memory works on its own. It is the first public part of JonahOS, a set of personal productivity tools. Planned companions are **Dot**, a chief of staff for email, calendar and briefings, and **Capital**, a relationship and application tracker. They are not published yet.

## License

Released under the [MIT License](LICENSE). Dependencies keep their own licenses.

---

<p align="center">Created and maintained by <a href="https://github.com/JonahO-Dev">Jonah</a></p>
