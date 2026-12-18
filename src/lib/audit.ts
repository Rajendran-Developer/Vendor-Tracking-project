import "server-only";
import { prisma } from "@/lib/prisma";

export async function writeAuditLog(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValue?: unknown;
  newValue?: unknown;
  request?: Request;
}) {
  const { userId, action, entityType, entityId, oldValue, newValue, request } = params;
  await prisma.auditLog.create({
    data: {
      userId: userId ?? null,
      action,
      entityType,
      entityId,
      oldValue: oldValue === undefined ? undefined : JSON.parse(JSON.stringify(oldValue)),
      newValue: newValue === undefined ? undefined : JSON.parse(JSON.stringify(newValue)),
      ipAddress: request?.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request?.headers.get("user-agent") ?? undefined,
    },
  });
}
