import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { vendorSchema } from "@/lib/validation/vendor";
import { writeAuditLog } from "@/lib/audit";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("vendor.read");
    const { id } = await params;
    const vendor = await prisma.vendor.findUnique({
      where: { id },
      include: {
        category: true,
        contacts: true,
        documents: { include: { document: true } },
        performanceScores: { orderBy: { createdAt: "desc" }, take: 5 },
        _count: { select: { purchaseOrders: true, invoices: true, contracts: true, amcContracts: true, assets: true } },
      },
    });
    if (!vendor || vendor.deletedAt) {
      return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
    }
    return NextResponse.json({ vendor });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("vendor.update");
    const { id } = await params;
    const existing = await prisma.vendor.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = vendorSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid vendor data" }, { status: 400 });
    }

    const vendor = await prisma.vendor.update({
      where: { id },
      data: { ...parsed.data, email: parsed.data.email || undefined, gstin: parsed.data.gstin || undefined, pan: parsed.data.pan || undefined },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "VENDOR_UPDATED",
      entityType: "Vendor",
      entityId: vendor.id,
      oldValue: existing,
      newValue: vendor,
      request,
    });

    return NextResponse.json({ vendor });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("vendor.delete");
    const { id } = await params;
    const existing = await prisma.vendor.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
    }

    // Soft delete — vendor history must remain intact for audit and reporting.
    const vendor = await prisma.vendor.update({ where: { id }, data: { deletedAt: new Date(), status: "INACTIVE" } });

    await writeAuditLog({
      userId: session.userId,
      action: "VENDOR_DELETED",
      entityType: "Vendor",
      entityId: vendor.id,
      oldValue: existing,
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
