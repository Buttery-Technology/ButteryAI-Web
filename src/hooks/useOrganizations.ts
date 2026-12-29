import { useCallback, useEffect, useState } from "react";
import { LIST_ORGANIZATIONS } from "../api";
import { createBroadcaster } from "../lib/broadcaster";
import { requestOrg } from "../lib/orgRequest";
import type { OrganizationListResponse, OrganizationSummary } from "../types/org";
import useUserContext from "./useUserContext";

interface OrganizationsState {
  orgs: OrganizationSummary[];
  error: string | null;
}

const broadcaster = createBroadcaster<OrganizationsState>();

let cache: { userID: string | undefined; promise: Promise<OrganizationsState> } | null = null;

function loadOrganizations(userID: string | undefined, force: boolean): Promise<OrganizationsState> {
  if (!force && cache && cache.userID === userID) return cache.promise;
  const promise: Promise<OrganizationsState> = requestOrg<OrganizationListResponse>(LIST_ORGANIZATIONS()).then((result) => {
    if (!result.ok) {
      if (cache?.promise === promise) cache = null;
      return { orgs: [], error: result.message };
    }
    const orgs = (result.data?.organizations ?? []).filter((org) => org.isPersonal === false);
    return { orgs, error: null };
  });
  cache = { userID, promise };
  return promise;
}

export function useOrganizations() {
  const { user } = useUserContext();
  const userID = user?.id;
  const [state, setState] = useState<OrganizationsState & { loaded: boolean }>({ orgs: [], error: null, loaded: false });

  useEffect(() => broadcaster.subscribe((next) => setState({ ...next, loaded: true })), []);

  useEffect(() => {
    let cancelled = false;
    void loadOrganizations(userID, false).then((next) => {
      if (!cancelled) setState({ ...next, loaded: true });
    });
    return () => {
      cancelled = true;
    };
  }, [userID]);

  const refetch = useCallback(async () => {
    const next = await loadOrganizations(userID, true);
    broadcaster.publish(next);
    return next;
  }, [userID]);

  return { orgs: state.orgs, isLoading: !state.loaded, error: state.error, refetch };
}
