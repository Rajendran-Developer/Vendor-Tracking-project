import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { invoiceSchema } from "@/lib/validation/invoice";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

function computeTotals(items: { quantity: number; unitPrice: number; taxPercent: number }[], cgst: number, sgst: number, igst: number, otherTax: number, discount: number) {
  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const itemTax = items.reduce((sum, it) => sum + it.quantity * it.unitPrice * (it.taxPercent / 100), 0);
  const totalAmount = subtotal - discount + itemTax + cgst + sgst + igst + otherTax;
  return { subtotal, totalAmount };
}

export async function GET(request: Request) {
  try {
    await requirePermission("invoice.read");
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const vendorId = searchParams.get("vendorId");
    const overdue = searchParams.get("overdue") === "true";

    const invoices = await prisma.invoice.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(vendorId ? { vendorId } : {}),
        ...(overdue ? { dueDate: { lt: new Date() }, status: { in: ["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"] } } : {}),
      },
      include: { vendor: true, purchaseOrder: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ invoices });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("invoice.create");
    const body = await request.json();
    const parsed = invoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid invoice data" }, { status: 400 });
    }
    const { items, vendorId, invoiceNumber, purchaseOrderId, ...rest } = parsed.data;

    const existing = await prisma.invoice.findUnique({ where: { vendorId_invoiceNumber: { vendorId, invoiceNumber } } });
    if (existing) {
      return NextResponse.json(
        { error: `Invoice ${invoiceNumber} already exists for this vendor. Contact an administrator if this is intentional.` },
        { status: 409 }
      );
    }

    const { subtotal, totalAmount } = computeTotals(items, rest.cgst, rest.sgst, rest.igst, rest.otherTax, rest.discount);
    const invoiceId = await nextNumber(NUMBER_KEYS.INVOICE.key, NUMBER_KEYS.INVOICE.prefix);

    const invoice = await prisma.invoice.create({
      data: {
        ...rest,
        invoiceId,
        invoiceNumber,
        vendorId,
        purchaseOrderId: purchaseOrderId || null,
        subtotal,
        totalAmount,
        // No approval gate: an invoice is payable as soon as it's recorded.
        // 3-way match is still available as an informational check, not a
        // blocking requirement, when a PO happens to be linked.
        status: "APPROVED",
        source: "MANUAL",
        createdById: session.userId,
        items: {
          create: items.map((it) => ({
            purchaseOrderItemId: it.purchaseOrderItemId || null,
            itemName: it.itemName,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            taxPercent: it.taxPercent,
            total: it.quantity * it.unitPrice * (1 + it.taxPercent / 100),
          })),
        },
      },
      include: { items: true, vendor: true },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "INVOICE_CREATED",
      entityType: "Invoice",
      entityId: invoice.id,
      newValue: invoice,
      request,
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
