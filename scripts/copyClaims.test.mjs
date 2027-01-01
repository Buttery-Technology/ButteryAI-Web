import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const FILES = [
  "src/app/Pricing/Pricing.tsx",
  "src/app/Home/HomeAssurance/HomeAssurance.tsx",
  "src/app/Home/HomeFooter/HomeFooter.tsx",
  "src/app/Home/HomeHero/HomeHero.tsx",
  "src/app/Download/Download.tsx",
  "src/app/Login/Form/Form.tsx",
  "src/app/Login/Header/Header.tsx",
  "src/app/Home/HomeShared/HomeShared.tsx",
  "src/app/Home/HomeTransparency/HomeTransparency.tsx",
  "src/app/Home/HomeSystem/HomeSystem.tsx",
  "src/app/Home/HomeScoring/HomeScoring.tsx",
  "src/app/Home/HomeEvaluation/HomeEvaluation.tsx",
  "src/app/Home/HomeKnowledge/HomeKnowledge.tsx",
  "src/app/Home/HomeTransparency/AnswerRecord.tsx",
  "src/app/Home/HomeFeatures/HomeFeatures.tsx",
  "src/app/Home/HomeSteps/HomeSteps.tsx",
  "src/app/Home/HomeStakes/HomeStakes.tsx",
  "src/app/Home/HomeEngines/HomeEngines.tsx",
  "src/app/Home/HomeSpecialists/HomeSpecialists.tsx",
  "src/app/Home/HomeHero/StackUntangle/StackUntangle.tsx",
  "src/app/About/About.tsx",
];
const BANNED = [
  /soc 2/i, /coming (soon|2027)/i, /federated/i, /multi-cluster/i, /intelligent/i, /request access/i,
  /approved (by hand|accounts)/i, /approves every/i, /hand-approved/i, /waitlist|waiting-list/i,
  /hipaa/i, /\bbaa\b/i, /e2ee/i, /passkey/i, /mtls/i, /founder/i,
  /your partners/i, /team or beyond/i, /pay for it/i, /record your team can/i,
  /seamless|cutting-edge|revolutionary|empower|unlock|black box|next-gen|game-changing|first-class|trustworthy ai/i,
  /fact-?check/i, /\baccuracy\b/i, /marked trusted/i, /fading out/i, /\breliability\b/i, /smarter it gets/i,
  /scores best/i, /management engine/i, /cross-region/i, /re-routed/i, /must pass/i, /send email/i,
  /sent the welcome email/i, /email through your/i, /price list/i, /paid plans add policies and (team access )?roles/i,
];

test("marketing and sign-in copy carries no removed promise", async () => {
  for (const f of FILES) {
    const text = await readFile(new URL(`../${f}`, import.meta.url), "utf8");
    for (const re of BANNED) assert.doesNotMatch(text, re, `${f}: ${re}`);
  }
});

test("Download offers account creation, not access requests", async () => {
  const text = await readFile(new URL("../src/app/Download/Download.tsx", import.meta.url), "utf8");
  assert.match(text, /to="\/signup"/);
});

test("Download's no-JS copy points to the download, not an unavailable notice", async () => {
  const text = await readFile(new URL("../src/app/Download/Download.tsx", import.meta.url), "utf8");
  const noscript = text.slice(text.indexOf("<noscript>"), text.indexOf("</noscript>"));
  assert.match(noscript, /Turn on JavaScript to download the latest version/);
  assert.match(noscript, /INFO_EMAIL/);
  assert.doesNotMatch(noscript, /INVITE|isn.t available/);
});

test("the marketplace section keeps its title and drops the Coming soon pill", async () => {
  const text = await readFile(new URL("../src/app/Home/HomeShared/HomeShared.tsx", import.meta.url), "utf8");
  assert.match(text, /Publish your AI\. <span>Use everyone else&apos;s\.<\/span>/);
  assert.doesNotMatch(text, /shared-soon|styles\.soon/);
  assert.match(text, /ButteryAI workspace/);
});

test("Pricing keeps chat sync off Free and names no phone feature", async () => {
  const text = await readFile(new URL("../src/app/Pricing/Pricing.tsx", import.meta.url), "utf8");
  assert.match(text, /label: "Chat sync", cells: \["—", "Included", "Included", "Included"\]/);
  assert.match(text, /stored on your Mac/);
  assert.doesNotMatch(text, /iphone|phone access/i);
});

test("node key fields claim no secure enclave", async () => {
  const text = await readFile(new URL("../src/app/Dashboard/Cluster/CreateNodePopup.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(text, /secure enclave/i);
  assert.match(text, /This key is stored encrypted\./);
  assert.match(text, /This value is stored encrypted\./);
});
