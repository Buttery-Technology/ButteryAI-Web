import { useState } from "react";
import { Link } from "react-router-dom";
import { useUserContext } from "@hooks";
import { DELETE_ACCOUNT } from "../../../api";
import { canConfirmDelete, DELETE_ACCOUNT_CONFIRM_WORD } from "../../../lib/account";
import { requestOrg } from "../../../lib/orgRequest";
import team from "../Team/Team.module.scss";
import styles from "./Account.module.scss";

const DeleteAccount = () => {
  const { user, signOut } = useUserContext();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    setTyped("");
    setError(null);
  };

  const remove = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    const result = await requestOrg(DELETE_ACCOUNT(user.id));
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    setBusy(false);
    signOut();
  };

  return (
    <div className={styles.danger}>
      <h4>Delete account</h4>
      <p>
        This removes your account and signs you out everywhere. It can’t be undone. If you pay for a plan, cancel it first with Manage billing on the{" "}
        <Link className={team.helpLink} to="/dashboard/billing">
          Plans & Billing
        </Link>{" "}
        page.
      </p>
      {open ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void remove();
          }}
        >
          <div className={team.formField}>
            <label htmlFor="delete-account-confirm">{`Type ${DELETE_ACCOUNT_CONFIRM_WORD} to confirm`}</label>
            <input
              id="delete-account-confirm"
              value={typed}
              autoComplete="off"
              spellCheck={false}
              disabled={busy}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className={team.error}>
              {error}
            </p>
          )}
          <div className={team.formActions}>
            <button type="submit" className={team.dangerButton} disabled={busy || !canConfirmDelete(typed)}>
              {busy ? "Deleting…" : "Delete account"}
            </button>
            <button type="button" className={team.ghostButton} disabled={busy} onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className={team.formActions}>
          <button type="button" className={team.dangerButton} onClick={() => setOpen(true)}>
            Delete account…
          </button>
        </div>
      )}
    </div>
  );
};

export default DeleteAccount;
