import type { Guide } from "../types";

export const guide: Guide = {
  slug: "connect-nodes-and-approve-handoffs",
  title: "Connect nodes and approve handoffs",
  description:
    "Connect one node to a helper node so it can review or extend an answer, then choose whether each handoff waits for your approval.",
  eyebrow: "Nodes",
  order: 5,
  intro:
    "A connection lets one node pass its answer to a helper node. You choose when the helper runs and what it is asked to do, and you can require your approval before anything is shared.",
  appliesTo: "ButteryAI on Mac, for nodes on a local cluster you can edit.",
  sections: [
    {
      heading: "Connect two nodes",
      blocks: [
        {
          type: "steps",
          items: [
            "On the node board, Control-click the node that produces the answer.",
            "Control-click the helper node. The **Connect Nodes** sheet opens.",
            "Under **Run the helper**, choose **After a successful answer**, **When the answer contains…** or **When selected in node chat**.",
            "If you chose **When the answer contains…**, enter the **Text to match in the answer**.",
            "Under **Ask the helper to**, write one line of up to 200 characters. If you leave it as is, the helper is asked to review the answer and flag anything that needs attention.",
            "Choose **Connect**.",
          ],
        },
      ],
    },
    {
      heading: "Require approval for each handoff",
      blocks: [
        {
          type: "p",
          text: "Turn on **Require approval for each handoff** and you are asked before each answer is shared on that connection. With it off, answers pass automatically on that connection, though safety rules may still ask for approval.",
        },
        {
          type: "p",
          text: "When a handoff is waiting, ButteryAI shows \"Waiting for approval…\" and explains that a handoff shares a message with other nodes and may use additional credits.",
        },
        {
          type: "callout",
          text: "If collaboration is off on your engine, the sheet says so. Choose **Enable with approval…** to turn it on. This affects all eligible nodes on that engine, and handoffs require approval by default.",
        },
      ],
    },
    {
      heading: "Edit or remove a connection",
      blocks: [
        {
          type: "steps",
          items: [
            "Click the arrow between the two nodes on the board.",
            "Change the settings and choose **Save Connection**, or choose **Disconnect** to remove it.",
          ],
        },
      ],
    },
    {
      heading: "Limits",
      blocks: [
        {
          type: "list",
          items: [
            "A chain can run up to 8 nodes, subject to your collaboration limits. Each step may use additional credits.",
            "A connection that would make a loop is rejected.",
            "A board holds up to 64 connections.",
            "Connecting needs permission to edit nodes, and it works on the local engine.",
          ],
        },
      ],
    },
  ],
  related: ["add-output-checks-to-a-node"],
};
