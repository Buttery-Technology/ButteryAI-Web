import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const transpile = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
};

const auditURL = await transpile("../src/lib/auditMetadata.ts");
const chatListURL = await transpile("../src/lib/chatList.ts");
const chatListSource = Buffer.from(chatListURL.split(",")[1], "base64").toString().replace('"./auditMetadata"', JSON.stringify(auditURL));
const lib = await import(`data:text/javascript;base64,${Buffer.from(chatListSource).toString("base64")}`);

const conv = (id, extra = {}) => ({ id, title: id, type: "cluster", messageCount: 1, ...extra });

test("merge appends new rows in order and drops duplicates", () => {
  const merged = lib.mergeConversations([conv("a"), conv("b")], [conv("b", { title: "x" }), conv("c")]);
  assert.deepEqual(merged.map((c) => c.id), ["a", "b", "c"]);
  assert.equal(merged[1].title, "b");
});

test("load more shows only while total exceeds loaded", () => {
  assert.equal(lib.hasMoreConversations(50, 120), true);
  assert.equal(lib.hasMoreConversations(120, 120), false);
  assert.equal(lib.hasMoreConversations(0, 0), false);
});

test("refresh re-fetches everything already loaded, capped at the server max", () => {
  assert.equal(lib.refreshLimit(0), 50);
  assert.equal(lib.refreshLimit(120), 120);
  assert.equal(lib.refreshLimit(900), 200);
});

test("activity prefers last message, then update, then creation", () => {
  assert.equal(lib.conversationActivity({ lastMessageAt: "a", updatedAt: "b", createdAt: "c" }), "a");
  assert.equal(lib.conversationActivity({ updatedAt: "b", createdAt: "c" }), "b");
  assert.equal(lib.conversationActivity({ createdAt: "c" }), "c");
  assert.equal(lib.conversationActivity({}), undefined);
});

test("date label: time today, Yesterday, then calendar date", () => {
  const now = new Date(2026, 11, 29, 15, 0);
  const at = (d) => d.toISOString();
  assert.equal(lib.conversationDate(at(new Date(2026, 11, 29, 9, 5)), now), new Date(2026, 11, 29, 9, 5).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }));
  assert.equal(lib.conversationDate(at(new Date(2026, 11, 28, 23, 0)), now), "Yesterday");
  assert.equal(lib.conversationDate(at(new Date(2026, 11, 20, 8, 0)), now), new Date(2026, 11, 20, 8, 0).toLocaleDateString(undefined, { month: "short", day: "numeric" }));
  assert.match(lib.conversationDate(at(new Date(2025, 5, 2, 8, 0)), now), /2025/);
  assert.equal(lib.conversationDate(undefined, now), "");
  assert.equal(lib.conversationDate("nope", now), "");
});

test("messages page url appends limit and offset", () => {
  assert.equal(lib.messagesPageURL("/api/conversations/1/messages", 0), "/api/conversations/1/messages?limit=200&offset=0");
  assert.equal(lib.messagesPageURL("/api/c?x=1", 200, 100), "/api/c?x=1&limit=100&offset=200");
});

test("server messages map to chat entries; only AI turns with a query id get one", () => {
  assert.deepEqual(lib.chatEntryFromMessage({ id: "m1", content: "hi", authorType: "user", authorID: "u", metadata: { queryId: "q" } }), { sender: "user", text: "hi", id: "m1" });
  assert.deepEqual(lib.chatEntryFromMessage({ id: "m2", content: "yo", authorType: "cluster", authorID: "c", metadata: { queryId: "6F1C2B9A-3D4E-4F50-8A61-7B82C93DA0E4" } }), { sender: "ai", text: "yo", id: "m2", queryID: "6F1C2B9A-3D4E-4F50-8A61-7B82C93DA0E4" });
  assert.deepEqual(lib.chatEntryFromMessage({ id: "m4", content: "yo", authorType: "node", authorID: "c", metadata: { queryId: "q9" } }), { sender: "ai", text: "yo", id: "m4" });
  assert.deepEqual(lib.chatEntryFromMessage({ id: "m3", content: "yo", authorType: "node", authorID: "c", metadata: { queryID: " " } }), { sender: "ai", text: "yo", id: "m3" });
  assert.deepEqual(lib.chatEntryFromMessage({ id: "m4", content: "yo", authorType: "cluster", authorID: "c" }), { sender: "ai", text: "yo", id: "m4" });
});

test("rename and remove touch only the matching row", () => {
  const list = [conv("a"), conv("b")];
  assert.deepEqual(lib.updateConversationTitle(list, "b", "New").map((c) => c.title), ["a", "New"]);
  assert.deepEqual(lib.removeConversation(list, "a").map((c) => c.id), ["b"]);
});
