import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useOrganizations, useUserContext } from "@hooks";
import {
  CLEAR_PRIMARY_ORG,
  CREATE_BILLING_PORTAL,
  CREATE_PLAN_CHECKOUT,
  GET_MY_SUBSCRIPTION,
  GET_PLANS,
  SYNC_SUBSCRIPTION,
} from "../../../api";
import { useOrgQuery } from "../../../hooks/useOrgQuery";
import { isStripeURL, normalizeTier, planCTA, showManageBilling, SUPPORT_MAILTO, type PlanCTA } from "../../../lib/billing";
import { requestOrg } from "../../../lib/orgRequest";
import {
  BILLING_OWNER_NOTE,
  canBillTeam,
  checkoutReturnURL,
  companyBillingOrg,
  NO_CHECKOUT_URL,
  NO_PORTAL_URL,
  periodLine,
  PERSONAL_BILLING_MESSAGE,
  personalPlanNote,
  subscriptionStatusNote,
  UP_TO_DATE_MESSAGE,
} from "../../../lib/teamBilling";
import type { MySubscription, Plan, PlanListResponse, StripeRedirect } from "../../../types/billing";
import { formatDate } from "../Team/format";
import type { Notice } from "../Team/types";
import team from "../Team/Team.module.scss";
import PlanCard from "./PlanCard";
import TeamSheet from "./TeamSheet";
import styles from "./Billing.module.scss";

type Busy = "portal" | "sync" | "personal" | `checkout:${string}` | null;

