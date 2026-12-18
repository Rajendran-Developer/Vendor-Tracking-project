import "server-only";
import { prisma } from "@/lib/prisma";

export const FISCAL_MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];

/** Indian fiscal year: given fyStartYear=2026, returns [Apr 2026 .. Mar 2027] as {year, month} (month is 0-indexed JS month). */
function fiscalYearMonths(fyStartYear: number) {
  return FISCAL_MONTHS.map((_, i) => {
    const monthOffset = (3 + i) % 12; // April = JS month index 3
    const year = i < 9 ? fyStartYear : fyStartYear + 1; // Apr..Dec = fyStartYear, Jan..Mar = fyStartYear+1
    return { year, month: monthOffset };
  });
}

export type ExpenditureRow = {
  vendorId: string;
  vendorName: string;
  category: string;
  subCategory: string;
  status: string; // billing frequency label
  monthlyAmounts: number[]; // length 12, aligned to FISCAL_MONTHS
  total: number;
  remark: string;
};

export async function getMonthlyExpenditureMatrix(fyStartYear: number): Promise<{ rows: ExpenditureRow[]; monthTotals: number[]; grandTotal: number }> {
  const months = fiscalYearMonths(fyStartYear);
  const rangeStart = new Date(months[0].year, months[0].month, 1);
  const rangeEnd = new Date(months[11].year, months[11].month + 1, 1); // exclusive

  const [vendors, invoices, contracts, amcContracts] = await Promise.all([
    prisma.vendor.findMany({ where: { deletedAt: null }, include: { category: true } }),
    prisma.invoice.findMany({
      where: { invoiceDate: { gte: rangeStart, lt: rangeEnd }, status: { notIn: ["DRAFT", "CANCELLED", "REJECTED"] } },
      select: { vendorId: true, invoiceDate: true, totalAmount: true },
    }),
    prisma.contract.findMany({ where: { status: { in: ["ACTIVE", "EXPIRING_SOON"] } } }),
    prisma.amcContract.findMany({ where: { status: { in: ["ACTIVE", "EXPIRING_SOON"] } } }),
  ]);

  const vendorIdsWithActivity = new Set<string>([
    ...invoices.map((i) => i.vendorId),
    ...contracts.map((c) => c.vendorId),
    ...amcContracts.map((a) => a.vendorId),
  ]);

  const rows: ExpenditureRow[] = [];

  for (const vendor of vendors) {
    if (!vendorIdsWithActivity.has(vendor.id)) continue;

    const vendorContracts = contracts.filter((c) => c.vendorId === vendor.id);
    const vendorAmc = amcContracts.filter((a) => a.vendorId === vendor.id);
    const vendorInvoices = invoices.filter((i) => i.vendorId === vendor.id);

    const subCategory = vendorContracts.map((c) => c.subCategory || c.title).filter(Boolean).join(", ")
      || vendorAmc.map((a) => a.serviceDescription).filter(Boolean).join(", ")
      || "--";

    const statusParts = [
      ...vendorContracts.map((c) => c.paymentFrequency).filter(Boolean),
      ...(vendorAmc.length ? ["YEARLY (AMC)"] : []),
    ];
    const status = [...new Set(statusParts)].join(" / ") || "--";

    const monthlyAmounts = months.map(({ year, month }) => {
      return vendorInvoices
        .filter((inv) => inv.invoiceDate.getFullYear() === year && inv.invoiceDate.getMonth() === month)
        .reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
    });

    const total = monthlyAmounts.reduce((a, b) => a + b, 0);
    const remark = [...vendorContracts.map((c) => c.paymentFrequency ? `${c.title}: ${c.paymentFrequency}` : null)].filter(Boolean).join("; ");

    rows.push({
      vendorId: vendor.id,
      vendorName: vendor.companyName,
      category: vendor.category?.name ?? "--",
      subCategory,
      status,
      monthlyAmounts,
      total,
      remark,
    });
  }

  rows.sort((a, b) => a.vendorName.localeCompare(b.vendorName));

  const monthTotals = FISCAL_MONTHS.map((_, idx) => rows.reduce((sum, r) => sum + r.monthlyAmounts[idx], 0));
  const grandTotal = monthTotals.reduce((a, b) => a + b, 0);

  return { rows, monthTotals, grandTotal };
}
