import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { writeAuditLog } from "@/lib/audit";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("po.read");
    const { id } = await params;
    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        vendor: true,
        items: true,
        purchaseRequest: true,
        quotation: true,
        goodsReceipts: { include: { items: { include: { purchaseOrderItem: true } } } },
        invoices: true,
      },
    });
    if (!po) return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
    return NextResponse.json({ purchaseOrder: po });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

const transitionSchema = z.object({
  action: z.enum(["submit", "approve", "send", "cancel"]),
});

// No approval gate: "send" is allowed straight from DRAFT (submit/approve
// remain available for teams that want them, but aren't required).
const TRANSITIONS: Record<string, { from: string[]; to: string; permission: "po.update" | "po.approve" | "po.cancel" }> = {
  submit: { from: ["DRAFT"], to: "SUBMITTED", permission: "po.update" },
  approve: { from: ["SUBMITTED"], to: "APPROVED", permission: "po.approve" },
  send: { from: ["DRAFT", "SUBMITTED", "APPROVED"], to: "SENT", permission: "po.update" },
  cancel: { from: ["DRAFT", "SUBMITTED", "APPROVED"], to: "CANCELLED", permission: "po.cancel" },
};

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = transitionSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid action." }, { status: 400 });

    const transition = TRANSITIONS[parsed.data.action];
    const session = await requirePermission(transition.permission);

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
    if (!transition.from.includes(po.status)) {
      return NextResponse.json({ error: `Cannot ${parsed.data.action} a purchase order in ${po.status} status.` }, { status: 400 });
    }

    const updated = await prisma.purchaseOrder.update({ where: { id }, data: { status: transition.to as never } });

    await writeAuditLog({
      userId: session.userId,
      action: `PURCHASE_ORDER_${parsed.data.action.toUpperCase()}`,
      entityType: "PurchaseOrder",
      entityId: id,
      oldValue: { status: po.status },
      newValue: { status: transition.to },
      request,
    });

    return NextResponse.json({ purchaseOrder: updated });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
