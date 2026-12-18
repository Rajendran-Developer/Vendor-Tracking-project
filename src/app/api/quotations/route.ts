import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { quotationSchema } from "@/lib/validation/quotation";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

function computeItemTotal(qty: number, unitPrice: number, discount: number, taxPercent: number) {
  const base = qty * unitPrice - discount;
  const tax = base * (taxPercent / 100);
  return { base, tax, total: base + tax };
}

export async function GET(request: Request) {
  try {
    await requirePermission("quotation.read");
    const { searchParams } = new URL(request.url);
    const purchaseRequestId = searchParams.get("purchaseRequestId");
    const quotations = await prisma.quotation.findMany({
      where: purchaseRequestId ? { purchaseRequestId } : undefined,
      include: { vendor: true, items: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ quotations });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("quotation.create");
    const body = await request.json();
    const parsed = quotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid quotation data" }, { status: 400 });
    }
    const { items, purchaseRequestId, vendorId, shippingCharge, ...rest } = parsed.data;

    if (purchaseRequestId) {
      const pr = await prisma.purchaseRequest.findUnique({ where: { id: purchaseRequestId } });
      if (!pr) return NextResponse.json({ error: "Purchase request not found." }, { status: 404 });
    }

    let subtotal = 0;
    let taxAmount = 0;
    let discountTotal = 0;
    const itemsWithTotals = items.map((it) => {
      const { tax, total } = computeItemTotal(it.quantity, it.unitPrice, it.discount, it.taxPercent);
      subtotal += it.quantity * it.unitPrice;
      discountTotal += it.discount;
      taxAmount += tax;
      return { ...it, total };
    });
    const totalAmount = subtotal - discountTotal + taxAmount + shippingCharge;

    const quotationNumber = await nextNumber(NUMBER_KEYS.QUOTATION.key, NUMBER_KEYS.QUOTATION.prefix);

    const quotation = await prisma.quotation.create({
      data: {
        ...rest,
        purchaseRequestId: purchaseRequestId || undefined,
        vendorId,
        quotationNumber,
        shippingCharge,
        subtotal,
        discount: discountTotal,
        taxAmount,
        totalAmount,
        items: { create: itemsWithTotals },
      },
      include: { vendor: true, items: true },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "QUOTATION_CREATED",
      entityType: "Quotation",
      entityId: quotation.id,
      newValue: quotation,
      request,
    });

    return NextResponse.json({ quotation }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
