import { useCallback, useEffect, useRef, useState } from "react";
import { DECIDE_ACCESS_REQUEST, LIST_PENDING_APPROVALS } from "../api";
import { requestOrg } from "../lib/orgRequest";
import { removeByID } from "../lib/pagedList";
import type { AccessApprovalListResponse, AccessApprovalRequest } from "../types/governance";

export type ApprovalsStatus = "loading" | "ready" | "unavailable" | "error";

export function useApprovals(orgID: string | undefined) {
  const [items, setItems] = useState<AccessApprovalRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<ApprovalsStatus>(orgID ? "loading" : "unavailable");
  const [error, setError] = useState<string | null>(null);
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    if (!orgID) {
      setStatus("unavailable");
      return;
    }
    setStatus("loading");
    const result = await requestOrg<AccessApprovalListResponse>(LIST_PENDING_APPROVALS(orgID), {
      fallback: "Couldn't load approval requests.",
    });
    if (id !== sequence.current) return;
    if (!result.ok) {
      const unavailable = result.status === 403 || result.status === 404 || result.status === 501;
      setError(unavailable ? null : result.message);
      setStatus(unavailable ? "unavailable" : "error");
      return;
    }
    setError(null);
    setItems(result.data?.items ?? []);
    setTotal(result.data?.total ?? 0);
    setStatus("ready");
  }, [orgID]);

  useEffect(() => {
    void refresh();
    return () => {
      sequence.current++;
    };
  }, [refresh]);

  const decide = useCallback(async (id: string, decision: "approve" | "deny", reason: string) => {
    const result = await requestOrg(DECIDE_ACCESS_REQUEST(id, decision, reason), { fallback: "Couldn't save your decision." });
    if (result.ok) {
      setItems((prev) => removeByID(prev, id));
      setTotal((prev) => Math.max(0, prev - 1));
    }
    return result;
  }, []);

  return { items, total, status, error, refresh, decide };
}
