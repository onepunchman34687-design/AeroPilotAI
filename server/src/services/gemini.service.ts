import { GoogleGenAI } from "@google/genai";
import { format } from "date-fns";
import type { AuthUser } from "../lib/auth";
import { env, aiConfigured } from "../lib/env";
import { HttpError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { allDeclarations, executePendingAction, prepareAction, runReadTool } from "../tools/registry";

export type AssistantEvent =
  | { type: "start"; conversationId: string; messageId: string }
  | { type: "status"; label: string; tool: string }
  | { type: "token"; text: string }
  | { type: "action"; action: { id: string; summary: string; tool: string } }
  | { type: "done"; conversationId: string; text: string }
  | { type: "error"; message: string };

const MAX_TOOL_ROUNDS = 5;
const HISTORY_LIMIT = 30;

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.geminiApiKey, httpOptions: { apiVersion: "v1beta" } });
  }
  return geminiClient;
}

export function assistantConfigured(): boolean {
  return aiConfigured();
}

const systemInstruction = () => {
  const today = new Date();
  return `You are AeroPilot AI, the duty operations coordinator in the NOC of AeroPilot Airways.

Today is ${format(today, "EEEE, dd MMMM yyyy")} (${format(today, "yyyy-MM-dd")}), timezone Asia/Kolkata (IST).
This is a SIMULATED airline operations environment with fictional data.

DATA RULES:
1. Every value you state MUST come from a tool result. Never guess or remember operational data.
2. If a tool errors or returns no matches, say so plainly.
3. Never invent flight numbers. Use AI-<number> and resolve with tools.
4. Never expose passenger contact data. Share only name, seat, class, check-in/boarding state.

OPERATIONAL ACTIONS:
- Use action tools: update_flight_status, reschedule_flight, assign_gate, assign_aircraft, update_checkin_status.
- Calling an action only prepares a confirmation card. It is NOT executed until the operator confirms.
- Never report a change as done unless a tool result says it executed.
- If a guard rejects an action, explain the reason and propose an alternative.
- Check real constraints: gate availability, aircraft capacity, overlapping assignments.

STYLE:
- Professional, calm, concise NOC tone. Lead with the answer, then supporting detail.
- Use compact Markdown tables for 3+ records. Times as HH:mm local.
- Round percentages to whole numbers. Mention the total.
- Prefer 60–140 words unless a full briefing is requested.
- Offer one relevant follow-up when useful.
- Use **bold**, short bullet lists and tables. No HTML.
`;
};

export interface ChatRunResult {
  conversationId: string;
  text: string;
  pendingActions: Array<{ id: string; summary: string; tool: string }>;
}

export async function ensureConversation(id: string | undefined, user: AuthUser, title?: string) {
  if (id) {
    const existing = await prisma.chatConversation.findUnique({ where: { id } });
    if (existing) return existing;
  }
  return prisma.chatConversation.create({
    data: {
      userId: user.id,
      title: (title ?? "New conversation").slice(0, 80),
    },
  });
}

