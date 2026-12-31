import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { CREATE_CONVERSATION, CREATE_MESSAGE, GET_MESSAGES } from "../../../api";
import { useClusterConnection } from "@hooks";
import { UpgradeNote } from "@common";
import { useConversationList } from "../../../hooks/useConversationList";
import { usePlanGate } from "../../../hooks/usePlanGate";
import { chatEntryFromMessage, MESSAGE_PAGE_SIZE, messagesPageURL } from "../../../lib/chatList";
import { requestOrg } from "../../../lib/orgRequest";
import type { AuditInfo } from "../../../lib/auditMetadata";
import type { ConversationSummary, MessageListResponse } from "../../../types/api";
import { ConversationList } from "./ConversationList";
import { History } from "./History";
import { ResetButton } from "./ResetButton";
import { Messages } from "./Messages";
import { Form } from "./Form";
import { savedMessages, typewriterEffect, withoutEmptyAIMessage } from "./utils";
import styles from "./Chat.module.scss";

const quitCommands = ["exit", "q", "quit"];
const ERROR_MESSAGE = "Sorry, I'm having trouble right now.";

export type Message = {
  sender: string;
  text: string;
  id?: string;
  queryID?: string;
  audit?: AuditInfo;
};

interface Props {
  clusterID?: string;
}

