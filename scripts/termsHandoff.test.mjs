import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");

const transpile = (source, extra = {}) =>
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, ...extra },
  }).outputText;

const handoff = await import(
  `data:text/javascript;base64,${Buffer.from(transpile(await read("src/lib/signInHandoff.ts"))).toString("base64")}`
);
const { markTermsPending, pendingHop, rememberNext, TERMS_PENDING_KEY } = handoff;

// Runs a component module with its imports and browser globals replaced by the given stubs.
const load = async (path, stubs, globals = {}) => {
  const names = [];
  const body = transpile(await read(path))
    .replace(/^import\s+(\w+)\s+from\s+"([^"]+)";$/gm, (_, name, spec) => `const ${name} = __mod(${JSON.stringify(spec)}).default;`)
    .replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";$/gm, (_, list, spec) => `const {${list.replace(/\s+as\s+/g, ": ")}} = __mod(${JSON.stringify(spec)});`)
    .replace(/^export\s+default\s+(\w+);$/m, "__exports.default = $1;")
    .replace(/^export\s+(const|function|async function)\s+(\w+)/gm, (_, kind, name) => (names.push(name), `${kind} ${name}`));
  assert.doesNotMatch(body, /^\s*(import|export)\b/m, `unhandled module syntax in ${path}`);
  const mod = (spec) => {
    if (!(spec in stubs)) throw new Error(`${path} imports ${spec}, which has no stub`);
    return stubs[spec];
  };
  const exports = {};
  const keys = Object.keys(globals);
  new Function("__mod", "__exports", ...keys, `${body}\n${names.map((n) => `__exports.${n} = ${n};`).join("\n")}`)(
    mod,
    exports,
    ...keys.map((k) => globals[k]),
  );
  return exports;
};

const element = (type, props) => ({ type, props });
const jsxRuntime = { jsx: element, jsxs: element, Fragment: "Fragment" };

const store = () => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const TERMS = "/api/users/me/terms";

const userContext = async ({ sessionStorage, signedIn = true, acceptOk = true }) => {
  const calls = [];
  const navigations = [];
  const effects = [];
  const json = (body, ok = true) => ({ ok, status: ok ? 200 : 401, json: async () => body });
  const fetch = async (url, options = {}) => {
    calls.push(`${options.method ?? "GET"} ${url}`);
    if (url === "/api/srp/login") return json({ B: "B", salt: "s" });
    if (url === "/api/srp/verify") return json({ proof: "M2", user: { id: "password-user" } });
    if (url === "/api/users/me") return json({ id: "google-user" }, signedIn);
    if (url === TERMS && options.method === "POST") return json({}, acceptOk);
    if (url === TERMS) return json({ currentVersion: "2026-12-22" });
    if (url === "/api/logout") return json({});
    throw new Error(`unexpected fetch ${url}`);
  };
  const request = (path, method = "GET") => (body) => ({ url: `/api${path}`, options: { method, body } });
  const { UserContextProvider } = await load(
    "src/UserContext.tsx",
    {
      react: {
        createContext: () => ({ Provider: "Provider" }),
        useEffect: (fn) => void effects.push(fn),
        useState: (init) => [init, () => {}],
      },
      "react-router-dom": { useNavigate: () => (to) => void navigations.push(to) },
      "react/jsx-runtime": jsxRuntime,
      "./lib/srp": {
        generateClientKeys: () => ({ publicKey: "A", privateKey: "a" }),
        computeClientProof: async () => ({ proof: "M1", sharedSecret: "K" }),
        verifyServerProof: async () => true,
      },
      "./api": {
        BUTTERY_API_URL: "/api",
        SRP_LOGIN: request("/srp/login", "POST"),
        SRP_VERIFY: request("/srp/verify", "POST"),
        GET_CURRENT_USER: request("/users/me"),
        LOGOUT: request("/logout", "POST"),
        GET_TERMS_STATUS: request("/users/me/terms"),
        ACCEPT_TERMS: request("/users/me/terms", "POST"),
      },
      "./lib/signInHandoff": handoff,
    },
    { window: { sessionStorage, location: {} }, fetch },
  );
  const { value } = UserContextProvider({ children: null }).props;
  const boot = async () => {
    for (const effect of effects.splice(0)) effect();
    await flush();
  };
  const termsPosts = () => calls.filter((c) => c === `POST ${TERMS}`);
  return { value, boot, calls, termsPosts, navigations };
};

