import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR, daysUntil } from "@/lib/format";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export default async function ContractsPage() {
  await requirePagePermission("contract.read");
  await requireModuleEnabled("contracts");
  const [contracts, amcContracts] = await Promise.all([
    prisma.contract.findMany({ include: { vendor: true }, orderBy: { endDate: "asc" } }),
    prisma.amcContract.findMany({ include: { vendor: true }, orderBy: { endDate: "asc" } }),
  ]);

  const rows = [
    ...contracts.map((c) => ({
      id: c.id,
      href: `/contracts/${c.id}`,
      number: c.contractNumber,
      type: c.contractType.replace(/_/g, " "),
      vendor: c.vendor.companyName,
      endDate: c.endDate,
      cost: c.cost ? Number(c.cost) : null,
      status: c.status,
    })),
    ...amcContracts.map((a) => ({
      id: a.id,
      href: `/contracts/amc/${a.id}`,
      number: a.amcNumber,
      type: "AMC",
      vendor: a.vendor.companyName,
      endDate: a.endDate,
      cost: Number(a.annualValue),
      status: a.status,
    })),
  ].sort((a, b) => a.endDate.getTime() - b.endDate.getTime());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Contracts & AMC</h1>
          <p className="text-sm text-muted-foreground">Vendor contracts, software licenses and AMC coverage</p>
        </div>
        <Button render={<Link href="/contracts/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> New Contract
        </Button>
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>End Date</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No contracts or AMCs yet.</TableCell></TableRow>
            ) : (
              rows.map((r) => {
                const days = daysUntil(r.endDate);
                return (
                  <TableRow key={r.id}>
                    <TableCell><Link href={r.href} className="font-medium hover:underline">{r.number}</Link></TableCell>
                    <TableCell>{r.type}</TableCell>
                    <TableCell>{r.vendor}</TableCell>
                    <TableCell className={cn(days <= 30 && days >= 0 && "font-medium text-amber-600")}>{formatDate(r.endDate)}</TableCell>
                    <TableCell className="text-right">{r.cost ? formatINR(r.cost) : "--"}</TableCell>
                    <TableCell><StatusBadge status={days < 0 ? "EXPIRED" : days <= 30 ? "EXPIRING_SOON" : r.status} /></TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
