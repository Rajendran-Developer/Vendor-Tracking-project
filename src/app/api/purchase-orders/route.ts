import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";

export async function GET(request: Request) {
  try {
    await requirePermission("po.read");
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const vendorId = searchParams.get("vendorId");
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(vendorId ? { vendorId } : {}),
      },
      include: { vendor: true, items: true, goodsReceipts: { include: { items: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ purchaseOrders });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
