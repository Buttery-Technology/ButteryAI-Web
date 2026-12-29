import { useEffect, useState } from "react";
import { GET_ORG_PERMISSIONS_ME } from "../api";
import { requestOrg } from "../lib/orgRequest";
import { ownsTeamOrg } from "../lib/teamBilling";
import type { OrgPermissionsMe, OrganizationSummary } from "../types/org";

export function useOwnedOrgs(orgs: OrganizationSummary[], enabled: boolean) {
  const [state, setState] = useState<{ source: OrganizationSummary[]; owned: OrganizationSummary[] } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void Promise.all(
      orgs.map(async (org) => {
        const result = await requestOrg<OrgPermissionsMe>(GET_ORG_PERMISSIONS_ME(org.id));
        return result.ok && ownsTeamOrg(result.data) ? org : null;
      }),
    ).then((list) => {
      if (!cancelled) setState({ source: orgs, owned: list.filter((org): org is OrganizationSummary => org !== null) });
    });
    return () => {
      cancelled = true;
    };
  }, [orgs, enabled]);

  const settled = state?.source === orgs;
  return { owned: settled ? state.owned : [], isLoading: enabled && !settled };
}
