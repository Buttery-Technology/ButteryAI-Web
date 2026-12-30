import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import ts from "typescript";

process.env.TZ = "America/Chicago";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path) =>
  ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;

const activity = await import(moduleURL(await transpile("../src/lib/activity.ts")));
const teamAccessURL = moduleURL(await transpile("../src/lib/teamAccess.ts"));
const api = await (async () => {
  let source = await transpile("../src/api.ts");
  assert.ok(source.includes("import.meta.env.VITE_API_URL"));
  source = source.replaceAll("import.meta.env.VITE_API_URL", "undefined").replaceAll('"./lib/teamAccess"', `"${teamAccessURL}"`);
  return import(moduleURL(source));
})();

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const ORG = "6F1C2B9A-0000-4000-8000-00000000AB12";

const link = (sequence, record = {}) => ({
  sequence,
  previousHash: `p${sequence}`,
  hash: `h${sequence}`,
  record: {
    id: "A1B2C3D4-0000-4000-8000-000000000001",
    occurredAt: "2026-12-29T15:04:05Z",
    tenantId: ORG.toLowerCase(),
    actor: { kind: "user", userId: "u-1234567890" },
    kind: "toolCall",
    action: "tool.invoke",
    tool: { name: "files.read", risk: "low" },
    result: { status: "success" },
    usageRefs: [],
    details: {},
    ...record,
  },
});

test("ledger query sends kinds in the Server's order, lowercases the org and omits All", () => {
  const all = activity.ledgerQuery({ kinds: [] }, { organizationId: ORG, limit: 100 });
  assert.deepEqual(all, {
    kind: undefined,
    from: undefined,
    to: undefined,
    cursor: undefined,
    limit: 100,
    order: "newestFirst",
    organizationId: ORG.toLowerCase(),
  });
  const some = activity.ledgerQuery({ kinds: ["admin", "toolCall", "dataAccess"] }, { organizationId: ORG, cursor: "c1", limit: 1000 });
  assert.equal(some.kind, "toolCall,admin,dataAccess");
  assert.equal(some.cursor, "c1");
  assert.equal(some.limit, 1000);
});

test("toggleKind adds and removes in a stable order", () => {
  assert.deepEqual(activity.toggleKind([], "admin"), ["admin"]);
  assert.deepEqual(activity.toggleKind(["admin"], "toolCall"), ["toolCall", "admin"]);
  assert.deepEqual(activity.toggleKind(["toolCall", "admin"], "toolCall"), ["admin"]);
});

test("audit URLs hit the governance routes and drop empty values", () => {
  const ledger = api.GET_AUDIT_LEDGER(activity.ledgerQuery({ kinds: ["approval"] }, { organizationId: ORG, limit: 100 }));
  const url = new URL(ledger.url, "https://x.test");
  assert.equal(url.pathname, "/api/governance/audit/ledger");
  assert.deepEqual([...url.searchParams.keys()].sort(), ["kind", "limit", "order", "organizationId"]);
  assert.equal(url.searchParams.get("kind"), "approval");
  assert.equal(url.searchParams.get("organizationId"), ORG.toLowerCase());
  assert.equal(ledger.options.method, "GET");
  assert.equal(ledger.options.credentials, "include");
  assert.equal(ledger.options.headers?.["X-Buttery-Org"], undefined);

  const verify = new URL(api.VERIFY_AUDIT_CHAIN(ORG).url, "https://x.test");
  assert.equal(verify.pathname, "/api/governance/audit/verify");
  assert.equal(verify.search, `?organizationId=${ORG.toLowerCase()}`);
  assert.equal(api.VERIFY_AUDIT_CHAIN().url, "/api/governance/audit/verify");
});

test("default range is the last seven local days and bounds end at the next local midnight", () => {
  assert.deepEqual(activity.defaultRange(new Date(2026, 11, 3, 23, 30)), { from: "2026-11-27", through: "2026-12-03" });
  const bounds = activity.dayBounds("2026-12-23", "2026-12-29");
  assert.deepEqual(bounds, { from: "2026-12-23T06:00:00.000Z", to: "2026-12-30T06:00:00.000Z" });
  assert.equal(activity.dayBounds("", "2026-12-29"), null);
  assert.equal(activity.rangeIsInverted({ kinds: [], ...bounds }), false);
  assert.equal(activity.rangeIsInverted({ kinds: [], ...activity.dayBounds("2026-12-29", "2026-12-20") }), true);
  assert.equal(activity.rangeIsInverted({ kinds: [] }), false);
});

