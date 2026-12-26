import { guide as customPermissions } from "./content/custom-permissions-for-specific-resources";
import { guide as teamMembersAndRoles } from "./content/team-members-and-roles";
import { guide as outputChecks } from "./content/add-output-checks-to-a-node";
import { guide as visualAuditTrail } from "./content/follow-an-answer-with-the-visual-audit-trail";
import { guide as connectNodes } from "./content/connect-nodes-and-approve-handoffs";
import { guide as addKnowledge } from "./content/add-knowledge-from-files-and-web-pages";
import { guide as moveWorkspace } from "./content/move-a-local-workspace-between-macs";
import type { Guide } from "./types";

export const GUIDES: readonly Guide[] = [
  customPermissions,
  teamMembersAndRoles,
  outputChecks,
  visualAuditTrail,
  connectNodes,
  addKnowledge,
  moveWorkspace,
].sort((a, b) => a.order - b.order);

export const getGuide = (slug: string | undefined): Guide | undefined => GUIDES.find((g) => g.slug === slug);

export const guidePath = (slug: string) => `/guides/${slug}/`;

export const guideTitle = (guide: Guide) => `${guide.title} – ButteryAI`;
