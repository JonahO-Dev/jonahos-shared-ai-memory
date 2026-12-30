# Screenshot gallery

[Overview](../README.md) · [Run it yourself](../README.md#try-it-locally) · [Test results](testing.md)

These are unedited browser captures of the working application. They come from the automated test in [tests/browser.mjs](../tests/browser.mjs), which drives Chromium against a local Worker with a temporary database. Every record is fictional.

To produce your own set, install a Chromium build and run:

```sh
npx playwright-core install chromium
npm run screenshots
```

## Connect

### Owner sign-in

The console asks for the owner key and locks after 10 minutes without activity.

![Owner console sign-in with an empty key field](images/01-login.png)

### Client consent

The page shows the real destination, starts with one project and leaves saving off by default.

![Consent page for a local test client, with project and save options](images/02-consent.png)

## Save and hand off

### New checkpoint

Goal, current state, next action, one decision and a source.

![Checkpoint form filled in for the fictional Tidepool field guide](images/03-checkpoint.png)

### Saved as version 1

![Confirmation above the saved Tidepool checkpoint](images/04-saved.png)

### Read by a separate client

A second client with its own read-only grant finds the project from ordinary words. This reader is part of the local demo. It is not a vendor's interface.

![Local read-only client showing the checkpoint returned by find_work](images/05-reader.png)

## Find and compare

### Search

![Two search results for the word offline](images/06-search.png)

### Conflict

A second tab edited version 1 after version 2 was saved. The console refused the save and kept the draft.

![Conflict notice above the unsaved draft](images/07-conflict.png)

### Version history

![Versions 1 and 2 of the checkpoint shown together](images/08-history.png)

## Recover

### Confirm a restore

![Dialog explaining that version 1 will be copied to version 3](images/09-confirm.png)

### Restored

The old content returns as version 3. Versions 1 and 2 remain.

![Confirmation that version 1 was restored as version 3](images/10-restored.png)

## Small screens

<img src="images/11-mobile.png" width="320" alt="Console at a phone width of 390 pixels" />

## Assistant screenshots

No ChatGPT, Claude or Gemini screenshots are included yet, because this release has only been tested with local clients. The [capture steps](clients.md#capturing-vendor-evidence) explain how to add real ones safely.
