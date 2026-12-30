import { useUserContext } from "@hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GET_AUDIT_LEDGER, VERIFY_AUDIT_CHAIN } from "../../../api";
import {
  ActivityRequestError,
  EXPORT_PAGE_LIMIT,
  ExportCancelled,
  INVERTED_RANGE_MESSAGE,
  KIND_CHIPS,
  PAGE_SIZE,
  activityError,
  actorLabel,
  canSeeActivity,
  chainBanner,
  dayBounds,
  defaultRange,
  encodeCSV,
  exportDocument,
  exportFileName,
  exportMessage,
  fetchActivity,
  kindTitle,
  ledgerQuery,
  mergeLinks,
  outcomeLabel,
  pause,
  rangeIsInverted,
  rowTime,
  toggleKind,
  walkLedger,
  type ActivityFilter,
  type AuditChainCheck,
  type AuditKind,
  type AuditLedgerPage,
  type AuditLink,
  type ExportFormat,
  type ExportState,
} from "../../../lib/activity";
import team from "../Team/Team.module.scss";
import ActivityDetail from "./ActivityDetail";
import styles from "./Activity.module.scss";

const OUTCOME_CLASS: Record<string, string | undefined> = {
  success: styles.outcomeSuccess,
  failure: styles.outcomeFailure,
  denied: styles.outcomeDenied,
};

