import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { writeAuditLog } from "@/lib/audit";

const approveSchema = z.object({
  overrideReason: z.string().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("invoice.approve");
    const { id } = await params;
    const parsed = approveSchema.safeParse(await request.json().catch(() => ({})));
    const overrideReason = parsed.success ? parsed.data.overrideReason : undefined;

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });

    if (invoice.status !== "PENDING_APPROVAL" && invoice.status !== "MISMATCH") {
      return NextResponse.json({ error: "This invoice is not awaiting approval." }, { status: 400 });
    }

    // Mismatched invoices require an explicit, logged override reason from an
    // authorized approver — never a silent approval past a failed 3-way match.
    if (invoice.status === "MISMATCH") {
      const canOverride = await requirePermission("invoice.match_override").catch(() => null);
      if (!canOverride) {
        return NextResponse.json(
          { error: "This invoice failed 3-way matching. Only Finance can override and approve it." },
          { status: 403 }
        );
      }
      if (!overrideReason || overrideReason.trim().length < 10) {
        return NextResponse.json({ error: "A reason is required to override a mismatched invoice." }, { status: 400 });
      }
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: "APPROVED",
        matchStatus: invoice.status === "MISMATCH" ? "OVERRIDDEN" : invoice.matchStatus,
        matchOverrideReason: invoice.status === "MISMATCH" ? overrideReason : invoice.matchOverrideReason,
        matchOverriddenById: invoice.status === "MISMATCH" ? session.userId : invoice.matchOverriddenById,
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: invoice.status === "MISMATCH" ? "INVOICE_APPROVED_WITH_OVERRIDE" : "INVOICE_APPROVED",
      entityType: "Invoice",
      entityId: id,
      oldValue: { status: invoice.status },
      newValue: { status: "APPROVED", overrideReason },
      request,
    });

    return NextResponse.json({ invoice: updated });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
