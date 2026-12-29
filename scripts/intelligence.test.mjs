import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path) => {
  const { outputText } = ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  return { outputText, url: moduleURL(outputText) };
};
const intelligence = await import((await transpile("../src/lib/intelligence.ts")).url);
const teamAccessURL = (await transpile("../src/lib/teamAccess.ts")).url;
const api = await (async () => {
  let { outputText } = await transpile("../src/api.ts");
  outputText = outputText.replaceAll("import.meta.env.VITE_API_URL", "undefined");
  assert.ok(outputText.includes('"./lib/teamAccess"'), "api.ts imports ./lib/teamAccess");
  return import(moduleURL(outputText.replaceAll('"./lib/teamAccess"', `"${teamAccessURL}"`)));
})();

const card = (type, overrides = {}) => ({
  type,
  header: `${type} header`,
  title: `${type} title`,
  description: `${type} description`,
  actionType: "navigate",
  actionTarget: `/${type}`,
  order: 1,
  ...overrides,
});
const skill = (enabled, approvalState, source) => ({ enabled, approvalState, source });

test("GET_KNOWLEDGE reads one item by default with cookies", () => {
  const { url, options } = api.GET_KNOWLEDGE();
  assert.ok(url.endsWith("/knowledge?limit=1"));
  assert.equal(options.method, "GET");
  assert.equal(options.credentials, "include");
  assert.ok(api.GET_KNOWLEDGE(5).url.endsWith("/knowledge?limit=5"));
});

test("knowledge total is read only from a non-negative whole number", () => {
  assert.equal(intelligence.parseKnowledgeTotal({ items: [], total: 7 }), 7);
  assert.equal(intelligence.parseKnowledgeTotal({ total: 0 }), 0);
  for (const bad of [{ total: -1 }, { total: "3" }, { total: 1.5 }, {}, null, undefined, []]) {
    assert.equal(intelligence.parseKnowledgeTotal(bad), null);
  }
});

test("knowledge card needs at least one item", () => {
  assert.equal(intelligence.knowledgeStat(null), null);
  assert.equal(intelligence.knowledgeStat(0), null);
  assert.deepEqual(intelligence.knowledgeStat(1), { header: "Knowledge", title: "1 Item", description: "In your library" });
  assert.equal(intelligence.knowledgeStat(12).title, "12 Items");
});

test("skill stats for an empty list", () => {
  assert.deepEqual(intelligence.skillStats([]), [
    { header: "Skills", title: "0", description: "0 active" },
    { header: "Auto-authored", title: "0", description: "Learned by ButteryAI" },
  ]);
});

test("skill stats count active and auto-authored skills", () => {
  const stats = intelligence.skillStats([
    skill(true, "approved", "user"),
    skill(true, "pendingApproval", "auto"),
    skill(false, "approved", "auto"),
    skill(true, "rejected", "user"),
  ]);
  assert.equal(stats[0].title, "4");
  assert.equal(stats[0].description, "1 active");
  assert.equal(stats[1].title, "2");
});

test("trust and value leads with the grade card and keeps three more", () => {
  const cards = [
    card("trust", { header: "t1" }),
    card("health"),
    card("grade", { header: "g" }),
    card("value", { header: "v1" }),
    card("security", { header: "s1" }),
    card("trust", { header: "t2" }),
    card("activity"),
    card("knowledge"),
  ];
  assert.deepEqual(intelligence.trustValueCards(cards).map((c) => c.header), ["g", "t1", "v1", "s1"]);
});

test("trust and value without a grade returns the rest", () => {
  const cards = [card("health"), card("trust", { header: "t1" }), card("deployment")];
  assert.deepEqual(intelligence.trustValueCards(cards).map((c) => c.header), ["t1"]);
  assert.deepEqual(intelligence.trustValueCards([]), []);
});

test("activity puts health before activity and keeps the first of each", () => {
  const cards = [
    card("activity", { header: "a1" }),
    card("grade"),
    card("health", { header: "h1" }),
    card("health", { header: "h2" }),
    card("activity", { header: "a2" }),
  ];
  assert.deepEqual(intelligence.activityCards(cards).map((c) => c.header), ["h1", "a1"]);
});

test("activity omits missing types", () => {
  assert.deepEqual(intelligence.activityCards([card("activity", { header: "a1" })]).map((c) => c.header), ["a1"]);
  assert.deepEqual(intelligence.activityCards([card("health", { header: "h1" })]).map((c) => c.header), ["h1"]);
  assert.deepEqual(intelligence.activityCards([]), []);
});

test("toStat drops action fields and keeps status only when present", () => {
  const plain = intelligence.toStat(card("grade", { metric: 3, trend: "up" }));
  assert.deepEqual(Object.keys(plain), ["header", "title", "description"]);
  for (const key of ["actionType", "actionTarget", "order", "metric", "trend"]) {
    assert.equal(key in plain, false);
  }
  const withStatus = intelligence.toStat(card("grade", { status: "warning" }));
  assert.deepEqual(Object.keys(withStatus), ["header", "title", "description", "status"]);
  assert.equal(withStatus.status, "warning");
});
