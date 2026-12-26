import type { Guide } from "../types";

export const guide: Guide = {
  slug: "follow-an-answer-with-the-visual-audit-trail",
  title: "Follow an answer with the Visual Audit Trail",
  description:
    "Open the Visual Audit Trail under a reply to see the request, the nodes consulted, the knowledge supplied and the scores for that answer.",
  eyebrow: "Transparency",
  order: 4,
  intro:
    "The Visual Audit Trail shows how a reply came together: what was asked, which nodes were consulted, which knowledge was supplied to the model and how the reply was scored.",
  appliesTo: "ButteryAI on Mac.",
  sections: [
    {
      heading: "Open the trail",
      blocks: [
        {
          type: "steps",
          items: [
            "Find the score badge under a reply. It has **Value** and **Trust** tabs.",
            "Choose the badge to open its popover. It explains how to interpret the score, why the reply got it, and how to improve it.",
            "Choose **View Visual Audit Trail**.",
          ],
        },
        {
          type: "p",
          text: "The link appears only for replies that have a recorded trail. If you see \"No detailed audit trail was saved for this reply\", nothing more was recorded for it. **Learn more** in the popover opens [how scores are explained](/evaluation-metrics).",
        },
        {
          type: "callout",
          text: "**Value** and **Trust** are scores for an answer. They aren't a measure of how often answers are correct.",
        },
      ],
    },
    {
      heading: "What the trail shows",
      blocks: [
        {
          type: "list",
          items: [
            "**Evaluation rules**: how the reply did against the rules on the node. See [add output checks to a node](/guides/add-output-checks-to-a-node/).",
            "**Audit scores**: the Trust and Value scores.",
            "**Response**: the reply. Choose **Show full response** to read all of it, and **Collapse response** to fold it back.",
            "**Request**: when it was sent and what was asked. Choose **Show full request** for the whole text.",
          ],
        },
      ],
    },
    {
      heading: "Follow a phrase through the answer",
      blocks: [
        {
          type: "p",
          text: "Select a phrase in your request to follow its path through the steps and the answer. Choose **Show all paths** to see every path at once.",
        },
        {
          type: "p",
          text: "Dotted lines show text matches. Arrows between cards show recorded links.",
        },
      ],
    },
    {
      heading: "Which nodes were consulted",
      blocks: [
        {
          type: "p",
          text: "**Nodes consulted** lists the nodes that took part, with **Recorded activity** for each. **Why this node** explains why a node was chosen.",
        },
      ],
    },
    {
      heading: "Knowledge decisions",
      blocks: [
        {
          type: "p",
          text: "**Knowledge decisions** lists the documents that were considered. A **Supplied** badge means the document was included in the model's context. The answer may or may not cite it. A **Blocked** badge marks a document that was not supplied.",
        },
        {
          type: "p",
          text: "If the original reply is no longer available, the trail says so and shows the decisions that were saved with the request.",
        },
      ],
    },
    {
      heading: "Close the trail",
      blocks: [
        {
          type: "p",
          text: "Choose **Done** to return to the chat.",
        },
      ],
    },
  ],
  related: ["add-output-checks-to-a-node"],
};
