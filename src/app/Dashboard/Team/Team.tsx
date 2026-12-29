import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useOrgAccess, useOrgInvitations, useOrgRoles, useOrganizations, useUserContext } from "@hooks";
import { NO_TEAM_BODY, NO_TEAM_TITLE } from "../../../lib/orgManage";
import AccessTab from "./AccessTab";
import CreateOrganizationForm from "./CreateOrganizationForm";
import InvitationsTab from "./InvitationsTab";
import MembersTab from "./MembersTab";
import OrganizationsTab from "./OrganizationsTab";
import RolesTab from "./RolesTab";
import TeamInvitationsSection from "./TeamInvitationsSection";
import type { TeamContext, TeamTabID } from "./types";
import styles from "./Team.module.scss";

const TAB_LABELS: Record<TeamTabID, string> = {
  members: "Members",
  roles: "Roles",
  access: "Resource Access",
  invitations: "Invitations",
  organizations: "Organizations",
};

const Team = () => {
  const { user } = useUserContext();
  const { orgs, isLoading: orgsLoading, error: orgsError, refetch: refetchOrgs } = useOrganizations();
  const [params, setParams] = useSearchParams();

  const orgID = orgs.find((org) => org.id === params.get("org"))?.id ?? orgs[0]?.id;
  const access = useOrgAccess(orgID);
  const roles = useOrgRoles(orgID, access.customRolesEnabled);
  const invites = useOrgInvitations(orgID, access.canManageMembers);

  const visibleTabs = useMemo<TeamTabID[]>(() => {
    const tabs: TeamTabID[] = ["members", "roles", "access"];
    if (access.canManageMembers && invites.available) tabs.push("invitations");
    tabs.push("organizations");
    return tabs;
  }, [access.canManageMembers, invites.available]);

  const requested = params.get("tab");
  const tab = visibleTabs.find((t) => t === requested) ?? "members";

  const update = (changes: Record<string, string>) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) next.set(key, value);
        return next;
      },
      { replace: true },
    );
  };

  const ctx: TeamContext | null =
    orgID && access.access
      ? {
          orgID,
          userID: user?.id ?? "",
          role: access.role,
          permissions: access.permissions,
          canManageMembers: access.canManageMembers,
          canManageRoles: access.canManageRoles,
          customRolesEnabled: access.customRolesEnabled,
        }
      : null;

  const currentOrg = orgs.find((org) => org.id === orgID);

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <div>
          <h2>Team</h2>
          {currentOrg && orgs.length === 1 && <p className={styles.orgName}>{currentOrg.name}</p>}
        </div>
        <div className={styles.headerActions}>
          {orgs.length > 1 && (
            <select
              className={styles.orgSelect}
              aria-label="Organization"
              value={orgID}
              onChange={(e) => update({ org: e.target.value })}
            >
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>{org.name}</option>
              ))}
            </select>
          )}
          <Link className={styles.helpLink} to="/guides/custom-permissions-for-specific-resources/">
            How access works
          </Link>
        </div>
      </div>

      {orgsError && (
        <>
          <p role="alert" className={styles.error}>
            {orgsError}
          </p>
          <div className={styles.formActions}>
            <button type="button" className={styles.smallButton} onClick={() => void refetchOrgs()}>
              Try again
            </button>
          </div>
        </>
      )}

      <TeamInvitationsSection hasTeam={orgs.length > 0} onJoined={(organizationID) => update({ org: organizationID })} />

      {orgsLoading ? (
        <p className={styles.emptyState}>Loading your teams</p>
      ) : orgsError && !orgID ? null : !orgID ? (
        <>
          <div className={styles.emptyState}>
            <h3>{NO_TEAM_TITLE}</h3>
            <p>{NO_TEAM_BODY}</p>
          </div>
          <CreateOrganizationForm idPrefix="team-empty-create-org" onCreated={(organizationID) => update({ org: organizationID, tab: "organizations" })} />
        </>
      ) : access.isLoading ? (
        <p className={styles.emptyState}>Loading team</p>
      ) : access.unsupported ? (
        <p className={styles.emptyState}>Team management isn't available on this server yet.</p>
      ) : !ctx ? (
        <p className={styles.error}>{access.error ?? "Couldn't load your access to this team."}</p>
      ) : (
        <>
          <div role="tablist" aria-label="Team sections" className={styles.tabs}>
            {visibleTabs.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`team-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="team-panel"
                className={tab === id ? styles.tabActive : styles.tab}
                onClick={() => update({ tab: id })}
              >
                {TAB_LABELS[id]}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="team-panel" aria-labelledby={`team-tab-${tab}`} key={`${orgID}:${tab}`}>
            {tab === "members" && <MembersTab ctx={ctx} roles={roles} invites={invites} />}
            {tab === "roles" && <RolesTab ctx={ctx} roles={roles} />}
            {tab === "access" && <AccessTab ctx={ctx} roles={roles} />}
            {tab === "invitations" && <InvitationsTab ctx={ctx} invites={invites} />}
            {tab === "organizations" && (
              <OrganizationsTab ctx={ctx} orgs={orgs} onSelect={(organizationID) => update({ org: organizationID })} onRoleChanged={() => void access.refetch()} />
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Team;
