import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("purchase_request.read");
    const { id } = await params;
    const pr = await prisma.purchaseRequest.findUnique({
      where: { id },
      include: {
        requestedBy: true,
        department: true,
        items: { include: { category: true } },
        quotations: { include: { vendor: true, items: true } },
        purchaseOrders: true,
        documents: true,
      },
    });
    if (!pr) return NextResponse.json({ error: "Purchase request not found." }, { status: 404 });

    const approvalActions = await prisma.approvalAction.findMany({
      where: { entityType: "PURCHASE_REQUEST", entityId: id },
      include: { actionBy: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ purchaseRequest: pr, approvalActions });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
