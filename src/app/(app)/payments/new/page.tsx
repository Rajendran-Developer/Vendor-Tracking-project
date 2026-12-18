import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { PaymentForm } from "../payment-form";

export default async function NewPaymentPage() {
  await requirePagePermission("payment.create");

  const invoices = await prisma.invoice.findMany({
    where: { status: { in: ["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"] } },
    include: { vendor: true, payments: true },
    orderBy: { dueDate: "asc" },
  });

  const vendorMap = new Map<string, { id: string; companyName: string }>();
  for (const inv of invoices) vendorMap.set(inv.vendorId, { id: inv.vendorId, companyName: inv.vendor.companyName });

  const outstandingInvoices = invoices.map((inv) => {
    const paid = inv.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    return {
      id: inv.id,
      invoiceId: inv.invoiceId,
      vendorId: inv.vendorId,
      totalAmount: Number(inv.totalAmount),
      remaining: Number(inv.totalAmount) - paid,
      dueDate: inv.dueDate,
    };
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Record Payment</h1>
        <p className="text-sm text-muted-foreground">Allocate a payment across one or more approved invoices</p>
      </div>
      <PaymentForm vendors={[...vendorMap.values()]} invoices={outstandingInvoices} />
    </div>
  );
}
