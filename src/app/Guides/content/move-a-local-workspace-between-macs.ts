import type { Guide } from "../types";

export const guide: Guide = {
  slug: "move-a-local-workspace-between-macs",
  title: "Move a local workspace between Macs",
  description:
    "Export your chats, knowledge and nodes to a JSON file, then import the file on another Mac. Saved credentials are never included.",
  eyebrow: "Your data",
  order: 7,
  intro:
    "Export saves a copy of your local workspace as a JSON file. Import adds that copy to a workspace on another Mac.",
  appliesTo: "ButteryAI on Mac, in your personal workspace in Local mode.",
  sections: [
    {
      heading: "Export your workspace",
      blocks: [
        {
          type: "steps",
          items: [
            "Open Settings and choose **General**.",
            "In the **Data** section, find **Local export** and choose **Export My Data…**.",
            "Choose what to save: messages and available original attachments, document text with its original files when available, stacks, links and actions, and node names, models, custom instructions and handoff rules.",
            "Choose **Save As…**. The default file name is `ButteryAI-` followed by the date.",
            "When you see **Export saved**, choose **Show in Finder** or **Done**.",
          ],
        },
        {
          type: "callout",
          text: "Keep this JSON file private. Anyone can read its contents, including files and instructions. Saved credentials are excluded. Older uploads may only have text.",
        },
        {
          type: "p",
          text: "If you see \"Local export unavailable\", sign in and open your personal workspace in Local mode, then try again.",
        },
      ],
    },
    {
      heading: "Import on the other Mac",
      blocks: [
        {
          type: "steps",
          items: [
            "Install ButteryAI on the other Mac and sign in.",
            "Open Settings and choose **General**.",
            "In the **Data** section, find **Local import** and choose **Import My Data…**.",
            "Choose the JSON file you saved with Export My Data.",
            "Review the summary of what the file holds: chats, documents, stacks, stack links, document actions, original files, nodes and node connections.",
            "If the file has instructions or automatic handoffs, tick **I trust this file and want to restore its instructions and rules** to bring them in.",
            "Choose **Import**, then **Done** when you see **Import complete**.",
          ],
        },
      ],
    },
    {
      heading: "What to expect",
      blocks: [
        {
          type: "list",
          items: [
            "Import adds a copy to the workspace. Existing data stays in place, and importing again creates more copies.",
            "Chats without a matching exported node appear in general chat.",
            "Remote models may need a provider key on this Mac. Keys aren't imported.",
          ],
        },
        {
          type: "p",
          text: "If you see \"Local import unavailable\", sign in and open your personal workspace in Local mode, then try again.",
        },
      ],
    },
  ],
  related: ["add-knowledge-from-files-and-web-pages"],
};
