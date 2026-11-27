import { useState } from "react";
import {
  Cpu,
  MessageSquarePlus,
  PanelLeftClose,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Trash2,
  WifiOff,
} from "lucide-react";
import { useApi } from "../hooks/useApi";
import { useAssistant } from "../hooks/useAssistant";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/utils";
import { ChatPanel } from "../components/ChatPanel";
import {
  Badge,
  Button,
  InlineAlert,
  Panel,
  SectionTitle,
  Spinner,
  toast,
} from "../components/ui";

export default function Assistant() {
  const assistant = useAssistant("aeropilot.chat.page");
  const health = useApi<{ configured: boolean; model: string }>("/chat/health");
  const [historyOpen, setHistoryOpen] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function deleteConversation(id: string) {
    setDeleting(id);
    try {
      await api(`/chat/conversations/${id}`, { method: "DELETE" });
      if (assistant.conversationId === id) assistant.startNew();
      await assistant.refreshConversations();
      toast("Conversation deleted", "info");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not delete conversation", "error");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 border-b border-white/[0.055] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md ai-mark shadow-[0_10px_28px_-14px_rgba(139,123,247,0.95)]">
            <Sparkles className="h-4 w-4" strokeWidth={2.1} />
          </span>
          <div className="min-w-0">
            <p className="ai-text text-[9.5px] font-semibold uppercase tracking-[0.22em]">AeroPilot AI</p>
            <h1 className="mt-1.5 font-display text-[23px] font-semibold leading-none tracking-tight text-white sm:text-[28px]">
              Operations coordinator
            </h1>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-slate-400">
              Gemini reads the live operations database through secure backend tools. Data changes always require
              your confirmation.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          <Badge tone={health.data?.configured ? "emerald" : "amber"}>
            {health.data?.configured ? "Gemini connected" : "Gemini not configured"}
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setHistoryOpen((value) => !value)}
            icon={<PanelLeftClose className="h-3.5 w-3.5" />}
          >
            {historyOpen ? "Hide history" : "Show history"}
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={assistant.startNew}
            icon={<SquarePen className="h-3.5 w-3.5" />}
          >
            New conversation
          </Button>
        </div>
      </div>

      {health.data && !health.data.configured ? (
        <InlineAlert tone="warning">
          <div className="flex items-start gap-2">
            <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <p className="font-medium text-amber-200">The assistant needs a Gemini API key.</p>
              <p className="mt-0.5 text-amber-200/70">
                Add <code className="rounded bg-white/10 px-1">GEMINI_API_KEY</code> and{" "}
                <code className="rounded bg-white/10 px-1">GEMINI_MODEL</code> to the backend{" "}
                <code className="rounded bg-white/10 px-1">.env</code>, then restart the API server. The dashboard and
                database remain fully usable without it.
              </p>
            </div>
          </div>
        </InlineAlert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[248px_1fr]">
        {historyOpen ? (
          <Panel className="hidden flex-col overflow-hidden lg:flex">
            <div className="border-b border-white/[0.06] px-3.5 py-3">
              <SectionTitle
                title="Conversations"
                subtitle="Your recent sessions"
                action={<Badge tone="neutral">{assistant.conversations.length}</Badge>}
              />
            </div>
            <div className="max-h-[420px] flex-1 overflow-y-auto p-2">
              {assistant.conversations.length ? (
                assistant.conversations.map((conversation) => {
                  const active = assistant.conversationId === conversation.id;
                  return (
                    <div
                      key={conversation.id}
                      className={`group mb-1 rounded-lg border px-2.5 py-2 transition ${
                        active
                          ? "border-cyanx-500/30 bg-cyanx-500/[0.06]"
                          : "border-transparent hover:border-white/[0.07] hover:bg-white/[0.03]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => assistant.loadConversation(conversation.id)}
                        className="block w-full text-left"
                      >
                        <p className="truncate text-[11.5px] font-medium text-slate-200">{conversation.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-500">
                          {conversation.preview || "No messages yet"}
                        </p>
                        <p className="mt-1 text-[9px] text-slate-600">{formatDateTime(conversation.updatedAt)}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteConversation(conversation.id)}
                        disabled={deleting === conversation.id}
                        className="mt-1 inline-flex items-center gap-1 text-[9.5px] text-slate-600 opacity-0 transition hover:text-rose-300 group-hover:opacity-100"
                      >
                        <Trash2 className="h-2.5 w-2.5" /> Delete
                      </button>
                    </div>
                  );
                })
              ) : (
                <p className="px-2 py-6 text-center text-[10.5px] text-slate-500">No saved conversations yet.</p>
              )}
            </div>

            <div className="space-y-2 border-t border-white/[0.06] p-3">
              <button
                onClick={assistant.startNew}
                className="flex w-full items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-left text-[11px] text-slate-300 transition hover:border-cyanx-500/30 hover:text-cyanx-300"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" /> Start a fresh session
              </button>
              <button
                onClick={assistant.clearConversation}
                className="flex w-full items-center gap-2 rounded-lg border border-white/[0.06] px-2.5 py-2 text-left text-[11px] text-slate-500 transition hover:border-rose-400/25 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear current conversation
              </button>
            </div>

            <div className="border-t border-white/[0.06] p-3.5">
              <p className="mb-2 flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.14em] text-slate-600">
                <ShieldCheck className="h-3 w-3" /> Guardrails
              </p>
              <ul className="space-y-1.5 text-[10px] leading-relaxed text-slate-500">
                <li>Reads only through validated backend tools.</li>
                <li>No raw SQL, no direct database access.</li>
                <li>Writes require your explicit confirmation.</li>
                <li>Passenger contact data is never returned.</li>
                <li>Every change is written to the audit log.</li>
              </ul>
            </div>
          </Panel>
        ) : null}

        <Panel className="flex h-[calc(100dvh-20rem)] min-h-[440px] flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-md ai-mark shadow-[0_6px_18px_-10px_rgba(139,123,247,0.9)]">
                <Sparkles className="h-4 w-4" strokeWidth={2.1} />
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-night-900 bg-jade-400" />
              </div>
              <div>
                <p className="font-display text-[12.5px] font-semibold leading-none text-white">
                  AeroPilot <span className="ai-text">AI</span>
                </p>
                <p className="mt-1 text-[9.5px] text-slate-500">
                  {assistant.status ?? "Online · operations data ready"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {health.loading ? <Spinner /> : null}
              <Badge tone="cyan" className="gap-1.5">
                <Cpu className="h-3 w-3" />
                {health.data?.model ?? "gemini"}
              </Badge>
            </div>
          </div>

          <ChatPanel assistant={assistant} variant="page" />
        </Panel>
      </div>

      <p className="text-[10px] leading-relaxed text-slate-600">
        AeroPilot AI answers only from records in this simulated operations database. It is not connected to real-world
        aviation systems and must not be used for operational decisions outside this demo.
      </p>
    </div>
  );
}
