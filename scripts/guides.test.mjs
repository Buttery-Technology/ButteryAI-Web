import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const dir = new URL("../src/app/Guides/content/", import.meta.url);

const load = async (url) => {
  const source = await readFile(url, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const files = (await readdir(dir)).filter((f) => f.endsWith(".ts")).sort();
const guides = await Promise.all(files.map(async (f) => ({ file: f, ...(await load(new URL(f, dir))).guide })));
const registry = await readFile(new URL("../src/app/Guides/registry.ts", import.meta.url), "utf8");
const { TEAM_ACCESS_MAC_VERSION } = await load(new URL("../src/app/Guides/types.ts", import.meta.url));

const SITE_PATHS = new Set(["/", "/pricing", "/download", "/about", "/evaluation-metrics", "/guides", "/dashboard/team"]);

const BANNED = [
  /\b(claude|anthropic|openai|gpt|chatgpt|gemini|llama|mistral|qwen|deepseek|glm|gmail|slack|cursor|copilot|codex|xcode|hermes|openclaw|deepinfra)\b/i,
  /coming soon/i,
  /\baccuracy\b/i,
  /\bverified\b/i,
  /fact-check/i,
  /\bbeta\b/i,
  /\broadmap\b/i,
  /designed to/i,
  /\bwill\b/i,
  /patented/i,
  /world's first/i,
  /\binvit/i,
  /x-buttery-org/i,
  /enter the person['\u2019]s email/i,
  /\badd them\b/i,
];

const textOf = (guide) => {
  const out = [guide.title, guide.description, guide.eyebrow, guide.intro, guide.appliesTo];
  for (const section of guide.sections) {
    out.push(section.heading);
    for (const block of section.blocks) {
      if (block.type === "p" || block.type === "callout") out.push(block.text);
      else if (block.type === "steps" || block.type === "list") out.push(...block.items);
      else if (block.type === "table") out.push(...block.head, ...block.rows.flat());
    }
  }
  return out;
};

const slugs = new Set(guides.map((g) => g.slug));

test("slugs are unique, kebab-case and match their file", () => {
  assert.equal(slugs.size, guides.length);
  for (const g of guides) {
    assert.match(g.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, g.slug);
    assert.equal(`${g.slug}.ts`, g.file);
  }
});

test("every content file is registered in registry.ts", () => {
  for (const g of guides) assert.ok(registry.includes(`./content/${g.slug}"`), g.slug);
  assert.equal((registry.match(/from "\.\/content\//g) ?? []).length, guides.length);
});

test("titles and descriptions suit search results", () => {
  const orders = new Set();
  for (const g of guides) {
    assert.ok(g.title.length >= 10 && g.title.length <= 60, `${g.slug} title`);
    assert.ok(g.description.length >= 60 && g.description.length <= 170, `${g.slug} description ${g.description.length}`);
    assert.ok(!orders.has(g.order), `${g.slug} order`);
    orders.add(g.order);
  }
});

test("copy avoids banned wording", () => {
  for (const g of guides) {
    for (const text of textOf(g)) {
      for (const pattern of BANNED) assert.doesNotMatch(text, pattern, `${g.slug}: ${text}`);
    }
  }
});

test("internal links resolve", () => {
  for (const g of guides) {
    for (const slug of g.related ?? []) assert.ok(slugs.has(slug), `${g.slug} related ${slug}`);
    for (const text of textOf(g)) {
      for (const [, , href] of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
        if (!href.startsWith("/")) continue;
        const guide = href.match(/^\/guides\/([^/]+)\/$/);
        if (guide) assert.ok(slugs.has(guide[1]), `${g.slug} links to missing guide ${href}`);
        else assert.ok(SITE_PATHS.has(href), `${g.slug} links to unknown path ${href}`);
      }
    }
  }
});

test("tables keep every row as wide as the header", () => {
  for (const g of guides) {
    for (const section of g.sections) {
      for (const block of section.blocks) {
        if (block.type !== "table") continue;
        for (const row of block.rows) assert.equal(row.length, block.head.length, `${g.slug}: ${row[0]}`);
      }
    }
  }
});

test("team guides state the Mac version once, through the page", () => {
  assert.match(TEAM_ACCESS_MAC_VERSION, /^\d+\.\d+\.\d+$/);
  for (const g of guides) {
    for (const text of textOf(g)) assert.doesNotMatch(text, /or later/i, `${g.slug}: ${text}`);
    assert.equal(g.needsTeamAccessMac === true, ["custom-permissions-for-specific-resources", "team-members-and-roles"].includes(g.slug));
  }
});

test("role matrix lists every permission once", () => {
  const roles = guides.find((g) => g.slug === "team-members-and-roles");
  const table = roles.sections.flatMap((s) => s.blocks).find((b) => b.type === "table" && b.head[0] === "Permission");
  assert.equal(table.rows.length, 26);
  assert.equal(new Set(table.rows.map((r) => r[0])).size, 26);
  const count = (col) => table.rows.filter((r) => r[col] === "Yes").length;
  assert.deepEqual([count(1), count(2), count(3), count(4)], [26, 24, 15, 5]);
});
