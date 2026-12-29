import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useOrganizations, useUsageSummary, useUserContext } from "@hooks";
import { CREATE_TOP_UP_CHECKOUT, GET_ORG_USAGE_SUMMARY } from "../../../api";
import { useOrgQuery } from "../../../hooks/useOrgQuery";
import { requestOrg } from "../../../lib/orgRequest";
import { planLabel } from "../../../lib/plan";
import { canBillTeam } from "../../../lib/teamBilling";
import {
  billedViaLabel,
  canGoNext,
  canSeeOrgUsage,
  currentPeriod,
  NO_ORG_USAGE,
  ORG_USAGE_NOTE,
  orgUsageEmpty,
  orgUsageRows,
  periodTitle,
  shiftPeriod,
  subscriptionAction,
  SUBSCRIPTION_HELP,
} from "../../../lib/usageTeam";
import {
  breakdownFooter,
  breakdownRows,
  BUDGET_FOOTER,
  budgetView,
  cacheCaption,
  formatTokens,
  periodEndLabel,
  periodLabel,
} from "../../../lib/usageRows";
import {
  CLOUD_CREDITS_NOTE,
  TOP_UP_PACKS,
  creditsLeftLabel,
  creditsView,
  formatCredits,
  isCheckoutURL,
  topUpErrorMessage,
} from "../../../lib/usage";
import type { OrgUsageSummary } from "../../../types/billing";
import type { TopUpCheckout, TopUpPack } from "../../../types/usage";
import { formatDate } from "../Team/format";
import styles from "./Usage.module.scss";

