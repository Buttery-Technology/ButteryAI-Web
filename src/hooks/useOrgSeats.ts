import { GET_ORG_SEATS } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { OrgSeats } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

export function useOrgSeats(orgID: string | undefined, enabled: boolean) {
  const { result, refetch } = useOrgQuery<OrgSeats>(orgID && enabled ? orgID : null, () =>
    requestOrg<OrgSeats>(GET_ORG_SEATS(orgID ?? "")),
  );
  return { seats: result?.ok ? result.data : null, refetch };
}
