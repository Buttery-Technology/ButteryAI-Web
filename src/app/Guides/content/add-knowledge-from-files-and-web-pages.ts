import type { Guide } from "../types";

export const guide: Guide = {
  slug: "add-knowledge-from-files-and-web-pages",
  title: "Add knowledge from files and web pages",
  description:
    "Bring PDFs, Word and Excel files, text, Markdown and web pages into ButteryAI's knowledge, and re-import a source to pick up changes.",
  eyebrow: "Knowledge",
  order: 6,
  intro:
    "Knowledge is the material your nodes can draw on when they answer. You can add files, folders, web pages and notes, and bring a source in again whenever it changes.",
  appliesTo: "ButteryAI on Mac.",
  sections: [
    {
      heading: "Add from the Knowledge Base",
      blocks: [
        {
          type: "p",
          text: "Open the Knowledge Base and choose the add button, which shows \"Add knowledge\" when you point at it. The menu offers four ways in.",
        },
        {
          type: "list",
          items: [
            "**Add files or folders…**",
            "**Add web page…**",
            "**Add note…**",
            "**Import from…**, which opens the Import sheet",
          ],
        },
      ],
    },
    {
      heading: "Import files and folders",
      blocks: [
        {
          type: "steps",
          items: [
            "Choose **Import from…** in the add menu.",
            "On the **Files & folders** card, choose to import. It takes PDF, Word, Excel, text and Markdown.",
            "Pick the files or folders. A folder can bring in up to 500 files.",
          ],
        },
      ],
    },
    {
      heading: "Import a web page",
      blocks: [
        {
          type: "steps",
          items: [
            "Choose **Import from…** in the add menu.",
            "On the **Web page** card, paste a link, for example `example.com/pricing`.",
            "Choose **Import**.",
          ],
        },
        {
          type: "p",
          text: "ButteryAI imports the text of a single page. Pages that need JavaScript may import little or nothing.",
        },
      ],
    },
    {
      heading: "Pick up changes later",
      blocks: [
        {
          type: "p",
          text: "The Import sheet keeps a **Recent imports** list. Choose **Re-import** beside a source to bring it in again, or **Choose…** to point it at a different file. Re-import a source any time to pick up changes.",
        },
      ],
    },
    {
      heading: "Where your knowledge lives",
      blocks: [
        {
          type: "p",
          text: "ButteryAI keeps imported text in its knowledge store on this Mac. When you ask a question, the passages it uses are sent to the AI model that answers it.",
        },
      ],
    },
  ],
  related: ["move-a-local-workspace-between-macs"],
};
