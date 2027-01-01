import type { NodeKnowledge } from "../types/api";
import type { KnowledgeCreateBody } from "../types/knowledge";

// Base64 inside JSON has to fit the server's 2 MiB request limit.
export const NODE_KNOWLEDGE_MAX_BYTES = 1_500_000;

export interface NodeKnowledgeEntry {
  name: string;
  description: string;
  dataType: string;
}

export type NodeKnowledgeBody = KnowledgeCreateBody & { underlyingData: string };

export const nodeKnowledgeBody = (entry: NodeKnowledgeEntry, base64: string): NodeKnowledgeBody => ({
  name: entry.name.trim().slice(0, 255),
  description: entry.description,
  categories: [],
  topics: [],
  subTopics: [],
  tags: [],
  underlyingDataType: entry.dataType,
  access: "internal",
  underlyingData: base64,
});

export const knowledgeItems = (data: { items?: NodeKnowledge[] }): NodeKnowledge[] => data.items ?? [];

export const uploadInOrder = async <T>(entries: T[], upload: (entry: T) => Promise<boolean>): Promise<number> => {
  for (let i = 0; i < entries.length; i++) {
    let ok = false;
    try {
      ok = await upload(entries[i]);
    } catch {
      ok = false;
    }
    if (!ok) return i;
  }
  return entries.length;
};

export const uploadRetryMessage = (added: number, total: number): string => {
  if (added === 0) return `Couldn’t add your ${total === 1 ? "file" : "files"}. Try again.`;
  const left = total - added;
  return `Added ${added} of ${total} files. Try again to add ${left === 1 ? "the last one" : `the other ${left}`}.`;
};
