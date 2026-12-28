import { useEffect, useState } from "react";
import { useUsageSummary } from "@hooks";
import { CREATE_TOP_UP_CHECKOUT } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import {
  TOP_UP_PACKS,
  creditsLeftLabel,
  creditsView,
  formatCredits,
  isCheckoutURL,
  topUpErrorMessage,
} from "../../../lib/usage";
import type { TopUpCheckout, TopUpPack } from "../../../types/usage";
import { formatDate } from "../Team/format";
import styles from "./Usage.module.scss";

const Usage = () => {
  const { summary, error, isLoading } = useUsageSummary();
  const [busyPack, setBusyPack] = useState<TopUpPack | null>(null);
  const [topUpError, setTopUpError] = useState<string | null>(null);
  const credits = creditsView(summary);
  const resetDate = formatDate(credits?.periodEnd);
  const cloudTokens = summary?.platformTokensUsed;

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
      ) : !credits ? (
        <p className={styles.emptyState}>There's no credit balance to show for this account.</p>
      ) : (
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
            <p>Cloud calls on ButteryAI use credits. Your own keys and local models are free.</p>
            <p>Credits depend on the model and how many tokens a call uses.</p>
            {typeof cloudTokens === "number" && (
              <p className={styles.tokenDetail}>Cloud tokens this period: {formatCredits(cloudTokens)}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Usage;
