import { useEffect, useRef, useState } from "react";
import { useOrganizations, useOrgSeats, useUserContext } from "@hooks";
import { CREATE_ORGANIZATION, CREATE_PLAN_CHECKOUT, SET_PRIMARY_ORG, UPDATE_SEATS } from "../../../api";
import { useOwnedOrgs } from "../../../hooks/useOwnedOrgs";
import { clampSeats, formatCents, isStripeURL, TEAM_BILLING_MESSAGES } from "../../../lib/billing";
import { requestOrg } from "../../../lib/orgRequest";
import {
  billingErrorMessage,
  canSubmitSeats,
  checkoutReturnURL,
  CHOOSE_ORG_INTRO,
  CHOOSE_ORG_NOTE,
  CREATE_ORG_OPTION,
  NO_CHECKOUT_URL,
  orgNameError,
  orgOptionLabel,
  SEAT_ESTIMATE_NOTE,
  seatApproval,
  seatMonthlyTotal,
  seatRange,
  seatRangeHint,
  seatsUpdatedMessage,
  stepSeats,
} from "../../../lib/teamBilling";
import type { MySubscription, Plan, SeatUpdateResponse, StripeRedirect } from "../../../types/billing";
import team from "../Team/Team.module.scss";
import styles from "./Billing.module.scss";

interface Target {
  id: string;
  name: string;
  memberCount: number;
}

interface Props {
  mode: "setup" | "manage";
  plan: Plan;
  subscription: MySubscription | null;
  onClose: () => void;
  onChanged: (message: string) => Promise<void>;
}

