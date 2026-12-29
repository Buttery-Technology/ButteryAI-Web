import { useCallback, useEffect, useState } from "react";
import { GET_MY_CLUSTERS } from "../api";
import { requestOrg } from "../lib/orgRequest";
import { pickWorkspace, sameWorkspaceID, WORKSPACE_STORAGE_PREFIX } from "../lib/workspaceSelection";
import type { Workspace, WorkspaceListResponse } from "../types/workspace";

function readStored(userID?: string): string | null {
  if (!userID) return null;
  try {
    return localStorage.getItem(WORKSPACE_STORAGE_PREFIX + userID);
  } catch {
    return null;
  }
}

function writeStored(userID: string | undefined, clusterID: string | null) {
  if (!userID) return;
  try {
    if (clusterID) localStorage.setItem(WORKSPACE_STORAGE_PREFIX + userID, clusterID);
    else localStorage.removeItem(WORKSPACE_STORAGE_PREFIX + userID);
  } catch {
    return;
  }
}

export interface WorkspacesState {
  workspaces: Workspace[];
  selected?: Workspace;
  selectedID?: string;
  isDefault: boolean;
  unavailable: boolean;
  isLoading: boolean;
  loaded: boolean;
  error: string | null;
  select: (clusterID: string) => void;
  clearSelection: () => void;
  dismissUnavailable: () => void;
  refetch: () => Promise<void>;
}

export function useWorkspaces(userID: string | undefined, defaultID: string | undefined): WorkspacesState {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [storedID, setStoredID] = useState<string | null>(() => readStored(userID));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lostNotice, setLostNotice] = useState(false);
  const [noticeDismissed, setNoticeDismissed] = useState(false);

  const fetchWorkspaces = useCallback(async () => {
    const result = await requestOrg<WorkspaceListResponse>(GET_MY_CLUSTERS());
    if (result.ok) {
      setWorkspaces(result.data?.clusters ?? []);
      setError(null);
    } else {
      setError(result.message);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  useEffect(() => {
    setStoredID(readStored(userID));
  }, [userID]);

  const ready = !isLoading && !error;
  const picked = ready ? pickWorkspace(workspaces, storedID, defaultID) : { selectedID: defaultID, lost: false };

  useEffect(() => {
    if (!picked.lost) return;
    writeStored(userID, null);
    setStoredID(null);
    setLostNotice(true);
    setNoticeDismissed(false);
  }, [picked.lost, userID]);

  const select = useCallback(
    (clusterID: string) => {
      const value = sameWorkspaceID(clusterID, defaultID) ? null : clusterID;
      writeStored(userID, value);
      setStoredID(value);
      setLostNotice(false);
    },
    [userID, defaultID],
  );

  const selectedID = picked.selectedID;
  const selected = workspaces.find((workspace) => sameWorkspaceID(workspace.clusterID, selectedID));
  const isDefault = !selectedID || !selected || sameWorkspaceID(selectedID, defaultID);
  const storedTeamUnreachable = !!error && !!storedID && !sameWorkspaceID(storedID, defaultID);
  const unavailable = !noticeDismissed && (lostNotice || storedTeamUnreachable);

  return {
    workspaces,
    selected,
    selectedID,
    isDefault,
    unavailable,
    isLoading,
    loaded: ready,
    error,
    select,
    clearSelection: () => {
      writeStored(userID, null);
      setStoredID(null);
      setLostNotice(false);
    },
    dismissUnavailable: () => setNoticeDismissed(true),
    refetch: fetchWorkspaces,
  };
}
