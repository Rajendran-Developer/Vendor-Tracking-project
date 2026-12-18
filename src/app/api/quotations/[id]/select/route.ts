import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

const selectSchema = z.object({
  justification: z.string().min(10, "Explain why this vendor was selected (not just lowest price)"),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("quotation.select");
    const { id } = await params;
    const parsed = selectSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Justification is required" }, { status: 400 });
    }

    const quotation = await prisma.quotation.findUnique({
      where: { id },
      include: { items: true, purchaseRequest: true, purchaseOrder: true },
    });
    if (!quotation) return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    if (quotation.purchaseOrder) {
      return NextResponse.json({ error: "A purchase order already exists for this quotation." }, { status: 400 });
    }

    const poNumber = await nextNumber(NUMBER_KEYS.PURCHASE_ORDER.key, NUMBER_KEYS.PURCHASE_ORDER.prefix);

    const [, , po] = await prisma.$transaction([
      prisma.quotation.update({
        where: { id },
        data: { status: "SELECTED", isRecommended: true, selectionJustification: parsed.data.justification },
      }),
      prisma.quotation.updateMany({
        where: { purchaseRequestId: quotation.purchaseRequestId, id: { not: id } },
        data: { status: "REJECTED" },
      }),
      prisma.purchaseOrder.create({
        data: {
          poNumber,
          vendorId: quotation.vendorId,
          purchaseRequestId: quotation.purchaseRequestId,
          quotationId: quotation.id,
          paymentTerms: quotation.paymentTerms,
          warrantyText: quotation.warrantyText,
          subtotal: quotation.subtotal,
          discount: quotation.discount,
          taxAmount: quotation.taxAmount,
          totalAmount: quotation.totalAmount,
          status: "DRAFT",
          createdById: session.userId,
          items: {
            create: quotation.items.map((it) => ({
              itemName: it.itemName,
              description: it.specification,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              discount: it.discount,
              taxPercent: it.taxPercent,
              total: it.total,
            })),
          },
        },
        include: { items: true, vendor: true },
      }),
    ]);

    await writeAuditLog({
      userId: session.userId,
      action: "QUOTATION_SELECTED",
      entityType: "Quotation",
      entityId: id,
      newValue: { justification: parsed.data.justification, generatedPoId: po.id },
      request,
    });
    await writeAuditLog({
      userId: session.userId,
      action: "PURCHASE_ORDER_CREATED",
      entityType: "PurchaseOrder",
      entityId: po.id,
      newValue: po,
      request,
    });

    return NextResponse.json({ purchaseOrder: po });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
