import { useCallback, useRef, useState } from "react";
import { GET_ERROR_DETAILS, GET_MY_CLUSTERS } from "../api";
import { betterOutcome, interpretAttempt, type LookupAttempt, type LookupOutcome } from "../lib/errorLookup";
import { requestOrg } from "../lib/orgRequest";

export type LookupState =
  | { phase: "idle" }
  | { phase: "loading"; reference: string }
  | { phase: "done"; reference: string; outcome: LookupOutcome };

async function attempt(clusterID: string, reference: string): Promise<LookupAttempt> {
  const { url, options } = GET_ERROR_DETAILS(clusterID, reference);
  try {
    const response = await fetch(url, options);
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    return { status: response.status, body };
  } catch {
    return { status: 0, body: undefined };
  }
}

export function useErrorLookup() {
  const [state, setState] = useState<LookupState>({ phase: "idle" });
  const sequence = useRef(0);

  const lookup = useCallback(async (reference: string) => {
    const id = ++sequence.current;
    setState({ phase: "loading", reference });
    const clusters = await requestOrg<{ clusters?: { clusterID: string }[] }>(GET_MY_CLUSTERS());
    let best: LookupOutcome = clusters.ok ? { kind: "notFound" } : { kind: "unavailable" };
    if (clusters.ok) {
      for (const cluster of clusters.data?.clusters ?? []) {
        const result = await attempt(cluster.clusterID, reference);
        if (id !== sequence.current) return;
        best = betterOutcome(best, interpretAttempt(result, reference));
        if (best.kind === "found") break;
      }
    }
    if (id !== sequence.current) return;
    setState({ phase: "done", reference, outcome: best });
  }, []);

  const reset = useCallback(() => {
    sequence.current++;
    setState({ phase: "idle" });
  }, []);

  return { state, lookup, reset };
}
