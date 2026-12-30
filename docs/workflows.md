# Five practical workflows

[Overview](../README.md) · [Tool reference](architecture.md#field-guide-to-the-tools) · [Connect clients](clients.md)

Each example uses a fictional coastal field guide in the project `demo`. The requests are complete and run in order. [tests/workflows.mjs](../tests/workflows.mjs) reads them from this page and sends them to a local Worker, so the page and the code cannot drift apart.

You rarely type these requests yourself. Ask in ordinary language, and the connected assistant fills in the fields. The owner console handles search, notes, the main checkpoint fields, history and restore by hand. Checkpoint lists, file records and archiving need a connected assistant.

## 1. Hand a project to another assistant

**Use it when** you want to continue in a different client, or you expect to run out of time in this one.

The first save sets the goal, the current state and the next action.

**`save_checkpoint`**

```json
{
  "project": "demo",
  "key": "tidepool",
  "expected_version": 0,
  "title": "Tidepool field guide",
  "objective": "Let visitors identify coastal species without a mobile signal.",
  "current_state": "The field guide loads 24 illustrated species cards offline.",
  "next_action": "Test offline search on the ferry.",
  "add_decisions": ["Keep observations on the device until the visitor exports."],
  "add_problems": ["Search returns nothing for species names with accents."],
  "source": "Fictional field study"
}
```

The next assistant finds it from ordinary words. It does not need the key.

**`find_work`**

```json
{ "project": "demo", "words": "where did we leave the offline field guide" }
```

It then saves only what changed. Removing `P1` and recording the fix in the same request keeps the open list honest.

**`save_checkpoint`**

```json
{
  "project": "demo",
  "key": "tidepool",
  "expected_version": 1,
  "current_state": "Offline search verified, including accented names.",
  "next_action": "Check keyboard navigation.",
  "remove_items": ["P1"],
  "add_completed": ["Normalized accents before matching species names."],
  "source": "Fictional ferry test"
}
```

**Result:** version 2 holds the new state and still carries the objective and the decision from version 1.

## 2. Record one decision that should outlast the project

**Use it when** a preference or rule applies beyond a single task. A note stands alone and is replaced as a whole.

**`save_memory`**

```json
{
  "project": "demo",
  "key": "photo-policy",
  "expected_version": 0,
  "kind": "decision",
  "body": "Store photos at 1600 px on the long edge. Reason: larger files filled test phones within a week.",
  "source": "Fictional design review"
}
```

**Good practice:** include the reason. A later reader can then judge whether it still applies. Read the current note with `memory_history` before replacing it, because anything left out of the new body is gone from the current version.

## 3. Keep one link to the current file

**Use it when** a document, dataset or build gets a new version and every client should open the right one.

**`save_file`**

```json
{
  "project": "demo",
  "key": "species-sheet",
  "expected_version": 0,
  "title": "Species sheet",
  "purpose": "Names, tide zones and photo credits for each card",
  "url": "https://example.com/files/species-sheet-v1",
  "file_version": "v1",
  "workstream": "tidepool",
  "source": "Fictional field study"
}
```

**`save_file`**

```json
{
  "project": "demo",
  "key": "species-sheet",
  "expected_version": 1,
  "title": "Species sheet",
  "purpose": "Names, tide zones and photo credits for each card",
  "url": "https://example.com/files/species-sheet-v2",
  "file_version": "v2",
  "source": "Fictional field study"
}
```

**Result:** the checkpoint now lists version 2 of the sheet, and the old link stays in the file's own history. The Worker stores the link only. It never opens, uploads or shares the file, and the storage provider still decides who can read it.

## 4. Resolve a conflict without losing either edit

**Use it when** two clients edit the same key. The second save is refused, and nothing is overwritten.

This request still assumes version 1, so it returns `conflict` with the current version.

**`save_checkpoint`** (refused)

```json
{
  "project": "demo",
  "key": "tidepool",
  "expected_version": 1,
  "add_decisions": ["Support a narrow phone layout first."],
  "source": "Fictional layout review"
}
```

Read the current version, compare it with the draft, then submit only the part that still applies.

**`save_checkpoint`**

```json
{
  "project": "demo",
  "key": "tidepool",
  "expected_version": 2,
  "add_decisions": ["Support a narrow phone layout first."],
  "source": "Fictional layout review"
}
```

**Avoid:** retrying with the new version number before reading what changed. The version check only helps if someone looks at the difference.

## 5. Recover an earlier version, or retire a note

**Use it when** a save was wrong, or a note no longer applies. Both actions add a version. Neither erases anything.

**`restore_memory`**

```json
{ "project": "demo", "key": "tidepool", "expected_version": 3, "revision": 2 }
```

**`archive_memory`**

```json
{ "project": "demo", "key": "photo-policy", "expected_version": 1 }
```

**Result:** the restored checkpoint becomes version 4. The archived note leaves search and cannot be reopened by an ordinary save. Clients with access to the project can still read its history, so archiving is not deletion. To remove content for good, follow [permanent removal](operations.md#remove-content-permanently).

## Habits that keep memory useful

- Use one checkpoint per project and one topic per note.
- Write the next action so that someone with no context could start it.
- Name a source on every save, such as a test, a meeting or a document.
- Record failed approaches with `add_failed`, so nobody repeats them.
- Keep secrets, private correspondence and other people's personal details out.
