import Link from "next/link";
import { requirePagePermission } from "@/lib/rbac/guard";
import { getMonthlyExpenditureMatrix, FISCAL_MONTHS } from "@/lib/queries/monthly-expenditure";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default async function MonthlyExpenditurePage({ searchParams }: { searchParams: Promise<{ fy?: string }> }) {
  await requirePagePermission("reports.read");
  const sp = await searchParams;
  const now = new Date();
  const defaultFy = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const fyStartYear = Number(sp.fy) || defaultFy;

  const { rows, monthTotals, grandTotal } = await getMonthlyExpenditureMatrix(fyStartYear);
  const monthLabels = FISCAL_MONTHS.map((m, i) => `${m}-${String((fyStartYear + (i < 9 ? 0 : 1)) % 100).padStart(2, "0")}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Monthly Vendor Expenditure</h1>
          <p className="text-sm text-muted-foreground">
            FY {fyStartYear}-{String((fyStartYear + 1) % 100).padStart(2, "0")} · Actual invoiced amounts by vendor and month
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" render={<Link href={`?fy=${fyStartYear - 1}`} />}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="px-2 text-sm font-medium">FY {fyStartYear}-{String((fyStartYear + 1) % 100).padStart(2, "0")}</span>
          <Button variant="outline" size="icon" render={<Link href={`?fy=${fyStartYear + 1}`} />}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[1400px] border-collapse text-xs">
            <thead>
              <tr className="border-b bg-muted/60">
                <th className="sticky left-0 z-10 min-w-[160px] border-r bg-muted/60 p-2 text-left font-semibold">Vendor</th>
                <th className="min-w-[110px] border-r p-2 text-left font-semibold">Category</th>
                <th className="min-w-[130px] border-r p-2 text-left font-semibold">Sub Category</th>
                <th className="min-w-[100px] border-r p-2 text-left font-semibold">Status</th>
                {monthLabels.map((label) => (
                  <th key={label} className="min-w-[85px] border-r p-2 text-right font-semibold">{label}</th>
                ))}
                <th className="min-w-[100px] p-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={17} className="py-10 text-center text-muted-foreground">
                    No invoiced spend or active contracts for this fiscal year.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.vendorId} className="border-b hover:bg-muted/30">
                    <td className="sticky left-0 z-10 border-r bg-background p-2 font-medium">
                      <Link href={`/vendors/${row.vendorId}`} className="hover:underline">{row.vendorName}</Link>
                    </td>
                    <td className="border-r p-2 text-muted-foreground">{row.category}</td>
                    <td className="border-r p-2 text-muted-foreground">{row.subCategory}</td>
                    <td className="border-r p-2 text-muted-foreground">{row.status}</td>
                    {row.monthlyAmounts.map((amt, i) => (
                      <td
                        key={i}
                        className={cn("border-r p-2 text-right tabular-nums", amt > 0 && "bg-amber-200/60 dark:bg-amber-400/20 font-medium")}
                      >
                        {amt > 0 ? amt.toLocaleString("en-IN", { maximumFractionDigits: 0 }) : ""}
                      </td>
                    ))}
                    <td className="p-2 text-right font-semibold tabular-nums">{formatINR(row.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 bg-muted/60 font-semibold">
                  <td className="sticky left-0 z-10 border-r bg-muted/60 p-2" colSpan={4}>Total</td>
                  {monthTotals.map((t, i) => (
                    <td key={i} className="border-r p-2 text-right tabular-nums">{t > 0 ? t.toLocaleString("en-IN", { maximumFractionDigits: 0 }) : ""}</td>
                  ))}
                  <td className="p-2 text-right tabular-nums">{formatINR(grandTotal)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Amounts reflect actual recorded invoices for each month. The Status column shows each vendor&apos;s billing
        frequency (Monthly/Quarterly/Yearly) from their Contract or AMC record — set this up under Contracts & AMC.
      </p>
    </div>
  );
}
