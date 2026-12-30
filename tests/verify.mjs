import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { start } from "./runtime.mjs";
import release from "../package.json" with { type: "json" };
const secret = randomBytes(32).toString("hex");
import { clients } from "./client.mjs";
const mf = await start(secret);
const {
  root,
  resource,
  request,
  post,
  getJSON,
  register,
  token,
  authorize,
  rpc,
  call,
  ok,
} = clients(mf, secret);
try {
  assert.equal((await post("/mcp", {})).status, 401);
  assert.equal((await post("/desk", {}, { Origin: root })).status, 403);
  assert.equal(
    (
      await post(
        "/desk",
        {},
        { "X-Owner-Key": secret, Origin: "https://wrong.example" },
      )
    ).status,
    403,
  );
  assert.equal((await register("https://wrong.example/oauth")).status, 400);
  assert.equal(
    (await getJSON(await request("/.well-known/oauth-protected-resource/mcp")))
      .resource,
    resource,
  );
  assert.equal(
    (await getJSON(await request("/.well-known/oauth-authorization-server")))
      .token_endpoint,
    root + "/token",
  );
  await authorize("chatgpt", true, "demo", "deny");
  console.log(
    "PASS  Private endpoints, discovery, redirect restrictions and refusal",
  );
  const a = await authorize("claude", true),
    b = await authorize("gemini", true),
    c = await authorize("chatgpt", false);
  const init = await rpc(a.access_token, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "demo", version: "1" },
  });
  assert.equal(init.serverInfo.name, "JonahOS");
  assert.equal(init.serverInfo.version, release.version);
  assert.match(init.instructions, /automatic saves/);
  const list = (await rpc(a.access_token, "tools/list")).tools;
  assert.match(
    list.find((t) => t.name === "save_memory").description,
    /automatically/,
  );
  for (const name of ["archive_memory", "restore_memory"])
    assert.match(
      list.find((t) => t.name === name).description,
      /Only when asked/,
    );
  const readInit = await rpc(c.access_token, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "demo", version: "1" },
  });
  assert.match(readInit.instructions, /Read-only access/);
  assert.ok(!readInit.instructions.includes("automatic saves"));
  assert.match(init.instructions.slice(0, 512), /find_work/);
  assert.match(init.instructions.slice(0, 512), /save_checkpoint/);
  assert.ok(
    !/save_file|save_memory|save_checkpoint/.test(readInit.instructions),
  );
  for (const t of list)
    assert.equal(
      t.annotations.readOnlyHint,
      ["find_work", "search_memory", "memory_history"].includes(t.name),
    );
  console.log(
    "PASS  Auto-save guidance, explicit archive and restore, read-only guidance",
  );
  assert.equal((await rpc(a.access_token, "tools/list")).tools.length, 8);
  assert.equal((await rpc(c.access_token, "tools/list")).tools.length, 3);
  const key = "next-step",
    data = {
      key,
      kind: "handoff",
      body: "Compare sample loans",
      source: "Synthetic test",
      expected_version: 0,
    };
  assert.ok((await call(c, "save_memory", data)).isError);
  assert.ok((await call(a, "search_memory", { project: "other" })).isError);
  assert.equal((await ok(call(a, "save_memory", data))).version, 1);
  assert.equal(
    (await ok(call(b, "search_memory", { query: "LOANS" }))).items[0].body,
    data.body,
  );
  assert.equal(
    (await ok(call(b, "save_memory", { ...data, expected_version: 1 }))).status,
    "unchanged",
  );
  console.log(
    "PASS  OAuth + PKCE, project scope, read-only enforcement, handoff and duplicates",
  );
  const pair = await Promise.all(
    [a, b].map((t, i) =>
      call(t, "save_memory", {
        ...data,
        expected_version: 1,
        body: "Revision " + i,
      }),
    ),
  );
  assert.deepEqual(
    pair.map((x) => JSON.parse(x.content[0].text).status).sort(),
    ["conflict", "saved"],
  );
  assert.equal(
    (await ok(call(a, "archive_memory", { key, expected_version: 2 }))).version,
    3,
  );
  assert.deepEqual((await ok(call(c, "search_memory", {}))).items, []);
  const denied = await call(b, "save_memory", { ...data, expected_version: 3 });
  assert.ok(denied.isError);
  assert.match(denied.content[0].text, /Archived key/);
  assert.deepEqual((await ok(call(c, "search_memory", {}))).items, []);
  console.log("PASS  A regular save cannot reopen an archive");
  assert.equal(
    (
      await ok(
        call(b, "restore_memory", { key, expected_version: 3, revision: 1 }),
      )
    ).version,
    4,
  );
  const history = await ok(call(c, "memory_history", { key }));
  assert.equal(history.items.length, 4);
  assert.equal(history.items[0].body, data.body);
  console.log("PASS  Concurrent edits, archive, history and restore");
  const refresh = await getJSON(
    await token({
      grant_type: "refresh_token",
      client_id: a.client_id,
      refresh_token: a.refresh_token,
      resource,
    }),
  );
  assert.equal(
    (await ok(call(refresh, "search_memory", {}))).items[0].version,
    4,
  );
  const desk = (tool, args) =>
    post("/desk", { tool, args }, { "X-Owner-Key": secret, Origin: root });
  assert.equal(
    (await getJSON(await desk("search_memory", { project: "demo" }))).items[0]
      .version,
    4,
  );
  assert.equal(
    (await getJSON(await desk("save_memory", { ...data, project: "other" })))
      .version,
    1,
  );
  assert.equal(
    (await getJSON(await desk("search_memory", { project: "demo" }))).items
      .length,
    1,
  );
  console.log(
    "PASS  Refresh token and browser access to the same store with distinct projects",
  );
  // Project files
  const both = await authorize("claude", true, "demo,plans");
  const reader = await authorize("chatgpt", false, "demo");
  const file = {
    project: "demo",
    key: "event-plan",
    expected_version: 0,
    title: "Event Plan",
    purpose: "Sample checklist for a fictional campus event",
    url: "https://docs.google.com/document/d/AAAAAAAAAAAA1/edit?usp=drivesdk&ouid=123",
    file_version: "v1",
    modified: "2026-12-26T10:00:00Z",
    source: "Synthetic test",
  };
  const reject = async (args, pattern) => {
    const res = await call(both, "save_file", { ...file, ...args });
    assert.ok(res.isError, JSON.stringify(args));
    if (pattern) assert.match(res.content[0].text, pattern);
  };
  assert.equal((await ok(call(both, "save_file", file))).version, 1);
  assert.equal(
    (await ok(call(both, "save_file", { ...file, expected_version: 1 })))
      .status,
    "unchanged",
  );
  await reject({}, /conflict/);
  await ok(
    call(both, "save_file", {
      ...file,
      expected_version: 1,
      file_version: "v2",
      url: "https://drive.google.com/file/d/BBBBBBBBBBBB2/view",
    }),
  );
  const found = await ok(
    call(reader, "find_work", {
      project: undefined,
      words: "plan for the event",
    }),
  );
  assert.equal(found.files.length, 1);
  assert.equal(found.files[0].file_version, "v2");
  assert.equal(found.files[0].opens_in, "Google Drive");
  assert.equal(
    found.files[0].url,
    "https://drive.google.com/file/d/BBBBBBBBBBBB2/view",
  );
  const past = await ok(call(reader, "memory_history", { key: "event-plan" }));
  assert.equal(past.items.length, 2);
  assert.match(past.items[1].body, /AAAAAAAAAAAA1/);
  assert.ok(!past.items[1].body.includes("ouid"));
  console.log(
    "PASS  Newest file version found by plain words, old link kept in history",
  );

  await reject(
    {
      key: "other",
      url: "https://docs.google.com/document/d/BBBBBBBBBBBB2/edit",
    },
    /already recorded at demo.event-plan/,
  );
  await reject({ key: "next-step", expected_version: 4 }, /holds a note/);
  for (const url of [
    "http://example.com/a",
    "https://user:pw@example.com/a",
    "https://example.com/a?access_token=abc",
    "https://bucket.example.com/a?X-Amz-Signature=abc",
    "https://example.com/a#token=abc",
    "javascript:alert(1)",
    "not a link",
  ])
    await reject({ key: "bad", url }, /plain https link/);
  await reject({ key: "bad", title: "One\nLINK: https://wrong.example" });
  await reject({ key: "bad", modified: "yesterday" });
  const over = await call(both, "save_memory", {
    ...data,
    key: "event-plan",
    expected_version: 2,
  });
  assert.match(over.content[0].text, /holds a file record/);
  assert.ok((await call(reader, "save_file", { ...file, key: "x" })).isError);
  console.log(
    "PASS  Duplicates, unsafe links, note collisions and read-only writes refused",
  );

  await ok(
    call(both, "save_memory", {
      ...data,
      project: "plans",
      key: "trip",
      body: "GOAL: Zanzibar itinerary. NEXT: compare ferries.",
    }),
  );
  const wide = await ok(
    call(both, "find_work", { project: undefined, words: "ferry zanzibar" }),
  );
  assert.equal(wide.notes[0].key, "trip");
  const narrow = await ok(
    call(reader, "find_work", { project: undefined, words: "ferry zanzibar" }),
  );
  assert.deepEqual([narrow.notes, narrow.files], [[], []]);
  assert.ok(
    (await call(reader, "find_work", { project: "plans", words: "zanzibar" }))
      .isError,
  );
  const recent = await ok(call(reader, "find_work", { project: undefined }));
  assert.ok(
    recent.notes.length && recent.notes.every((n) => n.project === "demo"),
  );
  assert.ok(recent.notes.every((n) => n.kind === "handoff"));
  console.log("PASS  Search spans allowed projects only");

  await ok(
    call(both, "archive_memory", { key: "event-plan", expected_version: 2 }),
  );
  assert.equal(
    (
      await ok(
        call(reader, "find_work", { project: undefined, words: "event plan" }),
      )
    ).files.length,
    0,
  );
  await reject({ expected_version: 3 }, /Archived key/);
  await ok(
    call(both, "restore_memory", {
      key: "event-plan",
      expected_version: 3,
      revision: 2,
    }),
  );
  assert.equal(
    (
      await ok(
        call(reader, "find_work", { project: undefined, words: "event plan" }),
      )
    ).files[0].file_version,
    "v2",
  );
  assert.equal(
    (
      await getJSON(
        await desk("search_memory", { project: "demo", kind: "file" }),
      )
    ).items.length,
    1,
  );
  console.log("PASS  File archive and restore, browser listing");

  // Continuous checkpoints
  const gpt = await authorize("chatgpt", true, "demo,jonahos");
  const claude = await authorize("claude", true, "demo,jonahos");
  const viewer = await authorize("gemini", false, "demo");
  const cp = (who, args) =>
    call(who, "save_checkpoint", {
      key: "kite-tracker",
      source: "Synthetic test",
      ...args,
    });
  const first = await cp(gpt, { expected_version: 0, title: "Kite Tracker" });
  assert.match(first.content[0].text, /needs title, objective/);
  const start = {
    expected_version: 0,
    title: "Kite Tracker",
    objective: "Build a small tracker for fictional kite flights",
    current_state: "Nothing built yet",
    next_action: "Create the table",
  };
  const v1 = await ok(cp(gpt, start));
  assert.equal(v1.version, 1);
  assert.match(v1.folder_hint, /only if none exists/);
  await ok(
    call(claude, "save_file", {
      project: "jonahos",
      key: "shared-projects-folder",
      expected_version: 0,
      title: "Shared Projects",
      purpose: "Top folder",
      source: "Synthetic test",
      url: "https://drive.google.com/drive/folders/CCCCCCCCCCCC3",
      file_version: "folder",
    }),
  );
  const v2 = await ok(
    cp(gpt, {
      expected_version: 1,
      architecture: "One table and one page",
      add_completed: ["Created the table"],
      add_decisions: ["Use SQLite because it needs no server"],
      add_problems: ["Import fails with error 42 on blank rows"],
      add_failed: ["Skipping blank rows in the page did not work"],
      add_artifacts: ["import.py v1 on the laptop"],
      current_state: "Import is failing",
      next_action: "Fix the blank row error",
    }),
  );
  assert.deepEqual(Object.keys(v2.added).sort(), [
    "A1",
    "C1",
    "D1",
    "F1",
    "P1",
  ]);
  assert.equal(v2.replaced.next_action, "Create the table");
  assert.match(v2.folder_hint, /CCCCCCCCCCCC3/);
  const v3 = await ok(
    cp(gpt, {
      expected_version: 2,
      remove_items: ["P1"],
      add_completed: [
        "Fixed error 42 by trimming rows before import",
        "created the  TABLE",
      ],
      current_state: "Import works",
      next_action: "Add the search page",
    }),
  );
  assert.deepEqual(v3.changed, ["current_state", "next_action", "-P1", "+C2"]);
  console.log(
    "PASS  Checkpoint updates merge, solved errors move to completed work",
  );

  const resumed = await ok(
    call(viewer, "find_work", {
      project: undefined,
      words: "where did we leave the tracker for kites",
    }),
  );
  const seen = resumed.notes[0].body;
  assert.equal(resumed.notes[0].key, "kite-tracker");
  for (const want of [
    "fictional kite flights",
    "One table and one page",
    "[C1] Created the table",
    "trimming rows",
    "[D1] Use SQLite",
    "[F1] Skipping",
    "[A1] import.py v1",
    "Import works",
    "Add the search page",
    "by chatgpt",
  ])
    assert.ok(seen.includes(want), want);
  assert.ok(!seen.includes("KNOWN PROBLEMS"));
  const stale = await cp(claude, {
    expected_version: 2,
    next_action: "Old idea",
  });
  assert.ok(stale.isError);
  assert.match(
    JSON.parse(stale.content[0].text).current,
    /Add the search page/,
  );
  assert.equal(
    (
      await ok(
        cp(claude, { expected_version: 3, next_action: "Add the search page" }),
      )
    ).status,
    "unchanged",
  );
  const race = await Promise.all(
    [gpt, claude].map((t, i) =>
      cp(t, { expected_version: 3, add_decisions: ["Choice " + i] }),
    ),
  );
  assert.deepEqual(
    race.map((x) => JSON.parse(x.content[0].text).status).sort(),
    ["conflict", "saved"],
  );
  console.log(
    "PASS  A second assistant resumes from plain words, stale and simultaneous saves refused",
  );

  const linkedFile = await ok(
    call(claude, "save_file", {
      ...file,
      key: "kite-code",
      title: "kite-code-v1.zip",
      workstream: "kite-tracker",
      url: "https://drive.google.com/file/d/DDDDDDDDDDDD4/view",
      file_version: "v1",
    }),
  );
  assert.match(linkedFile.folder_hint, /Kite Tracker/);
  const withFolder = await ok(
    cp(claude, {
      expected_version: 4,
      folder:
        "https://drive.google.com/drive/folders/EEEEEEEEEEEE5?usp=sharing",
    }),
  );
  assert.equal(withFolder.folder_hint, undefined);
  const next = await ok(
    call(claude, "save_file", {
      ...file,
      key: "kite-code",
      expected_version: 1,
      title: "kite-code-v2.zip",
      url: "https://drive.google.com/file/d/FFFFFFFFFFFF6/view",
      file_version: "v2",
    }),
  );
  assert.equal(next.folder_hint, undefined);
  const hist = await ok(
    call(viewer, "memory_history", { key: "kite-tracker" }),
  );
  assert.match(hist.items[0].body, /kite-code-v2.zip \(v2\)/);
  assert.match(hist.items[0].body, /folders\/EEEEEEEEEEEE5/);
  assert.ok(!hist.items[0].body.includes("usp="));
  assert.equal(hist.items[1].body, undefined);
  assert.ok(hist.items[1].changed.length);
  const one = await ok(
    call(viewer, "memory_history", { key: "kite-tracker", version: 2 }),
  );
  assert.equal(one.items.length, 1);
  assert.match(one.items[0].body, /error 42 on blank rows/);
  console.log(
    "PASS  Folder and file prompts stop once recorded, older versions readable",
  );

  for (const secretText of [
    "Bearer " + "x".repeat(28),
    "key " + "a1".repeat(32),
    "sk-" + "x".repeat(30),
  ])
    assert.match(
      (await cp(claude, { expected_version: 5, add_problems: [secretText] }))
        .content[0].text,
      /key or token/,
    );
  assert.match(
    (await cp(claude, { expected_version: 5, remove_items: ["P9"] })).content[0]
      .text,
    /Unknown items: P9/,
  );
  assert.match(
    (
      await call(claude, "save_memory", {
        ...data,
        key: "kite-tracker",
        expected_version: 5,
      })
    ).content[0].text,
    /save_checkpoint/,
  );
  assert.match(
    (
      await call(claude, "save_checkpoint", {
        ...start,
        key: "next-step",
        expected_version: 4,
        source: "t",
      })
    ).content[0].text,
    /holds a note/,
  );
  assert.ok(
    (await cp(viewer, { expected_version: 5, next_action: "x" })).isError,
  );
  console.log(
    "PASS  Keys and tokens, unknown items, collisions and read-only saves refused",
  );

  let version = 5,
    moved = [];
  for (let n = 0; n < 4; n++) {
    const res = await ok(
      cp(claude, {
        expected_version: version,
        add_completed: Array.from(
          { length: 8 },
          (_, i) => `Step ${n}-${i} ` + "done ".repeat(70),
        ),
      }),
    );
    version = res.version;
    moved.push(...(res.moved_to_history ?? []));
  }
  assert.ok(moved.includes("C1"));
  const big = (
    await ok(call(viewer, "memory_history", { key: "kite-tracker" }))
  ).items[0].body;
  assert.match(big, /fictional kite flights/);
  assert.match(big, /older completed items are in earlier versions/);
  assert.ok(big.length < 10500, String(big.length));
  const full = await cp(claude, {
    expected_version: version,
    add_decisions: Array.from(
      { length: 10 },
      (_, i) => i + " because ".repeat(43),
    ),
  });
  const full2 = full.isError
    ? full
    : await cp(claude, {
        expected_version: version + 1,
        add_problems: Array.from(
          { length: 10 },
          (_, i) => i + " because ".repeat(43),
        ),
      });
  assert.match(full2.content[0].text, /checkpoint is full/);
  const list5 = (
    await ok(call(viewer, "search_memory", { kind: "checkpoint" }))
  ).items[0].body;
  assert.ok(list5.length < 2500 && /memory_history for the full/.test(list5));
  const now = (
    await ok(call(viewer, "memory_history", { key: "kite-tracker" }))
  ).items[0].version;
  await ok(
    call(claude, "archive_memory", {
      key: "kite-tracker",
      expected_version: now,
    }),
  );
  assert.ok(
    !(
      await ok(
        call(viewer, "find_work", {
          project: undefined,
          words: "kite tracker",
        }),
      )
    ).notes.length,
  );
  await ok(
    call(claude, "restore_memory", {
      key: "kite-tracker",
      expected_version: now + 1,
      revision: 3,
    }),
  );
  assert.match(
    (await ok(call(viewer, "memory_history", { key: "kite-tracker" }))).items[0]
      .body,
    /Import works/,
  );
  console.log("PASS  Long projects stay readable, archive and restore");
} finally {
  await mf.dispose();
}
