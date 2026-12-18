import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { writeAuditLog } from "@/lib/audit";

const assignSchema = z.object({ userId: z.string().min(1), notes: z.string().optional() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("asset.assign");
    const { id } = await params;
    const parsed = assignSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "A user is required." }, { status: 400 });

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) return NextResponse.json({ error: "Asset not found." }, { status: 404 });

    await prisma.$transaction([
      prisma.assetAssignment.updateMany({ where: { assetId: id, returnedDate: null }, data: { returnedDate: new Date() } }),
      prisma.assetAssignment.create({ data: { assetId: id, assignedToId: parsed.data.userId, notes: parsed.data.notes } }),
      prisma.asset.update({ where: { id }, data: { status: "ASSIGNED" } }),
    ]);

    await writeAuditLog({
      userId: session.userId,
      action: "ASSET_ASSIGNED",
      entityType: "Asset",
      entityId: id,
      newValue: { assignedToId: parsed.data.userId },
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
