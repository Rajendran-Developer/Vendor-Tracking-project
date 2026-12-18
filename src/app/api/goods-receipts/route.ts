import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { grnSchema } from "@/lib/validation/grn";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  try {
    await requirePermission("grn.read");
    const { searchParams } = new URL(request.url);
    const purchaseOrderId = searchParams.get("purchaseOrderId");
    const goodsReceipts = await prisma.goodsReceipt.findMany({
      where: purchaseOrderId ? { purchaseOrderId } : undefined,
      include: { items: { include: { purchaseOrderItem: true } }, purchaseOrder: { include: { vendor: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ goodsReceipts });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("grn.create");
    const body = await request.json();
    const parsed = grnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid GRN data" }, { status: 400 });
    }

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: parsed.data.purchaseOrderId },
      include: { items: true, goodsReceipts: { include: { items: true } } },
    });
    if (!po) return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
    if (!["SENT", "APPROVED", "PARTIALLY_DELIVERED"].includes(po.status)) {
      return NextResponse.json({ error: "Goods can only be received against a sent purchase order." }, { status: 400 });
    }

    for (const item of parsed.data.items) {
      const poItem = po.items.find((i) => i.id === item.purchaseOrderItemId);
      if (!poItem) return NextResponse.json({ error: "Invalid purchase order item." }, { status: 400 });
      const alreadyReceived = po.goodsReceipts
        .flatMap((g) => g.items)
        .filter((i) => i.purchaseOrderItemId === item.purchaseOrderItemId)
        .reduce((sum, i) => sum + Number(i.receivedQuantity), 0);
      const remaining = Number(poItem.quantity) - alreadyReceived;
      if (item.receivedQuantity > remaining) {
        return NextResponse.json(
          { error: `Cannot receive more than the remaining quantity (${remaining}) for "${poItem.itemName}".` },
          { status: 400 }
        );
      }
    }

    const grnNumber = await nextNumber(NUMBER_KEYS.GOODS_RECEIPT.key, NUMBER_KEYS.GOODS_RECEIPT.prefix);

    const grn = await prisma.goodsReceipt.create({
      data: {
        grnNumber,
        purchaseOrderId: po.id,
        receivedById: session.userId,
        receivedDate: parsed.data.receivedDate,
        notes: parsed.data.notes,
        items: { create: parsed.data.items },
      },
      include: { items: true },
    });

    // Recompute PO delivery status from cumulative received quantities across all GRNs.
    const allReceipts = await prisma.goodsReceiptItem.findMany({
      where: { goodsReceipt: { purchaseOrderId: po.id } },
    });
    const totalOrdered = po.items.reduce((sum, i) => sum + Number(i.quantity), 0);
    const totalReceived = allReceipts.reduce((sum, i) => sum + Number(i.receivedQuantity), 0);
    const newStatus = totalReceived >= totalOrdered ? "FULLY_DELIVERED" : "PARTIALLY_DELIVERED";
    await prisma.purchaseOrder.update({ where: { id: po.id }, data: { status: newStatus } });

    await writeAuditLog({
      userId: session.userId,
      action: "GRN_CREATED",
      entityType: "GoodsReceipt",
      entityId: grn.id,
      newValue: grn,
      request,
    });

    return NextResponse.json({ goodsReceipt: grn }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