test("a stale Google Terms flag plus a password sign-in posts no Terms acceptance", async () => {
  const sessionStorage = store();
  markTermsPending(sessionStorage);
  const ctx = await userContext({ sessionStorage, signedIn: false });
  await ctx.value.signIn("someone@example.com", "correct horse");
  assert.deepEqual(ctx.navigations, ["/dashboard"]);
  assert.deepEqual(ctx.calls.filter((c) => c.endsWith(TERMS)), []);
  assert.equal(sessionStorage.getItem(TERMS_PENDING_KEY), null);

  const reload = await userContext({ sessionStorage });
  await reload.boot();
  assert.deepEqual(reload.termsPosts(), []);
});

test("Login and Signup loads with ?error clear the Terms flag", async () => {
  for (const mode of ["login", "signup"]) {
    for (const [search, cleared] of [["?error=auth_failed", true], ["?error=state_mismatch&next=x", true], ["", false]]) {
      const sessionStorage = store();
      markTermsPending(sessionStorage);
      const effects = [];
      const { default: Login } = await load(
        "src/app/Login/Login.tsx",
        {
          react: { useLayoutEffect: (fn) => void effects.push(fn) },
          "react-router-dom": { useSearchParams: () => [new URLSearchParams(search)] },
          "react/jsx-runtime": jsxRuntime,
          "../../lib/nextOrigins": { extraNextOrigins: [] },
          "../../lib/signInHandoff": handoff,
          "./Header": { Header: () => null },
          "./Form": { Form: () => null },
          "./loginError": { loginErrorMessage: () => null },
          "./Login.module.scss": { default: {} },
        },
        { window: { sessionStorage } },
      );
      Login({ mode });
      for (const effect of effects) effect();
      assert.equal(sessionStorage.getItem(TERMS_PENDING_KEY) === null, cleared, `${mode} ${search || "(no query)"}`);
    }
  }
});

test("the first signed-in load after the Google click records the Terms once", async () => {
  const sessionStorage = store();
  markTermsPending(sessionStorage);
  const ctx = await userContext({ sessionStorage });
  await ctx.boot();
  assert.deepEqual(ctx.termsPosts(), [`POST ${TERMS}`]);
  assert.equal(sessionStorage.getItem(TERMS_PENDING_KEY), null);
});

test("a later page load never posts an unsaved Google Terms flag, and Try again does", async () => {
  const sessionStorage = store();
  rememberNext(sessionStorage, "https://marketplace.butteryai.com/systems/x");
  markTermsPending(sessionStorage);
  const googleReturn = await userContext({ sessionStorage, acceptOk: false });
  await googleReturn.boot();
  assert.equal(googleReturn.termsPosts().length, 2);
  assert.equal(pendingHop(sessionStorage)?.blocked, true);

  const reload = await userContext({ sessionStorage });
  await reload.boot();
  assert.deepEqual(reload.termsPosts(), []);
  assert.equal(pendingHop(sessionStorage)?.blocked, true);

  await reload.value.retryTerms();
  assert.deepEqual(reload.termsPosts(), [`POST ${TERMS}`]);
  assert.equal(pendingHop(sessionStorage)?.blocked, false);
});

test("a signed-out load after the Google click drops the Terms flag", async () => {
  const sessionStorage = store();
  markTermsPending(sessionStorage);
  const ctx = await userContext({ sessionStorage, signedIn: false });
  await ctx.boot();
  assert.deepEqual(ctx.calls.filter((c) => c.endsWith(TERMS)), []);
  assert.equal(sessionStorage.getItem(TERMS_PENDING_KEY), null);

  const later = await userContext({ sessionStorage });
  await later.boot();
  assert.deepEqual(later.termsPosts(), []);
});

test("signing out drops the Terms flag", async () => {
  const sessionStorage = store();
  markTermsPending(sessionStorage);
  const ctx = await userContext({ sessionStorage });
  await ctx.value.signOut();
  assert.equal(sessionStorage.getItem(TERMS_PENDING_KEY), null);
  assert.deepEqual(ctx.navigations, ["/login"]);
});

