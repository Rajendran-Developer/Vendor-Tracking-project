import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const FILTERS: { label: string; value: string | undefined; overdue?: boolean }[] = [
  { label: "All", value: undefined },
  { label: "Payment Pending", value: "APPROVED,PAYMENT_PROCESSING,PARTIALLY_PAID" },
  { label: "Paid", value: "PAID" },
  { label: "Overdue", value: "OVERDUE" },
  { label: "Rejected", value: "REJECTED" },
];

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await requirePagePermission("invoice.read");
  const sp = await searchParams;
  const activeFilter = FILTERS.find((f) => f.label.toLowerCase().replace(/\s/g, "-") === sp.filter) ?? FILTERS[0];

  const where =
    activeFilter.label === "Overdue"
      ? { dueDate: { lt: new Date() }, status: { in: ["APPROVED", "PAYMENT_PROCESSING", "PARTIALLY_PAID"] as never } }
      : activeFilter.value
        ? { status: { in: activeFilter.value.split(",") as never[] } }
        : {};

  const invoices = await prisma.invoice.findMany({
    where,
    include: { vendor: true, purchaseOrder: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Invoices</h1>
          <p className="text-sm text-muted-foreground">Manual entry, Excel bulk upload, or OCR photo capture</p>
        </div>
        <Button render={<Link href="/invoices/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> Add Invoice
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const slug = f.label.toLowerCase().replace(/\s/g, "-");
          const isActive = f.label === activeFilter.label;
          return (
            <Link
              key={f.label}
              href={f.value || f.label === "Overdue" ? `?filter=${slug}` : "?"}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium",
                isActive ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
              )}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>PO No.</TableHead>
              <TableHead>Invoice Date</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Match</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">No invoices found.</TableCell></TableRow>
            ) : (
              invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell><Link href={`/invoices/${inv.id}`} className="font-medium hover:underline">{inv.invoiceId}</Link></TableCell>
                  <TableCell>{inv.vendor.companyName}</TableCell>
                  <TableCell>{inv.purchaseOrder?.poNumber ?? "--"}</TableCell>
                  <TableCell>{formatDate(inv.invoiceDate)}</TableCell>
                  <TableCell>{formatDate(inv.dueDate)}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(inv.totalAmount))}</TableCell>
                  <TableCell><StatusBadge status={inv.matchStatus} /></TableCell>
                  <TableCell><StatusBadge status={inv.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
