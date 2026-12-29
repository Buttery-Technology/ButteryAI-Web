import { useState } from "react";
import { useUserContext } from "@hooks";
import { DELETE_WORKSPACE, UPDATE_WORKSPACE } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import { canRenameTo, DELETE_WORKSPACE_NOTE, modeLabel, nodeSummary, READ_ONLY_NOTE, type WorkspaceCaps } from "../../../lib/workspaceManage";
import type { Workspace } from "../../../types/workspace";
import ConfirmButton from "../Team/ConfirmButton";
import type { Notice } from "../Team/types";
import team from "../Team/Team.module.scss";
import styles from "./Workspace.module.scss";

interface Props {
  workspace: Workspace;
  caps: WorkspaceCaps;
  onChanged: () => Promise<void>;
  onDeleted?: () => void;
}

const WorkspaceDetails = ({ workspace, caps, onChanged, onDeleted }: Props) => {
  const { refreshUser } = useUserContext();
  const [name, setName] = useState(workspace.name);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const mode = modeLabel(workspace.deploymentMode);

  const rename = async () => {
    setBusy(true);
    setNotice(null);
    const result = await requestOrg(UPDATE_WORKSPACE(workspace.clusterID, { name: name.trim() }));
    if (result.ok) {
      await onChanged();
      setNotice({ tone: "ok", text: "Name saved." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
    setBusy(false);
  };

  const remove = async () => {
    setDeleting(true);
    setNotice(null);
    const result = await requestOrg(DELETE_WORKSPACE(workspace.clusterID));
    if (result.ok) {
      onDeleted?.();
      await Promise.all([onChanged(), refreshUser()]);
    } else {
      setNotice({ tone: "error", text: result.message });
    }
    setDeleting(false);
  };

  return (
    <section aria-labelledby="workspace-details-heading">
      <div className={team.sectionHead}>
        <div>
          <h3 id="workspace-details-heading">{workspace.name}</h3>
          <div className={team.chipRow}>
            <span className={team.chip}>{nodeSummary(workspace)}</span>
            {mode && <span className={team.chip}>{mode}</span>}
          </div>
        </div>
      </div>

      {caps.readOnly && <p className={team.hint}>{READ_ONLY_NOTE}</p>}

      {notice && (
        <p role={notice.tone === "ok" ? "status" : "alert"} className={notice.tone === "ok" ? team.success : team.error}>
          {notice.text}
        </p>
      )}

      {caps.canRename && (
        <form
          className={team.panel}
          aria-label="Rename Workspace"
          onSubmit={(event) => {
            event.preventDefault();
            void rename();
          }}
        >
          <div className={styles.nameForm}>
            <div className={team.formField}>
              <label htmlFor="workspace-name">Name</label>
              <input id="workspace-name" value={name} maxLength={255} disabled={busy} onChange={(event) => setName(event.target.value)} />
            </div>
            <button type="submit" className={team.primaryButton} disabled={busy || !canRenameTo(workspace.name, name)}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}

      {caps.canDelete && (
        <div className={`${team.panel} ${styles.dangerZone}`}>
          <p className={team.hint}>{DELETE_WORKSPACE_NOTE}</p>
          <ConfirmButton
            label={deleting ? "Deleting…" : "Delete Workspace"}
            confirmLabel="Delete"
            ariaLabel={`Delete ${workspace.name}`}
            disabled={deleting}
            onConfirm={remove}
          />
        </div>
      )}
    </section>
  );
};

export default WorkspaceDetails;
