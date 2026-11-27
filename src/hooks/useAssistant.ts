import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError, streamChat } from "../lib/api";
import type { ChatAction, ChatMessage, ConversationSummary } from "../lib/types";

export interface AssistantMessage extends ChatMessage {
  streaming?: boolean;
}

interface ConversationResponse {
  conversation: {
    id: string;
    title: string;
    messages: Array<{ id: string; role: "user" | "assistant" | "system"; content: string; createdAt: string }>;
    pendingActions: Array<{ id: string; tool: string; summary: string; status: ChatAction["status"]; createdAt: string }>;
  };
}

const STARTER_MESSAGE: AssistantMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "**AeroPilot AI online.** I'm your operations coordinator for today's simulated network.\n\nI can pull live records from the flight, passenger, fleet and gate databases — and prepare administrative changes for you to confirm.\n\nTry: *\"Summarise today's operations\"* or *\"Which flights are delayed?\"*",
  createdAt: new Date().toISOString(),
};

export function useAssistant(storageKey: string) {
  const [conversationId, setConversationId] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem(storageKey) ?? undefined;
    } catch {
      return undefined;
    }
  });
  const [messages, setMessages] = useState<AssistantMessage[]>([STARTER_MESSAGE]);
  const [actions, setActions] = useState<ChatAction[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const rememberConversation = useCallback(
    (id: string | undefined) => {
      setConversationId(id);
      try {
        if (id) localStorage.setItem(storageKey, id);
        else localStorage.removeItem(storageKey);
      } catch {
        // storage unavailable
      }
    },
    [storageKey],
  );

  const refreshConversations = useCallback(async () => {
    try {
      const data = await api<{ conversations: ConversationSummary[] }>("/chat/conversations");
      setConversations(data.conversations);
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  const loadConversation = useCallback(
    async (id: string) => {
      try {
        setBusy(true);
        setError(null);
        const data = await api<ConversationResponse>(`/chat/conversations/${id}`);
        setMessages(
          data.conversation.messages.map((message) => ({
            id: message.id,
            role: message.role,
            content: message.content,
            createdAt: message.createdAt,
          })),
        );
        setActions(
          data.conversation.pendingActions.map((action) => ({
            id: action.id,
            tool: action.tool,
            summary: action.summary,
            status: action.status,
          })),
        );
        rememberConversation(id);
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setBusy(false);
      }
    },
    [rememberConversation],
  );

  useEffect(() => {
    if (conversationId && messages.length === 1) {
      loadConversation(conversationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback(
    async (rawMessage: string) => {
      const message = rawMessage.trim();
      if (!message || busy) return;

      setError(null);
      setBusy(true);
      setStatus("Connecting to operations data");
      const userMessage: AssistantMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: message,
        createdAt: new Date().toISOString(),
      };
      const assistantId = `a-${Date.now()}`;
      const assistantMessage: AssistantMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
        streaming: true,
      };
      setMessages((current) => [...current, userMessage, assistantMessage]);

      const patchAssistant = (updater: (message: AssistantMessage) => AssistantMessage) => {
        setMessages((current) => current.map((item) => (item.id === assistantId ? updater(item) : item)));
      };

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamChat({
          message,
          conversationId,
          signal: controller.signal,
          onEvent: (event) => {
            if (event.type === "start") {
              rememberConversation(event.conversationId);
            } else if (event.type === "status") {
              setStatus(event.label);
            } else if (event.type === "token") {
              setStatus(null);
              patchAssistant((item) => ({ ...item, content: item.content + event.text }));
            } else if (event.type === "action") {
              setActions((current) => [...current, event.action]);
            } else if (event.type === "done") {
              setStatus(null);
              patchAssistant((item) => ({ ...item, content: event.text, streaming: false }));
            } else if (event.type === "error") {
              setError(event.message);
              patchAssistant((item) => ({
                ...item,
                content: item.content || "_The assistant could not answer that request._",
                streaming: false,
              }));
            }
          },
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(formatApiError(err));
        }
        patchAssistant((item) => ({
          ...item,
          content: item.content || "_No response received._",
          streaming: false,
        }));
      } finally {
        setStatus(null);
        setBusy(false);
        abortRef.current = null;
        patchAssistant((item) => ({ ...item, streaming: false }));
        refreshConversations();
      }
    },
    [busy, conversationId, refreshConversations, rememberConversation],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setStatus(null);
  }, []);

  const confirmAction = useCallback(async (id: string) => {
    try {
      const result = await api<{ status: string; summary: string }>(`/chat/actions/${id}/confirm`, {
        method: "POST",
      });
      setActions((current) =>
        current.map((action) => (action.id === id ? { ...action, status: "EXECUTED" as const } : action)),
      );
      setMessages((current) => [
        ...current,
        {
          id: `exec-${id}`,
          role: "assistant",
          content: `✅ **Action executed** — ${result.summary}\n\nThe change is persisted in the operations database and recorded in the audit log.`,
          createdAt: new Date().toISOString(),
        },
      ]);
      return result;
    } catch (err) {
      setError(formatApiError(err));
      throw err;
    }
  }, []);

  const rejectAction = useCallback(async (id: string) => {
    try {
      await api(`/chat/actions/${id}/reject`, { method: "POST" });
      setActions((current) =>
        current.map((action) => (action.id === id ? { ...action, status: "REJECTED" as const } : action)),
      );
    } catch (err) {
      setError(formatApiError(err));
    }
  }, []);

  const clearConversation = useCallback(async () => {
    abortRef.current?.abort();
    if (conversationId) {
      try {
        await api(`/chat/conversations/${conversationId}`, { method: "DELETE" });
      } catch {
        // conversation may already be gone
      }
    }
    setMessages([STARTER_MESSAGE]);
    setActions([]);
    setError(null);
    setStatus(null);
    setBusy(false);
    rememberConversation(undefined);
    refreshConversations();
  }, [conversationId, refreshConversations, rememberConversation]);

  const startNew = useCallback(() => {
    abortRef.current?.abort();
    setMessages([STARTER_MESSAGE]);
    setActions([]);
    setError(null);
    setStatus(null);
    setBusy(false);
    rememberConversation(undefined);
  }, [rememberConversation]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return {
    messages,
    actions,
    busy,
    status,
    error,
    conversationId,
    conversations,
    send,
    stop,
    clearConversation,
    startNew,
    loadConversation,
    confirmAction,
    rejectAction,
    refreshConversations,
    setError,
  };
}