test("instants parse ISO strings and Swift reference-date seconds", () => {
  assert.equal(activity.parseInstant("2026-12-29T15:04:05Z").toISOString(), "2026-12-29T15:04:05.000Z");
  assert.equal(activity.parseInstant(0).toISOString(), "2001-01-01T00:00:00.000Z");
  assert.equal(activity.parseInstant("not a date"), null);
  assert.equal(activity.formatTimestamp("2026-12-29T15:04:05.678Z"), "2026-12-29 09:04:05-06:00");
  assert.equal(activity.formatTimestamp(undefined), "");
});

test("chain banner copy matches the Mac", () => {
  assert.deepEqual(activity.chainBanner(null, { verifying: true }), { text: "Checking the chain…", tone: "neutral" });
  assert.equal(activity.chainBanner(null, { verifying: false }).text, "The chain hasn't been checked yet.");
  assert.equal(activity.chainBanner(null, { verifying: false, failure: "Couldn't check the chain (HTTP 500)." }).text, "Couldn't check the chain (HTTP 500).");
  assert.deepEqual(activity.chainBanner({ isValid: false, entriesVerified: 3, brokenAtSequence: 41, verifiedAt: 0 }, { verifying: false }), {
    text: "Chain broken at sequence 41",
    tone: "broken",
  });
  assert.equal(activity.chainBanner({ isValid: false, entriesVerified: 0, verifiedAt: 0 }, { verifying: false }).text, "Chain broken");
  const verifiedAt = "2026-12-29T15:04:05Z";
  assert.deepEqual(activity.chainBanner({ isValid: true, entriesVerified: 120, anchorSequence: 1, tailSequence: 120, verifiedAt }, { verifying: false }), {
    text: "Verified 120 records, sequence 1…120, at 2026-12-29 09:04:05-06:00",
    tone: "verified",
  });
  assert.equal(
    activity.chainBanner({ isValid: true, entriesVerified: 1, anchorSequence: null, tailSequence: 7, verifiedAt }, { verifying: false }).text,
    "Verified 1 record at 2026-12-29 09:04:05-06:00",
  );
});

test("rows summarise the actor and the outcome", () => {
  assert.equal(activity.actorLabel({ kind: "user", userId: "u-1234567890" }), "user u-123456");
  assert.equal(activity.actorLabel({ kind: "system", systemReason: "retention" }), "system: retention");
  assert.equal(activity.actorLabel({ kind: "apiKey" }), "apiKey");
  assert.equal(activity.outcomeLabel({ status: "denied", code: "policy.blocked" }), "denied · policy.blocked");
  assert.equal(activity.outcomeLabel({ status: "success", code: "SUCCESS" }), "success");
});

test("detail values unwrap Swift enum payloads and the sheet drops empty fields", () => {
  assert.equal(activity.detailValue({ string: { _0: "abc" } }), "abc");
  assert.equal(activity.detailValue({ int: { _0: 7 } }), "7");
  assert.equal(activity.detailValue([{ string: { _0: "a" } }, { string: { _0: "b" } }]), "a,b");
  assert.equal(activity.detailValue(null), null);

  const sections = activity.detailSections(link(9, { details: { approvalId: { string: { _0: "ap-1" } } }, turnId: null }));
  assert.deepEqual(
    sections.map((s) => s.title),
    ["Record", "Actor", "Tool", "Result", "Details", "Chain"],
  );
  assert.deepEqual(sections.find((s) => s.title === "Details").fields, [{ label: "approvalId", value: "ap-1" }]);
  assert.deepEqual(sections.find((s) => s.title === "Actor").fields, [
    { label: "Kind", value: "user" },
    { label: "User", value: "u-1234567890" },
  ]);
});

test("mergeLinks keeps the first copy of each sequence", () => {
  const merged = activity.mergeLinks([link(3), link(2)], [link(2), link(1), link(1)]);
  assert.deepEqual(
    merged.map((l) => l.sequence),
    [3, 2, 1],
  );
});

