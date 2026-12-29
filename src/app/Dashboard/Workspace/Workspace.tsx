import { useUserContext } from "@hooks";
import { useWorkspaceMembers } from "../../../hooks/useWorkspaceMembers";
import type { WorkspacesState } from "../../../hooks/useWorkspaces";
import {
  canCreateWorkspaces,
  findWorkspace,
  isClusterRole,
  isOrgScoped,
  NO_WORKSPACE_BODY,
  NO_WORKSPACE_TITLE,
  WORKSPACE_UNAVAILABLE,
  workspaceCaps,
} from "../../../lib/workspaceManage";
import team from "../Team/Team.module.scss";
import AddWorkspace from "./AddWorkspace";
import WorkspaceDetails from "./WorkspaceDetails";
import WorkspaceInvites from "./WorkspaceInvites";
import WorkspaceMembers from "./WorkspaceMembers";

interface Props {
  clusterID?: string;
  list: WorkspacesState;
}

const Workspace = ({ clusterID, list }: Props) => {
  const { user } = useUserContext();
  const { workspaces, isLoading, error, loaded, refetch } = list;
  const workspace = loaded ? findWorkspace(workspaces, clusterID, user?.clusterID) : null;
  const members = useWorkspaceMembers(workspace?.clusterID);

  const userID = user?.id ?? "";
  const orgPermissions = user?.orgPermissions ?? [];
  const self = members.members.find((member) => member.userID.toLowerCase() === userID.toLowerCase());
  const memberRole = self && isClusterRole(self.role) ? self.role : null;
  const caps = workspace
    ? workspaceCaps({
        permissions: workspace.permissions,
        memberRole,
        orgScoped: isOrgScoped(workspace, user?.primaryOrganizationID, orgPermissions),
        orgPermissions,
      })
    : null;
  const canCreate = canCreateWorkspaces(orgPermissions);

  const reload = async () => {
    await refetch();
  };

  return (
    <section className={team.root}>
      <header className={team.header}>
        <h2>Workspace</h2>
      </header>

      {isLoading && (
        <p role="status" className={team.hint}>
          Loading Workspace…
        </p>
      )}

      {error && (
        <>
          <p role="alert" className={team.error}>
            {error}
          </p>
          <div className={team.formActions}>
            <button type="button" className={team.smallButton} onClick={() => void reload()}>
              Try again
            </button>
          </div>
        </>
      )}

      {loaded && !workspace && (
        <div className={team.emptyState}>
          <h3>{clusterID && workspaces.length > 0 ? "Workspace Unavailable" : NO_WORKSPACE_TITLE}</h3>
          <p>{clusterID && workspaces.length > 0 ? WORKSPACE_UNAVAILABLE : NO_WORKSPACE_BODY}</p>
        </div>
      )}

      {workspace && caps && (
        <>
          <WorkspaceDetails key={`details-${workspace.clusterID}`} workspace={workspace} caps={caps} onChanged={reload} onDeleted={list.clearSelection} />
          <WorkspaceMembers
            clusterID={workspace.clusterID}
            userID={userID}
            members={members.members}
            isLoading={members.isLoading}
            error={members.error}
            forbidden={members.forbidden}
            canManage={caps.canManageMembers}
            onChanged={members.refetch}
          />
          {caps.canManageMembers && <WorkspaceInvites key={`invites-${workspace.clusterID}`} clusterID={workspace.clusterID} />}
        </>
      )}

      {loaded && <AddWorkspace canCreate={canCreate} onChanged={reload} />}
    </section>
  );
};

export default Workspace;
