import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { vendorSchema } from "@/lib/validation/vendor";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  try {
    await requirePermission("vendor.read");
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const status = searchParams.get("status");
    const categoryId = searchParams.get("categoryId");
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? 20)));

    const where = {
      deletedAt: null,
      ...(status ? { status: status as never } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(q
        ? {
            OR: [
              { companyName: { contains: q, mode: "insensitive" as const } },
              { vendorCode: { contains: q, mode: "insensitive" as const } },
              { gstin: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [total, vendors] = await Promise.all([
      prisma.vendor.count({ where }),
      prisma.vendor.findMany({
        where,
        include: { category: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return NextResponse.json({ vendors, total, page, pageSize });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("vendor.create");
    const body = await request.json();
    const parsed = vendorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid vendor data" }, { status: 400 });
    }

    const vendorCode = await nextNumber(NUMBER_KEYS.VENDOR.key, NUMBER_KEYS.VENDOR.prefix, false);

    const vendor = await prisma.vendor.create({
      data: {
        ...parsed.data,
        email: parsed.data.email || null,
        gstin: parsed.data.gstin || null,
        pan: parsed.data.pan || null,
        vendorCode,
        createdById: session.userId,
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "VENDOR_CREATED",
      entityType: "Vendor",
      entityId: vendor.id,
      newValue: vendor,
      request,
    });

    return NextResponse.json({ vendor }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
