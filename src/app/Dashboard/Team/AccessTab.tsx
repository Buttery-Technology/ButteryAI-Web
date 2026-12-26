import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useOrgGrants, useOrgMembers, useOrgRoles, useResourceGrants } from "@hooks";
import {
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  isResourceType,
  permissionLabel,
  type ResourceType,
} from "../../../lib/teamAccess";
import type { OrgGrant, ResourceGrant } from "../../../types/org";
import AddAccessPanel from "./AddAccessPanel";
import ConfirmButton from "./ConfirmButton";
import { formatDate } from "./format";
import type { Notice, TeamContext } from "./types";
import styles from "./Team.module.scss";

interface Props {
  ctx: TeamContext;
  roles: ReturnType<typeof useOrgRoles>;
}

const typeLabel = (type: string) => (isResourceType(type) ? RESOURCE_TYPE_LABELS[type].singular : type);

const GuideLink = () => (
  <Link to="/guides/custom-permissions-for-specific-resources/">How access works</Link>
);

const OwnAccess = ({ ctx }: { ctx: TeamContext }) => {
  const { grants, isLoading, error, unsupported } = useOrgGrants(ctx.orgID, { userID: ctx.userID });
  return (
    <section aria-labelledby="access-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="access-heading">Your resource access</h3>
          <p className={styles.intro}>
            Access given to you on specific nodes, skills, knowledge and workflows, on top of your role. <GuideLink />
          </p>
        </div>
      </div>
      {error && <p className={styles.error}>{error}</p>}
      {isLoading ? (
        <p className={styles.emptyState}>Loading access</p>
      ) : unsupported || grants.length === 0 ? (
        <p className={styles.emptyState}>You don't have any resource-specific access.</p>
      ) : (
        <ul className={styles.rows}>
          {grants.map((grant) => (
            <GrantRow key={grant.id} grant={grant} showMember={false} />
          ))}
        </ul>
      )}
    </section>
  );
};

const GrantRow = ({
  grant,
  showMember,
  onRevoke,
}: {
  grant: OrgGrant | ResourceGrant;
  showMember: boolean;
  onRevoke?: () => void | Promise<void>;
}) => {
  const detailed = grant as OrgGrant;
  const resource = detailed.resourceName || grant.resourceID;
  const who = detailed.userName || detailed.userEmail || grant.userName || grant.userID;
  const by = detailed.grantedByName;
  return (
    <li className={styles.row}>
      <div className={styles.rowMain}>
        <p className={styles.rowTitle}>{resource}</p>
        <p className={styles.rowSub}>
          {typeLabel(grant.resourceType)}
          {showMember && ` \u00b7 ${who}`}
        </p>
        <div className={styles.chipRow}>
          <span className={`${styles.badge} ${styles.badgeRole}`}>{permissionLabel(grant.permission)}</span>
          {(by || formatDate(grant.grantedAt)) && (
            <span className={styles.rowMeta}>
              {by ? `Granted by ${by}` : "Granted"}
              {formatDate(grant.grantedAt) && ` on ${formatDate(grant.grantedAt)}`}
            </span>
          )}
        </div>
      </div>
      {onRevoke && (
        <div className={styles.rowActions}>
          <ConfirmButton label="Revoke" confirmLabel="Confirm revoke" onConfirm={onRevoke} />
        </div>
      )}
    </li>
  );
};

