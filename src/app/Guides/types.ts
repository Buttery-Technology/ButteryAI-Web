export const TEAM_ACCESS_MAC_VERSION = "1.2.8";

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "list"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "callout"; text: string };

export interface GuideSection {
  heading: string;
  blocks: GuideBlock[];
}

export interface Guide {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  order: number;
  intro: string;
  appliesTo: string;
  needsTeamAccessMac?: boolean;
  sections: GuideSection[];
  related?: string[];
}
