import "server-only";
import { prisma } from "@/lib/prisma";

function toNum(d: unknown): number {
  return d === null || d === undefined ? 0 : Number(d);
}

export async function getDashboardData() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const [
    spendThisMonth,
    spendThisYear,
    pendingPRs,
    pendingPOs,
    pendingInvoicesAgg,
    outstandingAgg,
    overdueInvoices,
    activeVendors,
    expiringVendorDocs,
    expiringAmc,
    expiringContracts,
    expiringWarranties,
    pendingDeliveries,
    recentInvoices,
    monthlySpendRaw,
    categorySpendRaw,
    vendorPaymentsRaw,
  ] = await Promise.all([
    prisma.invoice.aggregate({
      _sum: { totalAmount: true },
      where: { invoiceDate: { gte: startOfMonth }, status: { notIn: ["DRAFT", "CANCELLED", "REJECTED"] } },
    }),
    prisma.invoice.aggregate({
      _sum: { totalAmount: true },
      where: { invoiceDate: { gte: startOfYear }, status: { notIn: ["DRAFT", "CANCELLED", "REJECTED"] } },
    }),
    prisma.purchaseRequest.count({ where: { status: { in: ["SUBMITTED", "MANAGER_APPROVAL", "IT_APPROVAL"] } } }),
    prisma.purchaseOrder.count({ where: { status: { in: ["SUBMITTED", "APPROVED"] } } }),
    prisma.invoice.aggregate({
      _sum: { totalAmount: true },
      _count: true,
      where: { status: { in: ["SUBMITTED", "UNDER_VERIFICATION", "PENDING_APPROVAL"] } },
    }),
    prisma.invoice.aggregate({
      _sum: { totalAmount: true },
      where: { status: { in: ["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"] } },
    }),
    prisma.invoice.count({
      where: { status: { in: ["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"] }, dueDate: { lt: now } },
    }),
    prisma.vendor.count({ where: { status: "ACTIVE" } }),
    prisma.vendorDocument.findMany({
      where: { expiryDate: { gte: now, lte: in30Days } },
      include: { vendor: true },
      orderBy: { expiryDate: "asc" },
      take: 5,
    }),
    prisma.amcContract.findMany({
      where: { endDate: { gte: now, lte: in30Days } },
      include: { vendor: true },
      orderBy: { endDate: "asc" },
      take: 5,
    }),
    prisma.contract.findMany({
      where: { endDate: { gte: now, lte: in30Days } },
      include: { vendor: true },
      orderBy: { endDate: "asc" },
      take: 5,
    }),
    prisma.asset.findMany({
      where: { warrantyEnd: { gte: now, lte: in90Days } },
      orderBy: { warrantyEnd: "asc" },
      take: 5,
    }),
    prisma.purchaseOrder.count({ where: { status: { in: ["SENT", "PARTIALLY_DELIVERED"] } } }),
    prisma.invoice.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { vendor: true, purchaseOrder: true },
    }),
    prisma.$queryRaw<{ month: Date; total: string }[]>`
      SELECT date_trunc('month', "invoiceDate") as month, SUM("totalAmount")::text as total
      FROM "Invoice"
      WHERE "invoiceDate" >= ${new Date(now.getFullYear(), now.getMonth() - 11, 1)}
        AND status NOT IN ('DRAFT', 'CANCELLED', 'REJECTED')
      GROUP BY 1 ORDER BY 1 ASC
    `,
    prisma.$queryRaw<{ category: string | null; total: string }[]>`
      SELECT c.name as category, SUM(i."totalAmount")::text as total
      FROM "Invoice" i
      LEFT JOIN "Vendor" v ON v.id = i."vendorId"
      LEFT JOIN "Category" c ON c.id = v."categoryId"
      WHERE i."invoiceDate" >= ${startOfYear} AND i.status NOT IN ('DRAFT', 'CANCELLED', 'REJECTED')
      GROUP BY c.name ORDER BY 2 DESC
    `,
    prisma.$queryRaw<{ vendorId: string; vendorName: string; invoiced: string; paid: string }[]>`
      SELECT v.id as "vendorId", v."companyName" as "vendorName",
        COALESCE(SUM(i."totalAmount"), 0)::text as invoiced,
        COALESCE((
          SELECT SUM(pa.amount) FROM "PaymentAllocation" pa
          JOIN "Invoice" i2 ON i2.id = pa."invoiceId"
          WHERE i2."vendorId" = v.id AND i2.status NOT IN ('DRAFT', 'CANCELLED', 'REJECTED')
        ), 0)::text as paid
      FROM "Vendor" v
      JOIN "Invoice" i ON i."vendorId" = v.id AND i.status NOT IN ('DRAFT', 'CANCELLED', 'REJECTED')
      GROUP BY v.id, v."companyName"
      HAVING SUM(i."totalAmount") > 0
      ORDER BY (SUM(i."totalAmount") - COALESCE((
        SELECT SUM(pa.amount) FROM "PaymentAllocation" pa
        JOIN "Invoice" i2 ON i2.id = pa."invoiceId"
        WHERE i2."vendorId" = v.id AND i2.status NOT IN ('DRAFT', 'CANCELLED', 'REJECTED')
      ), 0)) DESC
      LIMIT 10
    `,
  ]);

  return {
    kpis: {
      spendThisMonth: toNum(spendThisMonth._sum.totalAmount),
      spendThisYear: toNum(spendThisYear._sum.totalAmount),
      pendingPRs,
      pendingPOs,
      pendingInvoicesCount: pendingInvoicesAgg._count,
      pendingInvoicesAmount: toNum(pendingInvoicesAgg._sum.totalAmount),
      outstandingAmount: toNum(outstandingAgg._sum.totalAmount),
      overdueInvoices,
      activeVendors,
      pendingDeliveries,
    },
    attention: {
      expiringVendorDocs,
      expiringAmc,
      expiringContracts,
      expiringWarranties,
    },
    recentInvoices,
    charts: {
      monthlySpend: monthlySpendRaw.map((r) => ({ month: r.month, total: Number(r.total) })),
      categorySpend: categorySpendRaw.map((r) => ({ category: r.category ?? "Uncategorized", total: Number(r.total) })),
    },
    vendorPayments: vendorPaymentsRaw.map((r) => ({
      vendorId: r.vendorId,
      vendorName: r.vendorName,
      invoiced: Number(r.invoiced),
      paid: Number(r.paid),
      pending: Number(r.invoiced) - Number(r.paid),
    })),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
