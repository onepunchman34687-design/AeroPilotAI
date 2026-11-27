import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  ArrowUp,
  Bot,
  Check,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Square,
  User,
  X,
} from "lucide-react";
import type { useAssistant } from "../hooks/useAssistant";
import { cn, relativeTime } from "../lib/utils";
import { useAuth } from "../context/AuthContext";
import { Badge, Button, InlineAlert } from "./ui";

type Assistant = ReturnType<typeof useAssistant>;

const SUGGESTIONS = [
  "Summarise today's airline operations",
  "Which flights are delayed right now?",
  "How many passengers are booked on AI-204?",
  "Show all flights scheduled for today",
  "Which gates are currently occupied in BLR?",
  "Which flights have the highest occupancy?",
  "How many passengers have completed check-in?",
  "Show available aircraft",
  "Find flights departing from Bengaluru",
  "Show flights arriving in Delhi",
];

const STARTERS = SUGGESTIONS.slice(0, 4);

const TOOL_LABEL: Record<string, string> = {
  update_flight_status: "Status change",
  reschedule_flight: "Reschedule",
  assign_gate: "Gate assignment",
  assign_aircraft: "Aircraft assignment",
  update_checkin_status: "Check-in update",
};

export function ChatPanel({
  assistant,
  variant = "page",
  suggestions = SUGGESTIONS,
}: {
  assistant: Assistant;
  variant?: "page" | "widget";
  suggestions?: string[];
}) {
  const { user } = useAuth();
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { messages, busy, status, error, actions, send, stop, confirmAction, rejectAction } = assistant;
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, status, busy, actions]);

  useEffect(() => {
    if (variant === "page") inputRef.current?.focus();
  }, [variant]);

  function submit(text?: string) {
    const value = (text ?? draft).trim();
    if (!value || busy) return;
    setDraft("");
    void send(value);
  }

  async function onConfirm(id: string) {
    setConfirming(id);
    try {
      await confirmAction(id);
    } finally {
      setConfirming(null);
    }
  }

  const showStarters = messages.length <= 1 && !busy;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        className={cn(
          "min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5",
          variant === "widget" ? "max-h-[420px]" : "",
        )}
      >
        {messages.map((message) => (
          <div key={message.id} className="flex gap-2.5">
            <div
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                message.role === "user"
                  ? "border border-white/[0.08] bg-white/[0.045] text-slate-300"
                  : "ai-mark shadow-[0_4px_14px_-8px_rgba(139,123,247,0.9)]",
              )}
            >
              {message.role === "user" ? (
                <User className="h-3.5 w-3.5" />
              ) : (
                <Bot className="h-3.5 w-3.5" strokeWidth={2.1} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-200">
                  {message.role === "user" ? user?.name ?? "You" : "AeroPilot AI"}
                </span>
                <span className="text-[9.5px] text-slate-600">{relativeTime(message.createdAt)}</span>
              </div>
              <div
                className={cn(
                  "rounded-lg border px-3.5 py-3",
                  message.role === "user"
                    ? "border-white/[0.06] bg-white/[0.03] text-[13px] leading-relaxed text-slate-200"
                    : "border-white/[0.055] bg-night-950/50",
                )}
              >
                {message.role === "assistant" ? (
                  <div className="md">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: ({ children, ...props }) => (
                          <a {...props} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        ),
                        table: ({ children }) => (
                          <div className="overflow-x-auto">
                            <table>{children}</table>
                          </div>
                        ),
                      }}
                    >
                      {message.content || (message.streaming ? "…" : "")}
                    </ReactMarkdown>
                    {message.streaming ? (
                      <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-signal-400" />
                    ) : null}
                  </div>
                ) : (
                  message.content
                )}
              </div>
            </div>
          </div>
        ))}

        {busy && status ? (
          <div className="flex items-center gap-2.5 pl-9">
            <span className="flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.028] px-2.5 py-1.5 text-[10.5px] text-slate-400">
              <Loader2 className="h-3 w-3 animate-spin text-signal-300" />
              {status}
            </span>
          </div>
        ) : null}

        {busy && !status && messages[messages.length - 1]?.content === "" ? (
          <div className="flex items-center gap-1.5 pl-9 pt-1">
                          {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-ai-400/80"
                  style={{ animationDelay: `${index * 120}ms` }}
                />
              ))}
          </div>
        ) : null}

        {!busy && showStarters ? (
          <div className="pl-9">
            <p className="mb-2 text-[9px] uppercase tracking-[0.2em] text-slate-600">Suggested questions</p>
            <div className="flex flex-wrap gap-1.5">
              {STARTERS.map((question) => (
                <button
                  key={question}
                  onClick={() => submit(question)}
                  className="rounded-md border border-white/[0.07] bg-white/[0.018] px-2.5 py-1.5 text-left text-[11px] text-slate-400 transition duration-200 hover:-translate-y-px hover:border-signal-500/25 hover:text-signal-300"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {actions.length > 0 ? (
          <div className="space-y-2 pl-9">
            {actions.slice(-4).map((action) => (
              <div
                key={action.id}
                className={cn(
                  "rounded-lg border px-3.5 py-3",
                  action.status === "PENDING"
                    ? "border-ember-500/25 bg-ember-500/[0.045]"
                    : action.status === "EXECUTED"
                      ? "border-jade-500/25 bg-jade-500/[0.05]"
                      : "border-white/[0.07] bg-white/[0.015]",
                )}
              >
                <div className="flex items-start gap-2">
                  {action.status === "EXECUTED" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-jade-400" />
                  ) : action.status === "REJECTED" ? (
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-ember-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-100">
                        {TOOL_LABEL[action.tool] ?? "Operational change"}
                      </span>
                      <Badge
                        tone={
                          action.status === "EXECUTED"
                            ? "emerald"
                            : action.status === "PENDING"
                              ? "amber"
                              : "neutral"
                        }
                      >
                        {action.status === "PENDING" ? "Awaiting confirmation" : action.status?.toLowerCase()}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300">{action.summary}</p>

                    {action.status === "PENDING" ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={confirming === action.id}
                          icon={<Check className="h-3 w-3" />}
                          onClick={() => onConfirm(action.id)}
                          disabled={user?.role === "OPS" && action.tool === "assign_aircraft"}
                        >
                          Confirm action
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => rejectAction(action.id)}>
                          Dismiss
                        </Button>
                        <span className="text-[9.5px] text-slate-500">
                          {user?.role === "OPS" ? "Recorded as operations staff" : "Recorded as administrator"}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {error ? (
          <div className="pl-9">
            <InlineAlert tone="error">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            </InlineAlert>
          </div>
        ) : null}
      </div>

      <div className="border-t border-white/[0.055] bg-night-950/40 p-3 sm:p-4">
        <div className="relative rounded-lg border border-white/[0.08] bg-night-850/70 p-2 transition duration-200 focus-within:border-signal-500/40 focus-within:ring-2 focus-within:ring-signal-500/10">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={variant === "widget" ? 2 : 2}
            placeholder="Ask about flights, passengers, gates or the fleet…"
            className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] text-slate-100 outline-none placeholder:text-slate-500"
            disabled={busy}
          />
          <div className="flex items-center justify-between gap-2 px-1 pt-1">
            <div className="flex items-center gap-1.5 text-[9.5px] text-slate-600">
              <Sparkles className="h-3 w-3 text-ai-400/80" />
              <span>Gemini · database tools</span>
            </div>
            {busy ? (
              <button
                type="button"
                onClick={stop}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10.5px] font-medium text-slate-300 hover:text-white"
              >
                <Square className="h-2.5 w-2.5" /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => submit()}
                disabled={!draft.trim()}
                aria-label="Send message"
                className="btn-accent inline-flex h-7 w-7 items-center justify-center rounded-md transition duration-200 active:translate-y-px disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 px-1 text-[9.5px] leading-relaxed text-slate-600">
          Simulated data only. AeroPilot AI never invents operational values, and every data change needs your
          confirmation.
        </p>
      </div>
    </div>
  );
}

export { SUGGESTIONS as ASSISTANT_SUGGESTIONS };
