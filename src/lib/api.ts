import type { ChatAction } from "./types";

export const TOKEN_KEY = "aeropilot.session";
export const USER_KEY = "aeropilot.user";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSession(token: string, user: unknown) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/api${path}`, { ...init, headers });
  const text = await response.text();
  const data = text ? safeJson(text) : null;

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearSession();
      if (!window.location.pathname.startsWith("/login")) window.location.assign("/login");
    }
    const message =
      (data as { error?: string })?.error || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, (data as { details?: unknown })?.details);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export type ChatStreamEvent =
  | { type: "start"; conversationId: string }
  | { type: "status"; label: string; tool: string }
  | { type: "token"; text: string }
  | { type: "action"; action: ChatAction }
  | { type: "done"; conversationId: string; text: string }
  | { type: "error"; message: string };

/**
 * POST the message and consume the server-sent event stream.
 * Returns an abort function handle via the signal argument.
 */
export async function streamChat(params: {
  message: string;
  conversationId?: string;
  onEvent: (event: ChatStreamEvent) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const token = getToken();
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message: params.message, conversationId: params.conversationId }),
    signal: params.signal,
  });

  if (!response.ok) {
    const text = await response.text();
    const parsed = safeJson(text) as { error?: string };
    throw new ApiError(parsed?.error || "The assistant is unavailable", response.status);
  }
  if (!response.body) throw new ApiError("Streaming is not supported by this browser", 500);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let split = buffer.indexOf("\n\n");
    while (split !== -1) {
      const raw = buffer.slice(0, split);
      buffer = buffer.slice(split + 2);
      const line = raw
        .split("\n")
        .find((entry) => entry.startsWith("data:"));
      if (line) {
        const payload = line.slice(5).trim();
        if (payload && payload !== "[DONE]") {
          try {
            params.onEvent(JSON.parse(payload) as ChatStreamEvent);
          } catch {
            // Ignore malformed frames; the stream continues.
          }
        }
      }
      split = buffer.indexOf("\n\n");
    }
  }
}

export function formatApiError(error: unknown): string {
  if (error instanceof ApiError) {
    if (Array.isArray(error.details)) {
      const first = error.details[0] as { path?: string; message?: string } | undefined;
      if (first?.message) return `${error.message}: ${first.message}`;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}
