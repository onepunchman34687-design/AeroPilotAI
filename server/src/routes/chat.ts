import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../lib/auth";
import { asyncHandler, HttpError, notFound } from "../lib/http";
import { env } from "../lib/env";
import {
  assistantConfigured,
  confirmAssistantAction,
  getConversationMessages,
  streamAssistant,
} from "../services/gemini.service";
import { rejectPendingAction } from "../tools/registry";

export const chatRouter = Router();

const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many assistant requests. Wait a minute and try again." },
});

chatRouter.get("/health", (_req, res) => {
  res.json({
    configured: assistantConfigured(),
    model: env.geminiModel,
    simulatedEnvironment: true,
  });
});

chatRouter.use(requireAuth);

chatRouter.get(
  "/conversations",
  asyncHandler(async (req, res) => {
    const conversations = await prisma.chatConversation.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: "desc" },
      take: 25,
      include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    res.json({
      conversations: conversations.map((c) => ({
        id: c.id,
        title: c.title,
        updatedAt: c.updatedAt,
        createdAt: c.createdAt,
        preview: c.messages[0]?.content.slice(0, 120) ?? "",
        messageCount: undefined,
      })),
    });
  }),
);

chatRouter.get(
  "/conversations/:id",
  asyncHandler(async (req, res) => {
    const conversation = await getConversationMessages(req.params.id);
    if (conversation.userId && conversation.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw new HttpError(403, "This conversation belongs to another operator");
    }
    res.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messages: conversation.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          toolCalls: m.toolCalls ? JSON.parse(m.toolCalls) : null,
          createdAt: m.createdAt,
        })),
        pendingActions: conversation.pending.map((p) => ({
          id: p.id,
          tool: p.toolName,
          summary: p.summary,
          status: p.status,
          createdAt: p.createdAt,
        })),
      },
    });
  }),
);

chatRouter.delete(
  "/conversations/:id",
  asyncHandler(async (req, res) => {
    const conversation = await prisma.chatConversation.findUnique({ where: { id: req.params.id } });
    if (!conversation) throw notFound("Conversation not found");
    if (conversation.userId && conversation.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw new HttpError(403, "This conversation belongs to another operator");
    }
    await prisma.chatConversation.delete({ where: { id: conversation.id } });
    res.json({ ok: true });
  }),
);

chatRouter.post(
  "/",
  chatLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        message: z.string().min(1, "Message cannot be empty").max(4000),
        conversationId: z.string().optional(),
      })
      .parse(req.body);

    if (!assistantConfigured()) {
      throw new HttpError(
        503,
        "AeroPilot AI is not connected. Add GEMINI_API_KEY to the backend .env file and restart the API server.",
      );
    }

    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const send = (event: unknown) => {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      await streamAssistant({
        conversationId: body.conversationId,
        user: req.user!,
        message: body.message,
        emit: send,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Assistant error";
      console.error("[chat] stream failed:", message);
    } finally {
      if (!res.writableEnded) {
        res.write("data: [DONE]\n\n");
        res.end();
      }
    }
  }),
);

chatRouter.post(
  "/actions/:id/confirm",
  asyncHandler(async (req, res) => {
    const result = await confirmAssistantAction(req.params.id, req.user!);
    res.json(result);
  }),
);

chatRouter.post(
  "/actions/:id/reject",
  asyncHandler(async (req, res) => {
    const result = await rejectPendingAction(req.params.id, { user: req.user! });
    res.json(result);
  }),
);

chatRouter.get(
  "/actions/:id",
  asyncHandler(async (req, res) => {
    const action = await prisma.pendingAction.findUnique({ where: { id: req.params.id } });
    if (!action) throw notFound("Action not found");
    res.json({
      action: {
        id: action.id,
        tool: action.toolName,
        summary: action.summary,
        status: action.status,
        result: action.result ? JSON.parse(action.result) : null,
        createdAt: action.createdAt,
      },
    });
  }),
);
