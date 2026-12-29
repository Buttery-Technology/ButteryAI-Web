import { GET_KNOWLEDGE } from "../api";
import { parseKnowledgeTotal } from "../lib/intelligence";
import { requestOrg } from "../lib/orgRequest";
import { useOrgQuery } from "./useOrgQuery";
import useUserContext from "./useUserContext";

export function useKnowledgeTotal() {
  const { user } = useUserContext();
  const { result, isLoading } = useOrgQuery<unknown>(user?.id ?? null, () => requestOrg<unknown>(GET_KNOWLEDGE()));
  const total = result?.ok ? parseKnowledgeTotal(result.data) : null;
  const error = result && !result.ok ? result.message : result?.ok && total === null ? "The server sent an unexpected response." : null;
  return { total, error, isLoading };
}
