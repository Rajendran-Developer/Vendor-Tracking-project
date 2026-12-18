import Link from "next/link";
import { getDashboardData } from "@/lib/queries/dashboard";
import { getModuleToggles } from "@/lib/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatINR, formatDate, relativeTime } from "@/lib/format";
import { MonthlySpendChart, CategorySpendChart } from "./dashboard-charts";
import { StatusBadge } from "@/components/status-badge";
import {
  Wallet,
  FileText,
  Clock,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";

export default async function DashboardPage() {
  const [data, enabledModules] = await Promise.all([getDashboardData(), getModuleToggles()]);
  const { kpis, attention, recentInvoices, charts, vendorPayments } = data;

  const kpiCards = [
    { label: "Total Spend This Month", value: formatINR(kpis.spendThisMonth), icon: Wallet, tone: "blue" },
    { label: "Total Spend This Year", value: formatINR(kpis.spendThisYear), icon: Wallet, tone: "blue" },
    enabledModules.purchaseRequests && { label: "Pending Purchase Requests", value: kpis.pendingPRs, icon: FileText, tone: "yellow" },
    enabledModules.purchaseOrders && { label: "Pending Purchase Orders", value: kpis.pendingPOs, icon: FileText, tone: "yellow" },
    {
      label: "Invoices Awaiting Action",
      value: kpis.pendingInvoicesCount,
      sub: formatINR(kpis.pendingInvoicesAmount),
      icon: Clock,
      tone: "yellow",
    },
    { label: "Outstanding Amount", value: formatINR(kpis.outstandingAmount), icon: Wallet, tone: "yellow" },
    { label: "Overdue Invoices", value: kpis.overdueInvoices, icon: AlertTriangle, tone: "red" },
    { label: "Active Vendors", value: kpis.activeVendors, icon: ShieldAlert, tone: "green" },
  ].filter((c): c is Exclude<typeof c, false | undefined> => !!c);

  const attentionItems = [
    ...attention.expiringVendorDocs.map((d) => ({
      key: `vd-${d.id}`,
      title: `Vendor document (${d.docType.replace(/_/g, " ")}) expiring`,
      sub: `${d.vendor.companyName} · ${formatDate(d.expiryDate)}`,
      href: `/vendors/${d.vendorId}`,
      tone: "yellow" as const,
    })),
    ...(enabledModules.contracts
      ? attention.expiringAmc.map((a) => ({
          key: `amc-${a.id}`,
          title: `AMC ${a.amcNumber} expiring`,
          sub: `${a.vendor.companyName} · ${formatDate(a.endDate)}`,
          href: `/contracts/amc/${a.id}`,
          tone: "yellow" as const,
        }))
      : []),
    ...(enabledModules.contracts
      ? attention.expiringContracts.map((c) => ({
          key: `con-${c.id}`,
          title: `Contract ${c.contractNumber} expiring`,
          sub: `${c.vendor.companyName} · ${formatDate(c.endDate)}`,
          href: `/contracts/${c.id}`,
          tone: "yellow" as const,
        }))
      : []),
    ...(enabledModules.assets
      ? attention.expiringWarranties.map((w) => ({
          key: `war-${w.id}`,
          title: `Warranty expiring: ${w.assetTag}`,
          sub: `${w.assetType} · ${formatDate(w.warrantyEnd)}`,
          href: `/assets/${w.id}`,
          tone: "yellow" as const,
        }))
      : []),
  ].slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Overview of IT procurement and financial activities</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {kpiCards.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{k.label}</p>
                  <p className="mt-1 text-lg font-semibold">{k.value}</p>
                  {k.sub && <p className="text-xs text-muted-foreground">{k.sub}</p>}
                </div>
                <div
                  className={
                    "flex h-8 w-8 items-center justify-center rounded-md " +
                    (k.tone === "red"
                      ? "bg-red-500/15 text-red-600"
                      : k.tone === "yellow"
                        ? "bg-amber-500/15 text-amber-600"
                        : k.tone === "green"
                          ? "bg-emerald-500/15 text-emerald-600"
                          : "bg-blue-500/15 text-blue-600")
                  }
                >
                  <k.icon className="h-4 w-4" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MonthlySpendChart data={charts.monthlySpend} />
        <CategorySpendChart data={charts.categorySpend} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Requires Your Attention</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {attentionItems.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nothing needs attention right now.</p>
            ) : (
              attentionItems.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  className="flex items-center justify-between gap-3 rounded-md border-l-2 border-amber-500 bg-amber-500/5 px-3 py-2 hover:bg-amber-500/10"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.sub}</p>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {recentInvoices.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No invoices yet.</p>
            ) : (
              recentInvoices.map((inv) => (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="flex items-center justify-between gap-3 rounded-md px-3 py-2 hover:bg-muted"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{inv.invoiceId}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {inv.vendor.companyName} · {relativeTime(inv.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm">{formatINR(Number(inv.totalAmount))}</span>
                    <StatusBadge status={inv.status} />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Vendor-wise Payment Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {vendorPayments.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No invoiced vendors yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 font-medium">Vendor</th>
                    <th className="py-2 text-right font-medium">Invoiced</th>
                    <th className="py-2 text-right font-medium">Paid</th>
                    <th className="py-2 text-right font-medium">Pending</th>
                    <th className="py-2 pl-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {vendorPayments.map((v) => (
                    <tr key={v.vendorId} className="border-b last:border-0">
                      <td className="py-2">
                        <Link href={`/vendors/${v.vendorId}`} className="hover:underline">{v.vendorName}</Link>
                      </td>
                      <td className="py-2 text-right tabular-nums">{formatINR(v.invoiced)}</td>
                      <td className="py-2 text-right tabular-nums text-emerald-600">{formatINR(v.paid)}</td>
                      <td className="py-2 text-right tabular-nums text-amber-600">{formatINR(v.pending)}</td>
                      <td className="py-2 pl-3">
                        <StatusBadge status={v.pending <= 0 ? "PAID" : "PENDING"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
