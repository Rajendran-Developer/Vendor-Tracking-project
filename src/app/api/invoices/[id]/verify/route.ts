import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { runThreeWayMatch } from "@/lib/matching";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("invoice.verify");
    const { id } = await params;

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    if (["PAID", "REJECTED", "CANCELLED"].includes(invoice.status)) {
      return NextResponse.json({ error: "This invoice can no longer be verified." }, { status: 400 });
    }

    const result = await runThreeWayMatch(id);

    // Matching is informational here — there's no approval gate to pass
    // through, so this only records the match outcome for visibility.
    const updated = await prisma.invoice.update({
      where: { id },
      data: { matchStatus: result.status },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "INVOICE_VERIFIED",
      entityType: "Invoice",
      entityId: id,
      newValue: { matchStatus: result.status, reasons: result.reasons },
      request,
    });

    return NextResponse.json({ invoice: updated, matchResult: result });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
