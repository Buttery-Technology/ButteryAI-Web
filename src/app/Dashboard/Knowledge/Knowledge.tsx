import { useEffect, useState } from "react";
import { useUserContext } from "@hooks";
import { UpgradeNote } from "@common";
import { DELETE_KNOWLEDGE, CREATE_KNOWLEDGE, GET_KNOWLEDGE_ITEM, UPDATE_KNOWLEDGE } from "../../../api";
import { useKnowledgeList } from "../../../hooks/useKnowledgeList";
import { usePlanGate } from "../../../hooks/usePlanGate";
import { orgCan } from "../../../lib/dashboardAccess";
import { KNOWLEDGE_ACCESS_OPTIONS, draftFromItem, noteCreateBody, noteUpdateBody, type NoteDraft } from "../../../lib/knowledge";
import { requestOrg } from "../../../lib/orgRequest";
import { hasMore } from "../../../lib/pagedList";
import type { KnowledgeItem } from "../../../types/knowledge";
import ConfirmButton from "../Team/ConfirmButton";
import { formatDate } from "../Team/format";
import type { Notice } from "../Team/types";
import styles from "../Team/Team.module.scss";
import local from "./Knowledge.module.scss";
import NoteForm from "./NoteForm";

const EMPTY_DRAFT: NoteDraft = { name: "", body: "", access: "internal", categories: "", tags: "", domain: "" };

interface EditState {
  original: KnowledgeItem;
  draft: NoteDraft;
  isNote: boolean;
}

const accessLabel = (id: string) => KNOWLEDGE_ACCESS_OPTIONS.find((option) => option.id === id)?.label ?? id;