const Usage = () => {
  const { summary, error, isLoading } = useUsageSummary();
  const { user } = useUserContext();
  const { orgs } = useOrganizations();
  const [period, setPeriod] = useState(() => currentPeriod(new Date()));
  const [busyPack, setBusyPack] = useState<TopUpPack | null>(null);
  const [topUpError, setTopUpError] = useState<string | null>(null);
  const credits = creditsView(summary);
  const resetDate = formatDate(credits?.periodEnd);
  const cloudTokens = summary?.platformTokensUsed;
  const primaryOrg = orgs.find((org) => org.id === user?.primaryOrganizationID);
  const showOrgUsage = canSeeOrgUsage({ orgRole: user?.orgRole, primaryOrgIsShared: !!primaryOrg });
  const canBill = canBillTeam(user, user?.subscription);
  const orgUsage = useOrgQuery<OrgUsageSummary>(showOrgUsage && primaryOrg ? `${primaryOrg.id}:${period}` : null, () =>
    requestOrg<OrgUsageSummary>(GET_ORG_USAGE_SUMMARY(period)),
  );
  const freeTier = (user?.subscription?.planTier ?? "").toLowerCase() === "free";
  const budget = summary && !credits ? budgetView(summary) : null;
  const breakdownOptions = { creditsMode: credits !== null, freeTier };
  const breakdown = summary ? breakdownRows(summary, breakdownOptions) : [];
  const cache = summary ? cacheCaption(summary) : null;
  const footer = breakdownFooter(breakdownOptions);
  const action = subscriptionAction(user?.subscription?.planTier, credits !== null, canBill);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusyPack(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const topUp = async (pack: TopUpPack) => {
    setBusyPack(pack);
    setTopUpError(null);
    const returnURL = `${window.location.origin}/dashboard/usage`;
    const result = await requestOrg<TopUpCheckout>(CREATE_TOP_UP_CHECKOUT(pack, returnURL, returnURL));
    if (!result.ok) {
      setTopUpError(topUpErrorMessage(result.status, result.message));
      setBusyPack(null);
      return;
    }
    const url = result.data?.url;
    if (!isCheckoutURL(url)) {
      setTopUpError("The server sent an unexpected response.");
      setBusyPack(null);
      return;
    }
    window.location.assign(url);
  };

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h2>Usage</h2>
      </div>

      {isLoading ? (
        <p className={styles.emptyState}>Loading your usage</p>
      ) : error ? (
        <p className={styles.error}>{error}</p>
      ) : (
        <>
          {credits ? (
            <>
              <section className={styles.panel} aria-labelledby="usage-credits">
                <h3 id="usage-credits" className={styles.headline}>{creditsLeftLabel(credits.available)}</h3>
                {resetDate && <p className={styles.reset}>Resets {resetDate}</p>}
                {credits.percentUsed !== null && (
                  <>
                    <div
                      className={styles.meter}
                      role="progressbar"
                      aria-label="Included credits used"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(credits.percentUsed)}
                    >
                      <div className={styles.meterFill} style={{ width: `${credits.percentUsed}%` }} />
                    </div>
                    <p className={styles.meterCaption}>
                      {formatCredits(credits.includedUsed)} of {formatCredits(credits.included)} included credits used
                    </p>
                  </>
                )}
                <p className={styles.topUpBalance}>
                  Top-up balance <strong>{formatCredits(credits.topUp)} credits</strong>
                </p>
                {credits.pooled && <p className={styles.pooled}>Shared across your team</p>}
              </section>

              <section className={styles.panel} aria-labelledby="usage-add">
                <h3 id="usage-add" className={styles.subhead}>Add credits</h3>
                <div className={styles.packs}>
                  {TOP_UP_PACKS.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      className={styles.pack}
                      disabled={busyPack !== null}
                      onClick={() => void topUp(pack.id)}
                    >
                      <span className={styles.packCredits}>{formatCredits(pack.credits)} credits</span>
                      <span className={styles.packPrice}>{busyPack === pack.id ? "Opening checkout" : pack.price}</span>
                    </button>
                  ))}
                </div>
                <p className={styles.hint}>Credits are added to your balance once payment completes.</p>
                {topUpError && <p className={styles.errorInline} role="alert">{topUpError}</p>}
              </section>

              <div className={styles.explainer}>
                <p>{CLOUD_CREDITS_NOTE}</p>
                <p>Credits depend on the model and how many tokens a call uses.</p>
                {typeof cloudTokens === "number" && (
                  <p className={styles.tokenDetail}>Cloud tokens this period: {formatCredits(cloudTokens)}</p>
                )}
              </div>
            </>
          ) : budget && summary ? (
            <section className={styles.panel} aria-labelledby="usage-budget">
              <div className={styles.sectionTitle}>
                <h3 id="usage-budget">Budget — {periodLabel(summary)}</h3>
                <span className={styles.sectionAside}>{budget.percentLabel}</span>
              </div>
              <p className={styles.planName}>{budget.title}</p>
              {!budget.unlimited && (
                <div
                  className={styles.meter}
                  role="progressbar"
                  aria-label={budget.title}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(budget.fraction * 100)}
                >
                  <div
                    className={`${styles.meterFill} ${budget.tone === "over" ? styles.meterOver : budget.tone === "warn" ? styles.meterWarn : styles.meterOk}`}
                    style={{ width: `${budget.fraction * 100}%` }}
                  />
                </div>
              )}
              {budget.usedLabel && <p className={styles.meterCaption}>{budget.usedLabel}</p>}
              {budget.overage && <p className={styles.warning}>Over your included tokens — overage billing applies</p>}
              {budget.paused && (
                <p className={styles.warning}>Platform calls are paused until {periodEndLabel(summary) ?? "the next period"}</p>
              )}
              <p className={styles.hint}>{BUDGET_FOOTER}</p>
            </section>
          ) : null}

          {summary && (
            <section className={styles.panel} aria-labelledby="usage-breakdown">
              <div className={styles.sectionTitle}>
                <h3 id="usage-breakdown">{credits ? "Tokens by source" : "Your token usage"}</h3>
              </div>
              <ul className={styles.rows}>
                {breakdown.map((row) => (
                  <li key={row.label} className={`${styles.rowItem} ${row.total ? styles.rowTotal : ""}`}>
                    <span>{row.label}</span>
                    <span>{formatTokens(row.tokens)}</span>
                  </li>
                ))}
              </ul>
              {cache && <p className={styles.hint}>{cache}</p>}
              {footer && <p className={styles.hint}>{footer}</p>}
            </section>
          )}

          <section className={styles.panel} aria-labelledby="usage-subscription">
            <div className={styles.sectionTitle}>
              <h3 id="usage-subscription">Subscription</h3>
            </div>
            <div className={styles.planRow}>
              <span className={styles.packPrice}>Current Plan</span>
              <span className={styles.planName}>{planLabel(user)}</span>
              <span className={styles.chip}>{billedViaLabel(primaryOrg?.name)}</span>
            </div>
            <p className={styles.hint}>{SUBSCRIPTION_HELP}</p>
            <p>
              {action === "Top up" ? (
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => document.getElementById("usage-add")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                >
                  {action}
                </button>
              ) : (
                <Link className={styles.linkButton} to="/dashboard/billing">
                  {action}
                </Link>
              )}
            </p>
          </section>

          {showOrgUsage && primaryOrg && (
            <section className={styles.panel} aria-labelledby="usage-org">
              <div className={styles.sectionTitle}>
                <h3 id="usage-org">{primaryOrg.name} usage</h3>
                <div className={styles.monthNav}>
                  <button
                    type="button"
                    className={styles.monthButton}
                    aria-label="Previous month"
                    onClick={() => setPeriod((value) => shiftPeriod(value, -1))}
                  >
                    ‹
                  </button>
                  <span className={styles.monthLabel} aria-live="polite">
                    {periodTitle(period)}
                  </span>
                  <button
                    type="button"
                    className={styles.monthButton}
                    aria-label="Next month"
                    disabled={!canGoNext(period, new Date())}
                    onClick={() => setPeriod((value) => shiftPeriod(value, 1))}
                  >
                    ›
                  </button>
                </div>
              </div>
              {orgUsage.isLoading ? (
                <p className={styles.hint}>Loading organization usage…</p>
              ) : orgUsage.result && !orgUsage.result.ok ? (
                <p className={styles.errorInline} role="alert">
                  {orgUsage.result.message}
                </p>
              ) : orgUsage.result?.data ? (
                orgUsageEmpty(orgUsage.result.data) ? (
                  <p className={styles.hint}>{NO_ORG_USAGE}</p>
                ) : (
                  <>
                    <ul className={styles.rows}>
                      {orgUsageRows(orgUsage.result.data).map((row) => (
                        <li key={row.label} className={`${styles.rowItem} ${row.total ? styles.rowTotal : ""}`}>
                          <span>{row.label}</span>
                          <span>{formatTokens(row.tokens)}</span>
                        </li>
                      ))}
                    </ul>
                    {cacheCaption(orgUsage.result.data) && <p className={styles.hint}>{cacheCaption(orgUsage.result.data)}</p>}
                  </>
                )
              ) : null}
              <p className={styles.hint}>{ORG_USAGE_NOTE}</p>
              {canBill && (
                <p>
                  <Link className={styles.linkButton} to="/dashboard/billing">
                    Buy seats
                  </Link>
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default Usage;
