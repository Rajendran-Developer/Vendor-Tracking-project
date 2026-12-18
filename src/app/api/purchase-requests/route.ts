import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { purchaseRequestSchema } from "@/lib/validation/purchase-request";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { getSetting, SETTING_KEYS } from "@/lib/settings";

export async function GET(request: Request) {
  try {
    await requirePermission("purchase_request.read");
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const pageSize = 20;

    const where = { ...(status ? { status: status as never } : {}) };

    const [total, requests] = await Promise.all([
      prisma.purchaseRequest.count({ where }),
      prisma.purchaseRequest.findMany({
        where,
        include: { requestedBy: true, department: true, items: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return NextResponse.json({ requests, total, page, pageSize });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("purchase_request.create");
    const body = await request.json();
    const parsed = purchaseRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request data" }, { status: 400 });
    }

    const prNumber = await nextNumber(NUMBER_KEYS.PURCHASE_REQUEST.key, NUMBER_KEYS.PURCHASE_REQUEST.prefix);
    const requireApproval = await getSetting<boolean>(SETTING_KEYS.REQUIRE_PR_APPROVAL);

    const { items, ...rest } = parsed.data;
    const pr = await prisma.purchaseRequest.create({
      data: {
        ...rest,
        prNumber,
        requestedById: session.userId,
        status: requireApproval ? "SUBMITTED" : "APPROVED",
        items: { create: items },
      },
      include: { items: true },
    });

    if (!requireApproval) {
      await writeAuditLog({
        userId: session.userId,
        action: "PURCHASE_REQUEST_AUTO_APPROVED",
        entityType: "PurchaseRequest",
        entityId: pr.id,
        newValue: { reason: "Approval requirement disabled in Settings" },
        request,
      });
    }

    await writeAuditLog({
      userId: session.userId,
      action: "PURCHASE_REQUEST_CREATED",
      entityType: "PurchaseRequest",
      entityId: pr.id,
      newValue: pr,
      request,
    });

    return NextResponse.json({ purchaseRequest: pr }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
