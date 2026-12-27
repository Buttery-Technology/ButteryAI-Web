import type { Guide } from "../types";

export const guide: Guide = {
  slug: "add-output-checks-to-a-node",
  title: "Add output checks to a node",
  description:
    "Write rules a node's answer must meet, choose whether a miss is flagged, revised or withheld, and read the result under each reply.",
  eyebrow: "Nodes",
  order: 3,
  intro:
    "Output checks are rules you write in plain language. After a node drafts an answer, ButteryAI reviews the draft against your rules. A rule can flag a problem, ask the node to revise, or withhold the answer.",
  appliesTo: "ButteryAI on Mac, for nodes in a local cluster.",
  sections: [
    {
      heading: "Add your first rule",
      blocks: [
        {
          type: "steps",
          items: [
            "Open the node's detail view and choose the **Settings** tab.",
            "Scroll to **Evaluation rules**.",
            "Choose **Add rule**, or choose **Use example** for a starting point you can edit before saving.",
            "Describe what a good answer does. Each rule is one short statement.",
            "Choose a **Severity** for the rule.",
            "Choose **Save rules**.",
          ],
        },
        {
          type: "p",
          text: "A node can hold up to eight rules. The section shows how many you have used. The node reviews its draft after any tools run, and reviews and revisions use extra model tokens.",
        },
        {
          type: "callout",
          text: "If you see \"Evaluation rules and trust settings are available in local clusters\", the node is in a cluster that doesn't run on your Mac. Output checks are set on nodes in a local cluster.",
        },
      ],
    },
    {
      heading: "Start from an example",
      blocks: [
        {
          type: "p",
          text: "The **Use example** menu inserts a rule you can change before you save it.",
        },
        {
          type: "list",
          items: [
            "**Address every request**",
            "**Separate facts from assumptions**",
            "**Report completed work accurately**",
            "**Explain code review findings**",
            "**Follow the requested format**",
          ],
        },
      ],
    },
    {
      heading: "Choose a severity",
      blocks: [
        {
          type: "table",
          head: ["Severity", "What happens when the rule isn't met"],
          rows: [
            ["**Advisory**", "The issue is flagged. The node isn't asked to revise."],
            [
              "**Revise**",
              "The node is asked to change its answer. You see the answer with any issues that remain. With revisions off, the issue is flagged and the answer is shown.",
            ],
            [
              "**Blocking**",
              "The node's answer is withheld if the rule still fails or can't be checked. With revisions off, it is withheld unless the rule passes on the first try.",
            ],
          ],
        },
      ],
    },
    {
      heading: "Set the revision limit",
      blocks: [
        {
          type: "p",
          text: "When any rule is **Revise** or **Blocking**, a **Revision limit** menu appears. Choose **No revisions**, **Revise once**, **Revise up to 2 times** or **Revise up to 3 times**. All rules share this limit. The node checks each revision again, and each revision stays in the record.",
        },
      ],
    },
    {
      heading: "Read the result",
      blocks: [
        {
          type: "p",
          text: "Under a reply, each rule shows as **Rule 1**, **Rule 2** and so on, marked **Passed**, **Failed** or **Unverified**. **Unverified** means the evidence needed to check the rule was missing. To see the rules next to the full answer, open the [Visual Audit Trail](/guides/follow-an-answer-with-the-visual-audit-trail/).",
        },
      ],
    },
    {
      heading: "Check claims against the sources",
      blocks: [
        {
          type: "p",
          text: "The same Settings tab has a **Trust & sources** section. Its **Source check** menu offers **Use cluster setting**, **Check with this node's model** and **Off for this node**. A source check compares factual claims in an answer with the sources used for that answer, and it can use additional model tokens. Choose **Save trust settings** to keep your choice.",
        },
      ],
    },
    {
      heading: "Remove the rules",
      blocks: [
        {
          type: "p",
          text: "Choose the remove button beside a rule, then choose **Save rules**. Remove every rule and save to clear the node's checks.",
        },
      ],
    },
  ],
  related: ["follow-an-answer-with-the-visual-audit-trail"],
};
