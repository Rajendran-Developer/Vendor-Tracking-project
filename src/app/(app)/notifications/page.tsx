import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { getModuleToggles } from "@/lib/settings";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { AlertTriangle, FileClock, ShieldAlert } from "lucide-react";

export default async function NotificationsPage() {
  await requirePagePermission("vendor.read");
  const enabledModules = await getModuleToggles();

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const [expiringVendorDocs, expiringAmc, expiringContracts, expiringWarranties, overdueInvoices] = await Promise.all([
    prisma.vendorDocument.findMany({
      where: { expiryDate: { gte: now, lte: in30Days } },
      include: { vendor: true },
      orderBy: { expiryDate: "asc" },
    }),
    enabledModules.contracts
      ? prisma.amcContract.findMany({ where: { endDate: { gte: now, lte: in30Days } }, include: { vendor: true }, orderBy: { endDate: "asc" } })
      : Promise.resolve([]),
    enabledModules.contracts
      ? prisma.contract.findMany({ where: { endDate: { gte: now, lte: in30Days } }, include: { vendor: true }, orderBy: { endDate: "asc" } })
      : Promise.resolve([]),
    enabledModules.assets
      ? prisma.asset.findMany({ where: { warrantyEnd: { gte: now, lte: in90Days } }, orderBy: { warrantyEnd: "asc" } })
      : Promise.resolve([]),
    prisma.invoice.findMany({
      where: { status: { in: ["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"] }, dueDate: { lt: now } },
      include: { vendor: true },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  const items = [
    ...overdueInvoices.map((i) => ({
      key: `inv-${i.id}`,
      icon: AlertTriangle,
      tone: "red" as const,
      title: `Invoice ${i.invoiceId} is overdue`,
      sub: `${i.vendor.companyName} · due ${formatDate(i.dueDate)}`,
      href: `/invoices/${i.id}`,
    })),
    ...expiringVendorDocs.map((d) => ({
      key: `vd-${d.id}`,
      icon: FileClock,
      tone: "yellow" as const,
      title: `Vendor document (${d.docType.replace(/_/g, " ")}) expiring`,
      sub: `${d.vendor.companyName} · ${formatDate(d.expiryDate)}`,
      href: `/vendors/${d.vendorId}`,
    })),
    ...expiringAmc.map((a) => ({
      key: `amc-${a.id}`,
      icon: ShieldAlert,
      tone: "yellow" as const,
      title: `AMC ${a.amcNumber} expiring`,
      sub: `${a.vendor.companyName} · ${formatDate(a.endDate)}`,
      href: `/contracts/amc/${a.id}`,
    })),
    ...expiringContracts.map((c) => ({
      key: `con-${c.id}`,
      icon: ShieldAlert,
      tone: "yellow" as const,
      title: `Contract ${c.contractNumber} expiring`,
      sub: `${c.vendor.companyName} · ${formatDate(c.endDate)}`,
      href: `/contracts/${c.id}`,
    })),
    ...expiringWarranties.map((w) => ({
      key: `war-${w.id}`,
      icon: FileClock,
      tone: "yellow" as const,
      title: `Warranty expiring: ${w.assetTag}`,
      sub: `${w.assetType} · ${formatDate(w.warrantyEnd)}`,
      href: `/assets/${w.id}`,
    })),
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Notifications</h1>
        <p className="text-sm text-muted-foreground">
          Overdue invoices and items expiring in the next 30-90 days, computed live from current data
        </p>
      </div>

      <Card>
        <CardContent className="space-y-1 p-4">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nothing needs attention right now.</p>
          ) : (
            items.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={
                  "flex items-center gap-3 rounded-md border-l-2 px-3 py-2 hover:bg-muted/50 " +
                  (item.tone === "red" ? "border-red-500 bg-red-500/5" : "border-amber-500 bg-amber-500/5")
                }
              >
                <item.icon className={"h-4 w-4 shrink-0 " + (item.tone === "red" ? "text-red-600" : "text-amber-600")} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.sub}</p>
                </div>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
