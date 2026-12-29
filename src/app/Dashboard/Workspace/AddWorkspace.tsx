import { useState } from "react";
import { useUserContext } from "@hooks";
import { CREATE_WORKSPACE, REDEEM_CLUSTER_INVITE } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import { canCreateWorkspace, createWorkspaceFailure, joinWorkspaceFailure } from "../../../lib/workspaceSetup";
import { canJoinWorkspace } from "../../../lib/workspaceManage";
import team from "../Team/Team.module.scss";
import styles from "./Workspace.module.scss";

interface Props {
  canCreate: boolean;
  onChanged: () => Promise<unknown>;
}

const AddWorkspace = ({ canCreate, onChanged }: Props) => {
  const { refreshUser, signOut } = useUserContext();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const create = async () => {
    setCreating(true);
    setCreateError(null);
    setNotice(null);
    const result = await requestOrg(CREATE_WORKSPACE(name.trim()));
    if (!result.ok) {
      const failure = createWorkspaceFailure(result);
      setCreateError(failure.message);
      setCreating(false);
      if (failure.signedOut) signOut();
      return;
    }
    await Promise.all([onChanged(), refreshUser()]);
    setName("");
    setNotice("Workspace created.");
    setCreating(false);
  };

  const join = async () => {
    setJoining(true);
    setJoinError(null);
    setNotice(null);
    const result = await requestOrg<{ clusterName?: string }>(REDEEM_CLUSTER_INVITE(code.trim()));
    if (!result.ok) {
      const failure = joinWorkspaceFailure(result);
      setJoinError(failure.message);
      setJoining(false);
      if (failure.signedOut) signOut();
      return;
    }
    await Promise.all([onChanged(), refreshUser()]);
    setCode("");
    setNotice(result.data?.clusterName ? `Joined ${result.data.clusterName}.` : "Joined the Workspace.");
    setJoining(false);
  };

  return (
    <section aria-labelledby="workspace-add-heading">
      <h3 id="workspace-add-heading" className={team.subhead}>
        Create or join a Workspace
      </h3>

      {notice && (
        <p role="status" className={team.success}>
          {notice}
        </p>
      )}

      <div className={styles.pair}>
        {canCreate && (
          <form
            className={team.panel}
            aria-label="Create Workspace"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <h4>Create a Workspace</h4>
            <div className={team.formField}>
              <label htmlFor="workspace-create-name">Name</label>
              <input
                id="workspace-create-name"
                value={name}
                placeholder="Name your Workspace..."
                maxLength={255}
                disabled={creating}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            {createError && (
              <p role="alert" className={team.error}>
                {createError}
              </p>
            )}
            <div className={team.formActions}>
              <button type="submit" className={team.primaryButton} disabled={!canCreateWorkspace(name, creating)}>
                {creating ? "Creating…" : "Create Workspace"}
              </button>
            </div>
          </form>
        )}

        <form
          className={team.panel}
          aria-label="Join Workspace"
          onSubmit={(event) => {
            event.preventDefault();
            void join();
          }}
        >
          <h4>Join with an invite code</h4>
          <div className={team.formField}>
            <label htmlFor="workspace-join-code">Invite code</label>
            <input
              id="workspace-join-code"
              value={code}
              placeholder="Enter invite code..."
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={joining}
              onChange={(event) => setCode(event.target.value)}
            />
          </div>
          {joinError && (
            <p role="alert" className={team.error}>
              {joinError}
            </p>
          )}
          <div className={team.formActions}>
            <button type="submit" className={team.primaryButton} disabled={!canJoinWorkspace(code, joining)}>
              {joining ? "Joining…" : "Join Workspace"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default AddWorkspace;