const PerResourceAccess = ({ ctx, roles }: Props) => {
  const { members } = useOrgMembers(ctx.orgID);
  const [type, setType] = useState<ResourceType>("node");
  const [resourceID, setResourceID] = useState("");
  const [target, setTarget] = useState<{ type: ResourceType; id: string } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const { grants, isLoading, error, createGrant, revokeGrant } = useResourceGrants(ctx.orgID, target?.type, target?.id);

  const lookup = (e: FormEvent) => {
    e.preventDefault();
    if (resourceID.trim()) {
      setNotice(null);
      setTarget({ type, id: resourceID.trim() });
    }
  };

  return (
    <>
      <p className={styles.hint}>
        Listing everyone's access needs a newer server. Look up one resource at a time for now.
      </p>
      <form className={styles.panel} onSubmit={lookup}>
        <div className={styles.formRow}>
          <div className={styles.formField}>
            <label htmlFor="team-lookup-type">Resource type</label>
            <select id="team-lookup-type" value={type} onChange={(e) => setType(e.target.value as ResourceType)}>
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t].singular}</option>
              ))}
            </select>
          </div>
          <div className={styles.formField}>
            <label htmlFor="team-lookup-id">Resource ID</label>
            <input id="team-lookup-id" value={resourceID} onChange={(e) => setResourceID(e.target.value)} placeholder="Paste the resource ID" />
          </div>
        </div>
        <button type="submit" className={styles.primaryButton} disabled={!resourceID.trim()}>
          Show access
        </button>
      </form>
      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}
      {target && (
        <>
          {error && <p className={styles.error}>{error}</p>}
          {isLoading ? (
            <p className={styles.emptyState}>Loading access</p>
          ) : grants.length === 0 ? (
            <p className={styles.emptyState}>Nobody has extra access to this resource.</p>
          ) : (
            <ul className={styles.rows}>
              {grants.map((grant) => (
                <GrantRow
                  key={grant.id}
                  grant={grant}
                  showMember
                  onRevoke={async () => {
                    const result = await revokeGrant(target.type, target.id, grant.id);
                    setNotice(result.ok ? { tone: "ok", text: "Access revoked." } : { tone: "error", text: result.message });
                  }}
                />
              ))}
            </ul>
          )}
          <AddAccessPanel
            key={`${target.type}:${target.id}`}
            ctx={ctx}
            members={members}
            customRoles={roles.roles}
            fixedTarget={target}
            onCreate={createGrant}
            onCreated={(text) => setNotice({ tone: "ok", text })}
          />
        </>
      )}
    </>
  );
};

const OrgAccess = ({ ctx, roles }: Props) => {
  const { members } = useOrgMembers(ctx.orgID);
  const [filterUser, setFilterUser] = useState("");
  const [filterType, setFilterType] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const { grants, total, truncated, isLoading, unsupported, error, refetch } = useOrgGrants(ctx.orgID, {
    userID: filterUser || undefined,
    resourceType: filterType || undefined,
  });
  const { createGrant, revokeGrant } = useResourceGrants(ctx.orgID);

  const create = async (type: string, resourceID: string, userID: string, permission: string) => {
    const result = await createGrant(type, resourceID, userID, permission);
    if (result.ok) await refetch();
    return result;
  };

  const revoke = async (grant: OrgGrant) => {
    const result = await revokeGrant(grant.resourceType, grant.resourceID, grant.id);
    if (result.ok) await refetch();
    setNotice(result.ok ? { tone: "ok", text: "Access revoked." } : { tone: "error", text: result.message });
  };

  return (
    <section aria-labelledby="access-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="access-heading">Resource access</h3>
          <p className={styles.intro}>
            Give someone access to one node, skill, knowledge source or workflow without changing their role. <GuideLink />
          </p>
        </div>
        {!unsupported && !adding && (
          <button type="button" className={styles.primaryButton} onClick={() => { setNotice(null); setAdding(true); }}>
            Add access
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}

      {unsupported ? (
        <PerResourceAccess ctx={ctx} roles={roles} />
      ) : (
        <>
          {adding && (
            <AddAccessPanel
              ctx={ctx}
              members={members}
              customRoles={roles.roles}
              onCreate={create}
              onCreated={(text) => {
                setNotice({ tone: "ok", text });
                setAdding(false);
              }}
              onCancel={() => setAdding(false)}
            />
          )}
          <div className={styles.filters}>
            <select aria-label="Filter by member" value={filterUser} onChange={(e) => setFilterUser(e.target.value)}>
              <option value="">All members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name || m.email}</option>
              ))}
            </select>
            <select aria-label="Filter by resource type" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="">All types</option>
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t].plural}</option>
              ))}
            </select>
          </div>
          {error && <p className={styles.error}>{error}</p>}
          {isLoading ? (
            <p className={styles.emptyState}>Loading access</p>
          ) : grants.length === 0 ? (
            <p className={styles.emptyState}>No one has resource-specific access yet.</p>
          ) : (
            <>
              <ul className={styles.rows}>
                {grants.map((grant) => (
                  <GrantRow key={grant.id} grant={grant} showMember onRevoke={() => revoke(grant)} />
                ))}
              </ul>
              {truncated && <p className={styles.hint}>Showing {grants.length} of {total}. Filter to see the rest.</p>}
            </>
          )}
        </>
      )}
    </section>
  );
};

const AccessTab = ({ ctx, roles }: Props) =>
  ctx.canManageMembers ? <OrgAccess ctx={ctx} roles={roles} /> : <OwnAccess ctx={ctx} />;

export default AccessTab;