const Billing = () => {
  const { user, refreshUser } = useUserContext();
  const plansQuery = useOrgQuery<PlanListResponse>(user?.id ?? null, () => requestOrg<PlanListResponse>(GET_PLANS()));
  const subQuery = useOrgQuery<MySubscription>(user?.id ?? null, () => requestOrg<MySubscription>(GET_MY_SUBSCRIPTION()));
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sheet, setSheet] = useState<"setup" | "manage" | null>(null);
  const { orgs } = useOrganizations();

  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const plansResult = plansQuery.result;
  const subResult = subQuery.result;
  const plans: Plan[] = plansResult?.ok ? [...(plansResult.data?.plans ?? [])].sort((a, b) => a.displayOrder - b.displayOrder) : [];
  const subscription = subResult?.ok ? (subResult.data ?? null) : null;
  const loadError = plansResult && !plansResult.ok ? plansResult.message : subResult && !subResult.ok ? subResult.message : null;
  const isLoading = plansQuery.isLoading || subQuery.isLoading;

  const currentTier = normalizeTier(subscription?.planTier ?? user?.subscription?.planTier);
  const canBill = canBillTeam(user, subscription);
  const teamLocked = currentTier === "team" && !canBill;
  const currentPlan = plans.find((plan) => normalizeTier(plan.tier) === currentTier);
  const teamPlan = plans.find((plan) => normalizeTier(plan.tier) === "team");
  const otherPlans = plans.filter((plan) => normalizeTier(plan.tier) !== currentTier);
  const statusNote = subscriptionStatusNote(subscription?.status);
  const renewal = currentTier === "free" ? null : periodLine(subscription, formatDate);
  const companyOrg = companyBillingOrg(user?.primaryOrganizationID, orgs);
  const proBlocked = !!companyOrg && !teamLocked && otherPlans.some((plan) => planCTA(plan, currentTier, canBill).action === "checkout");

  const refreshAll = async () => {
    await Promise.all([subQuery.refetch(), plansQuery.refetch(), refreshUser()]);
  };

  const redirect = (url: unknown, missing: string): boolean => {
    if (isStripeURL(url)) {
      window.location.assign(url);
      return true;
    }
    setNotice({ tone: "error", text: missing });
    return false;
  };

  const startCheckout = async (plan: Plan) => {
    if (!plan.priceId) return;
    setNotice(null);
    setBusy(`checkout:${plan.tier}`);
    const returnURL = checkoutReturnURL(window.location.origin);
    const result = await requestOrg<StripeRedirect>(
      CREATE_PLAN_CHECKOUT({ priceId: plan.priceId, successURL: returnURL, cancelURL: returnURL }),
    );
    if (result.ok) {
      if (redirect(result.data?.url, NO_CHECKOUT_URL)) return;
    } else {
      setNotice({ tone: "error", text: result.message });
    }
    setBusy(null);
  };

  const openPortal = async () => {
    setNotice(null);
    setBusy("portal");
    const result = await requestOrg<StripeRedirect>(CREATE_BILLING_PORTAL(window.location.origin + window.location.pathname));
    if (result.ok) {
      if (redirect(result.data?.url, NO_PORTAL_URL)) return;
    } else {
      setNotice({ tone: "error", text: result.message });
    }
    setBusy(null);
  };

  const checkForUpdates = async () => {
    setNotice(null);
    setBusy("sync");
    const result = await requestOrg<MySubscription>(SYNC_SUBSCRIPTION());
    await refreshAll();
    setNotice(result.ok ? { tone: "ok", text: UP_TO_DATE_MESSAGE } : { tone: "error", text: result.message });
    setBusy(null);
  };

  const switchToPersonal = async () => {
    setNotice(null);
    setBusy("personal");
    const result = await requestOrg(CLEAR_PRIMARY_ORG());
    if (result.ok) await refreshAll();
    setNotice(result.ok ? { tone: "ok", text: PERSONAL_BILLING_MESSAGE } : { tone: "error", text: result.message });
    setBusy(null);
  };

  const runAction = (plan: Plan, cta: PlanCTA) => {
    if (cta.action === "checkout") void startCheckout(plan);
    else if (cta.action === "portal") void openPortal();
    else if (cta.action === "teamSetup") setSheet("setup");
    else if (cta.action === "manageSeats") setSheet("manage");
  };

  const busyLabelFor = (plan: Plan, cta: PlanCTA | null): string | null =>
    busy === `checkout:${plan.tier}` || (busy === "portal" && cta?.action === "portal") ? "Opening…" : null;

  const renderCard = (plan: Plan, isCurrent: boolean) => {
    const cta = teamLocked ? null : planCTA(plan, currentTier, canBill);
    return (
      <PlanCard
        key={plan.tier}
        plan={plan}
        isCurrent={isCurrent}
        cta={cta}
        busyLabel={busyLabelFor(plan, cta)}
        disabled={busy !== null}
        onAction={(action) => runAction(plan, action)}
      >
        {isCurrent && (renewal || statusNote || (currentTier === "team" && subscription?.quantity)) && (
          <p className={styles.statusLine}>
            {[currentTier === "team" && subscription?.quantity ? `${subscription.quantity} seats` : null, renewal, statusNote]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </PlanCard>
    );
  };

  return (
    <section className={team.root} aria-labelledby="billing-heading">
      <header className={team.header}>
        <div>
          <h2 id="billing-heading">Plans & Billing</h2>
          <p className={team.intro}>Manage your subscription and seats.</p>
        </div>
        <div className={team.headerActions}>
          {!teamLocked && (
            <button type="button" className={team.ghostButton} disabled={busy !== null} onClick={() => void checkForUpdates()}>
              {busy === "sync" ? "Checking…" : "Check for updates"}
            </button>
          )}
          {showManageBilling(currentTier, canBill) && (
            <button type="button" className={team.primaryButton} disabled={busy !== null} onClick={() => void openPortal()}>
              {busy === "portal" ? "Opening…" : "Manage billing"}
            </button>
          )}
        </div>
      </header>

      {notice && (
        <p role="status" className={notice.tone === "ok" ? team.success : team.error}>
          {notice.text}
        </p>
      )}
      {loadError && (
        <p role="alert" className={team.error}>
          {loadError}{" "}
          <button type="button" className={team.ghostButton} onClick={() => void refreshAll()}>
            Try again
          </button>
        </p>
      )}

      {isLoading ? (
        <p className={team.emptyState}>Loading plans…</p>
      ) : (
        <>
          {currentPlan ? (
            renderCard(currentPlan, true)
          ) : (
            <section className={`${styles.planCard} ${styles.planCardCurrent}`} aria-label="Current plan">
              <div className={styles.planHead}>
                <h4 className={styles.planName}>{currentTier.charAt(0).toUpperCase() + currentTier.slice(1)}</h4>
                <span className={`${team.badge} ${team.badgeOwner}`}>Current</span>
              </div>
            </section>
          )}

          {teamLocked && (
            <div className={team.warning}>
              <p>{BILLING_OWNER_NOTE}</p>
              <a className={team.helpLink} href={SUPPORT_MAILTO}>
                Contact support
              </a>
            </div>
          )}

          {!teamLocked && currentTier !== "team" && currentTier !== "enterprise" && teamPlan?.priceId && (
            <div className={team.formActions}>
              <button type="button" className={team.ghostButton} disabled={busy !== null} onClick={() => setSheet("setup")}>
                Set up Team…
              </button>
            </div>
          )}

          {proBlocked && companyOrg && (
            <div className={team.warning}>
              <p>{personalPlanNote(companyOrg.name)}</p>
              <button type="button" className={team.ghostButton} disabled={busy !== null} onClick={() => void switchToPersonal()}>
                {busy === "personal" ? "Switching…" : "Switch to personal billing"}
              </button>
            </div>
          )}

          {!teamLocked && otherPlans.length > 0 && (
            <>
              <h3 className={team.subhead}>{currentTier === "enterprise" ? "Compare plans" : "Change plan"}</h3>
              <div className={styles.planGrid}>{otherPlans.map((plan) => renderCard(plan, false))}</div>
            </>
          )}

          <p className={team.hint}>
            Questions about billing? <a className={team.helpLink} href={SUPPORT_MAILTO}>Contact support</a>. Usage and credits are on the{" "}
            <Link className={team.helpLink} to="/dashboard/usage">Usage</Link> page.
          </p>
        </>
      )}

      {sheet && teamPlan && (
        <TeamSheet
          mode={sheet}
          plan={teamPlan}
          subscription={subscription}
          onClose={() => setSheet(null)}
          onChanged={async (message) => {
            setSheet(null);
            await refreshAll();
            setNotice({ tone: "ok", text: message });
          }}
        />
      )}
    </section>
  );
};

export default Billing;
