import type { Guide } from "../types";

export const guide: Guide = {
  slug: "custom-permissions-for-specific-resources",
  title: "Custom permissions for specific resources",
  description:
    "Give one teammate access to a single node, knowledge item, skill or workflow without changing their role. Grants add on top of roles.",
  eyebrow: "Team",
  order: 1,
  intro:
    "A role sets what someone can do across your organization. A resource grant adds one permission on one node, knowledge item, skill or workflow for one person, so you can say yes to a single item without changing their role.",
  appliesTo: "Team and Enterprise organizations. Custom roles are an Enterprise feature.",
  needsTeamAccessMac: true,
  sections: [
    {
      heading: "How roles and grants fit together",
      blocks: [
        {
          type: "p",
          text: "Every member has a role: Owner, Admin, Member or Viewer. The role is the baseline for the whole organization. Enterprise organizations can replace the Member or Viewer baseline with a custom role.",
        },
        {
          type: "p",
          text: "A grant sits on top of the baseline. It adds one permission on one item for one person. Grants only add. They never take away anything a role allows, and removing a grant puts the person back on their role alone.",
        },
      ],
    },
    {
      heading: "Who can give access",
      blocks: [
        {
          type: "p",
          text: "Anyone whose role includes **Manage members** can add and remove access. Owners and admins have it by default. You can only give a permission you hold yourself.",
        },
      ],
    },
    {
      heading: "What you can grant",
      blocks: [
        {
          type: "table",
          head: ["Item", "Permissions you can grant"],
          rows: [
            ["Node", "**View nodes**, **Interact with nodes** (the person also needs **Use chat**), **Edit nodes**, **Delete nodes**"],
            ["Skill", "**Edit skills**, **Delete skills**"],
            ["Knowledge", "**View knowledge**"],
            ["Workflow", "**View workflows**"],
          ],
        },
        {
          type: "p",
          text: "Some grants repeat what a role already includes. Every built-in role can view nodes, for example. Grants matter most when a person's role is narrower than what you want for one item.",
        },
      ],
    },
    {
      heading: "When a grant helps",
      blocks: [
        {
          type: "list",
          items: [
            "A member needs to remove one outdated node. Grant **Delete nodes** on that node. Members can't delete nodes through their role.",
            "A viewer needs to tune one node. Grant **Edit nodes** on it. Viewers can see shared nodes but can't change them.",
            "A member needs to retire one skill. Grant **Delete skills** on it.",
            "On Enterprise, a custom role for contractors leaves out **View knowledge**. Grant **View knowledge** on one knowledge item and they see only that item.",
          ],
        },
      ],
    },
    {
      heading: "Give someone access on the web",
      blocks: [
        {
          type: "steps",
          items: [
            "Open the dashboard and choose **Team**.",
            "Open the **Resource Access** tab.",
            "Choose **Add access**. This opens the form.",
            "Pick the resource type, the item, the member and the permission.",
            "Choose **Grant access**.",
          ],
        },
        {
          type: "p",
          text: "The list on the tab shows the grants in your organization. Filter it by member or resource type, and choose **Revoke** on a row to take that grant back.",
        },
      ],
    },
    {
      heading: "Give someone access on Mac",
      blocks: [
        {
          type: "steps",
          items: [
            "Open Settings, choose **Organizations**, then open your organization.",
            "Open the **Resource Access** tab.",
            "Choose the item, the teammate and the permission, then add it.",
          ],
        },
        {
          type: "p",
          text: "You can also start from the item. Choose **Manage Access…** on a workflow, node, knowledge item or skill.",
        },
        {
          type: "callout",
          text: "**Settings > Organizations** is where your organization lives. **Settings > Permissions** is a different screen: it controls what ButteryAI may do on your Mac, not who can use your organization's items.",
        },
      ],
    },
    {
      heading: "Check what someone can do",
      blocks: [
        {
          type: "p",
          text: "A person's access is their role plus their grants. The **Members** tab shows each person's role. The **Resource Access** tab lists the grants.",
        },
      ],
    },
    {
      heading: "Limits",
      blocks: [
        {
          type: "list",
          items: [
            "Grants add and never subtract. To take something away, change the role or remove the grant.",
            "Grants on knowledge and workflows cover viewing only.",
            "A grant doesn't open a cluster. The person needs access to the cluster that holds the item.",
            "Keep **Manage members** and **Manage custom roles** with a few people. They decide who can do what.",
          ],
        },
      ],
    },
  ],
  related: ["team-members-and-roles"],
};
