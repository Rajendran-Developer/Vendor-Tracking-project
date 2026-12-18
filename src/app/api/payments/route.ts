import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { paymentSchema } from "@/lib/validation/payment";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  try {
    await requirePermission("payment.read");
    const { searchParams } = new URL(request.url);
    const vendorId = searchParams.get("vendorId");
    const payments = await prisma.payment.findMany({
      where: vendorId ? { vendorId } : undefined,
      include: { vendor: true, allocations: { include: { invoice: true } } },
      orderBy: { paymentDate: "desc" },
      take: 200,
    });
    return NextResponse.json({ payments });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("payment.create");
    const parsed = paymentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payment data" }, { status: 400 });
    }
    const { vendorId, allocations, ...rest } = parsed.data;

    const allocationTotal = allocations.reduce((sum, a) => sum + a.amount, 0);
    if (Math.abs(allocationTotal - rest.amount) > 0.01) {
      return NextResponse.json({ error: "Allocated amounts must add up to the total payment amount." }, { status: 400 });
    }

    const invoices = await prisma.invoice.findMany({
      where: { id: { in: allocations.map((a) => a.invoiceId) } },
      include: { payments: true },
    });

    for (const alloc of allocations) {
      const invoice = invoices.find((i) => i.id === alloc.invoiceId);
      if (!invoice) return NextResponse.json({ error: "One of the selected invoices no longer exists." }, { status: 400 });
      if (invoice.vendorId !== vendorId) {
        return NextResponse.json({ error: `Invoice ${invoice.invoiceId} does not belong to the selected vendor.` }, { status: 400 });
      }
      if (!["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"].includes(invoice.status)) {
        return NextResponse.json({ error: `Invoice ${invoice.invoiceId} is not approved for payment.` }, { status: 400 });
      }
      const alreadyPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const remaining = Number(invoice.totalAmount) - alreadyPaid;
      if (alloc.amount > remaining + 0.01) {
        return NextResponse.json(
          { error: `Allocation of ${alloc.amount} exceeds the remaining balance (${remaining.toFixed(2)}) on invoice ${invoice.invoiceId}.` },
          { status: 400 }
        );
      }
    }

    const paymentNumber = await nextNumber(NUMBER_KEYS.PAYMENT.key, NUMBER_KEYS.PAYMENT.prefix);

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          ...rest,
          vendorId,
          paymentNumber,
          createdById: session.userId,
          allocations: { create: allocations },
        },
        include: { allocations: true },
      });

      for (const alloc of allocations) {
        const invoice = invoices.find((i) => i.id === alloc.invoiceId)!;
        const alreadyPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0) + alloc.amount;
        const newStatus = alreadyPaid >= Number(invoice.totalAmount) - 0.01 ? "PAID" : "PARTIALLY_PAID";
        await tx.invoice.update({ where: { id: alloc.invoiceId }, data: { status: newStatus } });
      }

      return created;
    });

    await writeAuditLog({
      userId: session.userId,
      action: "PAYMENT_RECORDED",
      entityType: "Payment",
      entityId: payment.id,
      newValue: payment,
      request,
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
