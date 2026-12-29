import { useEffect, useRef, useState } from "react";
import { BUTTERY_API_URL } from "../../../api";
import { useKnowledgeList } from "../../../hooks/useKnowledgeList";
import {
  isAlreadyLinked,
  linkFailureHeading,
  linkFailureLine,
  nodeKnowledgePath,
  saveButtonLabel,
  summarizeLinks,
  type LinkFailure,
  type LinkOutcome,
} from "../../../lib/nodeLinks";
import { requestOrg } from "../../../lib/orgRequest";
import type { KnowledgeItem } from "../../../types/knowledge";
import styles from "./KnowledgeLinkStep.module.scss";

interface Props {
  nodeID: string;
  nodeName: string;
  onDone: () => void;
}

const SEARCH_THRESHOLD = 5;

const KnowledgeLinkStep = ({ nodeID, nodeName, onDone }: Props) => {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const list = useKnowledgeList(query);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [linked, setLinked] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<LinkFailure[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [libraryTotal, setLibraryTotal] = useState<number | null>(null);
  const names = useRef(new Map<string, string>());

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    for (const item of list.items) names.current.set(item.id, item.name);
    if (!list.isLoading && !list.error && query === "" && libraryTotal === null) setLibraryTotal(list.total);
  }, [list.items, list.isLoading, list.error, list.total, query, libraryTotal]);

  useEffect(() => {
    if (libraryTotal === 0) onDone();
  }, [libraryTotal, onDone]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    if (isSaving) return;
    if (selected.size === 0) {
      onDone();
      return;
    }
    setIsSaving(true);
    const outcomes: LinkOutcome[] = [];
    for (const id of selected) {
      const name = names.current.get(id) ?? "Knowledge item";
      const result = await requestOrg({
        url: BUTTERY_API_URL + nodeKnowledgePath(nodeID, id),
        options: { method: "PUT", credentials: "include" },
      }, { fallback: "Couldn\u2019t link this item." });
      if (result.ok || isAlreadyLinked(result.status, result.message)) outcomes.push({ id, name, ok: true });
      else outcomes.push({ id, name, ok: false, message: result.message });
    }
    setIsSaving(false);
    const summary = summarizeLinks(outcomes);
    setLinked((prev) => new Set([...prev, ...summary.linked]));
    setSelected(new Set(summary.failed.map((f) => f.id)));
    setFailed(summary.failed);
    if (summary.failed.length === 0) onDone();
  };

  const renderRow = (item: KnowledgeItem) => {
    const isLinked = linked.has(item.id);
    const checkboxID = `link-knowledge-${item.id}`;
    return (
      <li key={item.id} className={styles.row}>
        <input
          id={checkboxID}
          type="checkbox"
          checked={isLinked || selected.has(item.id)}
          disabled={isLinked || isSaving}
          onChange={() => toggle(item.id)}
        />
        <label htmlFor={checkboxID} className={styles.rowText}>
          <span className={styles.rowName}>{item.name}</span>
          {item.description && <span className={styles.rowDescription}>{item.description}</span>}
        </label>
        {isLinked && <span className={styles.linkedTag}>Linked</span>}
      </li>
    );
  };

  const showSearch = (libraryTotal ?? list.total) > SEARCH_THRESHOLD || query !== "";

  return (
    <div className={styles.root}>
      <p className={styles.subtitle}>
        A setup may be finished at any point after the node exists. Successful links survive a retry.
      </p>
      <h3 className={styles.heading}>Knowledge</h3>
      <p className={styles.hint}>Selected items are linked to {nodeName} when you save.</p>

      {showSearch && (
        <input
          type="text"
          className={styles.search}
          placeholder="Find knowledge"
          aria-label="Find knowledge"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          disabled={isSaving}
        />
      )}

      {list.isLoading && <p className={styles.status}>Loading resources…</p>}
      {!list.isLoading && list.error && (
        <div className={styles.status}>
          <p className={styles.error} role="alert">{list.error}</p>
          <button type="button" className={styles.retry} onClick={() => void list.refresh()}>Retry loading knowledge</button>
        </div>
      )}
      {!list.isLoading && !list.error && list.items.length === 0 && (
        <p className={styles.status}>{query ? "No matching items." : "Your knowledge library is empty."}</p>
      )}
      {!list.error && list.items.length > 0 && <ul className={styles.list}>{list.items.map(renderRow)}</ul>}
      {!list.error && list.items.length < list.total && !list.isLoading && (
        <div className={styles.status}>
          {list.moreError && <p className={styles.error} role="alert">{list.moreError}</p>}
          <button type="button" className={styles.retry} disabled={list.isLoadingMore || isSaving} onClick={() => void list.loadMore()}>
            {list.isLoadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}

      {failed.length > 0 && (
        <div className={styles.failures} role="alert">
          <p className={styles.failureHeading}>{linkFailureHeading(failed.length)}</p>
          <ul>
            {failed.map((failure) => (
              <li key={failure.id}>{linkFailureLine(failure)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.actions}>
        {selected.size > 0 && (
          <button type="button" className={styles.skipBtn} onClick={onDone} disabled={isSaving}>
            Skip remaining changes
          </button>
        )}
        <button type="button" className={styles.finishBtn} onClick={() => void save()} disabled={isSaving || list.isLoading}>
          {saveButtonLabel(selected.size, isSaving)}
        </button>
      </div>
    </div>
  );
};

export default KnowledgeLinkStep;
