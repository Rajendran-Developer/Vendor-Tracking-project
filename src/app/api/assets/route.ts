import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { assetSchema } from "@/lib/validation/asset";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  try {
    await requirePermission("asset.read");
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();

    const assets = await prisma.asset.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(q
          ? {
              OR: [
                { assetTag: { contains: q, mode: "insensitive" as const } },
                { serialNumber: { contains: q, mode: "insensitive" as const } },
                { assetType: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      include: { vendor: true, department: true, assignments: { where: { returnedDate: null }, include: { assignedTo: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ assets });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("asset.create");
    const parsed = assetSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid asset data" }, { status: 400 });
    }

    if (parsed.data.serialNumber) {
      const dup = await prisma.asset.findUnique({ where: { serialNumber: parsed.data.serialNumber } });
      if (dup) return NextResponse.json({ error: "An asset with this serial number already exists." }, { status: 409 });
    }

    const assetTag = await nextNumber(NUMBER_KEYS.ASSET.key, NUMBER_KEYS.ASSET.prefix, false);

    const asset = await prisma.asset.create({
      data: {
        ...parsed.data,
        assetTag,
        vendorId: parsed.data.vendorId || null,
        purchaseOrderId: parsed.data.purchaseOrderId || null,
        departmentId: parsed.data.departmentId || null,
        serialNumber: parsed.data.serialNumber || null,
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "ASSET_CREATED",
      entityType: "Asset",
      entityId: asset.id,
      newValue: asset,
      request,
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
