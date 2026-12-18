import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { assetSchema } from "@/lib/validation/asset";
import { writeAuditLog } from "@/lib/audit";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("asset.read");
    const { id } = await params;
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        vendor: true,
        department: true,
        purchaseOrder: true,
        assignments: { include: { assignedTo: true }, orderBy: { assignedDate: "desc" } },
        amcContracts: true,
        documents: true,
      },
    });
    if (!asset) return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    return NextResponse.json({ asset });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("asset.update");
    const { id } = await params;
    const existing = await prisma.asset.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Asset not found." }, { status: 404 });

    const parsed = assetSchema.partial().safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid update" }, { status: 400 });
    }

    const asset = await prisma.asset.update({
      where: { id },
      data: {
        ...parsed.data,
        vendorId: parsed.data.vendorId === undefined ? undefined : parsed.data.vendorId || null,
        departmentId: parsed.data.departmentId === undefined ? undefined : parsed.data.departmentId || null,
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "ASSET_UPDATED",
      entityType: "Asset",
      entityId: id,
      oldValue: existing,
      newValue: asset,
      request,
    });

    return NextResponse.json({ asset });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
