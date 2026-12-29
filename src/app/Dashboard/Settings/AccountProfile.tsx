import { useEffect, useState } from "react";
import { useUserContext } from "@hooks";
import { CHECK_USERNAME, GET_USER, UPDATE_ACCOUNT } from "../../../api";
import { useOrgQuery } from "../../../hooks/useOrgQuery";
import { normalizeUsername } from "../../../lib/account";
import { requestOrg } from "../../../lib/orgRequest";
import {
  canSaveProfile,
  profileChanges,
  profileSaveError,
  shouldCheckUsername,
  USERNAME_DEBOUNCE_MS,
  usernameStatusLine,
  type ProfileFields,
  type UsernameStatus,
} from "../../../lib/profileForm";
import type { UserProfile } from "../../../types/billing";
import team from "../Team/Team.module.scss";
import CountrySelect from "./CountrySelect";
import styles from "./Account.module.scss";

interface UsernameCheck {
  for: string;
  available: boolean;
  message: string;
}

const AccountProfile = () => {
  const { user, refreshUser } = useUserContext();
  const userID = user?.id ?? null;
  const query = useOrgQuery<UserProfile>(userID, () => requestOrg<UserProfile>(GET_USER(userID ?? "")));
  const [draft, setDraft] = useState<Partial<ProfileFields>>({});
  const [check, setCheck] = useState<UsernameCheck | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [usernameConflict, setUsernameConflict] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const profile = query.result?.ok ? query.result.data : null;
  const initial: ProfileFields = {
    name: profile?.name ?? user?.name ?? "",
    username: profile?.username ?? "",
    country: profile?.country ?? "",
    industry: profile?.industry ?? "",
    purpose: profile?.purpose ?? "",
  };
  const current: ProfileFields = { ...initial, ...draft };
  const normalized = normalizeUsername(current.username);
  const checkable = shouldCheckUsername(current.username, initial.username);
  const status: UsernameStatus = !checkable
    ? { state: "idle" }
    : check?.for === normalized
      ? { state: "result", available: check.available, message: check.message }
      : { state: "checking" };
  const statusLine = usernameConflict ? { text: usernameConflict, tone: "error" as const } : usernameStatusLine(current.username, initial.username, status);

  useEffect(() => {
    if (!checkable) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await requestOrg<{ success?: boolean; message?: string }>(CHECK_USERNAME(normalized));
      if (cancelled) return;
      setCheck(
        result.ok
          ? { for: normalized, available: result.data?.success === true, message: result.data?.message ?? "" }
          : { for: normalized, available: false, message: result.message },
      );
    }, USERNAME_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkable, normalized]);

  const edit = (changes: Partial<ProfileFields>) => {
    setDraft((value) => ({ ...value, ...changes }));
    setSaved(false);
    setFormError(null);
    if ("username" in changes) setUsernameConflict(null);
  };

  const save = async () => {
    setIsSaving(true);
    setFormError(null);
    setUsernameConflict(null);
    setSaved(false);
    const result = await requestOrg(UPDATE_ACCOUNT(profileChanges(initial, current)));
    if (!result.ok) {
      const failure = profileSaveError(result.status, result.message);
      if (failure.field === "username") setUsernameConflict(failure.text);
      else setFormError(failure.text);
      setIsSaving(false);
      return;
    }
    await Promise.all([query.refetch(), refreshUser()]);
    setDraft({});
    setCheck(null);
    setSaved(true);
    setIsSaving(false);
  };

  const loadError = query.result && !query.result.ok ? query.result.message : null;

  return (
    <div className={team.panel}>
      <h4>Profile</h4>
      {query.isLoading ? (
        <p className={team.hint}>Loading profile…</p>
      ) : loadError ? (
        <p role="alert" className={team.error}>
          {loadError}{" "}
          <button type="button" className={team.ghostButton} onClick={() => void query.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className={team.formField}>
            <label htmlFor="account-email">Email</label>
            <input id="account-email" className={styles.readOnly} value={user?.email ?? ""} readOnly />
          </div>
          <div className={team.formRow}>
            <div className={team.formField}>
              <label htmlFor="account-name">Name</label>
              <input
                id="account-name"
                value={current.name}
                placeholder="Your name"
                maxLength={255}
                autoComplete="name"
                disabled={isSaving}
                onChange={(event) => edit({ name: event.target.value })}
              />
            </div>
            <div className={team.formField}>
              <label htmlFor="account-username">Username</label>
              <input
                id="account-username"
                value={current.username}
                placeholder="Choose a username"
                maxLength={30}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                disabled={isSaving}
                aria-describedby="account-username-status"
                onChange={(event) => edit({ username: event.target.value })}
              />
              <span
                id="account-username-status"
                role="status"
                className={statusLine?.tone === "ok" ? styles.statusOk : statusLine?.tone === "error" ? styles.statusError : styles.statusInfo}
              >
                {statusLine?.text}
              </span>
            </div>
          </div>
          <div className={team.formRow}>
            <div className={team.formField}>
              <label htmlFor="account-country">Country *</label>
              <CountrySelect id="account-country" value={current.country} disabled={isSaving} onChange={(country) => edit({ country })} />
            </div>
            <div className={team.formField}>
              <label htmlFor="account-industry">Industry</label>
              <input
                id="account-industry"
                value={current.industry}
                placeholder="What industry are you in?"
                disabled={isSaving}
                onChange={(event) => edit({ industry: event.target.value })}
              />
            </div>
          </div>
          <div className={team.formField}>
            <label htmlFor="account-purpose">Purpose</label>
            <input
              id="account-purpose"
              value={current.purpose}
              placeholder="What are you using ButteryAI for?"
              disabled={isSaving}
              onChange={(event) => edit({ purpose: event.target.value })}
            />
          </div>
          {formError && (
            <p role="alert" className={team.error}>
              {formError}
            </p>
          )}
          {saved && (
            <p role="status" className={team.success}>
              Profile saved.
            </p>
          )}
          <div className={team.formActions}>
            <button type="submit" className={team.primaryButton} disabled={isSaving || !canSaveProfile(initial, current, status)}>
              {isSaving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default AccountProfile;
