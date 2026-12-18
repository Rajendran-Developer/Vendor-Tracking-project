import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatINR } from "@/lib/format";
import { Plus } from "lucide-react";

export default async function PaymentsPage() {
  await requirePagePermission("payment.read");
  const payments = await prisma.payment.findMany({
    include: { vendor: true, allocations: true },
    orderBy: { paymentDate: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Payments</h1>
          <p className="text-sm text-muted-foreground">Track and record payments against approved invoices</p>
        </div>
        <Button render={<Link href="/payments/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> Record Payment
        </Button>
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Payment No.</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Invoices</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No payments recorded yet.</TableCell></TableRow>
            ) : (
              payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell><Link href={`/payments/${p.id}`} className="font-medium hover:underline">{p.paymentNumber}</Link></TableCell>
                  <TableCell>{p.vendor.companyName}</TableCell>
                  <TableCell>{formatDate(p.paymentDate)}</TableCell>
                  <TableCell>{p.method.replace(/_/g, " ")}</TableCell>
                  <TableCell className="font-mono text-xs">{p.referenceNo ?? "--"}</TableCell>
                  <TableCell>{p.allocations.length}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(p.amount))}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
