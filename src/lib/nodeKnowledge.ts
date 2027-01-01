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
