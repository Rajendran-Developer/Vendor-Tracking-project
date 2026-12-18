import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Plus } from "lucide-react";

export default async function QuotationsPage() {
  await requirePagePermission("quotation.read");
  await requireModuleEnabled("quotations");
  const quotations = await prisma.quotation.findMany({
    include: { vendor: true, purchaseRequest: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Quotations</h1>
          <p className="text-sm text-muted-foreground">Vendor quotations, with date and document attached</p>
        </div>
        <Button render={<Link href="/quotations/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> New Quotation
        </Button>
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Quotation No.</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Purchase Request</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {quotations.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No quotations yet.</TableCell></TableRow>
            ) : (
              quotations.map((q) => (
                <TableRow key={q.id}>
                  <TableCell><Link href={`/quotations/${q.id}`} className="font-medium hover:underline">{q.quotationNumber}</Link></TableCell>
                  <TableCell>{q.vendor.companyName}</TableCell>
                  <TableCell>
                    {q.purchaseRequest ? (
                      <Link href={`/purchase-requests/${q.purchaseRequestId}`} className="hover:underline">{q.purchaseRequest.prNumber}</Link>
                    ) : (
                      <span className="text-muted-foreground">--</span>
                    )}
                  </TableCell>
                  <TableCell>{formatDate(q.quotationDate)}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(q.totalAmount))}</TableCell>
                  <TableCell><StatusBadge status={q.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
