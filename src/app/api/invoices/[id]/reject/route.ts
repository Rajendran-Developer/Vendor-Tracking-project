import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { writeAuditLog } from "@/lib/audit";

const rejectSchema = z.object({ reason: z.string().min(3, "A reason is required to reject an invoice") });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("invoice.reject");
    const { id } = await params;
    const parsed = rejectSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "A reason is required" }, { status: 400 });
    }

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    if (["PAID", "CANCELLED", "REJECTED"].includes(invoice.status)) {
      return NextResponse.json({ error: "This invoice can no longer be rejected." }, { status: 400 });
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: { status: "REJECTED", rejectionReason: parsed.data.reason },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "INVOICE_REJECTED",
      entityType: "Invoice",
      entityId: id,
      oldValue: { status: invoice.status },
      newValue: { status: "REJECTED", reason: parsed.data.reason },
      request,
    });

    return NextResponse.json({ invoice: updated });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
