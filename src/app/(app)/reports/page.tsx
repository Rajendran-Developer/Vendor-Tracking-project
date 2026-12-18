import Link from "next/link";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarRange } from "lucide-react";

const REPORTS = [
  {
    href: "/reports/monthly-expenditure",
    title: "Monthly Vendor Expenditure",
    description: "Vendor × month spend matrix with billing frequency, matching the finance tracking sheet format.",
    icon: CalendarRange,
  },
];

export default async function ReportsPage() {
  await requirePagePermission("reports.read");
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Reports</h1>
        <p className="text-sm text-muted-foreground">Financial and operational reports</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <Link key={r.href} href={r.href}>
            <Card className="h-full transition-colors hover:border-primary">
              <CardContent className="flex items-start gap-3 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-500/15 text-blue-600">
                  <r.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">{r.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{r.description}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
