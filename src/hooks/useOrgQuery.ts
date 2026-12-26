import { useCallback, useEffect, useRef, useState } from "react";
import type { OrgResult } from "../lib/orgRequest";

export function useOrgQuery<T>(key: string | null, request: () => Promise<OrgResult<T>>) {
  const requestRef = useRef(request);
  const sequence = useRef(0);
  const [state, setState] = useState<{ key: string | null; result: OrgResult<T> | null }>({ key: null, result: null });

  useEffect(() => {
    requestRef.current = request;
  });

  const refetch = useCallback(async () => {
    if (key === null) return null;
    const id = ++sequence.current;
    const result = await requestRef.current();
    if (id !== sequence.current) return null;
    setState({ key, result });
    return result;
  }, [key]);

  useEffect(() => {
    void refetch();
    return () => {
      sequence.current++;
    };
  }, [refetch]);

  const settled = key !== null && state.key === key;
  return {
    result: settled ? state.result : null,
    isLoading: key !== null && !settled,
    refetch,
  };
}
