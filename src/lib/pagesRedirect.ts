export const REDIRECT_KEY = "redirect";

export const restoreRedirect = (
  store: Pick<Storage, "getItem" | "removeItem">,
  history: Pick<History, "replaceState">,
): void => {
  const redirect = store.getItem(REDIRECT_KEY);
  if (redirect === null) return;
  store.removeItem(REDIRECT_KEY);
  // A "//host" path is cross-origin; replaceState would throw before the app renders.
  if (redirect.startsWith("/") && !redirect.startsWith("//")) history.replaceState(null, "", redirect);
};