test("CSV guards formula leads, quotes separators and ends rows with CRLF", () => {
  assert.equal(activity.csvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(activity.csvCell("-1"), "'-1");
  assert.equal(activity.csvCell('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(activity.csvCell("a;b"), '"a;b"');
  assert.equal(activity.csvCell("plain"), "plain");

  const csv = activity.encodeCSV([link(5, { resource: { type: "approval", id: "ap-9" } })]);
  const rows = csv.split("\r\n");
  assert.equal(rows.length, 3);
  assert.equal(rows[2], "");
  assert.equal(rows[0], activity.CSV_COLUMNS.join(","));
  const cells = rows[1].split(",");
  assert.equal(cells.length, activity.CSV_COLUMNS.length);
  assert.equal(cells[0], "5");
  assert.equal(cells[activity.CSV_COLUMNS.indexOf("approvalId")], "ap-9");
  assert.equal(cells[activity.CSV_COLUMNS.indexOf("hash")], "h5");
});

test("export file name and JSON document", () => {
  const now = new Date("2026-12-29T23:30:00Z");
  assert.equal(activity.exportFileName("csv", now), "audit-ledger-2026-12-29.csv");
  assert.equal(activity.exportFileName("json", now), "audit-ledger-2026-12-29.json");
  const doc = activity.exportDocument({
    exportedAt: now,
    organizationId: ORG,
    filter: { kinds: ["admin", "toolCall"] },
    verification: null,
    records: [link(1)],
  });
  assert.deepEqual(doc.filters, { kinds: ["toolCall", "admin"], from: null, to: null });
  assert.equal(doc.organizationId, ORG.toLowerCase());
  assert.equal(doc.exportedAt, "2026-12-29T23:30:00.000Z");
  assert.equal(doc.records.length, 1);
});

const pages = (...lists) => {
  const calls = [];
  const fetchPage = async (cursor) => {
    calls.push(cursor);
    const index = cursor === null ? 0 : Number(cursor);
    const entries = lists[index].map((n) => link(n));
    return { ok: true, page: { entries, nextCursor: index + 1 < lists.length ? String(index + 1) : undefined } };
  };
  return { calls, fetchPage };
};

test("walkLedger follows cursors and returns records oldest first", async () => {
  const { calls, fetchPage } = pages([6, 5, 4], [3, 2], [1]);
  const progress = [];
  const result = await activity.walkLedger({ fetchPage, wait: async () => {}, progress: (n) => progress.push(n) });
  assert.deepEqual(calls, [null, "1", "2"]);
  assert.deepEqual(
    result.links.map((l) => l.sequence),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(result.truncated, false);
  assert.deepEqual(progress, [3, 5, 6]);
});

test("walkLedger stops at the cap and reports truncation", async () => {
  const { fetchPage } = pages([9, 8, 7], [6, 5, 4], [3, 2, 1]);
  const result = await activity.walkLedger({ fetchPage, wait: async () => {}, cap: 5 });
  assert.deepEqual(
    result.links.map((l) => l.sequence),
    [5, 6, 7, 8, 9],
  );
  assert.equal(result.truncated, true);
});

test("walkLedger stops when a page brings nothing new", async () => {
  let n = 0;
  const result = await activity.walkLedger({
    fetchPage: async () => ({ ok: true, page: { entries: [link(1)], nextCursor: `c${++n}` } }),
    wait: async () => {},
  });
  assert.equal(n, 2);
  assert.equal(result.links.length, 1);
  assert.equal(result.truncated, true);
});

test("walkLedger waits on 429, resets after a success and gives up after five waits", async () => {
  const waits = [];
  let call = 0;
  const script = [429, 429, 429, 429, 429, "ok", 429, 429, 429, 429, 429, "ok"];
  const result = await activity.walkLedger({
    fetchPage: async () => {
      const step = script[call++];
      if (step === 429) return { ok: false, status: 429, retryAfter: call === 1 ? 2 : null };
      return { ok: true, page: { entries: [link(call)], nextCursor: call < script.length ? `c${call}` : undefined } };
    },
    wait: async (s) => waits.push(s),
  });
  assert.deepEqual(waits, [2, 5, 5, 5, 5, 5, 5, 5, 5, 5]);
  assert.equal(result.links.length, 2);

  let tries = 0;
  await assert.rejects(
    activity.walkLedger({
      fetchPage: async () => {
        tries += 1;
        return { ok: false, status: 429, retryAfter: 120, message: "Too many requests. Try again in 60 seconds." };
      },
      wait: async () => {},
    }),
    (error) => error instanceof activity.ActivityRequestError && error.status === 429 && error.message.includes("60 seconds"),
  );
  assert.equal(tries, 6);
});

test("walkLedger surfaces other failures and honours cancel", async () => {
  await assert.rejects(
    activity.walkLedger({ fetchPage: async () => ({ ok: false, status: 403, message: activity.OWNERS_AND_ADMINS_ONLY }), wait: async () => {} }),
    (error) => error instanceof activity.ActivityRequestError && error.status === 403,
  );

  const controller = new AbortController();
  await assert.rejects(
    activity.walkLedger({
      fetchPage: async () => {
        controller.abort();
        return { ok: true, page: { entries: [link(1)], nextCursor: "next" } };
      },
      wait: async () => {},
      signal: controller.signal,
    }),
    activity.ExportCancelled,
  );
});

test("error and export copy", () => {
  assert.equal(activity.activityError(403, "load activity"), "Only owners and admins can see this organization's activity.");
  assert.equal(activity.activityError(429, "load activity", { retryAfter: 12 }), "Too many requests. Try again in 12 seconds.");
  assert.equal(activity.activityError(429, "check the chain"), "Too many requests. Try again in 5 seconds.");
  assert.equal(activity.activityError(500, "export activity"), "Couldn't export activity (HTTP 500).");
  assert.equal(activity.activityError(0, "load activity", { detail: "Failed to fetch." }), "Couldn't load activity: Failed to fetch.");
  assert.equal(activity.activityError(0, "load activity"), "Couldn't load activity: the server didn't respond.");

  assert.equal(activity.exportMessage({ kind: "idle" }), null);
  assert.equal(activity.exportMessage({ kind: "running", format: "csv", count: 1 }), "Exporting CSV… 1 record so far");
  assert.equal(activity.exportMessage({ kind: "finished", count: 20, truncated: false, fileName: "a.json" }), "Exported 20 records to a.json.");
  assert.equal(
    activity.exportMessage({ kind: "finished", count: 50000, truncated: true, fileName: "a.csv" }),
    "Exported the newest 50000 records to a.csv. Narrow the dates to export older ones.",
  );
  assert.equal(activity.exportMessage({ kind: "cancelled" }), "Export cancelled.");
});

test("parseRetryAfter reads seconds and ignores the rest", () => {
  assert.equal(activity.parseRetryAfter("7"), 7);
  assert.equal(activity.parseRetryAfter(" 30 "), 30);
  assert.equal(activity.parseRetryAfter(null), null);
  assert.equal(activity.parseRetryAfter("Wed, 21 Oct 2026 07:28:00 GMT"), null);
  assert.equal(activity.retryDelay(0), 1);
  assert.equal(activity.retryDelay(600), 60);
});

test("only org owners and admins see Activity", () => {
  assert.equal(activity.canSeeActivity({ primaryOrganizationID: ORG, orgRole: "owner" }), true);
  assert.equal(activity.canSeeActivity({ primaryOrganizationID: ORG, orgRole: "admin" }), true);
  assert.equal(activity.canSeeActivity({ primaryOrganizationID: ORG, orgRole: "member" }), false);
  assert.equal(activity.canSeeActivity({ orgRole: "owner" }), false);
  assert.equal(activity.canSeeActivity({ primaryOrganizationID: ORG }), false);
  assert.equal(activity.canSeeActivity(null), false);
});

test("fetchActivity returns data, status with Retry-After, or a network failure", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ entries: [link(1)] }), { status: 200 });
  const ok = await activity.fetchActivity({ url: "/x", options: {} });
  assert.equal(ok.ok, true);
  assert.equal(ok.data.entries[0].sequence, 1);

  globalThis.fetch = async () => new Response('{"error":"Too many requests. Try again later."}', { status: 429, headers: { "Retry-After": "9" } });
  assert.deepEqual(await activity.fetchActivity({ url: "/x", options: {} }), { ok: false, status: 429, retryAfter: 9 });

  globalThis.fetch = async () => new Response("", { status: 429 });
  assert.deepEqual(await activity.fetchActivity({ url: "/x", options: {} }), { ok: false, status: 429, retryAfter: null });

  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.deepEqual(await activity.fetchActivity({ url: "/x", options: {} }), { ok: false, status: 0, retryAfter: null, detail: "Failed to fetch" });

  let seen;
  globalThis.fetch = async (_url, init) => {
    seen = init;
    return new Response("{}", { status: 200 });
  };
  const controller = new AbortController();
  await activity.fetchActivity({ url: "/x", options: { method: "GET", credentials: "include" } }, controller.signal);
  assert.equal(seen.signal, controller.signal);
  assert.equal(seen.credentials, "include");
});

test("pause resolves early when aborted", async () => {
  const controller = new AbortController();
  const started = Date.now();
  const waiting = activity.pause(30, controller.signal);
  controller.abort();
  await waiting;
  assert.ok(Date.now() - started < 1000);
});
