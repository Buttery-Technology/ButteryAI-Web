import { FormEvent, useMemo, useState } from "react";
import { DELETE_CONVERSATION, RENAME_CONVERSATION } from "../../../../api";
import type { ConversationListState } from "../../../../hooks/useConversationList";
import { conversationDate, conversationActivity, DELETE_CONVERSATION_MESSAGE, hasMoreConversations } from "../../../../lib/chatList";
import { conversationTitle, filterConversations } from "../../../../lib/conversations";
import { requestOrg } from "../../../../lib/orgRequest";
import type { ConversationSummary } from "../../../../types/api";
import styles from "./ConversationList.module.scss";

interface Props {
  list: ConversationListState;
  activeID: string | null;
  busy: boolean;
  onOpen: (conversation: ConversationSummary) => void;
  onNew: () => void;
  onDeleted: (id: string) => void;
}

type RowAction = { id: string; kind: "rename" | "delete" };

const ConversationList = ({ list, activeID, busy, onOpen, onNew, onDeleted }: Props) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<RowAction | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const { conversations, total, loaded, error, moreError, isLoadingMore, refresh, loadMore } = list;
  const visible = useMemo(() => filterConversations(conversations, query), [conversations, query]);
  const filtering = query.trim() !== "";

  const startAction = (next: RowAction, title = "") => {
    setActionError(null);
    setTitleDraft(title);
    setAction(next);
  };

  const cancelAction = () => {
    if (working) return;
    setAction(null);
    setActionError(null);
  };

  const submitRename = async (event: FormEvent, conversation: ConversationSummary) => {
    event.preventDefault();
    const title = titleDraft.trim();
    if (!title || working) return;
    setWorking(true);
    setActionError(null);
    const result = await requestOrg(RENAME_CONVERSATION(conversation.id, title), { fallback: "Couldn't rename this conversation." });
    setWorking(false);
    if (!result.ok) {
      setActionError(result.message);
      return;
    }
    list.retitleLocally(conversation.id, title);
    setAction(null);
  };

  const confirmDelete = async (conversation: ConversationSummary) => {
    if (working) return;
    setWorking(true);
    setActionError(null);
    const result = await requestOrg(DELETE_CONVERSATION(conversation.id), { fallback: "Couldn't delete this conversation." });
    setWorking(false);
    if (!result.ok) {
      setActionError(result.message);
      return;
    }
    list.dropLocally(conversation.id);
    setAction(null);
    onDeleted(conversation.id);
  };

  return (
    <aside className={styles.root} aria-label="Conversations">
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls="conversation-list-panel"
        onClick={() => setExpanded((open) => !open)}
      >
        Conversations
      </button>
      <div id="conversation-list-panel" className={`${styles.panel} ${expanded ? styles.panelOpen : ""}`}>
        <button
          type="button"
          className={styles.newButton}
          disabled={busy}
          onClick={() => {
            onNew();
            setExpanded(false);
          }}
        >
          New Conversation
        </button>
        <input
          type="search"
          className={styles.search}
          placeholder="Search conversations…"
          aria-label="Search conversations"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!loaded && <p className={styles.note}>Loading conversations…</p>}
        {loaded && error && (
          <div className={styles.errorBlock} role="alert">
            <p>{error}</p>
            <button type="button" className={styles.linkButton} onClick={() => void refresh()}>
              Try Again
            </button>
          </div>
        )}
        {loaded && !error && conversations.length === 0 && <p className={styles.note}>No conversations yet</p>}
        {loaded && conversations.length > 0 && filtering && visible.length === 0 && (
          <div className={styles.note}>
            <p>No matches</p>
            <button type="button" className={styles.linkButton} onClick={() => setQuery("")}>
              Show All
            </button>
          </div>
        )}
        {visible.length > 0 && (
          <ul className={styles.rows}>
            {visible.map((conversation) => {
              const sealed = conversation.sealed === "unreadable";
              const title = conversationTitle(conversation);
              const isActive = conversation.id === activeID;
              const date = conversationDate(conversationActivity(conversation));
              const editing = action?.id === conversation.id ? action.kind : null;
              return (
                <li key={conversation.id} className={`${styles.row} ${isActive ? styles.active : ""}`}>
                  {editing === "rename" ? (
                    <form className={styles.editor} onSubmit={(e) => void submitRename(e, conversation)}>
                      <p className={styles.editorTitle}>Rename Conversation</p>
                      <label className={styles.editorField}>
                        <span>Title</span>
                        <input type="text" value={titleDraft} autoFocus onChange={(e) => setTitleDraft(e.target.value)} disabled={working} />
                      </label>
                      {actionError && <p className={styles.errorText} role="alert">{actionError}</p>}
                      <div className={styles.editorActions}>
                        <button type="button" className={styles.ghost} onClick={cancelAction} disabled={working}>
                          Cancel
                        </button>
                        <button type="submit" className={styles.primary} disabled={working || !titleDraft.trim()}>
                          {working ? "Renaming…" : "Rename"}
                        </button>
                      </div>
                    </form>
                  ) : editing === "delete" ? (
                    <div className={styles.editor}>
                      <p className={styles.editorTitle}>Delete Conversation</p>
                      <p className={styles.editorText}>{DELETE_CONVERSATION_MESSAGE}</p>
                      {actionError && <p className={styles.errorText} role="alert">{actionError}</p>}
                      <div className={styles.editorActions}>
                        <button type="button" className={styles.ghost} onClick={cancelAction} disabled={working}>
                          Cancel
                        </button>
                        <button type="button" className={styles.danger} onClick={() => void confirmDelete(conversation)} disabled={working}>
                          {working ? "Deleting…" : "Delete"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={styles.open}
                        disabled={busy || sealed}
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => {
                          onOpen(conversation);
                          setExpanded(false);
                        }}
                      >
                        <span className={styles.title}>{title}</span>
                        {!sealed && conversation.preview?.text && <span className={styles.preview}>{conversation.preview.text}</span>}
                        {date && <span className={styles.date}>{date}</span>}
                      </button>
                      <div className={styles.rowActions}>
                        {!sealed && (
                          <button
                            type="button"
                            className={styles.linkButton}
                            aria-label={`Rename ${title}`}
                            disabled={busy}
                            onClick={() => startAction({ id: conversation.id, kind: "rename" }, conversation.title)}
                          >
                            Rename
                          </button>
                        )}
                        <button
                          type="button"
                          className={`${styles.linkButton} ${styles.dangerText}`}
                          aria-label={`Delete ${title}`}
                          disabled={busy}
                          onClick={() => startAction({ id: conversation.id, kind: "delete" })}
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {moreError && <p className={styles.errorText} role="alert">{moreError}</p>}
        {loaded && !error && hasMoreConversations(conversations.length, total) && (
          <button type="button" className={styles.loadMore} onClick={() => void loadMore()} disabled={isLoadingMore}>
            {isLoadingMore ? "Loading…" : "Load more"}
          </button>
        )}
      </div>
    </aside>
  );
};

export default ConversationList;