const download = (text: string, fileName: string, type: string) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const Activity = () => {
  const { user } = useUserContext();
  const orgID = user?.primaryOrganizationID;
  const allowed = canSeeActivity(user);
  const initial = useMemo(() => defaultRange(), []);

  const [kinds, setKinds] = useState<AuditKind[]>([]);
  const [datesOn, setDatesOn] = useState(false);
  const [fromDay, setFromDay] = useState(initial.from);
  const [throughDay, setThroughDay] = useState(initial.through);
  const [denied, setDenied] = useState(false);

  const [links, setLinks] = useState<AuditLink[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const ticket = useRef(0);

  const [check, setCheck] = useState<AuditChainCheck | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [chainFailure, setChainFailure] = useState<string | null>(null);

  const [selected, setSelected] = useState<AuditLink | null>(null);
  const [exportState, setExportState] = useState<ExportState>({ kind: "idle" });
  const exportAbort = useRef<AbortController | null>(null);

  const filter: ActivityFilter = useMemo(() => {
    const bounds = datesOn ? dayBounds(fromDay, throughDay) : null;
    return { kinds, from: bounds?.from, to: bounds?.to };
  }, [kinds, datesOn, fromDay, throughDay]);
  const inverted = rangeIsInverted(filter);

  const load = useCallback(
    async (after: string | null) => {
      const mine = ++ticket.current;
      if (!after) {
        setLinks([]);
        setCursor(null);
        setLoadError(null);
      }
      if (rangeIsInverted(filter)) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const result = await fetchActivity<AuditLedgerPage>(
        GET_AUDIT_LEDGER(ledgerQuery(filter, { organizationId: orgID, cursor: after, limit: PAGE_SIZE })),
      );
      if (mine !== ticket.current) return;
      setLoading(false);
      setHasLoaded(true);
      if (!result.ok) {
        if (result.status === 403) setDenied(true);
        setLoadError(activityError(result.status, "load activity", { retryAfter: result.retryAfter, detail: result.detail }));
        return;
      }
      setLoadError(null);
      const entries = result.data.entries ?? [];
      setLinks((current) => mergeLinks(after ? current : [], entries));
      setCursor(result.data.nextCursor ?? null);
    },
    [filter, orgID],
  );

  const verify = useCallback(async () => {
    setVerifying(true);
    setChainFailure(null);
    const result = await fetchActivity<AuditChainCheck>(VERIFY_AUDIT_CHAIN(orgID));
    setVerifying(false);
    if (!result.ok) {
      if (result.status === 403) setDenied(true);
      setChainFailure(activityError(result.status, "check the chain", { retryAfter: result.retryAfter, detail: result.detail }));
      return;
    }
    setCheck(result.data);
  }, [orgID]);

  useEffect(() => {
    if (allowed) void load(null);
  }, [allowed, load]);

  useEffect(() => {
    if (allowed) void verify();
  }, [allowed, verify]);

  useEffect(() => () => exportAbort.current?.abort(), []);

  const runExport = async (format: ExportFormat) => {
    const controller = new AbortController();
    exportAbort.current = controller;
    const exportFilter = filter;
    const verification = check;
    setExportState({ kind: "running", format, count: 0 });
    try {
      const walk = await walkLedger({
        fetchPage: async (after) => {
          const result = await fetchActivity<AuditLedgerPage>(
            GET_AUDIT_LEDGER(ledgerQuery(exportFilter, { organizationId: orgID, cursor: after, limit: EXPORT_PAGE_LIMIT })),
            controller.signal,
          );
          if (result.ok) return { ok: true, page: result.data };
          return {
            ok: false,
            status: result.status,
            retryAfter: result.retryAfter,
            message: activityError(result.status, "export activity", { retryAfter: result.retryAfter, detail: result.detail }),
          };
        },
        wait: (seconds) => pause(seconds, controller.signal),
        progress: (count) => setExportState({ kind: "running", format, count }),
        signal: controller.signal,
      });
      const now = new Date();
      const fileName = exportFileName(format, now);
      if (format === "csv") {
        download(encodeCSV(walk.links), fileName, "text/csv;charset=utf-8");
      } else {
        const payload = exportDocument({
          exportedAt: now,
          organizationId: orgID ?? walk.links[0]?.record.tenantId,
          filter: exportFilter,
          verification,
          records: walk.links,
        });
        download(JSON.stringify(payload, null, 2), fileName, "application/json");
      }
      setExportState({ kind: "finished", count: walk.links.length, truncated: walk.truncated, fileName });
    } catch (error) {
      if (error instanceof ExportCancelled || controller.signal.aborted) {
        setExportState({ kind: "cancelled" });
      } else if (error instanceof ActivityRequestError) {
        if (error.status === 403) setDenied(true);
        setExportState({ kind: "failed", message: error.message });
      } else {
        setExportState({ kind: "failed", message: `Couldn't export activity: ${error instanceof Error ? error.message : String(error)}` });
      }
    } finally {
      if (exportAbort.current === controller) exportAbort.current = null;
    }
  };

  const exporting = exportState.kind === "running";
  const banner = chainBanner(check, { verifying, failure: chainFailure });
  const exportText = exportMessage(exportState);

  const header = (
    <header className={team.header}>
      <div>
        <h2>Activity</h2>
        <p className={team.intro}>Your organization's audit ledger: tool calls, approvals and admin changes, hash-chained so tampering shows.</p>
      </div>
      {allowed && !denied && (
        <div className={team.headerActions}>
          <button type="button" className={team.ghostButton} disabled={loading} onClick={() => void load(null)}>
            Refresh
          </button>
          <button type="button" className={team.smallButton} title="Export every matching record" disabled={exporting} onClick={() => void runExport("csv")}>
            Export CSV
          </button>
          <button type="button" className={team.smallButton} title="Export every matching record" disabled={exporting} onClick={() => void runExport("json")}>
            Export JSON
          </button>
        </div>
      )}
    </header>
  );

  if (!allowed || denied) {
    return (
      <section className={team.root}>
        {header}
        <div className={team.emptyState}>
          <h3>Owners and Admins Only</h3>
          <p>Only your organization's owners and admins can see its activity.</p>
        </div>
      </section>
    );
  }

  const ledgerState = links.length
    ? "records"
    : inverted
      ? "invalidRange"
      : loading
        ? "loading"
        : loadError
          ? "failed"
          : hasLoaded
            ? "empty"
            : "loading";

  return (
    <section className={team.root}>
      {header}

      <div className={`${styles.banner} ${banner.tone === "verified" ? styles.bannerVerified : banner.tone === "broken" ? styles.bannerBroken : ""}`}>
        <div>
          <p className={styles.bannerText} role="status">
            {banner.text}
          </p>
          {check && chainFailure && <p className={styles.bannerCaption}>{chainFailure}</p>}
        </div>
        <button type="button" className={team.ghostButton} disabled={verifying} onClick={() => void verify()}>
          Check again
        </button>
      </div>

      <div className={styles.filters}>
        <div className={styles.chips} role="group" aria-label="Record kinds">
          <button type="button" className={kinds.length === 0 ? styles.chipOn : styles.chip} aria-pressed={kinds.length === 0} onClick={() => setKinds([])}>
            All
          </button>
          {KIND_CHIPS.map((kind) => (
            <button
              key={kind}
              type="button"
              className={kinds.includes(kind) ? styles.chipOn : styles.chip}
              aria-pressed={kinds.includes(kind)}
              onClick={() => setKinds((current) => toggleKind(current, kind))}
            >
              {kindTitle(kind)}
            </button>
          ))}
        </div>
        <div className={styles.dates}>
          <label className={team.checkRow}>
            <input type="checkbox" checked={datesOn} onChange={(event) => setDatesOn(event.target.checked)} />
            Dates
          </label>
          <label className={styles.dateField}>
            From
            <input type="date" value={fromDay} disabled={!datesOn} onChange={(event) => event.target.value && setFromDay(event.target.value)} />
          </label>
          <label className={styles.dateField}>
            Through
            <input type="date" value={throughDay} disabled={!datesOn} onChange={(event) => event.target.value && setThroughDay(event.target.value)} />
          </label>
        </div>
      </div>

      {exportText && (
        <div className={exportState.kind === "failed" ? styles.exportFailed : styles.exportRow} role="status">
          <span>{exportText}</span>
          {exporting && (
            <button type="button" className={team.ghostButton} onClick={() => exportAbort.current?.abort()}>
              Cancel
            </button>
          )}
        </div>
      )}

      {ledgerState === "loading" && <p className={team.emptyState}>Loading activity…</p>}
      {ledgerState === "empty" && (
        <div className={team.emptyState}>
          <h3>No Activity</h3>
          <p>Nothing in the ledger matches these filters.</p>
        </div>
      )}
      {ledgerState === "invalidRange" && (
        <div className={team.emptyState}>
          <h3>Check the Dates</h3>
          <p>{INVERTED_RANGE_MESSAGE}</p>
        </div>
      )}
      {ledgerState === "failed" && (
        <div className={team.emptyState}>
          <h3>Couldn't Load Activity</h3>
          <p>{loadError}</p>
        </div>
      )}
      {ledgerState === "records" && (
        <>
          <ul className={team.rows}>
            {links.map((link) => {
              const record = link.record;
              return (
                <li key={link.sequence}>
                  <button type="button" className={styles.record} onClick={() => setSelected(link)} aria-haspopup="dialog">
                    <span className={team.rowMain}>
                      <span className={styles.recordTitle}>
                        {record.action}
                        {record.tool?.name && <span className={styles.tool}>{record.tool.name}</span>}
                      </span>
                      <span className={team.rowSub}>
                        {actorLabel(record.actor)} · {rowTime(record.occurredAt)} · #{link.sequence}
                      </span>
                    </span>
                    <span className={`${styles.outcome} ${OUTCOME_CLASS[record.result.status] ?? ""}`}>{outcomeLabel(record.result)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {cursor && (
            <div className={styles.more}>
              <button type="button" className={team.ghostButton} disabled={loading} onClick={() => void load(cursor)}>
                {loading ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
          {loadError && <p className={team.errorInline}>{loadError}</p>}
        </>
      )}

      {selected && <ActivityDetail link={selected} onClose={() => setSelected(null)} />}
    </section>
  );
};

export default Activity;
