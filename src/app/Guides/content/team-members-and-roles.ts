import type { Guide } from "../types";

export const guide: Guide = {
  slug: "team-members-and-roles",
  title: "Team members and roles",
  description:
    "See what owners, admins, members and viewers can do in ButteryAI, add people to your organization, change roles and transfer ownership.",
  eyebrow: "Team",
  order: 2,
  intro:
    "Every person in your organization has a role. The role decides what they can see and change across shared nodes, knowledge, skills and workflows.",
  appliesTo: "Team and Enterprise organizations.",
  needsTeamAccessMac: true,
  sections: [
    {
      heading: "The four roles",
      blocks: [
        {
          type: "list",
          items: [
            "**Owner**: everything, including billing and the organization itself.",
            "**Admin**: everything except billing and the organization itself.",
            "**Member**: chat, and create and edit nodes, knowledge, skills and workflows.",
            "**Viewer**: view nodes, knowledge, skills, workflows and the audit log. No chat and no editing.",
          ],
        },
      ],
    },
    {
      heading: "What each role can do",
      blocks: [
        {
          type: "table",
          head: ["Permission", "Owner", "Admin", "Member", "Viewer"],
          rows: [
      ["View nodes", "Yes", "Yes", "Yes", "Yes"],
      ["Interact with nodes", "Yes", "Yes", "Yes", "No"],
      ["Edit nodes", "Yes", "Yes", "Yes", "No"],
      ["Create nodes", "Yes", "Yes", "Yes", "No"],
      ["Delete nodes", "Yes", "Yes", "No", "No"],
      ["View knowledge", "Yes", "Yes", "Yes", "Yes"],
      ["Add knowledge", "Yes", "Yes", "Yes", "No"],
      ["Edit knowledge", "Yes", "Yes", "Yes", "No"],
      ["Delete knowledge", "Yes", "Yes", "No", "No"],
      ["Approve company knowledge", "Yes", "Yes", "No", "No"],
      ["View skills", "Yes", "Yes", "Yes", "Yes"],
      ["Add skills", "Yes", "Yes", "Yes", "No"],
      ["Edit skills", "Yes", "Yes", "Yes", "No"],
      ["Delete skills", "Yes", "Yes", "No", "No"],
      ["Use chat", "Yes", "Yes", "Yes", "No"],
      ["View audit log", "Yes", "Yes", "Yes", "Yes"],
      ["View governance audit trail", "Yes", "Yes", "No", "No"],
      ["Approve governance requests", "Yes", "Yes", "No", "No"],
      ["View workflows", "Yes", "Yes", "Yes", "Yes"],
      ["Create workflows", "Yes", "Yes", "Yes", "No"],
      ["Edit workflows", "Yes", "Yes", "Yes", "No"],
      ["Delete workflows", "Yes", "Yes", "No", "No"],
      ["Manage members", "Yes", "Yes", "No", "No"],
      ["Manage custom roles", "Yes", "Yes", "No", "No"],
      ["Manage organization", "Yes", "No", "No", "No"],
      ["Manage billing", "Yes", "No", "No", "No"],
          ],
        },
        {
          type: "p",
          text: "On Enterprise, a custom role can replace the Member or Viewer set. To give one person more on one item, see [custom permissions for specific resources](/guides/custom-permissions-for-specific-resources/).",
        },
      ],
    },
    {
      heading: "Add a person",
      blocks: [
        {
          type: "p",
          text: "The person needs a ButteryAI account. Anyone whose role includes **Manage members** can add people.",
        },
        {
          type: "steps",
          items: [
            "Open the dashboard and choose **Team**.",
            "Open the **Members** tab.",
            "Enter the person's email address and choose a role.",
            "Add them. They appear in the member list with that role.",
          ],
        },
        {
          type: "p",
          text: "Only an owner can give someone the Admin role.",
        },
      ],
    },
    {
      heading: "Change a role or remove someone",
      blocks: [
        {
          type: "steps",
          items: [
            "On the web, open the dashboard, choose **Team**, then **Members**. On Mac, open Settings, choose **Organizations**, then open your organization.",
            "Find the person in the member list.",
            "Choose a new role from the role menu in their row, or use the row's remove action to end their membership.",
          ],
        },
        {
          type: "list",
          items: [
            "You can't change your own role or the owner's role.",
            "Only an owner can change an admin's role or offer the Admin role.",
          ],
        },
      ],
    },
    {
      heading: "Custom roles on Enterprise",
      blocks: [
        {
          type: "p",
          text: "Open the **Roles** tab to create a custom role. Name it, choose its permissions, then assign it to people on the **Members** tab. A custom role replaces the built-in Member or Viewer set for the people you assign it to.",
        },
        {
          type: "p",
          text: "**Manage members** and **Manage custom roles** let a person change who can do what. Give them to as few people as you can.",
        },
      ],
    },
    {
      heading: "Transfer ownership",
      blocks: [
        {
          type: "p",
          text: "Only the owner can transfer ownership, on Mac. Open Settings, choose **Organizations**, open your organization, then choose **Transfer Ownership…** under Actions. Pick the member who becomes the new owner. You become an admin in the same step.",
        },
      ],
    },
  ],
  related: ["custom-permissions-for-specific-resources"],
};