const Knowledge = (_props: { clusterID?: string }) => {
  const { user } = useUserContext();
  const permissions = user?.orgPermissions;
  const canCreate = orgCan(permissions, "knowledge.create");
  const canEdit = orgCan(permissions, "knowledge.edit");
  const canDelete = orgCan(permissions, "knowledge.delete");
  const planAccess = usePlanGate("knowledge.create");
  const showAdd = canCreate && planAccess === "allowed";

  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<EditState | null>(null);
  const [loadingEditID, setLoadingEditID] = useState<string | null>(null);
  const [deletingID, setDeletingID] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const list = useKnowledgeList(search);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchText.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const startEdit = async (item: KnowledgeItem) => {
    setNotice(null);
    setAdding(false);
    setLoadingEditID(item.id);
    const result = await requestOrg<KnowledgeItem>(GET_KNOWLEDGE_ITEM(item.id), { fallback: "Couldn't load this document." });
    setLoadingEditID(null);
    if (!result.ok || !result.data) {
      setNotice({ tone: "error", text: result.ok ? "Couldn't load this document." : result.message });
      return;
    }
    const detail = result.data;
    const isNote = !detail.sourceFilename && !detail.hasUnderlyingData;
    const base = draftFromItem(detail);
    const draft = isNote ? base : { ...base, body: detail.description };
    setEditing({ original: { ...detail, description: draft.body }, draft, isNote });
  };

  const saveEdit = async (draft: NoteDraft): Promise<string | null> => {
    if (!editing) return null;
    const changes = noteUpdateBody(editing.original, draft);
    if (Object.keys(changes).length === 0) {
      setEditing(null);
      return null;
    }
    const result = await requestOrg(UPDATE_KNOWLEDGE(editing.original.id, changes), { fallback: "Couldn't save your changes." });
    if (!result.ok) return result.message;
    const current = list.items.find((item) => item.id === editing.original.id);
    if (current) list.patchItem({ ...current, ...changes });
    setEditing(null);
    setNotice({ tone: "ok", text: "Changes saved." });
    void list.refresh();
    return null;
  };

  const addNote = async (draft: NoteDraft): Promise<string | null> => {
    const result = await requestOrg(CREATE_KNOWLEDGE(noteCreateBody(draft)), { fallback: "Couldn't save this note." });
    if (!result.ok) return result.message;
    setAdding(false);
    setNotice({ tone: "ok", text: "Note added." });
    void list.refresh();
    return null;
  };

  const remove = async (item: KnowledgeItem) => {
    setNotice(null);
    setDeletingID(item.id);
    const result = await requestOrg(DELETE_KNOWLEDGE(item.id), { fallback: "Couldn't delete this document." });
    setDeletingID(null);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      return;
    }
    list.dropItem(item.id);
    setNotice({ tone: "ok", text: "Document deleted." });
  };

  const openAdd = () => {
    setNotice(null);
    setEditing(null);
    setAdding(true);
  };

  const isEmpty = !list.isLoading && !list.error && list.items.length === 0;

  return (
    <section className={styles.root} aria-labelledby="knowledge-heading">
      <header className={styles.header}>
        <h2 id="knowledge-heading">Knowledge</h2>
        {showAdd && (
          <div className={styles.headerActions}>
            <button type="button" className={styles.primaryButton} disabled={adding} onClick={openAdd}>
              Add Knowledge
            </button>
          </div>
        )}
      </header>

      {canCreate && planAccess === "upgrade" && (
        <UpgradeNote>
          Adding knowledge on the web is part of Pro and up. On Free, add it in the Mac app, where it’s stored on your Mac.
        </UpgradeNote>
      )}

      {notice && (
        <p className={notice.tone === "ok" ? styles.success : styles.error} role={notice.tone === "ok" ? "status" : "alert"}>
          {notice.text}
        </p>
      )}

      {adding && (
        <NoteForm
          heading="Add note"
          subtitle="Save a note to your cluster's knowledge base."
          initial={EMPTY_DRAFT}
          submitLabel="Add"
          busyLabel="Adding…"
          onSubmit={addNote}
          onCancel={() => setAdding(false)}
        />
      )}

      <input
        type="search"
        className={`${styles.search} ${local.searchField}`}
        placeholder="Search knowledge"
        aria-label="Search knowledge"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
      />

      {list.isLoading ? (
        <p className={styles.emptyState}>Loading knowledge…</p>
      ) : list.error ? (
        <>
          <p className={styles.error} role="alert">{list.error}</p>
          <button type="button" className={styles.ghostButton} onClick={() => void list.refresh()}>Try Again</button>
        </>
      ) : isEmpty && search ? (
        <p className={styles.emptyState}>No knowledge matches “{search}”.</p>
      ) : isEmpty ? (
        <div className={styles.emptyState}>
          <p><strong>No knowledge yet</strong></p>
          {showAdd && <p>Ingest a file or add notes so this cluster has something to work with.</p>}
          {showAdd && !adding && (
            <div className={local.emptyAction}>
              <button type="button" className={styles.primaryButton} onClick={openAdd}>Add Knowledge</button>
            </div>
          )}
        </div>
      ) : (
        <ul className={styles.rows}>
          {list.items.map((item) => {
            if (editing && editing.original.id === item.id) {
              return (
                <li key={item.id} className={`${styles.row} ${local.editRow}`}>
                  <NoteForm
                    heading={editing.isNote ? "Edit Note" : "Edit Details"}
                    initial={editing.draft}
                    submitLabel="Save"
                    busyLabel="Saving…"
                    onSubmit={saveEdit}
                    onCancel={() => setEditing(null)}
                  />
                </li>
              );
            }
            const updated = formatDate(item.updatedAt ?? item.createdAt);
            const chips = [...item.categories, ...item.tags];
            return (
              <li key={item.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <div className={local.titleLine}>
                    <span className={styles.rowTitle}>{item.name}</span>
                    <span className={`${styles.badge} ${styles.badgeRole}`}>{accessLabel(item.access)}</span>
                    {item.isCompanyKnowledge && <span className={`${styles.badge} ${styles.badgeOwner}`}>Company</span>}
                    {item.reviewState === "pendingCompany" && <span className={`${styles.badge} ${styles.badgeCustom}`}>Waiting for review</span>}
                  </div>
                  {item.description && <p className={`${styles.rowSub} ${local.description}`}>{item.description}</p>}
                  {chips.length > 0 && (
                    <div className={styles.chipRow}>
                      {chips.map((chip, index) => (
                        <span key={`${chip}-${index}`} className={styles.chip}>{chip}</span>
                      ))}
                    </div>
                  )}
                  {updated && <p className={styles.rowSub}>Updated {updated}</p>}
                </div>
                <div className={styles.rowActions}>
                  {deletingID === item.id ? (
                    <span className={styles.rowMeta}>Deleting…</span>
                  ) : (
                    <>
                      {canEdit && (
                        <button
                          type="button"
                          className={styles.smallButton}
                          disabled={loadingEditID !== null || deletingID !== null}
                          aria-label={`Edit details for ${item.name}`}
                          onClick={() => void startEdit(item)}
                        >
                          {loadingEditID === item.id ? "Loading…" : "Edit Details"}
                        </button>
                      )}
                      {canDelete && (
                        <ConfirmButton
                          label="Delete"
                          confirmLabel="Delete document?"
                          ariaLabel={`Delete ${item.name}`}
                          disabled={loadingEditID !== null || deletingID !== null}
                          onConfirm={() => remove(item)}
                        />
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!list.isLoading && !list.error && hasMore(list.items.length, list.total) && (
        <div className={local.loadMore}>
          {list.moreError && <p className={styles.errorInline} role="alert">{list.moreError}</p>}
          <button type="button" className={styles.ghostButton} disabled={list.isLoadingMore} onClick={() => void list.loadMore()}>
            {list.isLoadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </section>
  );
};

export default Knowledge;
