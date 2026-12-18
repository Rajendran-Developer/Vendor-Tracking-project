import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { amcContractSchema } from "@/lib/validation/contract";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("contract.read");
    const amcContracts = await prisma.amcContract.findMany({
      include: { vendor: true, asset: true },
      orderBy: { endDate: "asc" },
    });
    return NextResponse.json({ amcContracts });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("contract.create");
    const parsed = amcContractSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid AMC data" }, { status: 400 });
    }

    const amcNumber = await nextNumber(NUMBER_KEYS.AMC.key, NUMBER_KEYS.AMC.prefix);
    const amc = await prisma.amcContract.create({
      data: { ...parsed.data, assetId: parsed.data.assetId || null, amcNumber, status: "ACTIVE" },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "AMC_CREATED",
      entityType: "AmcContract",
      entityId: amc.id,
      newValue: amc,
      request,
    });

    return NextResponse.json({ amc }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
