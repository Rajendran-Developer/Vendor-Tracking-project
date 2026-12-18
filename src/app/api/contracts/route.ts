import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { contractSchema } from "@/lib/validation/contract";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("contract.read");
    const contracts = await prisma.contract.findMany({
      include: { vendor: true },
      orderBy: { endDate: "asc" },
    });
    return NextResponse.json({ contracts });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("contract.create");
    const parsed = contractSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid contract data" }, { status: 400 });
    }

    const contractNumber = await nextNumber(NUMBER_KEYS.CONTRACT.key, NUMBER_KEYS.CONTRACT.prefix);
    const contract = await prisma.contract.create({
      data: { ...parsed.data, contractNumber, status: "ACTIVE" },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "CONTRACT_CREATED",
      entityType: "Contract",
      entityId: contract.id,
      newValue: contract,
      request,
    });

    return NextResponse.json({ contract }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
