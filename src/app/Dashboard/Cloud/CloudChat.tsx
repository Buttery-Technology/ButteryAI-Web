import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { QUERY_CLOUD } from "../../../api";
import {
  nodeName,
  newProgress,
  MAX_QUERY_BYTES,
  queryBody,
  queryTooLong,
  runCloudQuery,
  runUsage,
  stepCountLabel,
  stepTokens,
  providerLabel,
  type CloudDeployment,
  type CloudProgress,
  type CloudReply,
  type CloudStep,
  type CloudTarget,
  type StepProgress,
} from "../../../lib/cloud";
import team from "../Team/Team.module.scss";
import styles from "./Cloud.module.scss";

interface Message {
  id: number;
  user: boolean;
  text: string;
  time: Date;
  reply?: CloudReply;
  finished: StepProgress[];
  workflow?: string;
  elapsed?: number;
}

interface Props {
  deployment: CloudDeployment;
  target: CloudTarget | null;
  consult: string | null;
  ready: boolean;
  creditsEnforced: boolean;
  onBusy: (busy: boolean) => void;
}

const completedSteps = (finished: StepProgress[]): CloudStep[] => finished.flatMap((item) => (item.step ? [item.step] : []));

const sameStep = (a: CloudStep, b: CloudStep) =>
  a.nodeID.toLowerCase() === b.nodeID.toLowerCase() &&
  a.model === b.model &&
  a.provider === b.provider &&
  a.inputTokens === b.inputTokens &&
  a.outputTokens === b.outputTokens &&
  a.estimated === b.estimated;

const timeLabel = (time: Date) => time.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

const CloudChat = ({ deployment, target, consult, ready, creditsEnforced, onBusy }: Props) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<CloudProgress>(newProgress);
  const [issue, setIssue] = useState<string | null>(null);
  const nextID = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);

  const workflowName = target?.kind === "workflow" ? deployment.workflows?.find((w) => w.id === target.id)?.name : undefined;
  const tooLong = queryTooLong(input.trim());

  const send = async () => {
    const prompt = input.trim();
    if (!ready || busy || !target || !prompt || queryTooLong(prompt)) return;
    const userMessage: Message = { id: nextID.current++, user: true, text: prompt, time: new Date(), finished: [] };
    setIssue(null);
    setBusy(true);
    onBusy(true);
    setProgress(newProgress());
    setMessages((list) => [...list, userMessage]);
    setInput("");
    const abort = new AbortController();
    controller.current = abort;
    const start = performance.now();
    let latest = newProgress();
    const request = QUERY_CLOUD(deployment.clusterID, deployment.id, queryBody(prompt, target, consult));
    const result = await runCloudQuery({ url: request.url, options: { ...request.options, signal: abort.signal } }, (snapshot) => {
      latest = snapshot;
      if (mounted.current) setProgress(snapshot);
    });
    if (!mounted.current) return;
    controller.current = null;
    setBusy(false);
    onBusy(false);
    setProgress(newProgress());
    const elapsed = (performance.now() - start) / 1000;
    if (result.ok) {
      const reply: Message = {
        id: nextID.current++,
        user: false,
        text: result.reply.text,
        time: new Date(),
        reply: result.reply,
        finished: latest.steps,
        workflow: workflowName,
        elapsed,
      };
      setMessages((list) => [...list, reply]);
    } else if (latest.steps.length > 0) {
      const stopped: Message = {
        id: nextID.current++,
        user: false,
        text: "The run stopped early. " + result.message,
        time: new Date(),
        finished: latest.steps,
        workflow: workflowName,
        elapsed,
      };
      setMessages((list) => [...list, stopped]);
    } else {
      setIssue(result.message);
      setInput(prompt);
      setMessages((list) => list.filter((message) => message.id !== userMessage.id));
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void send();
    }
  };

  const finishedCount = progress.steps.length;

  return (
    <div>
      {messages.length > 0 && (
        <ul className={styles.transcript} aria-label="Messages">
          {messages.map((message) => (
            <li key={message.id} className={message.user ? styles.sent : styles.received}>
              <p className={styles.messageText}>{message.text}</p>
              {!message.user && (message.reply || message.finished.length > 0) && (
                <RunReceipt deployment={deployment} message={message} creditsEnforced={creditsEnforced} />
              )}
              <span className={styles.receipt}>{timeLabel(message.time)}</span>
            </li>
          ))}
        </ul>
      )}
      {busy && (
        <p role="status" className={team.hint}>
          {progress.running
            ? `Step ${finishedCount + 1} · ${nodeName(deployment, progress.running)}`
            : finishedCount === 0
              ? "Starting in Buttery Cloud…"
              : `Finishing step ${finishedCount}…`}
          {finishedCount > 0 && ` · ${finishedCount} completed`}
        </p>
      )}
      <p className={team.hint}>Each request runs independently. This chat stays on this page.</p>
      <div className={team.formField}>
        <label htmlFor="cloudMessage" className={team.srOnly}>
          Message this deployment
        </label>
        <textarea
          id="cloudMessage"
          className={styles.textarea}
          rows={3}
          maxLength={MAX_QUERY_BYTES}
          placeholder="Message this deployment"
          value={input}
          disabled={busy}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      {tooLong && <p className={team.errorInline}>This message is too long. Shorten it to send.</p>}
      <div className={team.formActions}>
        <button type="button" className={team.primaryButton} disabled={!ready || busy || !target || !input.trim() || tooLong} onClick={() => void send()}>
          Send
        </button>
      </div>
      {issue && (
        <p role="alert" className={team.errorInline}>
          {issue}
        </p>
      )}
    </div>
  );
};

const RunReceipt = ({ deployment, message, creditsEnforced }: { deployment: CloudDeployment; message: Message; creditsEnforced: boolean }) => {
  const steps = message.reply?.steps ?? completedSteps(message.finished);
  const count = message.workflow ? "1 workflow" : stepCountLabel(steps.length);
  const seconds = (message.elapsed ?? 0).toFixed(1);
  return (
    <details className={styles.run}>
      <summary className={styles.receipt}>
        {runUsage(steps, creditsEnforced)} · {seconds}s · {count}
      </summary>
      <div className={styles.runDetail}>
        <h5>{message.workflow ?? "Run details"}</h5>
        <ol>
          {steps.map((step, index) => {
            const item = message.finished.find((entry) => entry.step && sameStep(entry.step, step));
            return (
              <li key={`${step.nodeID}-${index}`}>
                <strong>{nodeName(deployment, step.nodeID)}</strong>
                <span className={styles.receipt}>
                  {step.model} · {providerLabel(step.provider)}
                </span>
                <span className={styles.receipt}>{stepTokens(step)}</span>
                {item?.output !== undefined ? (
                  <p className={styles.messageText}>{item.output}</p>
                ) : index === steps.length - 1 ? (
                  <p className={styles.messageText}>{message.text}</p>
                ) : (
                  <p className={team.hint}>Intermediate output unavailable on this server.</p>
                )}
              </li>
            );
          })}
        </ol>
        {!message.reply && <p className={team.warning}>The run stopped early. Usage above covers completed steps only.</p>}
      </div>
    </details>
  );
};

export default CloudChat;