const findAll = (node, match, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => findAll(n, match, out));
  else if (node && typeof node === "object") {
    if (match(node)) out.push(node);
    findAll(node.props?.children, match, out);
  }
  return out;
};
const text = (node) =>
  typeof node === "string" ? node : Array.isArray(node) ? node.map(text).join("") : node?.props ? text(node.props.children) : "";

test("the Terms retry screen's Sign out runs the app's sign-out", async () => {
  const { default: TermsRetry } = await load("src/app/Helper/ProtectedRoute/TermsRetry.tsx", {
    "react/jsx-runtime": jsxRuntime,
    "@common/contact": { INFO_EMAIL: "info@buttery.technology" },
    "./TermsRetry.module.scss": { default: {} },
  });
  const sessionStorage = store();
  rememberNext(sessionStorage, "https://marketplace.butteryai.com/systems/x");
  markTermsPending(sessionStorage);
  await handoff.acceptTermsOnGoogleReturn({ store: sessionStorage, getStatus: async () => { throw new Error("404"); }, accept: async () => false });

  const calls = [];
  const context = {
    user: { id: "google-user" },
    isUserSignedIn: true,
    isLoading: false,
    retryTerms: async () => void calls.push("retryTerms"),
    signOut: () => void calls.push("signOut"),
  };
  const { default: ProtectedRoute } = await load(
    "src/app/Helper/ProtectedRoute/ProtectedRoute.tsx",
    {
      react: { useEffect: () => {} },
      "react-router-dom": { Navigate: "Navigate", useLocation: () => ({ pathname: "/dashboard" }) },
      "react/jsx-runtime": jsxRuntime,
      "@hooks": { useUserContext: () => context },
      "../../../lib/nextOrigins": { extraNextOrigins: [] },
      "../../../lib/signInHandoff": handoff,
      "../Loading": { Loading: "Loading" },
      "./TermsRetry": { default: TermsRetry },
    },
    { window: { sessionStorage } },
  );

  const screen = ProtectedRoute({ children: "app" });
  assert.equal(screen.type, TermsRetry);
  const buttons = findAll(screen.type(screen.props), (n) => n.type === "button");
  assert.deepEqual(buttons.map(text), ["Try again", "Sign out"]);
  buttons[1].props.onClick();
  assert.deepEqual(calls, ["signOut"]);
});

test("the Create account button stays disabled until the Terms box is ticked", async () => {
  for (const mode of ["signup", "login"]) {
    for (const ticked of [false, true]) {
      const sessionStorage = store();
      const calls = [];
      const field = { value: "", error: null, onChange: () => {}, onBlur: () => {}, isValid: false, validate: () => false };
      const { default: Form } = await load(
        "src/app/Login/Form/Form.tsx",
        {
          react: { useState: (init) => [init === false ? ticked : init, () => {}] },
          "react-router-dom": { Link: "Link", Navigate: "Navigate", useLocation: () => ({ search: "" }) },
          "react/jsx-runtime": jsxRuntime,
          "@hooks": {
            useForm: () => field,
            useUserContext: () => ({
              isLoading: false,
              isUserSignedIn: false,
              error: null,
              signIn: () => void calls.push("signIn"),
              signInWithGoogle: () => void calls.push("signInWithGoogle"),
            }),
          },
          "../../../lib/nextOrigins": { extraNextOrigins: [] },
          "../../../lib/signInHandoff": handoff,
          "../../Helper/Loading": { Loading: "Loading" },
          "./Form.module.scss": { default: {} },
        },
        { window: { sessionStorage } },
      );
      const view = Form({ mode });
      const [google] = findAll(view, (n) => n.type === "button" && text(n) === "Continue with Google");
      const [box] = findAll(view, (n) => n.type === "input" && n.props.type === "checkbox");
      assert.equal(box.props.checked, ticked, mode);
      assert.equal(google.props.disabled, !ticked, `${mode} ticked=${ticked}`);
      if (ticked) {
        google.props.onClick();
        assert.deepEqual(calls, ["signInWithGoogle"]);
        assert.notEqual(sessionStorage.getItem(TERMS_PENDING_KEY), null);
      }
    }
  }
});