const Chat = ({ clusterID }: Props) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [chatEnded, setChatEnded] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openSequence = useRef(0);
  const autoOpened = useRef(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const composerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const composer = composerRef.current;
    if (!root || !composer) return;
    const observer = new ResizeObserver(() => root.style.setProperty("--composer-height", `${composer.offsetHeight}px`));
    observer.observe(composer);
    return () => observer.disconnect();
  }, [chatEnded]);
  const list = useConversationList();
  const { refresh: refreshList } = list;
  const syncAccess = usePlanGate("conversation.sync");
  const savesChats = syncAccess !== "upgrade";

  // Direct cluster connection via ConnectRPC
  const { sendQuery, isConnected: clusterConnected } = useClusterConnection(clusterID);

  /** Ensure a cluster conversation exists, creating one if needed. */
  const ensureConversation = useCallback(async (): Promise<string | null> => {
    if (!savesChats) return null;
    if (conversationId) return conversationId;

    try {
      const createReq = CREATE_CONVERSATION("New Chat", { type: "cluster" });
      const createRes = await fetch(createReq.url, createReq.options);
      if (createRes.ok) {
        const conv = await createRes.json();
        setConversationId(conv.id);
        return conv.id;
      }
    } catch {
      // Non-blocking
    }
    return null;
  }, [conversationId, savesChats]);

  /** Persist a message to the conversation API (fire-and-forget). */
  const saveMessage = useCallback(async (convId: string, content: string, authorType?: string) => {
    if (!savesChats) return;
    try {
      const req = CREATE_MESSAGE(convId, content, authorType);
      await fetch(req.url, req.options);
    } catch {
      // Non-blocking — don't interrupt the UX if saving fails
    }
  }, [savesChats]);

  const openConversation = useCallback(async (id: string, options: { keepOnError?: boolean } = {}) => {
    const sequence = ++openSequence.current;
    setIsOpening(true);
    setOpenError(null);
    const entries: Message[] = [];
    let offset = 0;
    for (;;) {
      const request = GET_MESSAGES(id);
      const result = await requestOrg<MessageListResponse>(
        { url: messagesPageURL(request.url, offset), options: request.options },
        { fallback: "Couldn't load this conversation." },
      );
      if (sequence !== openSequence.current) return;
      if (!result.ok) {
        setIsOpening(false);
        if (!options.keepOnError) setOpenError(result.message);
        return;
      }
      const page = result.data?.messages ?? [];
      entries.push(...page.map(chatEntryFromMessage));
      offset += page.length;
      if (page.length < MESSAGE_PAGE_SIZE || offset >= (result.data?.total ?? 0)) break;
    }
    setMessages(entries);
    setConversationId(id);
    setInputValue("");
    setIsThinking(false);
    setChatEnded(false);
    setIsOpening(false);
  }, []);

  useEffect(() => {
    if (autoOpened.current || !list.loaded) return;
    autoOpened.current = true;
    const latest = list.conversations.find((c) => c.type === "cluster" && c.sealed !== "unreadable");
    if (latest) void openConversation(latest.id, { keepOnError: true });
  }, [list.loaded, list.conversations, openConversation]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSending) return;

    autoOpened.current = true;
    const userText = inputValue.trim();

    if (quitCommands.includes(userText.toLowerCase())) {
      setMessages((prev) => [
        ...prev,
        { sender: "user", text: userText },
        { sender: "system", text: "Chat ended. Refresh or reset to start again." },
      ]);
      setInputValue("");
      setIsThinking(false);
      setChatEnded(true);
      return;
    }

    // Lock form to prevent concurrent submissions
    setIsSending(true);
    openSequence.current++;
    setIsOpening(false);

    // Add user's message to chat and reset value
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setInputValue("");

    await new Promise((resolve) => setTimeout(resolve, 300));
    setIsThinking(true);

    // Try direct cluster connection first (ConnectRPC streaming, no nodeId = intelligent routing)
    if (clusterID || clusterConnected) {
      try {
        // Add empty AI message and capture its index for safe updates
        let aiMessageIndex = -1;
        setMessages((prev) => {
          aiMessageIndex = prev.length;
          return [...prev, { sender: "ai", text: "" }];
        });
        setIsThinking(false);

        const result = await sendQuery(userText, undefined, (partialText) => {
          setMessages((prev) => {
            if (aiMessageIndex < 0 || aiMessageIndex >= prev.length) return prev;
            const updated = [...prev];
            updated[aiMessageIndex] = { sender: "ai", text: partialText };
            return updated;
          });
        });

        const saved = savedMessages(userText, result);
        if (saved) {
          // Persist the messages to the conversation API in the background
          const convId = await ensureConversation();
          if (convId) {
            void Promise.all(saved.map(({ content, authorType }) => saveMessage(convId, content, authorType))).then(refreshList);
          }

          setIsSending(false);
          inputRef.current?.focus();
          return;
        }

        setMessages((prev) => withoutEmptyAIMessage(prev, aiMessageIndex));
      } catch {
        // Direct connection failed — remove the empty AI message and fall back
        setMessages((prev) => prev.slice(0, -1));
        setIsThinking(true);
      }
    }

    // Fallback: typewriter with error message (no server-side AI routing yet)
    let aiResponseText = ERROR_MESSAGE;
    try {
      const convId = await ensureConversation();
      if (convId) {
        await saveMessage(convId, userText, "user");
        void refreshList();
      }
    } catch (error) {
      console.error("Error communicating with backend:", error);
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));
    setIsThinking(false);

    let fallbackAiIndex = -1;
    setMessages((prev) => {
      fallbackAiIndex = prev.length;
      return [...prev, { sender: "ai", text: "" }];
    });

    await new Promise<void>((resolve) => {
      typewriterEffect(aiResponseText, (partialText) => {
        setMessages((prev) => {
          if (fallbackAiIndex < 0 || fallbackAiIndex >= prev.length) return prev;
          const updated = [...prev];
          updated[fallbackAiIndex] = { sender: "ai", text: partialText };
          return updated;
        });
        if (partialText === aiResponseText) resolve();
      });
    });

    // Save AI response to conversation (fire-and-forget)
    if (conversationId && aiResponseText !== ERROR_MESSAGE) {
      saveMessage(conversationId, aiResponseText, "cluster");
    }

    setIsSending(false);
    inputRef.current?.focus();
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => setInputValue(e.target.value);

  const resetChat = () => {
    autoOpened.current = true;
    openSequence.current++;
    setIsOpening(false);
    setOpenError(null);
    setMessages([]);
    setInputValue("");
    setIsThinking(false);
    setIsSending(false);
    setChatEnded(false);
    setConversationId(null);
  };

  const busy = isSending || isThinking;

  const handleDeleted = (id: string) => {
    if (id === conversationId) resetChat();
  };

  return (
    <div className={styles.layout}>
      <ConversationList
        list={list}
        activeID={conversationId}
        busy={busy}
        onOpen={(conversation: ConversationSummary) => {
          autoOpened.current = true;
          void openConversation(conversation.id);
        }}
        onNew={resetChat}
        onDeleted={handleDeleted}
      />
      <section ref={rootRef} className={styles.root}>
        {isOpening && <p className={styles.status} role="status">Loading conversation…</p>}
        {openError && <p className={styles.openError} role="alert">{openError}</p>}
        {chatEnded ? (
          <>
            <History messages={messages} />
            <ResetButton resetChat={resetChat} />
          </>
        ) : (
          <>
            <Messages messages={messages} isThinking={isThinking} conversationId={conversationId} />
            <div ref={composerRef} className={styles.formWrapper}>
              {syncAccess === "upgrade" && (
                <UpgradeNote>Chats on the web aren’t saved on Free. Pro and up save and sync them.</UpgradeNote>
              )}
              <Form inputValue={inputValue} handleSubmit={handleSubmit} handleChange={handleChange} inputRef={inputRef} disabled={isSending} />
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default Chat;
