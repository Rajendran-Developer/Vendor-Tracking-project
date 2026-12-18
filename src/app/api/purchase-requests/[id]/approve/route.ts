import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("purchase_request.approve");
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const comment: string | undefined = body?.comment;

    const pr = await prisma.purchaseRequest.findUnique({ where: { id } });
    if (!pr) return NextResponse.json({ error: "Purchase request not found." }, { status: 404 });
    if (!["SUBMITTED", "MANAGER_APPROVAL", "IT_APPROVAL"].includes(pr.status)) {
      return NextResponse.json({ error: "This request is not awaiting approval." }, { status: 400 });
    }

    const [updated] = await prisma.$transaction([
      prisma.purchaseRequest.update({ where: { id }, data: { status: "APPROVED" } }),
      prisma.approvalAction.create({
        data: {
          entityType: "PURCHASE_REQUEST",
          entityId: id,
          actionById: session.userId,
          action: "APPROVED",
          status: "APPROVED",
          comment,
        },
      }),
    ]);

    await writeAuditLog({
      userId: session.userId,
      action: "PURCHASE_REQUEST_APPROVED",
      entityType: "PurchaseRequest",
      entityId: id,
      oldValue: { status: pr.status },
      newValue: { status: "APPROVED" },
      request,
    });

    return NextResponse.json({ purchaseRequest: updated });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
