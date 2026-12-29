import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path, imports = {}) => {
  let { outputText } = ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  for (const [specifier, url] of Object.entries(imports)) {
    assert.ok(outputText.includes(`"${specifier}"`), `${path} imports ${specifier}`);
    outputText = outputText.replaceAll(`"${specifier}"`, `"${url}"`);
  }
  return moduleURL(outputText);
};
const { clickableCardProps, summaryCardAction, webPathForCardTarget } = await import(
  await transpile("../src/lib/summaryCardAction.ts", {
    "./nodeRoute": await transpile("../src/lib/nodeRoute.ts"),
    "./workspaceSetup": await transpile("../src/lib/workspaceSetup.ts"),
  })
);

const NODE = "6F9619FF-8B86-D011-B42D-00C04FC964FF";
const card = (actionType, actionTarget) => ({ actionType, actionTarget });

test("sheet cards act only when the page handles the target", () => {
  assert.equal(summaryCardAction(card("sheet", "createNode")), null);
  assert.deepEqual(summaryCardAction(card("sheet", "createNode"), ["createNode"]), { kind: "sheet", target: "createNode" });
  assert.equal(summaryCardAction(card("sheet", "addKnowledge"), ["createNode"]), null);
  assert.equal(summaryCardAction(card("sheet", "deployCluster"), ["createNode"]), null);
});

test("onboarding sheet cards still route to setup", () => {
  assert.deepEqual(summaryCardAction(card("sheet", "createCluster")), { kind: "navigate", path: "/setup?step=create" });
  assert.deepEqual(summaryCardAction(card("sheet", "joinCluster")), { kind: "navigate", path: "/setup?step=join" });
});

test("navigate cards map Server paths to web routes or do nothing", () => {
  assert.deepEqual(summaryCardAction(card("navigate", "/knowledge")), { kind: "navigate", path: "/dashboard/intelligence" });
  assert.deepEqual(summaryCardAction(card("navigate", "/grades")), { kind: "navigate", path: "/dashboard/intelligence" });
  assert.deepEqual(summaryCardAction(card("navigate", "/settings/subscription")), { kind: "navigate", path: "/pricing" });
  assert.deepEqual(summaryCardAction(card("navigate", `/nodes/${NODE}`)), { kind: "navigate", path: `/node/${NODE}/overview` });
  for (const target of ["/deployment", "/models", "/node/mac-mini/diagnostics", "/nodes/not-a-uuid", "customize", ""]) {
    assert.equal(summaryCardAction(card("navigate", target)), null, target);
  }
  assert.equal(webPathForCardTarget("/dashboard"), null);
});

test("external cards need an https URL", () => {
  assert.deepEqual(summaryCardAction(card("external", "https://butteryai.com/guides")), { kind: "external", url: "https://butteryai.com/guides" });
  assert.equal(summaryCardAction(card("external", "javascript:alert(1)")), null);
  assert.equal(summaryCardAction(card("external", "")), null);
});

test("none and unknown action types do nothing", () => {
  assert.equal(summaryCardAction(card("none", "")), null);
  assert.equal(summaryCardAction(card("mystery", "/knowledge")), null);
});

test("clickableCardProps makes an actionable card a keyboard button", () => {
  assert.deepEqual(clickableCardProps(null), {});
  let calls = 0;
  const props = clickableCardProps(() => calls++);
  assert.equal(props.role, "button");
  assert.equal(props.tabIndex, 0);
  props.onClick();
  assert.equal(calls, 1);
  for (const key of ["Enter", " "]) {
    let prevented = false;
    props.onKeyDown({ key, preventDefault: () => (prevented = true) });
    assert.equal(prevented, true, key);
  }
  assert.equal(calls, 3);
  let prevented = false;
  props.onKeyDown({ key: "Tab", preventDefault: () => (prevented = true) });
  assert.equal(prevented, false);
  assert.equal(calls, 3);
});

test("Settings value and trust targets resolve to web pages", () => {
  assert.deepEqual(summaryCardAction(card("navigate", "/grades")), { kind: "navigate", path: "/dashboard/intelligence" });
  assert.equal(summaryCardAction(card("navigate", "/mac-only-pane")), null);
});