const TeamSheet = ({ mode, plan, subscription, onClose, onChanged }: Props) => {
  const { user, refreshUser } = useUserContext();
  const { orgs, isLoading: orgsLoading, refetch: refetchOrgs } = useOrganizations();
  const manage = mode === "manage";
  const { owned, isLoading: ownedLoading } = useOwnedOrgs(orgs, !manage);
  const primaryOrg = manage ? orgs.find((org) => org.id === user?.primaryOrganizationID) : undefined;
  const { seats: seatInfo } = useOrgSeats(primaryOrg?.id, manage);

  const [choice, setChoice] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [seats, setSeats] = useState<number | null>(null);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    if (busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const existingSeats = manage ? (subscription?.quantity ?? null) : null;
  const active: Target | null = manage
    ? primaryOrg
      ? { id: primaryOrg.id, name: primaryOrg.name, memberCount: seatInfo ? seatInfo.used + seatInfo.pending : (primaryOrg.memberCount ?? 1) }
      : null
    : target;

  const range = (org: Target) => seatRange(plan, org.memberCount);
  const initialSeats = (org: Target) => clampSeats(existingSeats ?? range(org).min, range(org).min);

  const selection = choice ?? owned[0]?.id ?? "";
  const creating = selection === "";
  const nameProblem = creating && name.trim() !== "" ? orgNameError(name) : null;

  const choose = async () => {
    setError(null);
    if (creating) {
      if (orgNameError(name)) {
        setError(orgNameError(name));
        return;
      }
      setBusy(true);
      const created = await requestOrg<{ id: string }>(CREATE_ORGANIZATION(name.trim(), "private"));
      if (!created.ok || !created.data?.id) {
        setError(created.ok ? TEAM_BILLING_MESSAGES.unavailable : created.message);
        setBusy(false);
        return;
      }
      await Promise.all([refetchOrgs(), refreshUser()]);
      setTarget({ id: created.data.id, name: name.trim(), memberCount: 1 });
      setBusy(false);
      return;
    }
    const org = owned.find((candidate) => candidate.id === selection);
    if (!org) {
      setError(TEAM_BILLING_MESSAGES.changed);
      return;
    }
    setTarget({ id: org.id, name: org.name, memberCount: org.memberCount ?? 1 });
  };

  const submit = async () => {
    if (!active) return;
    setError(null);
    setBusy(true);
    const quantity = clampSeats(seats ?? initialSeats(active), range(active).min);
    if (manage) {
      const result = await requestOrg<SeatUpdateResponse>(UPDATE_SEATS(quantity));
      if (!result.ok) {
        setError(billingErrorMessage(result.status, result.message));
        setBusy(false);
        return;
      }
      if (result.data?.quantity !== quantity) {
        setError(TEAM_BILLING_MESSAGES.changed);
        setBusy(false);
        return;
      }
      await onChanged(seatsUpdatedMessage(quantity));
      return;
    }
    if (!plan.priceId) {
      setError(TEAM_BILLING_MESSAGES.unavailable);
      setBusy(false);
      return;
    }
    const primary = await requestOrg(SET_PRIMARY_ORG(active.id));
    if (!primary.ok) {
      setError(primary.message);
      setBusy(false);
      return;
    }
    await refreshUser();
    const returnURL = checkoutReturnURL(window.location.origin);
    const checkout = await requestOrg<StripeRedirect>(
      CREATE_PLAN_CHECKOUT({ priceId: plan.priceId, successURL: returnURL, cancelURL: returnURL, quantity }),
    );
    if (checkout.ok && isStripeURL(checkout.data?.url)) {
      window.location.assign(checkout.data.url);
      return;
    }
    setError(checkout.ok ? NO_CHECKOUT_URL : checkout.message);
    setBusy(false);
  };

  const review = active ? (() => {
    const { min, max } = range(active);
    const value = clampSeats(seats ?? initialSeats(active), min);
    return { min, max, value };
  })() : null;

  return (
    <div className={styles.overlay}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="team-sheet-title">
        <h3 id="team-sheet-title" ref={titleRef} tabIndex={-1}>
          {manage ? "Manage Team seats" : "Set up Team"}
        </h3>

        {manage && !active && (
          <p className={team.emptyState}>{orgsLoading ? "Loading…" : TEAM_BILLING_MESSAGES.changed}</p>
        )}

        {!manage && !active && (
          <>
            <p className={team.intro}>{CHOOSE_ORG_INTRO}</p>
            {ownedLoading || orgsLoading ? (
              <p className={team.emptyState}>Loading organizations…</p>
            ) : (
              <>
                <div className={team.formField}>
                  <label htmlFor="team-sheet-org">Organization</label>
                  <select id="team-sheet-org" value={selection} onChange={(event) => setChoice(event.target.value)} disabled={busy}>
                    {owned.map((org) => (
                      <option key={org.id} value={org.id}>
                        {orgOptionLabel(org)}
                      </option>
                    ))}
                    <option value="">{CREATE_ORG_OPTION}</option>
                  </select>
                </div>
                {creating && (
                  <div className={team.formField}>
                    <label htmlFor="team-sheet-name">Organization name</label>
                    <input
                      id="team-sheet-name"
                      value={name}
                      maxLength={255}
                      onChange={(event) => setName(event.target.value)}
                      disabled={busy}
                      autoComplete="off"
                    />
                    {nameProblem && <p className={team.errorInline}>{nameProblem}</p>}
                  </div>
                )}
                <p className={team.hint}>{CHOOSE_ORG_NOTE}</p>
              </>
            )}
          </>
        )}

        {active && review && (
          <>
            <dl className={styles.summary}>
              <dt>Organization</dt>
              <dd>{active.name}</dd>
              <dt>ID</dt>
              <dd>{active.id}</dd>
              <dt>Members</dt>
              <dd>{active.memberCount}</dd>
              {existingSeats !== null && (
                <>
                  <dt>Current seats</dt>
                  <dd>{existingSeats}</dd>
                </>
              )}
            </dl>
            <div className={styles.stepper}>
              <span id="team-sheet-seats">Seats</span>
              <span className={styles.stepperControls} role="group" aria-labelledby="team-sheet-seats">
                <button
                  type="button"
                  className={styles.stepperButton}
                  aria-label="Fewer seats"
                  disabled={busy || review.value <= review.min}
                  onClick={() => setSeats(stepSeats(review.value, -1, review.min))}
                >
                  −
                </button>
                <span className={styles.stepperValue} aria-live="polite">
                  {review.value}
                </span>
                <button
                  type="button"
                  className={styles.stepperButton}
                  aria-label="More seats"
                  disabled={busy || review.value >= review.max}
                  onClick={() => setSeats(stepSeats(review.value, 1, review.min))}
                >
                  +
                </button>
              </span>
            </div>
            <p className={team.hint}>{seatRangeHint(review.min, review.max)}</p>
            <div className={styles.divider} />
            <dl className={styles.summary}>
              <dt>Monthly price per seat</dt>
              <dd>{formatCents(plan.currentMonthlyPriceCents, plan.currency)}</dd>
              <dt>Estimated monthly total</dt>
              <dd>{seatMonthlyTotal(review.value, plan)}</dd>
            </dl>
            <p className={team.hint}>{SEAT_ESTIMATE_NOTE}</p>
            <label className={team.checkRow}>
              <input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} disabled={busy} />
              <span>{seatApproval(review.value, active.name)}</span>
            </label>
          </>
        )}

        {error && (
          <p role="alert" className={team.error}>
            {error}
          </p>
        )}

        <div className={styles.sheetActions}>
          <button type="button" className={team.ghostButton} onClick={onClose} disabled={busy}>
            Close
          </button>
          {active && review ? (
            <button
              type="button"
              className={team.primaryButton}
              disabled={busy || !canSubmitSeats(approved, review.value, existingSeats)}
              onClick={() => void submit()}
            >
              {busy ? (manage ? "Updating…" : "Opening…") : manage ? "Update seats" : "Continue to Stripe"}
            </button>
          ) : (
            !manage && (
              <button
                type="button"
                className={team.primaryButton}
                disabled={busy || ownedLoading || orgsLoading || (creating && name.trim() === "")}
                onClick={() => void choose()}
              >
                {busy ? "Creating…" : creating ? "Create and review" : "Use organization and review"}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamSheet;
