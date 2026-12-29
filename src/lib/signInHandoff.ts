export const NEXT_ORIGINS: readonly string[] = ["https://marketplace.butteryai.com", "https://www.butteryai.com"];
export const NEXT_KEY = "buttery.next";
export const TERMS_PENDING_KEY = "buttery.termsPending";

export type HandoffStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const safeNext = (raw: string | null | undefined, extraOrigins: readonly string[] = []): string | null => {
  if (!raw || raw.length > 2048 || /[\u0000-\u0020\u007f\\]/.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const allowed = NEXT_ORIGINS.includes(url.origin) || extraOrigins.includes(url.origin);
  if (!allowed || url.username || url.password) return null;
  if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return null;
  return url.href;
};

export const rememberNext = (store: HandoffStore, raw: string, extraOrigins: readonly string[] = []): void => {
  const safe = safeNext(raw, extraOrigins);
  if (safe) store.setItem(NEXT_KEY, safe);
  else store.removeItem(NEXT_KEY);
};

export const peekNext = (store: HandoffStore, extraOrigins: readonly string[] = []): string | null =>
  safeNext(store.getItem(NEXT_KEY), extraOrigins);

export const takeNext = (store: HandoffStore, extraOrigins: readonly string[] = []): string | null => {
  const safe = peekNext(store, extraOrigins);
  store.removeItem(NEXT_KEY);
  return safe;
};

export const syncNext = (
  store: HandoffStore,
  next: string | null,
  error: string | null,
  extraOrigins: readonly string[] = [],
): void => {
  if (next !== null) rememberNext(store, next, extraOrigins);
  else if (error === null) store.removeItem(NEXT_KEY);
};

export const carriedNext = (
  store: HandoffStore,
  next: string | null,
  error: string | null,
  extraOrigins: readonly string[] = [],
): string | null => next ?? (error === null ? null : peekNext(store, extraOrigins));

const TERMS_AWAITING_GOOGLE = "google";
const TERMS_UNSAVED = "unsaved";

export const markTermsPending = (store: HandoffStore): void => {
  store.setItem(TERMS_PENDING_KEY, TERMS_AWAITING_GOOGLE);
};

export const clearTermsPending = (store: HandoffStore): void => {
  store.removeItem(TERMS_PENDING_KEY);
};

export const pendingHop = (
  store: HandoffStore,
  extraOrigins: readonly string[] = [],
): { target: string; blocked: boolean } | null => {
  const target = peekNext(store, extraOrigins);
  return target === null ? null : { target, blocked: store.getItem(TERMS_PENDING_KEY) === TERMS_UNSAVED };
};

export type TermsDeps = {
  store: HandoffStore;
  getStatus: () => Promise<{ currentVersion: string; acceptedVersion?: string }>;
  accept: (version: string) => Promise<boolean>;
};

const saveTerms = async (deps: TermsDeps): Promise<boolean> => {
  const attempt = async (): Promise<boolean> => {
    try {
      const status = await deps.getStatus();
      return status.acceptedVersion === status.currentVersion || (await deps.accept(status.currentVersion));
    } catch {
      return false;
    }
  };
  const done = (await attempt()) || (await attempt());
  if (done) deps.store.removeItem(TERMS_PENDING_KEY);
  else deps.store.setItem(TERMS_PENDING_KEY, TERMS_UNSAVED);
  return done;
};

export const acceptTermsOnGoogleReturn = async (deps: TermsDeps): Promise<boolean> =>
  deps.store.getItem(TERMS_PENDING_KEY) === TERMS_AWAITING_GOOGLE && (await saveTerms(deps));

export const retryUnsavedTerms = async (deps: TermsDeps): Promise<boolean> =>
  deps.store.getItem(TERMS_PENDING_KEY) === TERMS_UNSAVED && (await saveTerms(deps));
