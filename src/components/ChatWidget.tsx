import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Maximize2, Sparkles, SquarePen, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAssistant } from "../hooks/useAssistant";
import { ChatPanel } from "./ChatPanel";
import { cn } from "../lib/utils";

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const assistant = useAssistant("aeropilot.chat.widget");
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (open && !hasOpened) setHasOpened(true);
  }, [open, hasOpened]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close AeroPilot AI assistant" : "Open AeroPilot AI assistant"}
        className={cn(
          "chat-fab group flex h-12 items-center gap-2 rounded-full border border-ai-300/30 bg-gradient-to-br from-ai-400 via-ai-500 to-signal-500 px-4 text-[12.5px] font-semibold text-[color:var(--ink-on-fill)] shadow-[0_16px_44px_-16px_rgba(139,123,247,0.85)] transition duration-200 ease-smooth hover:-translate-y-0.5 hover:shadow-[0_20px_50px_-14px_rgba(139,123,247,0.9)] active:translate-y-0",
          open && "pointer-events-none opacity-0",
        )}
      >
        <span className="relative flex h-6 w-6 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-night-950/20 animate-pulse-ring" />
          <Sparkles className="h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
        </span>
        <span className="hidden sm:inline">Ask AeroPilot</span>
        <span className="sm:hidden">AI</span>
      </button>

      {open ? (
        <div className="chat-pop glass flex flex-col overflow-hidden rounded-2xl animate-fade-up sm:h-[600px] sm:w-[400px]">
          <div className="flex items-center gap-2.5 border-b border-white/[0.055] px-4 py-3">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-md ai-mark shadow-[0_6px_18px_-10px_rgba(139,123,247,0.9)]">
              <Sparkles className="h-4 w-4" strokeWidth={2} />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-night-900 bg-jade-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[12.5px] font-semibold leading-none text-white">
                AeroPilot <span className="ai-text">AI</span>
              </p>
              <p className="mt-1 text-[9px] uppercase leading-none tracking-[0.18em] text-slate-500">
                Operations coordinator
              </p>
            </div>
            <button
              onClick={() => {
                assistant.startNew();
              }}
              aria-label="New conversation"
              title="New conversation"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              <SquarePen className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => {
                setOpen(false);
                navigate("/assistant");
              }}
              aria-label="Open full assistant"
              title="Open full assistant"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {hasOpened ? <ChatPanel assistant={assistant} variant="widget" /> : null}
        </div>
      ) : null}
    </>
  );
}
