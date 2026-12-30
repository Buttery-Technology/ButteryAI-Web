import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const { outputText } = ts.transpileModule(await read("src/lib/pagesRedirect.ts"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { restoreRedirect, REDIRECT_KEY } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const ORIGIN = "https://www.butteryai.com";

// Like window.sessionStorage, property access reads and writes items.
const sessionStore = () => {
  const m = new Map();
  const api = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
  return new Proxy(api, {
    get: (t, k) => (k in t ? t[k] : (t.getItem(k) ?? undefined)),
    set: (t, k, v) => (t.setItem(k, v), true),
  });
};

const coldLoad = async (href) => {
  const html = await read("public/404.html");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length > 0, "404.html has an inline script");
  assert.match(html, /<meta http-equiv="refresh" content="0; url=\/" \/>/);

  const sessionStorage = sessionStore();
  const { pathname, search, hash } = new URL(href);
  for (const script of scripts) vm.runInNewContext(script, { location: { pathname, search, hash }, sessionStorage });

  let current = new URL("/", ORIGIN);
  restoreRedirect(sessionStorage, { replaceState: (_state, _title, url) => (current = new URL(url, current)) });
  return { url: current, sessionStorage };
};

test("a cold load through 404.html keeps the path, query and hash", async () => {
  const next = "https://marketplace.butteryai.com/systems/code-reviewer";
  const href = `${ORIGIN}/login?next=${encodeURIComponent(next)}&x=1#h`;
  const { url, sessionStorage } = await coldLoad(href);
  assert.equal(url.href, href);
  assert.equal(url.searchParams.get("next"), next);
  assert.equal(url.searchParams.get("x"), "1");
  assert.equal(url.hash, "#h");
  assert.equal(sessionStorage.getItem(REDIRECT_KEY), null);
});

test("a server error redirect keeps its code through 404.html", async () => {
  for (const path of ["/login?error=auth_failed", "/signup?error=signup_limit", "/setup?step=cluster"]) {
    const { url } = await coldLoad(`${ORIGIN}${path}`);
    assert.equal(url.pathname + url.search, path);
  }
});

test("restore drops a saved path that would leave the origin", () => {
  const sessionStorage = sessionStore();
  sessionStorage.setItem(REDIRECT_KEY, "//evil.com/x");
  const calls = [];
  restoreRedirect(sessionStorage, { replaceState: (...args) => calls.push(args) });
  assert.deepEqual(calls, []);
  assert.equal(sessionStorage.getItem(REDIRECT_KEY), null);
});

test("main.tsx restores the saved URL before the app renders", async () => {
  const main = await read("src/main.tsx");
  assert.match(main, /restoreRedirect\(window\.sessionStorage, window\.history\);/);
  assert.ok(main.indexOf("restoreRedirect(window") < main.indexOf("createRoot("));
});
