import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

const commitSchema = z.object({
  invoices: z.array(
    z.object({
      vendorId: z.string(),
      invoiceNumber: z.string(),
      invoiceDate: z.string(),
      dueDate: z.string().optional().nullable(),
      purchaseOrderId: z.string().optional().nullable(),
      items: z.array(
        z.object({ itemName: z.string(), quantity: z.number(), unitPrice: z.number(), taxPercent: z.number() })
      ),
    })
  ),
});

export async function POST(request: Request) {
  try {
    const session = await requirePermission("invoice.create");
    const parsed = commitSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid import payload." }, { status: 400 });
    }

    let created = 0;
    let skipped = 0;
    const skippedReasons: string[] = [];

    for (const inv of parsed.data.invoices) {
      const dup = await prisma.invoice.findUnique({
        where: { vendorId_invoiceNumber: { vendorId: inv.vendorId, invoiceNumber: inv.invoiceNumber } },
      });
      if (dup) {
        skipped++;
        skippedReasons.push(`${inv.invoiceNumber}: already exists`);
        continue;
      }

      const subtotal = inv.items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
      const tax = inv.items.reduce((sum, it) => sum + it.quantity * it.unitPrice * (it.taxPercent / 100), 0);
      const invoiceId = await nextNumber(NUMBER_KEYS.INVOICE.key, NUMBER_KEYS.INVOICE.prefix);

      const invoice = await prisma.invoice.create({
        data: {
          invoiceId,
          invoiceNumber: inv.invoiceNumber,
          vendorId: inv.vendorId,
          purchaseOrderId: inv.purchaseOrderId || null,
          invoiceDate: new Date(inv.invoiceDate),
          dueDate: inv.dueDate ? new Date(inv.dueDate) : null,
          subtotal,
          totalAmount: subtotal + tax,
          status: "APPROVED",
          source: "EXCEL_IMPORT",
          createdById: session.userId,
          items: {
            create: inv.items.map((it) => ({
              itemName: it.itemName,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              taxPercent: it.taxPercent,
              total: it.quantity * it.unitPrice * (1 + it.taxPercent / 100),
            })),
          },
        },
      });
      created++;

      await writeAuditLog({
        userId: session.userId,
        action: "INVOICE_IMPORTED_EXCEL",
        entityType: "Invoice",
        entityId: invoice.id,
        newValue: invoice,
        request,
      });
    }

    return NextResponse.json({ created, skipped, skippedReasons });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
