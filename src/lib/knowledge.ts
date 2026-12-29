import type { KnowledgeAccess, KnowledgeCreateBody, KnowledgeItem, KnowledgeUpdateBody } from "../types/knowledge";

export const KNOWLEDGE_ACCESS_OPTIONS: { id: KnowledgeAccess; label: string }[] = [
  { id: "public", label: "Public" },
  { id: "internal", label: "Internal" },
  { id: "restricted", label: "Restricted" },
  { id: "confidential", label: "Confidential" },
];

export function splitList(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text.split(",")) {
    const value = part.trim();
    const key = value.toLocaleLowerCase();
    if (value && !seen.has(key)) {
      seen.add(key);
      out.push(value);
    }
  }
  return out;
}

export interface NoteDraft {
  name: string;
  body: string;
  access: KnowledgeAccess;
  categories: string;
  tags: string;
  domain: string;
}

export function noteDraftError(draft: Pick<NoteDraft, "name" | "body">): string | null {
  const name = draft.name.trim();
  if (!name || name.length > 255) return "Name must be between 1 and 255 characters.";
  if (!draft.body.trim()) return "Add the note text.";
  return null;
}

export function noteCreateBody(draft: NoteDraft): KnowledgeCreateBody {
  const body: KnowledgeCreateBody = {
    name: draft.name.trim(),
    description: draft.body.trim(),
    categories: splitList(draft.categories),
    topics: [],
    subTopics: [],
    tags: splitList(draft.tags),
    underlyingDataType: "document",
    access: draft.access,
  };
  const domain = draft.domain.trim();
  if (domain) body.domain = domain;
  return body;
}

export function noteUpdateBody(original: KnowledgeItem, draft: NoteDraft): KnowledgeUpdateBody {
  const next = noteCreateBody(draft);
  const changes: KnowledgeUpdateBody = {};
  if (next.name !== original.name) changes.name = next.name;
  if (next.description !== original.description) changes.description = next.description;
  if (next.access !== original.access) changes.access = next.access;
  if (next.categories.join("\n") !== original.categories.join("\n")) changes.categories = next.categories;
  if (next.tags.join("\n") !== original.tags.join("\n")) changes.tags = next.tags;
  if ((next.domain ?? "") !== (original.domain ?? "")) changes.domain = next.domain ?? "";
  return changes;
}

export function draftFromItem(item: KnowledgeItem): NoteDraft {
  return {
    name: item.name,
    body: item.extractedText ?? item.description,
    access: item.access,
    categories: item.categories.join(", "),
    tags: item.tags.join(", "),
    domain: item.domain ?? "",
  };
}