export async function streamAssistant(params: {
  conversationId?: string;
  user: AuthUser;
  message: string;
  emit: (event: AssistantEvent) => void;
}): Promise<ChatRunResult> {
  const { user, message, emit } = params;
  const conversation = await ensureConversation(params.conversationId, user, message);
  emit({ type: "start", conversationId: conversation.id, messageId: conversation.id });

  const history = await prisma.chatMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: HISTORY_LIMIT,
  });

  await prisma.chatMessage.create({
    data: { conversationId: conversation.id, role: "user", content: message },
  });

  if (history.length === 0) {
    await prisma.chatConversation.update({
      where: { id: conversation.id },
      data: { title: message.slice(0, 60) },
    });
  }

  const ai = getGeminiClient();
  const model = env.geminiModel;
  const contents = (history.map((m) => (m.role === "user"
    ? { role: "user", parts: [{ text: m.content }] }
    : m.role === "assistant" && m.content.trim().length > 0
      ? { role: "model", parts: [{ text: m.content }] }
      : null)).filter((c) => c) as any[]) || [];
  contents.push({ role: "user", parts: [{ text: message }] });

  let pendingActions: Array<{ id: string; summary: string; tool: string }> = [];
  let finalText = "";

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      let geminiStream: any = null;

      try {
        const stream = await ai.models.generateContentStream({
          model,
          contents: contents as any,
          config: {
            systemInstruction: systemInstruction(),
            temperature: 0.35,
            maxOutputTokens: 2048,
            tools: allDeclarations() as any,
          },
        });
        geminiStream = stream;
      } catch (error: any) {
        const msg = error.message || "Assistant error";
        emit({ type: "error", message: msg });
        throw error;
      }

      if (!geminiStream) break;

      let roundText = "";
      const calls: Array<{ name: string; args: Record<string, unknown>; id?: string; ok?: boolean }> = [];

      for await (const chunk of geminiStream as any) {
        const text = typeof chunk?.text === "string" ? chunk.text : "";
        if (text) {
          roundText += text;
          emit({ type: "token", text });
        }
        if (chunk?.functionCalls && Array.isArray(chunk.functionCalls)) {
          for (const c of chunk.functionCalls) {
            if (c?.name) calls.push({ name: c.name, args: c.args ?? {}, id: c.id });
          }
        }
      }

      if (roundText) {
        if (finalText) finalText += "\n\n";
        finalText += roundText;
      }

      if (calls.length === 0) break;

      // Build model parts with function calls
      const modelParts: Array<Record<string, unknown>> = [];
      if (roundText) modelParts.push({ text: roundText });
      for (const call of calls) {
        modelParts.push({ functionCall: { name: call.name, args: call.args, id: call.id } });
      }
      contents.push({ role: "model", parts: modelParts });

      // Execute tool calls
      const responseParts: Array<Record<string, unknown>> = [];
      for (const call of calls) {
        emit({
          type: "status",
          label: `Working with operations data: ${call.name}`,
          tool: call.name,
        });
        let response: unknown;
        try {
          const prepared = await prepareIfAction(call.name, call.args, user, conversation.id);
          if (prepared) {
            response = prepared.toolResponse;
            pendingActions.push(prepared.action);
            emit({ type: "action", action: prepared.action });
          } else {
            response = await runReadTool(call.name, call.args, { user });
          }
        } catch (error: any) {
          const msg = error.message || "Tool failed";
          response = { error: msg };
        }
        calls.push({ name: call.name, args: call.args, ok: !!(response as any)?.error as any });
        responseParts.push({
          functionResponse: {
            name: call.name,
            response: typeof response === "object" && !Array.isArray(response)
              ? response
              : { value: response ?? null },
            id: call.id,
          },
        });
      }
      contents.push({ role: "user", parts: responseParts });

      if (round === MAX_TOOL_ROUNDS - 1) {
        emit({ type: "token", text: "\n\nI reached my tool-call limit. Please narrow the question." });
      }
    }

    if (!finalText.trim()) {
      finalText = "I could not produce an answer for that request. Please try rephrasing it.";
      emit({ type: "token", text: finalText });
    }

    await prisma.chatMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: finalText.trim(),
        toolCalls: finalText.trim() ? JSON.stringify([{ name: "none", args: {}, ok: true }]) : null,
      },
    });
    await prisma.chatConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    emit({ type: "done", conversationId: conversation.id, text: finalText.trim() });
    return { conversationId: conversation.id, text: finalText.trim(), pendingActions };
  } catch (error: any) {
    const message = error.message || "Assistant hit an error";
    emit({ type: "error", message: message });
    throw error;
  }
}

async function prepareIfAction(
  name: string,
  args: Record<string, unknown>,
  user: AuthUser,
  conversationId: string,
): Promise<{ toolResponse: unknown; action: { id: string; summary: string; tool: string } } | null> {
  const { getActionTool } = await import("../tools/registry");
  if (!getActionTool(name)) return null;
  const prepared = await prepareAction(name, args, { user, conversationId });
  return {
    toolResponse: prepared,
    action: { id: prepared.action_id, summary: prepared.proposed_action, tool: name },
  };
}

function unwrapToolResponse(response: unknown): Record<string, unknown> {
  if (response && typeof response === "object" && !Array.isArray(response)) {
    return response as Record<string, unknown>;
  }
  if (Array.isArray(response)) return { items: response };
  return { value: response ?? null };
}

export async function confirmAssistantAction(actionId: string, user: AuthUser) {
  return executePendingAction(actionId, { user });
}

export async function getConversationMessages(conversationId: string) {
  const conversation = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      pending: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!conversation) throw new HttpError(404, "Conversation not found");
  return conversation;
}