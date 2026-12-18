import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { writeAuditLog } from "@/lib/audit";

const rejectSchema = z.object({ comment: z.string().min(3, "A reason is required to reject a request") });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("purchase_request.approve");
    const { id } = await params;
    const parsed = rejectSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "A reason is required" }, { status: 400 });
    }

    const pr = await prisma.purchaseRequest.findUnique({ where: { id } });
    if (!pr) return NextResponse.json({ error: "Purchase request not found." }, { status: 404 });
    if (["APPROVED", "COMPLETED", "REJECTED", "CANCELLED"].includes(pr.status)) {
      return NextResponse.json({ error: "This request can no longer be rejected." }, { status: 400 });
    }

    const [updated] = await prisma.$transaction([
      prisma.purchaseRequest.update({ where: { id }, data: { status: "REJECTED" } }),
      prisma.approvalAction.create({
        data: {
          entityType: "PURCHASE_REQUEST",
          entityId: id,
          actionById: session.userId,
          action: "REJECTED",
          status: "REJECTED",
          comment: parsed.data.comment,
        },
      }),
    ]);

    await writeAuditLog({
      userId: session.userId,
      action: "PURCHASE_REQUEST_REJECTED",
      entityType: "PurchaseRequest",
      entityId: id,
      oldValue: { status: pr.status },
      newValue: { status: "REJECTED", reason: parsed.data.comment },
      request,
    });

    return NextResponse.json({ purchaseRequest: updated });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
