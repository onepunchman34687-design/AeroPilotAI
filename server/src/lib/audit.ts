import { prisma } from "./prisma";
import type { AuthUser } from "./auth";

export interface AuditInput {
  user?: AuthUser | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: string | null;
  source?: "API" | "AI_ASSISTANT";
}

/** Persist an administrative change. Never throws: auditing must not break an operation. */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.user?.id ?? null,
        userName: input.user?.name ?? "AeroPilot AI",
        role: input.user?.role ?? "SYSTEM",
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        details: input.details ?? null,
        source: input.source ?? "API",
      },
    });
  } catch (error) {
    console.error("[audit] failed to write audit log", error);
  }
}

export async function listAuditLogs(limit = 60) {
  return prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
  });
}
