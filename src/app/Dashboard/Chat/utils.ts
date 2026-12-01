import type { Message } from "./Chat";

export const typewriterEffect = (text: string, callback: (currentText: string) => void, delay = 50) => {
  let i = 0;
  let currentText = "";

  const type = () => {
    if (i < text.length) {
      currentText += text.charAt(i);
      callback(currentText);
      i++;
      setTimeout(type, delay);
    }
  };
  type();
};

export const withoutEmptyAIMessage = (messages: Message[], index: number): Message[] =>
  messages[index]?.sender === "ai" && messages[index].text === ""
    ? messages.filter((_, i) => i !== index)
    : messages;

export type SavedMessage = { content: string; authorType: "user" | "cluster" };

/** What Chat saves when a cluster turn's stream ends (`queryCluster`'s result): null when the turn ended unfinished, so Chat drops the empty bubble and shows its error; an empty answer keeps its bubble but isn't saved. */
export const savedMessages = (userText: string, result: string | null): SavedMessage[] | null =>
  result === null
    ? null
    : [{ content: userText, authorType: "user" }, ...(result ? [{ content: result, authorType: "cluster" as const }] : [])];
